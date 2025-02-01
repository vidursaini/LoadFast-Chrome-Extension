import { ExpansionEngine } from "./content/expansionEngine";
import { TextBuffer } from "./content/textBuffer";
import { HandlerManager } from "./core/handlers/handlerManager";
import { BaseHandler } from "./core/handlers/baseHandler";
import { RichTextFormatter } from "./core/formatting/types/RichTextFormatter";
import {
  FormatOptions,
  FormatType,
} from "./core/formatting/types/FormattingTypes";

// Track initialization and stream state
let isInitialized = false;
let currentHandler: BaseHandler | null = null;
let reinjectTimer: number | null = null;
let inputStream: string[] = [];

// Function to cleanup existing handler and stream
function cleanupExistingHandler() {
  if (currentHandler) {
    console.log("[LoadFast] Cleaning up existing handler");
    currentHandler.cleanup();
    currentHandler = null;
  }

  // Clear stream and timer
  inputStream = [];
  if (reinjectTimer) {
    window.clearTimeout(reinjectTimer);
    reinjectTimer = null;
  }
}

// Function to check if element is editable
function isEditable(element: Element | null): boolean {
  if (!element) return false;
  const tagName = element.tagName.toLowerCase();
  return (
    element.hasAttribute("contenteditable") ||
    tagName === "input" ||
    tagName === "textarea"
  );
}

// Function to handle stream timeout and reinject if needed
function handleStreamTimeout() {
  if (inputStream.length > 0) {
    console.log("[LoadFast] Stream timeout, reinitializing...");
    inputStream = [];
    initializeContentScript();
  }
}

// Reset stream timer
function resetStreamTimer() {
  if (reinjectTimer) {
    window.clearTimeout(reinjectTimer);
  }
  reinjectTimer = window.setTimeout(handleStreamTimeout, 3000);
}

// Main initialization function
async function initializeContentScript() {
  // Prevent double initialization on the same page
  if (isInitialized) {
    console.log(
      "[LoadFast] Content script already initialized, cleaning up first"
    );
    cleanupExistingHandler();
  }

  console.log("[LoadFast] Initializing content script");

  try {
    // Notify background script about initialization
    await chrome.runtime.sendMessage({ type: "INIT_CONTENT_SCRIPT" });

    // Get appropriate handler for the current URL
    const handlerManager = HandlerManager.getInstance();
    currentHandler = handlerManager.getHandler(window.location.href);

    if (currentHandler) {
      console.log(
        "[LoadFast] Handler initialized:",
        currentHandler.constructor.name
      );
      isInitialized = true;

      // Setup mutation observer for dynamic content
      setupDynamicContentObserver();

      // Setup input event listeners
      setupInputListeners();
    }
  } catch (error) {
    console.error("[LoadFast] Initialization error:", error);
    isInitialized = false;
  }
}

// Setup mutation observer for dynamic content changes
function setupDynamicContentObserver() {
  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (
        mutation.type === "childList" ||
        (mutation.type === "attributes" &&
          mutation.attributeName === "contenteditable")
      ) {
        const addedNodes = Array.from(mutation.addedNodes);
        const editableAdded = addedNodes.some(
          (node) => node instanceof Element && isEditable(node)
        );

        if (editableAdded) {
          console.log(
            "[LoadFast] New editable element detected, reinitializing..."
          );
          initializeContentScript();
          break;
        }
      }
    }
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["contenteditable"],
  });
}

// Setup input event listeners
function setupInputListeners() {
  document.addEventListener(
    "input",
    (event) => {
      if (event.target instanceof Element && isEditable(event.target)) {
        resetStreamTimer();
        const char = (event as InputEvent).data;
        if (char) {
          inputStream.push(char);
          console.log("[LoadFast] Input stream:", inputStream.join(""));
        }
      }
    },
    true
  );

  document.addEventListener(
    "focusin",
    (event) => {
      if (event.target instanceof Element && isEditable(event.target)) {
        console.log("[LoadFast] Focus on editable element");
        resetStreamTimer();
      }
    },
    true
  );
}

// Initialize on script load
initializeContentScript();

// Listen for messages from background script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "LOADFAST_INSERT_TEXT") {
    console.log("[LoadFast] Received insert text message:", message);
    if (currentHandler) {
      // Your existing text insertion logic here
    }
  }
  return true;
});

// Handle cleanup when the script is about to be reinjected
const cleanup = () => {
  cleanupExistingHandler();
  isInitialized = false;
};

