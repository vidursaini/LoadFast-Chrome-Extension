import { BaseHandler } from "./baseHandler";
import { RedditHandler } from "./redditHandler";
import { GoogleDocsHandler } from "./googleDocsHandler";
import { UniversalHandler } from "./universalHandler";
import { ChatGPTHandler } from "./chatGPTHandler";
import { ClaudeHandler } from "./claudeHandler";
import { DraftHandler } from "./draftHandler";
import { LexicalHandler } from "./lexicalHandler";
import { ProseMirrorHandler } from "./prosemirrorHandler";
import { QuillHandler } from "./quillHandler";
import { SlateHandler } from "./slateHandler";
import { TipTapHandler } from "./tiptapHandler";
import { MonitoringHandler } from "./monitoringHandler";
import { EditorCapabilities } from "../types/editorCapabilities";

// this is for test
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
    this.registerHandler("chat.openai.com", ChatGPTHandler, 2);
    this.registerHandler("claude.ai", ClaudeHandler, 2);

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

  public registerHandler(
    urlPattern: string,
    handler: new (capabilities: Partial<EditorCapabilities>) => BaseHandler,
    priority: number = 1
  ): void {
    this.handlers.set(handler.name, {
      handler,
      priority,
      pattern: this.createPattern(urlPattern),
    });
    console.log(
      `[LoadFast] Registered ${handler.name} for ${urlPattern} with priority ${priority}`
    );
  }

  public registerUniversalHandler(handler: typeof UniversalHandler): void {
    this.universalHandler = handler;
    console.log("[LoadFast] Registered universal handler");
  }

  private createPattern(pattern: string): RegExp {
    return new RegExp(
      `^${pattern.replace(/\./g, "\\.").replace(/\*/g, ".*")}$`,
      "i"
    );
  }

  public getHandler(url: string): BaseHandler {
    const HandlerClass = this.findBestMatchingHandler(url);
    const hostname = this.extractHostname(url);

    console.log("[LoadFast] Getting handler for:", hostname); // Debug log

    // Special handling for Google Docs
    if (hostname.includes("docs.google.com")) {
      console.log("[LoadFast] Initializing Google Docs handler");
      return GoogleDocsHandler.getInstance();
    }

    // For UniversalHandler
    if (HandlerClass === this.universalHandler) {
      console.log("[LoadFast] Initializing UniversalHandler");
      const handler = UniversalHandler.getInstance();
      handler.initialize(); // Make sure we call initialize
      return handler;
    }

    // For other handlers
    return new HandlerClass({
      supportsClipboard: true,
      supportsDirectInsertion: true,
      supportsKeyboardEvents: true,
      supportsComposition: true,
      requiresFocus: true,
      requiresDelay: HandlerClass.name === "GoogleDocsHandler",
    });
  }

  private extractHostname(url: string): string {
    try {
      return new URL(url).hostname;
    } catch {
      return url.toLowerCase();
    }
  }

  private findBestMatchingHandler(url: string): typeof BaseHandler {
    const hostname = this.extractHostname(url);
    console.log("[LoadFast] Finding handler for hostname:", hostname);

    let bestMatch: HandlerRegistration | null = null;
    let bestPriority = -1;

    // First check for exact domain matches
    for (const registration of this.handlers.values()) {
      if (
        registration.pattern.test(hostname) &&
        registration.priority > bestPriority &&
        !registration.pattern.toString().includes(".*")
      ) {
        // Don't match wildcard patterns first
        bestMatch = registration;
        bestPriority = registration.priority;
      }
    }

    // If no exact match, then use UniversalHandler
    if (!bestMatch) {
      console.log(
        "[LoadFast] No specific handler found, using UniversalHandler"
      );
      return this.universalHandler;
    }

    console.log("[LoadFast] Selected handler:", bestMatch.handler.name);
    return bestMatch.handler;
  }
}
