import { BaseHandler } from "./baseHandler";
import { EditorCapabilities } from "../detection/capabilities";
import { InsertionResult } from "../types/insertionResult";

export class GmailHandler extends BaseHandler {
  private static instance: GmailHandler | null = null;
  private observer: MutationObserver | null = null;
  private buffer: string = "";
  private isProcessing: boolean = false;
  private boundHandleKeydown: (event: KeyboardEvent) => void;
  private boundHandleInput: (event: Event) => void;

  constructor() {
    const gmailCapabilities: Partial<EditorCapabilities> = {
      supportsClipboard: true,
      supportsDirectInsertion: true,
      supportsKeyboardEvents: true,
      supportsComposition: false,
      requiresFocus: true,
      requiresDelay: false,
      customEvents: ["input"],
      preventDefaultEvents: [],
      hasCustomPaste: false,
    };
    super(gmailCapabilities as EditorCapabilities);

    this.boundHandleKeydown = this.handleKeyDown.bind(this);
    this.boundHandleInput = this.handleInput.bind(this);
  }

  public static getInstance(): GmailHandler {
    if (!GmailHandler.instance) {
      GmailHandler.instance = new GmailHandler();
    }
    return GmailHandler.instance;
  }

  private waitForIframeLoad(iframe: HTMLIFrameElement): Promise<Document> {
    return new Promise((resolve) => {
      if (iframe.contentDocument?.readyState === "complete") {
        resolve(iframe.contentDocument);
        return;
      }

      iframe.addEventListener(
        "load",
        () => {
          resolve(iframe.contentDocument as Document);
        },
        { once: true }
      );
    });
  }

  private async attachIframeListeners(iframe: HTMLIFrameElement) {
    try {
      const iframeDoc = await this.waitForIframeLoad(iframe);

      if (!iframeDoc) {
        console.error("[LoadFast] Could not access iframe document");
        return;
      }

      console.log("[LoadFast] Attaching listeners to iframe:", {
        className: iframe.className,
        readyState: iframeDoc.readyState,
      });

      // Create a wrapper for the keydown handler that works with Event
      const keydownWrapper = (e: Event) => {
        if (e instanceof KeyboardEvent) {
          e.stopPropagation();
          this.boundHandleKeydown(e);
        }
      };

      // Add capture phase listeners to both document and window of the iframe
      iframeDoc.addEventListener("keydown", keydownWrapper, {
        capture: true,
        passive: false,
      });
      iframeDoc.defaultView?.addEventListener("keydown", keydownWrapper, {
        capture: true,
        passive: false,
      });

      // Add input listeners
      iframeDoc.addEventListener("input", this.boundHandleInput, {
        capture: true,
        passive: false,
      });
      iframeDoc.defaultView?.addEventListener("input", this.boundHandleInput, {
        capture: true,
        passive: false,
      });
    } catch (error) {
      console.error("[LoadFast] Error attaching iframe listeners:", error);
    }
  }

  public initialize(): boolean {
    try {
      console.log("[LoadFast] Initializing GmailHandler...");

      // Add global event listeners with capture
      document.addEventListener("keydown", this.boundHandleKeydown, {
        capture: true,
        passive: false,
      });
      document.addEventListener("input", this.boundHandleInput, {
        capture: true,
        passive: false,
      });

      // Add observer for dynamic editor detection
      this.observer = new MutationObserver((mutations) => {
        mutations.forEach((mutation) => {
          if (mutation.type === "childList") {
            mutation.addedNodes.forEach((node) => {
              if (node instanceof HTMLElement) {
                if (this.isValidEditor(node)) {
                  console.log("[LoadFast] Found editor in mutation:", node);
                }
              }
            });
          }
        });
      });

      // Observe body for editor elements
      this.observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["contenteditable", "class", "role"],
      });

