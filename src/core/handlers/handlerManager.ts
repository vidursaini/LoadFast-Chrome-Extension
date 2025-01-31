import { BaseHandler } from "./baseHandler";
import { RedditHandler } from "./redditHandler";
import { GoogleDocsHandler } from "./googleDocsHandler";
import { GoogleSheetsHandler } from "./googleSheetsHandler";
import { UniversalHandler } from "./universalHandler";
import { LexicalHandler } from "./lexicalHandler";
import { SlateHandler } from "./slateHandler";
import { MonitoringHandler } from "./monitoringHandler";
import { EditorCapabilities } from "../types/editorCapabilities";
import { RichTextFormatter } from "../formatting/types/RichTextFormatter";
import { FormatType } from "../formatting/types/FormattingTypes";
import { GmailHandler } from "./gmailHandler";
import { GoogleChatHandler } from "./googleChatHandler";

interface HandlerRegistration {
  handler: {
    getInstance(): BaseHandler;
    name: string;
  };
  priority: number;
  pattern: RegExp;
  supportedFormats: FormatType[];
}

export class HandlerManager {
  private static instance: HandlerManager;
  private handlers: Map<string, HandlerRegistration>;
  private formatter: RichTextFormatter;
  private handlerInstances: Map<string, BaseHandler>;
  private isInitializingHandler: boolean = false;

  private constructor() {
    this.handlers = new Map();
    this.handlerInstances = new Map();
    this.formatter = new RichTextFormatter();

    // Create and store UniversalHandler instance first
    const universal = UniversalHandler.getInstance();
    universal.initialize();
    this.handlerInstances.set("UniversalHandler", universal);

    this.initializeHandlers();
  }

  public static getInstance(): HandlerManager {
    if (!HandlerManager.instance) {
      HandlerManager.instance = new HandlerManager();
    }
    return HandlerManager.instance;
  }

  private initializeHandlers(): void {
    try {
      // Register UniversalHandler FIRST with highest priority
      this.registerHandler(
        "*",
        UniversalHandler as unknown as {
          getInstance(): BaseHandler;
          name: string;
        },
        100,
        ["plainText", "html"]
      );

      // Then register site-specific handlers
      this.registerHandler(
        "facebook.com",
        LexicalHandler as unknown as {
          getInstance(): BaseHandler;
          name: string;
        },
        5,
        ["lexical", "html"]
      );
      this.registerHandler(
        "messenger.com",
        LexicalHandler as unknown as {
          getInstance(): BaseHandler;
          name: string;
        },
        5,
        ["lexical", "html"]
      );
      this.registerHandler(
        "docs.google.com/document",
        GoogleDocsHandler as unknown as {
          getInstance(): BaseHandler;
          name: string;
        },
        3,
        ["html", "plainText"]
      );
      this.registerHandler(
        "docs.google.com/spreadsheets",
        GoogleSheetsHandler as unknown as {
          getInstance(): BaseHandler;
          name: string;
        },
        3,
        ["html", "plainText"]
      );
      this.registerHandler(
        "reddit.com",
        RedditHandler as unknown as {
          getInstance(): BaseHandler;
          name: string;
        },
        3,
        ["markdown", "html"]
      );
      this.registerHandler(
        "mail.google.com/chat/.*",
        GoogleChatHandler as unknown as {
          getInstance(): BaseHandler;
          name: string;
        },
        4,
        ["html", "plainText"]
      );
      this.registerHandler(
        "mail.google.com(?!/chat/.*)",
        GmailHandler as unknown as { getInstance(): BaseHandler; name: string },
        3,
        ["html", "plainText"]
      );

      // Remove any other wildcard handlers
      this.handlers.forEach((registration, key) => {
        if (
          key.startsWith("*:") &&
          registration.handler.name !== "UniversalHandler"
        ) {
          this.handlers.delete(key);
        }
      });

      console.log("[LoadFast] Initialized HandlerManager with all handlers");
    } catch (error) {
      console.error("[LoadFast] Error initializing handlers:", error);
    }
  }

  private createHandlerKey(urlPattern: string, handlerName: string): string {
    return `${urlPattern}:${handlerName}`;
  }

