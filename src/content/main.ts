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
  private detector: EditorDetector;
  private analyzer: PlatformAnalyzer;
  private engine: ExpansionEngine;
  private handlers: Map<EditorType, BaseHandler>;
  private monitoringHandler: MonitoringHandler;
  private enabled: boolean = true;
  private isReddit: boolean = false;
  private snippets: any[] = [];

  constructor() {
    console.log("[ContentScript] Initializing content script");
    this.detector = new EditorDetector();
    this.analyzer = new PlatformAnalyzer();
    this.engine = new ExpansionEngine();
    this.monitoringHandler = new MonitoringHandler();
    this.handlers = new Map();
    this.isReddit = window.location.hostname.includes("reddit.com");

    this.initializeHandlers();
    this.setupMessageListeners();
    this.setupContextMenu();
    this.setupRedditSpecificHandling();
    this.loadSnippets();
    console.log("[ContentScript] Content script initialized");
  }

  private async loadSnippets(): Promise<void> {
    try {
      this.snippets = await getSnippets();
      console.log("[ContentScript] Loaded snippets:", this.snippets);
    } catch (error) {
      console.error("[ContentScript] Error loading snippets:", error);
    }
  }

  private initializeHandlers(): void {
    console.log("[ContentScript] Initializing handlers");
    this.handlers.set(EditorType.Lexical, new LexicalHandler());
    this.handlers.set(EditorType.DraftJs, new DraftHandler());
    this.handlers.set(EditorType.ProseMirror, new ProseMirrorHandler());
    this.handlers.set(EditorType.Slate, new SlateHandler());
    this.handlers.set(EditorType.TipTap, new TipTapHandler());
    this.handlers.set(EditorType.Quill, new QuillHandler());
    this.handlers.set(EditorType.Reddit, new RedditHandler());
    console.log(
      "[ContentScript] Handlers initialized:",
      Array.from(this.handlers.keys())
    );
  }

  private setupMessageListeners(): void {
    console.log("[ContentScript] Setting up message listeners");
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      console.log("[ContentScript] Received message:", message);
      switch (message.type) {
        case "TOGGLE_EXTENSION":
          this.enabled = message.enabled;
          console.log("[ContentScript] Extension toggled:", this.enabled);
          sendResponse({ success: true });
          break;

        case "UPDATE_SETTINGS":
          console.log("[ContentScript] Updating settings:", message.settings);
          this.updateSettings(message.settings);
          sendResponse({ success: true });
          break;

        case "GET_EDITOR_INFO":
          const info = this.getEditorInfo();
          console.log("[ContentScript] Getting editor info:", info);
          sendResponse({ success: true, info });
          break;

        default:
          console.log("[ContentScript] Unknown message type:", message.type);
          sendResponse({ success: false, error: "Unknown message type" });
      }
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

    console.log("[ContentScript] Setting up Reddit-specific handling");

    // Immediately try to find and setup any existing Reddit editors
    this.findAndSetupRedditEditors();

    // Monitor for Reddit's dynamic editor loading
    const observer = new MutationObserver((mutations) => {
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

    // Also periodically check for editors that might have been missed
    setInterval(() => this.findAndSetupRedditEditors(), 1000);
  }

  private findAndSetupRedditEditors(): void {
    console.log("[ContentScript] Searching for Reddit editors...");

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

    const editors = document.querySelectorAll(selectors.join(","));
    console.log(
      `[ContentScript] Found ${editors.length} potential Reddit editors`
    );

    editors.forEach((editor) => {
      if (
        editor instanceof HTMLElement &&
        !editor.dataset.redditHandlerAttached
      ) {
        console.log("[ContentScript] Setting up new Reddit editor:", editor);
        this.setupRedditEditorEvents(editor);
        editor.dataset.redditHandlerAttached = "true";
      }
    });
  }

  private setupRedditEditorEvents(editor: HTMLElement): void {
    console.log("[ContentScript] Setting up Reddit editor events for:", editor);

    // Track snippet trigger characters
    let currentInput = "";
    const triggerChars = ["/", "!", "@"]; // Add your trigger characters here

    const handleInput = (event: Event) => {
      try {
        const target = event.target as HTMLElement;
        console.log("[ContentScript] Reddit editor input event:", event.type);

        if (event instanceof InputEvent) {
          const data = event.data;
          if (data) {
            currentInput += data;
            console.log("[ContentScript] Current input:", currentInput);

            // Check for triggers
            for (const trigger of triggerChars) {
              if (currentInput.endsWith(trigger)) {
                console.log("[ContentScript] Trigger detected:", trigger);
                this.handleRedditSnippetTrigger(target, trigger);
              }
            }

            // Keep input buffer from growing too large
            if (currentInput.length > 50) {
              currentInput = currentInput.slice(-50);
            }
          }
        }
      } catch (error) {
        console.error("[ContentScript] Error handling Reddit input:", error);
      }
    };

    const eventTypes = [
      "input",
      "keydown",
      "keyup",
      "keypress",
      "paste",
      "compositionend",
    ];

    eventTypes.forEach((eventType) => {
      editor.addEventListener(
        eventType,
        (event) => {
          console.log(
            `[ContentScript] Reddit editor ${eventType} event:`,
            event
          );
          handleInput(event);
        },
        true
      );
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