      return true;
    } catch (error) {
      console.error("[LoadFast] Error initializing GmailHandler:", error);
      return false;
    }
  }

  private isValidEditor(element: HTMLElement): boolean {
    // Skip checking iframes directly
    if (element instanceof HTMLIFrameElement) {
      return false;
    }

    // Check for Gmail compose editor
    if (element.hasAttribute("contenteditable")) {
      console.log("[LoadFast] Gmail compose editor detected");
      return true;
    }

    return false;
  }

  private handleKeyDown(event: KeyboardEvent): void {
    let target = event.target as HTMLElement;

    // Log more details about the event target and path
    console.log("[LoadFast] Keydown event:", {
      key: event.key,
      target: target.tagName,
      className: target.className,
      role: target.getAttribute("role"),
      contenteditable: target.isContentEditable,
      path: event.composedPath().map((el) => ({
        tagName: (el as HTMLElement)?.tagName,
        className: (el as HTMLElement)?.className,
        role: (el as HTMLElement)?.getAttribute?.("role"),
      })),
    });

    if (!this.isValidEditor(target)) {
      console.log("[LoadFast] Not a valid editor, skipping keydown");
      return;
    }

    if (event.defaultPrevented) {
      console.log("[LoadFast] Event was already handled, skipping");
      return;
    }

    if (event.key.length === 1 && !event.ctrlKey && !event.metaKey) {
      this.buffer += event.key;
      console.log("[LoadFast] Buffer updated:", this.buffer);
      void this.checkTriggers(target);
    } else if (event.key === "Backspace") {
      this.buffer = this.buffer.slice(0, -1);
      console.log("[LoadFast] Buffer after backspace:", this.buffer);
    } else if (
      event.key === " " ||
      event.key === "Enter" ||
      this.buffer.length > 30
    ) {
      console.log("[LoadFast] Resetting buffer due to:", event.key);
      this.buffer = "";
    }
  }

  private handleInput(event: Event): void {
    const target = event.target as HTMLElement;
    console.log("[LoadFast] Input event:", {
      target: target.tagName,
      className: target.className,
    });

    if (!this.isValidEditor(target)) {
      return;
    }

    if (event instanceof InputEvent && event.data) {
      console.log("[LoadFast] Input in editor:", event.data);
    }
  }

  private async checkTriggers(element: HTMLElement): Promise<void> {
    if (this.isProcessing) {
      console.log("[LoadFast] Already checking triggers, skipping");
      return;
    }

    try {
      this.isProcessing = true;
      console.log("[LoadFast] Checking triggers with buffer:", this.buffer);

      const result = await chrome.storage.sync.get(["snippets"]);
      const snippets = result.snippets || [];

      console.log("[LoadFast] Retrieved snippets:", snippets);

      for (const snippet of snippets) {
        if (this.buffer.endsWith(snippet.trigger)) {
          console.log("[LoadFast] Trigger matched:", {
            trigger: snippet.trigger,
            content: snippet.content,
          });

          const deleteSuccess = await this.deleteTriggerWord(
            element,
            snippet.trigger
          );
          console.log("[LoadFast] Trigger deletion result:", deleteSuccess);

          if (deleteSuccess) {
            const hasHTMLTags = /<[a-z][\s\S]*>/i.test(snippet.content);

            const insertResult = await this.insertText(
              element,
              snippet.content,
              {
                format: hasHTMLTags ? "html" : "plainText",
              }
            );

            console.log("[LoadFast] Insertion result:", insertResult);
          }

          this.buffer = "";
          break;
        }
      }
    } catch (error) {
      console.error("[LoadFast] Error in checkTriggers:", error);
    } finally {
      this.isProcessing = false;
    }
  }

  protected async deleteTriggerWord(
    element: HTMLElement,
    trigger: string
  ): Promise<boolean> {
    try {
      // For Gmail: Use range-based deletion
      const selection = element.ownerDocument?.getSelection();
      if (!selection?.rangeCount) return false;

      const range = selection.getRangeAt(0);
      const deleteRange = range.cloneRange();
      deleteRange.setStart(
        range.startContainer,
        Math.max(0, range.startOffset - trigger.length)
      );
      deleteRange.setEnd(range.startContainer, range.startOffset);
      deleteRange.deleteContents();
      return true;
    } catch (error) {
      console.error("[LoadFast] Error deleting trigger:", error);
      return false;
    }
  }

  public async insertText(
    element: HTMLElement,
    text: string,
    options?: { format?: string }
  ): Promise<InsertionResult> {
    try {
      // For Gmail: Use the existing content-editable approach
      const selection = element.ownerDocument?.getSelection();
      if (!selection?.rangeCount) {
        throw new Error("No selection found");
      }

      const range = selection.getRangeAt(0);

      if (options?.format === "html") {
        const tempDiv = document.createElement("div");
        tempDiv.innerHTML = text;
        const fragment = document.createDocumentFragment();
        while (tempDiv.firstChild) {
          fragment.appendChild(tempDiv.firstChild);
        }
        range.insertNode(fragment);
      } else {
        const textNode = document.createTextNode(text);
        range.insertNode(textNode);
      }

      // Move cursor to end
      range.collapse(false);
      selection.removeAllRanges();
      selection.addRange(range);

      element.dispatchEvent(new InputEvent("input", { bubbles: true }));

      return {
        success: true,
        method: options?.format === "html" ? "html" : "contenteditable",
      };
    } catch (error) {
      console.error("[LoadFast] Error inserting text:", error);
      return {
        success: false,
        method: "contenteditable",
        error: error instanceof Error ? error : new Error("Unknown error"),
      };
    }
  }

  public cleanup(): void {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }

    // Remove listeners from main document
    document.removeEventListener("keydown", this.boundHandleKeydown, true);
    document.removeEventListener("input", this.boundHandleInput, true);

    // Remove listeners from iframes
    document.querySelectorAll("iframe").forEach((iframe) => {
      try {
        const iframeDoc =
          iframe.contentDocument || iframe.contentWindow?.document;
        if (iframeDoc) {
          iframeDoc.removeEventListener(
            "keydown",
            this.boundHandleKeydown,
            true
          );
          iframeDoc.removeEventListener("input", this.boundHandleInput, true);
        }
      } catch (error) {
        console.error("[LoadFast] Error cleaning up iframe listeners:", error);
      }
    });

    this.buffer = "";
    this.isProcessing = false;
    super.cleanup();
  }
}
