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
import { RichTextFormatter } from "../formatting/types/RichTextFormatter";
import { FormatType, InsertOptions } from "../formatting/types/FormattingTypes";

interface HandlerRegistration {
  handler: typeof BaseHandler;
  priority: number;
  pattern: RegExp;
  supportedFormats?: FormatType[];
  getInstance?: () => BaseHandler;
}

export class HandlerManager {
  private static instance: HandlerManager;
  private handlers: Map<string, HandlerRegistration>;
  private formatter: RichTextFormatter;

  private constructor() {
    this.handlers = new Map();
    this.formatter = new RichTextFormatter();
    this.initializeHandlers();
  }

  private initializeHandlers(): void {
    // Register site-specific handlers with priorities and supported formats
    this.registerHandler(
      "facebook.com",
      LexicalHandler,
      5,
      ["lexical", "html"],
      LexicalHandler.getInstance
    );
    this.registerHandler(
      "messenger.com",
      LexicalHandler,
      5,
      ["lexical", "html"],
      LexicalHandler.getInstance
    );
    this.registerHandler("reddit.com", RedditHandler, 3, ["markdown", "html"]);
    this.registerHandler(
      "docs.google.com",
      GoogleDocsHandler,
      3,
      ["html", "plainText"],
      GoogleDocsHandler.getInstance
    );

    // Register editor-specific handlers with lower priority
    this.registerHandler("*", DraftHandler, 1, ["html", "plainText"]);
    this.registerHandler("*", ProseMirrorHandler, 1, ["html", "markdown"]);
    this.registerHandler("*", QuillHandler, 1, ["html"]);
    this.registerHandler("*", SlateHandler, 1, ["html"]);
    this.registerHandler("*", TipTapHandler, 1, ["html", "markdown"]);

    // Register monitoring handler
    this.registerHandler("*", MonitoringHandler, 0.5);

    // Register universal handler with lowest priority
    this.registerHandler("*", UniversalHandler, 0.1);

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
    handler: typeof BaseHandler,
    priority: number = 1,
    supportedFormats: FormatType[] = ["plainText"],
    getInstance?: () => BaseHandler
  ): void {
    const handlerName = handler.name;
    const key = this.createHandlerKey(urlPattern, handlerName);

    this.handlers.set(key, {
      handler,
      priority,
      pattern: this.createPattern(urlPattern),
      supportedFormats,
      getInstance,
    });

    console.log(
      `[LoadFast] Registered ${handlerName} for ${urlPattern} with priority ${priority} and formats ${supportedFormats.join(
        ", "
      )}`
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

    // For Google Docs, always use GoogleDocsHandler
    if (hostname === "docs.google.com") {
      console.log("[LoadFast] Initializing GoogleDocsHandler");
      const handler = GoogleDocsHandler.getInstance();
      const initialized = handler.initialize();
      if (initialized) {
        console.log("[LoadFast] Successfully initialized GoogleDocsHandler");
        return handler;
      }
      console.warn("[LoadFast] GoogleDocsHandler initialization failed");
    }

    // For Facebook domains, keep existing Facebook/Messenger logic
    if (
      hostname.includes("facebook.com") ||
      hostname.includes("messenger.com")
    ) {
      try {
        console.log(
          "[LoadFast] Attempting to initialize LexicalHandler for Facebook"
        );
        const handler = LexicalHandler.getInstance();
        const initialized = handler.initialize();

        if (initialized) {
          console.log("[LoadFast] Successfully initialized LexicalHandler");
          return handler;
        }
        console.warn("[LoadFast] LexicalHandler initialization failed");
      } catch (error) {
        console.error("[LoadFast] Failed to initialize LexicalHandler:", error);
      }
    }

    // Find best matching handler
    const BestHandler = this.findBestMatchingHandler(url);
    console.log(`[LoadFast] Selected handler: ${BestHandler.name}`);

    try {
      // Create handler instance with proper type checking
      let handler: BaseHandler;

      if (BestHandler === UniversalHandler) {
        handler = UniversalHandler.getInstance();
      } else {
        // Verify the handler has a proper constructor and initialize method
        if (typeof BestHandler.prototype.initialize !== "function") {
          console.warn(
            `[LoadFast] Handler ${BestHandler.name} missing initialize method, falling back to UniversalHandler`
          );
          return UniversalHandler.getInstance();
        }
        handler = new BestHandler();
      }

      // Initialize handler
      const initialized = handler.initialize();

      // If initialization successful or it's UniversalHandler, return it
      if (initialized) {
        console.log(`[LoadFast] Successfully initialized ${BestHandler.name}`);
        return handler;
      }

      // Only fall back if initialization explicitly failed
      if (!initialized && BestHandler !== UniversalHandler) {
        console.log(
          `[LoadFast] ${BestHandler.name} failed to initialize, falling back to UniversalHandler`
        );
        return UniversalHandler.getInstance();
      }

      return handler;
    } catch (error) {
      console.error(
        `[LoadFast] Error initializing ${BestHandler.name}:`,
        error
      );
      return UniversalHandler.getInstance();
    }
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
    let bestMatch: HandlerRegistration | null = null;
    let bestPriority = -1;

    // Special case for Google Docs
    if (hostname === "docs.google.com") {
      console.log("[LoadFast] Google Docs detected, using GoogleDocsHandler");
      return GoogleDocsHandler;
    }

    for (const [key, registration] of this.handlers.entries()) {
      if (
        registration.pattern.test(hostname) &&
        registration.priority > bestPriority
      ) {
        bestMatch = registration;
        bestPriority = registration.priority;
      }
    }

    return bestMatch?.handler || UniversalHandler;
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

  public async insertFormattedText(
    url: string,
    element: HTMLElement,
    text: string,
    options: InsertOptions = { format: "plainText" }
  ): Promise<boolean> {
    try {
      const registration = this.findBestMatchingHandlerRegistration(url);
      if (!registration) {
        console.error("[LoadFast] No handler found for URL:", url);
        return false;
      }

      // Get handler instance
      let handler: BaseHandler;
      if (registration.getInstance) {
        handler = registration.getInstance();
      } else {
        handler = new (registration.handler as new (
          capabilities: Partial<EditorCapabilities>
        ) => BaseHandler)({});
      }

      // Determine the best format to use
      const supportedFormats = registration.supportedFormats || ["plainText"];
      let targetFormat = options.format;

      // If the target format isn't supported, try to convert
      if (!supportedFormats.includes(targetFormat)) {
        if (supportedFormats.includes("html") && targetFormat === "plainText") {
          targetFormat = "html";
          // Convert plain text to HTML with preserved formatting
          text = text
            .split("\n")
            .map((line) => `<p>${line}</p>`)
            .join("");
        } else if (supportedFormats.includes("html")) {
          targetFormat = "html";
        } else {
          targetFormat = supportedFormats[0];
        }
      }

      // Format the content using RichTextFormatter
      const formattedContent = await this.formatter.format(text, {
        targetFormat,
        preserveFormatting: true,
        ...options,
      });

      // Insert the formatted content
      const result = await handler.insertText(
        element,
        formattedContent.content,
        {
          ...options,
          format: formattedContent.format,
        }
      );

      return result.success;
    } catch (error) {
      console.error("[LoadFast] Error in insertFormattedText:", error);
      return false;
    }
  }

  private findBestMatchingHandlerRegistration(
    url: string
  ): HandlerRegistration | null {
    const hostname = this.extractHostname(url);
    let bestMatch: HandlerRegistration | null = null;
    let bestPriority = -1;

    for (const [key, registration] of this.handlers.entries()) {
      if (
        registration.pattern.test(hostname) &&
        registration.priority > bestPriority
      ) {
        bestMatch = registration;
        bestPriority = registration.priority;
      }
    }

    return bestMatch;
  }
}
