import { ExpansionEngine } from "../src/core/expansion/engine";
import { TextBuffer } from "../src/content/textBuffer";
import { HandlerManager } from "../src/core/handlers/handlerManager";
import { BaseHandler } from "../src/core/handlers/baseHandler";
import { RichTextFormatter } from "../src/core/formatting/types/RichTextFormatter";
import { config } from "../src/config";
import {
  FormatOptions,
  FormatType,
} from "../src/core/formatting/types/FormattingTypes";
import { integrateLogger } from "../src/lib/loggerIntegration";

// Add this interface at the top of the file
interface Snippet {
  id: string;
  trigger: string;
  label: string;
  content: string;
  category: string;
  type: "text" | "code" | "template" | "message";
  isFavorite: boolean;
}

// Simple WXT content script export - all browser operations moved inside main()
export default defineContentScript({
  matches: ["<all_urls>"],
  allFrames: true,
  runAt: "document_idle",
  main() {
    console.log("[LoadFast] Content script running with WXT");

    // Helper functions that use browser APIs
    const debugLog = (...args: any[]) => {
      if (config.debug) {
        console.log(...args);
      }
    };

    const debugError = (...args: any[]) => {
      if (config.debug) {
        console.error(...args);
      }
    };

    // Initialize key variables
    let isInitialized = false;
    let currentHandler: BaseHandler | null = null;
    let reinjectTimer: number | null = null;
    let inputStream: string[] = [];
    const INITIALIZATION_KEY = "loadfast_initialized_" + window.location.href;

    // This is now a no-op function
    integrateLogger();

    // Helper function to check if we're on a success page
    function isSuccessPage() {
      return (
        window.location.pathname.includes("/success") ||
        window.location.pathname.includes("/thank-you") ||
        window.location.search.includes("success=true")
      );
    }

    // Clean up handler and stream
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

    // Check if element is editable
    function isEditable(element: Element | null): boolean {
      if (!element) return false;
      const tagName = element.tagName.toLowerCase();
      return (
        element.hasAttribute("contenteditable") ||
        tagName === "input" ||
        tagName === "textarea"
      );
    }

    // Find editable elements in shadow DOM
    function findEditableInShadowDOM(root: Element | ShadowRoot): Element[] {
      const editables: Element[] = [];

      // Query for editable elements in the current root
      const directEditables = Array.from(
        root.querySelectorAll(
          'input[type="text"], input[type="search"], input[type="email"], input[type="url"], textarea, [contenteditable="true"]'
        )
      );
      editables.push(...directEditables);

      // Find all elements that might have shadow roots
      const elements = root.querySelectorAll("*");
      elements.forEach((element) => {
        if (element instanceof HTMLElement && element.shadowRoot) {
          // Recursively search in shadow DOM
          const shadowEditables = findEditableInShadowDOM(element.shadowRoot);
          editables.push(...shadowEditables);
        }
      });

      return editables;
    }

    // Find editable elements in iframes
    function findEditableInIframe(frame: HTMLIFrameElement): Element[] {
      const editables: Element[] = [];

      try {
        if (!frame.contentDocument) return editables;

        // Find editable elements in the iframe's document
        const frameEditables = findEditableInShadowDOM(
          frame.contentDocument.documentElement
        );
        editables.push(...frameEditables);

        // Find nested iframes and search them too
        const nestedFrames = frame.contentDocument.querySelectorAll("iframe");
        nestedFrames.forEach((nestedFrame) => {
          if (nestedFrame instanceof HTMLIFrameElement) {
            const nestedEditables = findEditableInIframe(nestedFrame);
            editables.push(...nestedEditables);
          }
        });
      } catch (error) {
        console.log(
          "[LoadFast] Cannot access iframe content due to same-origin policy:",
          error
        );
      }

      return editables;
    }

    // Handle stream timeout and reinject if needed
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
      if (isInitialized) {
        console.log(
          "[LoadFast] Content script already initialized for this page"
        );
        return;
      }

      try {
        isInitialized = true;
        console.log(
          "[LoadFast] Content script loaded and listening for messages"
        );

        // Store initialization state
        sessionStorage.setItem(INITIALIZATION_KEY, "true");

        // Notify background script of initialization
        const response = await browser.runtime.sendMessage({
          type: "INIT_CONTENT_SCRIPT",
        });

        if (!response?.success) {
          console.error("[LoadFast] Failed to initialize content script");
          isInitialized = false;
          return;
        }

        // Initialize handlers and setup observers
        setupDynamicContentObserver();
        setupInputListeners();

        console.log("[LoadFast] Content script initialization complete");
      } catch (error) {
        console.error(
          "[LoadFast] Error during content script initialization:",
          error
        );
        isInitialized = false;
        sessionStorage.removeItem(INITIALIZATION_KEY);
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

            // Check for direct editable elements
            const editableAdded = addedNodes.some(
              (node) => node instanceof Element && isEditable(node)
            );

            // Check for shadow DOM
            const shadowAdded = addedNodes.some((node) => {
              if (node instanceof HTMLElement) {
                const shadowEditables = findEditableInShadowDOM(node);
                return shadowEditables.length > 0;
              }
              return false;
            });

            // Check for iframes
            const iframeAdded = addedNodes.some((node) => {
              if (node instanceof HTMLIFrameElement) {
                const frameEditables = findEditableInIframe(node);
                return frameEditables.length > 0;
              }
              return false;
            });

            if (editableAdded || shadowAdded || iframeAdded) {
              console.log(
                "[LoadFast] New editable element detected (direct/shadow/iframe), reinitializing..."
              );
              initializeContentScript();
              break;
            }
          }
        }
      });

      // Observe the entire document for changes
      observer.observe(document.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["contenteditable"],
      });

      // Initial scan for existing iframes
      document.querySelectorAll("iframe").forEach((frame) => {
        if (frame instanceof HTMLIFrameElement) {
          const frameEditables = findEditableInIframe(frame);
          if (frameEditables.length > 0) {
            console.log(
              "[LoadFast] Found existing iframe with editable elements"
            );
            initializeContentScript();
          }
        }
      });

      // Initial scan for shadow DOM
      document.querySelectorAll("*").forEach((element) => {
        if (element instanceof HTMLElement && element.shadowRoot) {
          const shadowEditables = findEditableInShadowDOM(element.shadowRoot);
          if (shadowEditables.length > 0) {
            console.log(
              "[LoadFast] Found existing shadow DOM with editable elements"
            );
            initializeContentScript();
          }
        }
      });
    }

    // Setup input event listeners with shadow DOM and iframe support
    function setupInputListeners() {
      // Helper to attach listeners to an element or shadow root
      const attachListeners = (root: Element | ShadowRoot) => {
        // For shadow roots, we need to attach to the host
        const target = root instanceof ShadowRoot ? root.host : root;

        target.addEventListener(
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

        target.addEventListener(
          "focusin",
          (event) => {
            if (event.target instanceof Element && isEditable(event.target)) {
              console.log("[LoadFast] Focus on editable element");
              resetStreamTimer();
            }
          },
          true
        );
      };

      // Attach to main document
      attachListeners(document.documentElement);

      // Attach to all shadow roots
      const attachToShadowDOM = (root: Element | ShadowRoot) => {
        const elements = root.querySelectorAll("*");
        elements.forEach((element) => {
          if (element instanceof HTMLElement && element.shadowRoot) {
            attachListeners(element.shadowRoot);
            attachToShadowDOM(element.shadowRoot);
          }
        });
      };
      attachToShadowDOM(document.documentElement);

      // Attach to all iframes
      const attachToIframe = (frame: HTMLIFrameElement) => {
        try {
          if (!frame.contentDocument) return;

          attachListeners(frame.contentDocument.documentElement);

          // Handle shadow DOM within iframe
          attachToShadowDOM(frame.contentDocument.documentElement);

          // Handle nested iframes
          frame.contentDocument
            .querySelectorAll("iframe")
            .forEach((nestedFrame) => {
              if (nestedFrame instanceof HTMLIFrameElement) {
                attachToIframe(nestedFrame);
              }
            });
        } catch (error) {
          console.log(
            "[LoadFast] Cannot access iframe content due to same-origin policy:",
            error
          );
        }
      };

      document.querySelectorAll("iframe").forEach((frame) => {
        if (frame instanceof HTMLIFrameElement) {
          attachToIframe(frame);
        }
      });
    }

    // Handle cleanup when the script is about to be reinjected
    const cleanup = () => {
      cleanupExistingHandler();
      isInitialized = false;
      sessionStorage.removeItem(INITIALIZATION_KEY);
    };

    // A function to get snippets that ensures array format
    async function getSnippets(): Promise<Snippet[]> {
      try {
        return new Promise((resolve) => {
          browser.runtime.sendMessage({ type: "GET_SNIPPETS" }, (response) => {
            if (browser.runtime.lastError) {
              console.error(
                "[LoadFast] Error getting snippets:",
                browser.runtime.lastError
              );
              resolve([]);
            } else {
              const snippets = response.snippets || [];
              console.log("[LoadFast] Retrieved snippets:", snippets);
              resolve(snippets);
            }
          });
        });
      } catch (error) {
        console.error("[LoadFast] Error getting snippets:", error);
        return [];
      }
    }

    // Create ContentScript class
    class ContentScriptClass {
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

        browser.runtime.onMessage.addListener(
          (message, sender, sendResponse) => {
            console.log("[LoadFast] Received message:", message);
            if (message.action === "insertContent") {
              this.insertFormattedContent(
                message.content,
                message.options || {}
              )
                .then(() => sendResponse({ success: true }))
                .catch((error) => {
                  console.error("[LoadFast] Insert error:", error);
                  sendResponse({ success: false, error: error.message });
                });
              return true;
            }
          }
        );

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
                .then((result: any) =>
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

    // ***** MAIN EXECUTION FLOW STARTS HERE *****

    // Initialize messaging
    window.addEventListener("message", (event) => {
      if (config.debug) {
        console.log("[LoadFast Debug] Received event:", {
          origin: event.origin,
          data: event.data,
          location: window.location.href,
          allowedOrigins: config.allowedOrigins,
          isAllowedOrigin: config.allowedOrigins.includes(event.origin),
        });
      }

      // Only accept messages from allowed origins
      if (!config.allowedOrigins.includes(event.origin)) {
        console.log(
          "[LoadFast] Ignoring message from unauthorized origin:",
          event.origin,
          "Allowed origins:",
          config.allowedOrigins
        );
        return;
      }

      console.log("[LoadFast] Received message from website:", event.data);

      if (event.data.type === "EXTENSION_AUTH") {
        console.log(
          "[LoadFast] Received auth token. Token length:",
          event.data.token?.length
        );
        browser.runtime.sendMessage(
          {
            type: "STORE_AUTH_TOKEN",
            token: event.data.token,
          },
          (response) => {
            console.log("[LoadFast] Token storage response:", response);
            if (response?.success) {
              console.log(
                "[LoadFast] Token stored successfully, reloading popup"
              );
              browser.runtime.sendMessage({ type: "RELOAD_POPUP" });
            } else {
              console.error(
                "[LoadFast] Failed to store token:",
                response?.error
              );
            }
          }
        );
      }
    });

    // Set up console outputs
    console.log("[LoadFast] Content script starting...");
    console.log("[LoadFast] Allowed origins:", config.allowedOrigins);
    console.log("[LoadFast] Debug mode:", config.debug);
    console.log("[LoadFast] Current page is success page:", isSuccessPage());
    console.log("[LoadFast] Message listener initialized");

    // Run initialization
    if (sessionStorage.getItem(INITIALIZATION_KEY)) {
      console.log(
        "[LoadFast] Content script already initialized for this page"
      );
    } else {
      initializeContentScript();
    }

    // Setup cleanup on unload
    window.addEventListener("unload", () => {
      sessionStorage.removeItem(INITIALIZATION_KEY);
    });

    window.addEventListener("beforeunload", cleanup);

    // Setup event listeners
    browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message.type === "LOADFAST_INSERT_TEXT") {
        console.log("[LoadFast] Received insert text message:", message);
        if (currentHandler) {
          // Text insertion logic
        }
      } else if (message.type === "CLEANUP") {
        cleanup();
        sendResponse({ success: true });
      }
      return true;
    });

    // Create single instance of ContentScript
    const contentScript = new ContentScriptClass();

    // Export cleanup function
    (window as any).__loadFastCleanup = cleanup;
  },
});