  private registerHandler(
    urlPattern: string,
    HandlerClass: { getInstance(): BaseHandler; name: string },
    priority: number,
    supportedFormats: FormatType[]
  ): void {
    const key = this.createHandlerKey(urlPattern, HandlerClass.name);
    this.handlers.set(key, {
      handler: HandlerClass,
      priority,
      pattern: this.createPattern(urlPattern),
      supportedFormats,
    });

    console.log(
      `[LoadFast] Registered ${HandlerClass.name} for ${
        urlPattern === "*" ? "all sites" : urlPattern
      } with priority ${priority} and formats: ${supportedFormats.join(", ")}`
    );
  }

  public getHandler(url: string): BaseHandler {
    if (this.isInitializingHandler) {
      const universal = UniversalHandler.getInstance();
      universal.initialize(); // Make sure it's initialized
      return universal;
    }

    try {
      this.isInitializingHandler = true;
      const registration = this.findBestMatchingHandlerRegistration(url);

      if (!registration) {
        console.log(
          "[LoadFast] No matching handler found, using UniversalHandler"
        );
        const universal = UniversalHandler.getInstance();
        universal.initialize(); // Make sure it's initialized
        return universal;
      }

      const HandlerClass = registration.handler;
      const handlerName = HandlerClass.name;

      // If it's UniversalHandler, make sure we initialize it
      if (handlerName === "UniversalHandler") {
        const universal = UniversalHandler.getInstance();
        universal.initialize(); // Make sure it's initialized
        return universal;
      }

      console.log(`[LoadFast] Found handler: ${handlerName} for URL: ${url}`);

      // Return existing instance if available
      const existingInstance = this.handlerInstances.get(handlerName);
      if (existingInstance) {
        return existingInstance;
      }

      // Get instance using getInstance()
      const instance = HandlerClass.getInstance();

      // Initialize non-UniversalHandler instances
      if (handlerName !== "UniversalHandler") {
        const initialized = instance.initialize();
        if (!initialized) {
          console.warn(
            `[LoadFast] Failed to initialize ${handlerName}, using UniversalHandler`
          );
          return (
            this.handlerInstances.get("UniversalHandler") ||
            UniversalHandler.getInstance()
          );
        }
      }

      // Store and return the new instance
      this.handlerInstances.set(handlerName, instance);
      console.log(`[LoadFast] Successfully initialized ${handlerName}`);
      return instance;
    } catch (error) {
      console.error(`[LoadFast] Error creating/initializing handler:`, error);
      return (
        this.handlerInstances.get("UniversalHandler") ||
        UniversalHandler.getInstance()
      );
    } finally {
      this.isInitializingHandler = false;
    }
  }

  private createPattern(pattern: string): RegExp {
    const escapedPattern = pattern
      .replace(/\./g, "\\.")
      .replace(/\//g, "\\/")
      .replace(/\*/g, ".*");
    return new RegExp(`^(?:www\\.)?${escapedPattern}`, "i");
  }

  private findBestMatchingHandlerRegistration(
    url: string
  ): HandlerRegistration | null {
    const hostname = this.extractHostname(url);
    const pathname = this.extractPathname(url);
    const fullPath = `${hostname}${pathname}`;

    let bestMatch: HandlerRegistration | null = null;
    let bestPriority = -1;

    // First try exact matches
    for (const registration of this.handlers.values()) {
      if (
        !registration.pattern.toString().includes(".*") &&
        registration.pattern.test(fullPath) &&
        registration.priority > bestPriority
      ) {
        bestMatch = registration;
        bestPriority = registration.priority;
        console.log(
          `[LoadFast] Found exact match: ${registration.handler.name}`
        );
      }
    }

    // If no exact match, try pattern matches
    if (!bestMatch) {
      for (const registration of this.handlers.values()) {
        if (
          registration.pattern.test(fullPath) &&
          registration.priority > bestPriority
        ) {
          bestMatch = registration;
          bestPriority = registration.priority;
          console.log(
            `[LoadFast] Found pattern match: ${registration.handler.name}`
          );
        }
      }
    }

    // If still no match, use UniversalHandler
    if (!bestMatch) {
      for (const registration of this.handlers.values()) {
        if (
          registration.handler.name === "UniversalHandler" &&
          registration.pattern.test(fullPath)
        ) {
          bestMatch = registration;
          console.log(`[LoadFast] Using UniversalHandler as fallback`);
          break;
        }
      }
    }

    return bestMatch;
  }

  private extractHostname(url: string): string {
    try {
      return new URL(url).hostname;
    } catch {
      return url;
    }
  }

  private extractPathname(url: string): string {
    try {
      return new URL(url).pathname;
    } catch {
      return "";
    }
  }
}
