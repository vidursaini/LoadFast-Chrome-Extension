import { BaseHandler } from "./baseHandler";
import { RedditHandler } from "./redditHandler";
import { GoogleDocsHandler } from "./googleDocsHandler";
import { UniversalHandler } from "./universalHandler";
import { DraftHandler } from "./draftHandler";
import { LexicalHandler } from "./lexicalHandler";
import { ProseMirrorHandler } from "./prosemirrorHandler";
import { QuillHandler } from "./quillHandler";
import { SlateHandler } from "./slateHandler";
import { TipTapHandler } from "./tiptapHandler";
import { MonitoringHandler } from "./monitoringHandler";
import { EditorCapabilities } from "../types/editorCapabilities";

interface HandlerRegistration {
  handler: new (capabilities: Partial<EditorCapabilities>) => BaseHandler;
  priority: number;
  pattern: RegExp;
}

export class HandlerManager {
  private static instance: HandlerManager;
  private handlers: Map<string, HandlerRegistration>;
  private universalHandler!: typeof UniversalHandler;

  private constructor() {
    this.handlers = new Map();
    this.initializeHandlers();
  }

  private initializeHandlers(): void {
    // Register site-specific handlers with priorities
    this.registerHandler("reddit.com", RedditHandler, 3);
    this.registerHandler("docs.google.com", GoogleDocsHandler, 3);
    this.registerHandler("facebook.com", LexicalHandler, 3);

    // Register editor-specific handlers with lower priority
    this.registerHandler("*", DraftHandler, 1);
    this.registerHandler("*", LexicalHandler, 1);
    this.registerHandler("*", ProseMirrorHandler, 1);
    this.registerHandler("*", QuillHandler, 1);
    this.registerHandler("*", SlateHandler, 1);
    this.registerHandler("*", TipTapHandler, 1);

    // Register monitoring handler
    this.registerHandler("*", MonitoringHandler, 0.5);

    // Register universal handler last
    this.registerUniversalHandler(UniversalHandler);

    console.log("[LoadFast] Initialized HandlerManager with all handlers");
  }

  public static getInstance(): HandlerManager {
    if (!HandlerManager.instance) {
      HandlerManager.instance = new HandlerManager();
    }
    return HandlerManager.instance;
  }

  private createHandlerKey(urlPattern: string, handlerName: string): string {
    return `${urlPattern}:${handlerName}`;
  }

  public registerHandler(
    urlPattern: string,
    handler: new (capabilities: Partial<EditorCapabilities>) => BaseHandler,
    priority: number = 1
  ): void {
    const handlerName = (handler as any).handlerName || handler.name;
    const key = this.createHandlerKey(urlPattern, handlerName);

    this.handlers.set(key, {
      handler,
      priority,
      pattern: this.createPattern(urlPattern),
    });

    console.log(
      `[LoadFast] Registered ${handlerName} for ${urlPattern} with priority ${priority}`
    );
  }

  public registerUniversalHandler(handler: typeof UniversalHandler): void {
    this.universalHandler = handler;
    console.log("[LoadFast] Registered universal handler");
  }

  private createPattern(pattern: string): RegExp {
    // Add optional www. prefix and escape dots
    const escapedPattern = pattern.replace(/\./g, "\\.").replace(/\*/g, ".*");
    return new RegExp(`^(?:www\\.)?${escapedPattern}$`, "i");
  }

  public getHandler(url: string): BaseHandler {
    const hostname = this.extractHostname(url);
    console.log("[LoadFast] Getting handler for:", hostname);

    // Check if we're on reddit.com
    if (hostname.includes("reddit.com")) {
      try {
        console.log("[LoadFast] Initializing RedditHandler");
        const handler = RedditHandler.getInstance();

        // Ensure the handler is properly initialized
        if (!handler.isInitialized) {
          console.warn(
            "[LoadFast] RedditHandler not initialized, initializing now..."
          );
          // Add any necessary initialization logic here
          handler.initialize(); // Make sure this method exists in RedditHandler
        }

        // Verify the handler is working
        console.log("[LoadFast] RedditHandler status:", {
          initialized: handler.isInitialized,
          hasKeyboardListener: !!handler.handleKeyDown,
          triggerBuffer: handler.triggerBuffer,
        });

        return handler;
      } catch (error) {
        console.error("[LoadFast] Failed to initialize RedditHandler:", error);
        // Fall through to UniversalHandler
      }
    }

    // Check if we're on Google Docs
    if (hostname.includes("docs.google.com")) {
      try {
        console.log("[LoadFast] Initializing GoogleDocsHandler");
        return GoogleDocsHandler.getInstance();
      } catch (error) {
        console.error(
          "[LoadFast] Failed to initialize GoogleDocsHandler:",
          error
        );
        // Fall through to UniversalHandler
      }
    }

    // Check if we're on Facebook
    if (hostname.includes("facebook.com")) {
      try {
        console.log("[LoadFast] Initializing LexicalHandler for Facebook");
        const handler = LexicalHandler.getInstance();
        handler.initialize();
        return handler;
      } catch (error) {
        console.error("[LoadFast] Failed to initialize LexicalHandler:", error);
        // Fall through to UniversalHandler
      }
    }

    // For all other sites, use UniversalHandler
    console.log(
      "[LoadFast] Initializing UniversalHandler for non-special site"
    );
    const handler = UniversalHandler.getInstance();
    handler.initialize();
    return handler;
  }

  private extractHostname(url: string): string {
    try {
      return new URL(url).hostname.toLowerCase();
    } catch {
      return url.toLowerCase();
    }
  }

  private findBestMatchingHandler(url: string): typeof BaseHandler {
    const hostname = this.extractHostname(url);
    console.log("[LoadFast] Finding handler for hostname:", hostname);

    let bestMatch: HandlerRegistration | null = null;
    let bestPriority = -1;

    // Check all handlers
    for (const [key, registration] of this.handlers.entries()) {
      // Debug log to help track matching process
      console.log("[LoadFast] Checking handler:", {
        key,
        pattern: registration.pattern,
        priority: registration.priority,
        matches: registration.pattern.test(hostname),
      });

      if (
        registration.pattern.test(hostname) &&
        registration.priority > bestPriority
      ) {
        bestMatch = registration;
        bestPriority = registration.priority;
        console.log("[LoadFast] Found better match:", {
          handler: registration.handler.name,
          priority: registration.priority,
        });
      }
    }

    if (!bestMatch) {
      console.log(
        "[LoadFast] No specific handler found, using UniversalHandler"
      );
      return this.universalHandler;
    }

    console.log("[LoadFast] Selected handler:", {
      name: bestMatch.handler.name,
      priority: bestMatch.priority,
    });
    return bestMatch.handler;
  }

  public debugHandlers(): void {
    console.log("[LoadFast] Registered Handlers:");
    this.handlers.forEach((registration, key) => {
      console.log({
        key,
        handler: registration.handler.name,
        pattern: registration.pattern.toString(),
        priority: registration.priority,
      });
    });
  }
}
