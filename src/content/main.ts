import { EditorDetector, EditorType } from "../core/detection/editorDetector";
import { PlatformAnalyzer } from "../core/detection/platformAnalyzer";
import { ExpansionEngine } from "../core/expansion/engine";
import { BaseHandler } from "../core/handlers/baseHandler";
import { LexicalHandler } from "../core/handlers/lexicalHandler";
import { DraftHandler } from "../core/handlers/draftHandler";
import { ProseMirrorHandler } from "../core/handlers/prosemirrorHandler";
import { SlateHandler } from "../core/handlers/slateHandler";
import { TipTapHandler } from "../core/handlers/tiptapHandler";
import { QuillHandler } from "../core/handlers/quillHandler";
import { RedditHandler } from "../core/handlers/redditHandler";
import { MonitoringHandler } from "../core/handlers/monitoringHandler";
import { eventRelay } from "./eventRelay";
import { focusManager } from "../utils/focusManager";
import { UniversalHandler } from "../core/handlers/universalHandler";
import { GoogleDocsHandler } from "../core/handlers/googleDocsHandler";

// Add global type declarations at the top
declare global {
  interface Window {
    loadFastInitialized?: boolean;
    contentScriptInstance?: ContentScript;
  }
}

async function getSnippets(): Promise<any[]> {
  try {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage({ type: "GET_SNIPPETS" }, (response) => {
        if (chrome.runtime.lastError) {
          console.error("Error getting snippets:", chrome.runtime.lastError);
          resolve([]);
        } else {
          resolve(response.snippets || []);
        }
      });
    });
  } catch (error) {
    console.error("Error getting snippets:", error);
    return [];
  }
}

export class ContentScript {
  private static instance: ContentScript | null = null;
  private detector!: EditorDetector;
  private analyzer!: PlatformAnalyzer;
  private engine!: ExpansionEngine;
  private handlers!: Map<EditorType, BaseHandler>;
  private monitoringHandler!: MonitoringHandler;
  private enabled: boolean = true;
  private isReddit: boolean = false;
  private snippets: any[] = [];
  private lastDetectionTime: number = 0;
  private detectionThrottle: number = 1000;
  private initialized: boolean = false;
  private isGoogleDocs: boolean = false;