// Listen for unload to clean up
window.addEventListener("beforeunload", cleanup);

// Listen for extension reload/update
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "CLEANUP") {
    cleanup();
    sendResponse({ success: true });
  }
  return true;
});

// Export cleanup function for reinjection scenarios
(window as any).__loadFastCleanup = cleanup;

// Only export the necessary utilities, remove handler initialization
export class ContentScript {
  private engine: ExpansionEngine;
  private buffer: TextBuffer;
  private isProcessing: boolean;
  private activeElement: HTMLElement | null;
  private handlerManager: HandlerManager;
  private activeHandler: BaseHandler | null = null;
  private formatter: RichTextFormatter;

  constructor() {
    console.log("[LoadFast] Content script starting...");
    this.engine = new ExpansionEngine();
    this.buffer = new TextBuffer();
    this.isProcessing = false;
    this.activeElement = null;
    this.handlerManager = HandlerManager.getInstance();
    this.formatter = new RichTextFormatter();

    this.initializeHandler();

    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      console.log("[LoadFast] Received message:", message);
      if (message.action === "insertContent") {
        this.insertFormattedContent(message.content, message.options || {})
          .then(() => sendResponse({ success: true }))
          .catch((error) => {
            console.error("[LoadFast] Insert error:", error);
            sendResponse({ success: false, error: error.message });
          });
        return true;
      }
    });

    console.log("[LoadFast] Content script initialized");
  }

  private initializeHandler(): void {
    const url = window.location.href;
    const hostname = window.location.hostname;

    console.log("[LoadFast] Initializing handler for:", hostname);

    try {
      this.activeHandler = this.handlerManager.getHandler(url);
      console.log(
        "[LoadFast] Handler initialized:",
        this.activeHandler.constructor.name
      );
    } catch (error) {
      console.error("[LoadFast] Error initializing handler:", error);
    }
  }

  public async insertFormattedContent(
    content: string,
    options: FormatOptions = {}
  ): Promise<void> {
    console.log("[LoadFast] Starting content insertion:", content);

    try {
      const tempDiv = document.createElement("div");
      tempDiv.innerHTML = content;

      const targetFormat = this.determineTargetFormat();
      let formattedContent: string;

      switch (targetFormat) {
        case "html":
          formattedContent = content;
          break;

        case "lexical":
          const lexicalContent = await this.formatter.format(content, {
            targetFormat: "lexical",
            fallbackToPlainText: true,
          });
          formattedContent =
            typeof lexicalContent === "string"
              ? lexicalContent
              : JSON.stringify(lexicalContent);
          break;

        case "markdown":
          formattedContent = await this.formatter
            .format(content, {
              targetFormat: "markdown",
              fallbackToPlainText: true,
            })
            .then((result) =>
              typeof result === "string" ? result : JSON.stringify(result)
            );
          break;

        default:
          formattedContent = tempDiv.innerText;
      }

      console.log("[LoadFast] Processed content:", formattedContent);

      if (this.activeHandler) {
        await this.activeHandler.insertText(
          this.activeElement || (document.activeElement as HTMLElement),
          formattedContent,
          {
            format: targetFormat,
            ...options,
          }
        );
        console.log("[LoadFast] Content inserted successfully");
      } else {
        console.error("[LoadFast] No active handler available");
        throw new Error("No active handler available");
      }
    } catch (error) {
      console.error("[LoadFast] Error inserting formatted content:", error);
      throw error;
    }
  }

  private determineTargetFormat(): FormatType {
    if (!this.activeHandler) {
      return "plainText";
    }

    const handlerName = this.activeHandler.constructor.name;

    switch (handlerName) {
      case "LexicalHandler":
        return "lexical";
      case "GoogleDocsHandler":
        return "html";
      case "RedditHandler":
        return "markdown";
      case "NotionHandler":
        return "html";
      case "MediumHandler":
        return "html";
      default:
        return "plainText";
    }
  }

  public applyBold(): void {
    if (this.activeElement) {
      this.formatter.applyFormatting(this.activeElement, "bold");
    }
  }

  public applyItalic(): void {
    if (this.activeElement) {
      this.formatter.applyFormatting(this.activeElement, "italic");
    }
  }

  public applyUnderline(): void {
    if (this.activeElement) {
      this.formatter.applyFormatting(this.activeElement, "underline");
    }
  }

  public setActiveElement(element: HTMLElement): void {
    this.activeElement = element;
  }
}

// Create single instance
const contentScript = new ContentScript();
