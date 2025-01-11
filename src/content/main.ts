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

// Keep connection to background script alive
const port = chrome.runtime.connect({ name: "content-script" });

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
  private detectionThrottle: number = 1000; // 1 second
  private initialized: boolean = false;

  constructor() {
    if (ContentScript.instance) {
      console.log("[LoadFast] Content script already initialized");
      return ContentScript.instance;
    }

    // Initialize properties to avoid undefined
    this.detector = new EditorDetector();
    this.analyzer = new PlatformAnalyzer();
    this.engine = new ExpansionEngine();
    this.monitoringHandler = new MonitoringHandler();
    this.handlers = new Map();

    console.log("[LoadFast] Starting content script initialization", {
      url: window.location.href,
      hostname: window.location.hostname,
      userAgent: window.navigator.userAgent,
    });

    // Ensure document is ready before proceeding
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", () =>
        this.initializeWhenReady()
      );
    } else {
      this.initializeWhenReady();
    }

    ContentScript.instance = this;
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
      // Initialize handlers first
      this.initializeHandlers();
      console.log("[LoadFast] Handlers initialized");

      // Set up listeners
      this.setupMessageListeners();
      console.log("[LoadFast] Message listeners setup complete");

      this.setupContextMenu();
      console.log("[LoadFast] Context menu setup complete");

      // Load snippets
      this.loadSnippets().catch((error) => {
        console.error("[LoadFast] Error loading snippets:", error);
      });
      console.log("[LoadFast] Snippets loading initiated");

      // Initialize editor detection last
      if (this.isReddit) {
        this.setupRedditSpecificHandling();
      } else {
        this.setupEditorDetection();
      }
      console.log("[LoadFast] Editor detection setup complete");

      console.log("[LoadFast] Content script initialization complete");
    } catch (error) {
      console.error("[LoadFast] Error in core initialization:", {
        error,
        errorMessage: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined,
      });
      throw error;
    }
  }

  private initializeHandlers(): void {
    try {
      console.log("[LoadFast] Initializing handlers");
      this.handlers.clear(); // Clear any existing handlers
      this.handlers.set(EditorType.Lexical, new LexicalHandler());
      this.handlers.set(EditorType.DraftJs, new DraftHandler());
      this.handlers.set(EditorType.ProseMirror, new ProseMirrorHandler());
      this.handlers.set(EditorType.Slate, new SlateHandler());
      this.handlers.set(EditorType.TipTap, new TipTapHandler());
      this.handlers.set(EditorType.Quill, new QuillHandler());
      this.handlers.set(EditorType.Reddit, new RedditHandler());
      this.handlers.set(EditorType.Universal, new UniversalHandler());
      console.log(
        "[LoadFast] Handlers initialized:",
        Array.from(this.handlers.keys())
      );
    } catch (error) {
      console.error("[LoadFast] Error initializing handlers:", error);
      throw error;
    }
  }

  private setupEditorDetection(): void {
    // Skip for Google Docs
    if (window.location.hostname.includes("docs.google.com")) {
      console.log("[LoadFast] Skipping editor detection for Google Docs");
      return;
    }

    if (!document.body) {
      console.warn(
        "[LoadFast] Document body not available for editor detection"
      );
      return;
    }

    console.log("[LoadFast] Starting editor detection setup");

    try {
      // Initial detection
      this.findAndSetupRedditEditors();

      // Set up mutation observer for dynamic content
      const observer = new MutationObserver((mutations) => {
        if (!this.enabled) return;

        const now = Date.now();
        if (now - this.lastDetectionTime >= this.detectionThrottle) {
          console.log("[LoadFast] DOM mutation detected:", {
            mutationCount: mutations.length,
            types: mutations.map((m) => m.type),
          });
          this.findAndSetupRedditEditors();
          this.lastDetectionTime = now;
        }
      });

      observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["contenteditable", "role"],
      });

      // Periodic check for editors (less frequent)
      const intervalId = setInterval(() => {
        if (!this.enabled) {
          clearInterval(intervalId);
          return;
        }

        if (document.body) {
          const now = Date.now();
          if (now - this.lastDetectionTime >= this.detectionThrottle) {
            this.findAndSetupRedditEditors();
            this.lastDetectionTime = now;
          }
        }
      }, 5000);

      // Cleanup on page unload
      window.addEventListener("unload", () => {
        observer.disconnect();
        clearInterval(intervalId);
      });
    } catch (error) {
      console.error("[LoadFast] Error setting up editor detection:", {
        error,
        errorMessage: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined,
      });
    }
  }

  private setupEditorEvents(editor: HTMLElement, handler: BaseHandler): void {
    // Skip for Google Docs
    if (window.location.hostname.includes("docs.google.com")) {
      console.log("[LoadFast] Skipping editor events setup for Google Docs");
      return;
    }

    if (editor.dataset.loadfastInitialized) {
      return;
    }

    console.log("[LoadFast] Setting up editor events for:", {
      editor: {
        tagName: editor.tagName,
        id: editor.id,
        className: editor.className,
      },
      handler: handler.constructor.name,
    });

    // Track input for trigger detection
    let inputBuffer = "";
    let lastInputTime = 0;
    const inputTimeout = 2000; // Clear buffer after 2 seconds of inactivity
    const triggerChars = ["/", "!", "@", ".", ","];

    const handleInput = (event: Event) => {
      const now = Date.now();

      // Clear buffer if too much time has passed
      if (now - lastInputTime > inputTimeout) {
        inputBuffer = "";
      }
      lastInputTime = now;

      if (event instanceof InputEvent && event.data) {
        console.log("[LoadFast] Processing input:", {
          data: event.data,
          inputType: event.inputType,
          isComposing: event.isComposing,
        });

        inputBuffer += event.data;

        // Keep buffer size reasonable
        if (inputBuffer.length > 50) {
          inputBuffer = inputBuffer.slice(-50);
        }

        console.log("[LoadFast] Current input buffer:", {
          buffer: inputBuffer,
          length: inputBuffer.length,
          lastChar: inputBuffer[inputBuffer.length - 1],
        });

        // Check for triggers
        for (const trigger of triggerChars) {
          if (inputBuffer.endsWith(trigger)) {
            console.log("[LoadFast] Trigger detected:", {
              trigger,
              buffer: inputBuffer,
            });
            this.handleTrigger(editor, handler, trigger);
            inputBuffer = ""; // Clear buffer after trigger
            break;
          }
        }
      }
    };

    // Set up event listeners
    const events = ["input", "compositionend"];
    events.forEach((eventType) => {
      editor.addEventListener(eventType, handleInput, true);
    });

    editor.dataset.loadfastInitialized = "true";
  }

  private async handleTrigger(
    editor: HTMLElement,
    handler: BaseHandler,
    trigger: string
  ): Promise<void> {
    try {
      console.log("[LoadFast] Handling trigger:", {
        trigger,
        editor: editor,
      });

      const result = await chrome.storage.sync.get(["snippets"]);
      const snippets = result.snippets || {};

      // Check if this trigger exists in snippets
      if (snippets[trigger]) {
        console.log("[LoadFast] Found matching snippet for trigger:", trigger);

        const universalHandler = new UniversalHandler();
        const insertResult = await universalHandler.insertText(
          editor,
          snippets[trigger],
          trigger.length
        );

        console.log("[LoadFast] Snippet insertion result:", insertResult);
      }
    } catch (error) {
      console.error("[LoadFast] Error handling trigger:", error);
    }
  }

  private async loadSnippets(): Promise<any[]> {
    try {
      const snippets = await getSnippets();
      this.snippets = snippets;
      console.log("[LoadFast] Loaded snippets:", snippets);
      return snippets;
    } catch (error) {
      console.error("[LoadFast] Error loading snippets:", error);
      return [];
    }
  }

  private setupMessageListeners(): void {
    console.log("[LoadFast] Setting up message listeners");

    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      console.log("[LoadFast] Message received:", {
        type: message.type,
        sender: sender.id,
      });

      if (message.type === "TOGGLE_EXTENSION") {
        this.enabled = message.enabled;
        console.log("[LoadFast] Extension state toggled:", {
          enabled: this.enabled,
        });
      }

      // Always send a response
      sendResponse({ received: true });
    });
  }

  private setupContextMenu(): void {
    console.log("[ContentScript] Setting up context menu handler");
    document.addEventListener("contextmenu", (event) => {
      console.log("[ContentScript] Context menu event triggered");
      if (!this.enabled) {
        console.log(
          "[ContentScript] Extension disabled, ignoring context menu"
        );
        return;
      }

      const target = event.target as HTMLElement;
      console.log("[ContentScript] Context menu target:", target);
      const editorInfo = this.detector.detect(target);
      console.log("[ContentScript] Detected editor info:", editorInfo);

      if (editorInfo.type !== EditorType.Unknown) {
        console.log("[ContentScript] Sending show context menu message");
        chrome.runtime.sendMessage({
          type: "SHOW_CONTEXT_MENU",
          data: {
            editorType: editorInfo.type,
            editorInfo: {
              framework: editorInfo.framework,
              features: editorInfo.features,
            },
          },
        });
      }
    });
  }

  private setupRedditSpecificHandling(): void {
    if (!this.isReddit) return;

    console.log("[LoadFast] Setting up Reddit-specific handling");

    try {
      // Initial setup
      this.findAndSetupRedditEditors();

      // Monitor for Reddit's dynamic editor loading
      const observer = new MutationObserver((mutations) => {
        if (!this.enabled) return;

        mutations.forEach((mutation) => {
          if (mutation.type === "childList") {
            this.findAndSetupRedditEditors();
          }
        });
      });

      observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["contenteditable", "role"],
      });

      // Periodic check
      const intervalId = setInterval(() => {
        if (!this.enabled) {
          clearInterval(intervalId);
          return;
        }
        this.findAndSetupRedditEditors();
      }, 1000);

      // Cleanup
      window.addEventListener("unload", () => {
        observer.disconnect();
        clearInterval(intervalId);
      });
    } catch (error) {
      console.error("[LoadFast] Error in Reddit-specific handling:", {
        error,
        errorMessage: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined,
      });
    }
  }

  private findAndSetupRedditEditors(): void {
    if (!document.body) {
      console.warn("[LoadFast] Document body not available for editor search");
      return;
    }

    console.log("[LoadFast] Starting editor search");

    const selectors = [
      '[role="textbox"]',
      '[contenteditable="true"]',
      "textarea",
      ".RichTextJSON-root",
      ".public-DraftEditor-content",
      ".ProseMirror",
      ".usertext-edit textarea",
      ".commentarea textarea",
    ];

    console.log("[LoadFast] Searching with selectors:", selectors);

    const editors = document.querySelectorAll(selectors.join(","));
    console.log("[LoadFast] Found potential editors:", {
      count: editors.length,
      elements: Array.from(editors).map((el) => ({
        tagName: el.tagName,
        id: (el as HTMLElement).id,
        className: el.className,
        isContentEditable:
          el instanceof HTMLElement ? el.isContentEditable : false,
      })),
    });

    editors.forEach((editor) => {
      if (
        editor instanceof HTMLElement &&
        !editor.dataset.loadfastInitialized
      ) {
        console.log("[LoadFast] Processing editor:", {
          tagName: editor.tagName,
          id: editor.id,
          className: editor.className,
        });

        const editorInfo = this.detector.detect(editor);
        console.log("[LoadFast] Editor type detected:", {
          type: editorInfo.type,
          features: editorInfo.features,
        });

        const handler =
          this.handlers.get(editorInfo.type) ||
          this.handlers.get(EditorType.Universal);

        if (handler) {
          console.log("[LoadFast] Setting up handler for editor");
          this.setupEditorEvents(editor, handler);
          editor.dataset.loadfastInitialized = "true";
          console.log("[LoadFast] Editor setup complete");
        } else {
          console.warn(
            "[LoadFast] No suitable handler found for editor type:",
            editorInfo.type
          );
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
    console.log("[ContentScript] Attempting to expand snippet", {
      element,
      snippet,
    });
    if (!this.enabled) {
      console.log("[ContentScript] Extension disabled, not expanding snippet");
      return;
    }

    const editorInfo = this.detector.detect(element);
    console.log("[ContentScript] Detected editor for expansion:", editorInfo);
    const handler =
      this.handlers.get(editorInfo.type) || this.monitoringHandler;
    console.log("[ContentScript] Using handler:", handler.constructor.name);

    try {
      const result = await this.engine.expand(element, snippet, handler);
      console.log("[ContentScript] Expansion result:", result);

      if (result.success) {
        eventRelay.notifyExpansionComplete(result);
      } else {
        console.error("[ContentScript] Expansion failed:", result.error);
        eventRelay.notifyExpansionError(result.error!);
      }

      // Update monitoring state
      const state = this.monitoringHandler.getState();
      const metrics = this.monitoringHandler.getMetrics();
      console.log("[ContentScript] Monitoring update:", { state, metrics });
      eventRelay.notifyMonitoringUpdate(state, metrics);
    } catch (error) {
      console.error("[ContentScript] Error during expansion:", error);
      eventRelay.notifyExpansionError(
        error instanceof Error ? error : new Error("Unknown error")
      );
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
    console.log("[ContentScript] Cleaning up content script");
    this.handlers.forEach((handler) => handler.cleanup());
    this.monitoringHandler.cleanup();
    this.engine.cleanup();
    eventRelay.cleanup();
    focusManager.cleanup();
  }
}

// Initialize content script
console.log("[ContentScript] Starting content script initialization");
const contentScript = new ContentScript();
console.log("[ContentScript] Content script ready");