  constructor() {
    // Strong singleton check
    if (window.contentScriptInstance || ContentScript.instance) {
      console.log("[LoadFast] Returning existing ContentScript instance");
      return window.contentScriptInstance || ContentScript.instance;
    }

    // Prevent multiple initializations
    if (window.loadFastInitialized) {
      console.log("[LoadFast] Window already initialized");
      return this;
    }

    // Set initialization flags immediately
    window.loadFastInitialized = true;
    window.contentScriptInstance = this;
    ContentScript.instance = this;

    // Initialize properties
    this.detector = new EditorDetector();
    this.analyzer = new PlatformAnalyzer();
    this.engine = new ExpansionEngine();
    this.monitoringHandler = new MonitoringHandler();
    this.handlers = new Map();

    // Set site flags early
    this.isReddit = window.location.hostname.includes("reddit.com");
    this.isGoogleDocs = window.location.hostname.includes("docs.google.com");

    console.log("[LoadFast] Starting content script initialization", {
      url: window.location.href,
      hostname: window.location.hostname,
      isReddit: this.isReddit,
    });

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", () =>
        this.initializeWhenReady()
      );
    } else {
      this.initializeWhenReady();
    }
  }

  private initializeWhenReady(): void {
    if (this.initialized) return;

    try {
      // Wait for document.body to be available
      if (!document.body) {
        console.warn("[LoadFast] Document body not available, waiting...");
        setTimeout(() => this.initializeWhenReady(), 100);
        return;
      }

      this.initializeCore();
      this.initialized = true;
    } catch (error) {
      console.error("[LoadFast] Error during initialization:", {
        error,
        errorMessage: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined,
      });
    }
  }

  private initializeCore(): void {
    try {
      // Clear existing handlers and force cleanup
      this.handlers.clear();
      RedditHandler.destroyInstance();

      if (this.isReddit) {
        // Exit early if we're already initialized
        if (this.initialized) {
          console.log("[LoadFast] Already initialized for Reddit");
          return;
        }

        console.log("[LoadFast] Initializing Reddit-specific handler");
        const redditHandler = new RedditHandler();

        // Only proceed if handler is properly initialized
        if (redditHandler.isInitialized) {
          this.handlers.set(EditorType.Reddit, redditHandler);
          this.setupRedditSpecificHandling();

          // Block further initialization
          this.initialized = true;
          console.log("[LoadFast] Reddit handler initialized exclusively");
          return;
        }
      }

      // Only reach here if not Reddit or Reddit init failed
      if (!this.isReddit) {
        this.initializeDefaultHandlers();
      }
    } catch (error) {
      console.error("[LoadFast] Error in core initialization:", error);
    }
  }

  private initializeDefaultHandlers(): void {
    // Only initialize handlers if we're not on a special site
    if (!this.isReddit && !this.isGoogleDocs) {
      console.log("[LoadFast] Setting up default handlers");
      this.handlers.set(EditorType.Lexical, new LexicalHandler());
      this.handlers.set(EditorType.DraftJs, new DraftHandler());
      this.handlers.set(EditorType.ProseMirror, new ProseMirrorHandler());
      this.handlers.set(EditorType.Slate, new SlateHandler());
      this.handlers.set(EditorType.TipTap, new TipTapHandler());
      this.handlers.set(EditorType.Quill, new QuillHandler());

      // Use getInstance instead of direct instantiation
      const universalHandler = UniversalHandler.getInstance();
      if (universalHandler.isInitialized) {
        this.handlers.set(EditorType.Universal, universalHandler);
      }
    }
  }

  private setupRedditSpecificHandling(): void {
    if (!document.body) return;

    const observer = new MutationObserver(() => {
      if (!this.enabled) return;
      const redditHandler = this.handlers.get(
        EditorType.Reddit
      ) as RedditHandler;
      if (redditHandler) {
        this.findAndSetupRedditEditors(redditHandler);
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    // Initial check for editors
    const redditHandler = this.handlers.get(EditorType.Reddit) as RedditHandler;
    if (redditHandler) {
      this.findAndSetupRedditEditors(redditHandler);
    }
  }

  private findAndSetupRedditEditors(redditHandler: RedditHandler): void {
    if (!document.body) return;

    const editors = document.querySelectorAll(
      RedditHandler.SELECTORS.COMMENT_TEXTAREA.join(",")
    );

    editors.forEach((editor) => {
      if (
        editor instanceof HTMLElement &&
        !editor.dataset.loadfastInitialized
      ) {
        // Only use Reddit handler, no fallback to Universal
        const handler = this.handlers.get(EditorType.Reddit);
        if (handler) {
          this.setupEditorEvents(editor, handler);
          editor.dataset.loadfastInitialized = "true";
        }
      }
    });
  }

  private async handleRedditSnippetTrigger(
    element: HTMLElement,
    trigger: string
  ): Promise<void> {
    try {
      console.log("[ContentScript] Handling Reddit snippet trigger:", trigger);

      const snippets = await getSnippets();
      console.log("[ContentScript] Available snippets:", snippets);

      const matchingSnippet = snippets.find((s) => s.trigger === trigger);
      if (matchingSnippet) {
        console.log("[ContentScript] Found matching snippet:", matchingSnippet);

        const handler = this.handlers.get(EditorType.Reddit) as RedditHandler;
        if (!handler) {
          console.error("[ContentScript] Reddit handler not found");
          return;
        }

        const result = await handler.insertText(
          element,
          matchingSnippet.content
        );
        console.log("[ContentScript] Snippet insertion result:", result);
      }
    } catch (error) {
      console.error(
        "[ContentScript] Error handling Reddit snippet trigger:",
        error
      );
    }
  }

  private async expandSnippet(
    element: HTMLElement,
    snippet: string
  ): Promise<void> {
    if (!this.enabled || !this.initialized) return;

    try {
      const handler = this.isReddit
        ? this.handlers.get(EditorType.Reddit)
        : this.handlers.get(this.detector.detect(element).type);

      if (!handler) {
        console.error("[LoadFast] No valid handler found");
        return;
      }

      console.log("[LoadFast] Using handler:", handler.constructor.name);
      await this.engine.expand(element, snippet, handler);
    } catch (error) {
      console.error("[LoadFast] Expansion error:", error);
    }
  }

  private updateSettings(settings: any): void {
    console.log("[ContentScript] Updating engine settings:", settings);
    this.engine.setOption("preserveFormatting", settings.preserveFormatting);
    this.engine.setOption("preserveLineBreaks", settings.preserveLineBreaks);
    this.engine.setOption("sanitize", settings.sanitize);
  }

  private getEditorInfo() {
    console.log("[ContentScript] Getting editor info");
    const activeElement = focusManager.getActiveElement();
    console.log("[ContentScript] Active element:", activeElement);
    if (!activeElement) return null;

    const editorInfo = this.detector.detect(activeElement);
    const capabilities = this.analyzer.getCapabilities();
    console.log("[ContentScript] Editor info:", { editorInfo, capabilities });

    return {
      editor: editorInfo,
      platform: capabilities,
      state: this.monitoringHandler.getState(),
      metrics: this.monitoringHandler.getMetrics(),
    };
  }

  cleanup(): void {
    this.handlers.forEach((handler) => {
      if ("destroy" in handler) {
        (handler as any).destroy();
      }
    });
    this.handlers.clear();
    this.initialized = false;
    window.loadFastInitialized = false;
    window.contentScriptInstance = undefined;
    ContentScript.instance = null;
  }
}

// Single instance creation
console.log("[LoadFast] Starting content script initialization");
const contentScript = window.contentScriptInstance || new ContentScript();
console.log(
  "[LoadFast] Content script initialized with handler types:",
  Array.from(contentScript.handlers?.keys() || [])
);
