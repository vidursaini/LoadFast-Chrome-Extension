import { BaseHandler } from "./baseHandler";
import { EditorCapabilities } from "../detection/capabilities";
import { InsertionResult } from "../types/insertionResult";

export class ChatGptHandler extends BaseHandler {
  private static instance: ChatGptHandler | null = null;
  private observer: MutationObserver | null = null;
  private buffer: string = "";
  private isProcessing: boolean = false;
  private boundHandleKeydown: (event: KeyboardEvent) => void;
  private boundHandleInput: (event: Event) => void;
  private _isInitialized: boolean = false;

  constructor() {
    const chatGptCapabilities: Partial<EditorCapabilities> = {
      supportsClipboard: true,
      supportsDirectInsertion: true,
      supportsKeyboardEvents: true,
      supportsComposition: false,
      requiresFocus: true,
      requiresDelay: false,
      customEvents: ["input", "change"],
      preventDefaultEvents: [],
      hasCustomPaste: false,
      supportsHTML: true,
    };
    super(chatGptCapabilities as EditorCapabilities);

    // Set data-handler attribute if not already set
    if (!document.documentElement.getAttribute("data-handler")) {
      document.documentElement.setAttribute("data-handler", "chatGpt");
      console.log("[LoadFast] Set handler to chatGpt");
    }

    this.boundHandleKeydown = this.handleKeyDown.bind(this);
    this.boundHandleInput = this.handleInput.bind(this);
  }

  public static getInstance(): ChatGptHandler {
    if (!ChatGptHandler.instance) {
      ChatGptHandler.instance = new ChatGptHandler();
    }
    return ChatGptHandler.instance;
  }

  public initialize(): boolean {
    if (this._isInitialized) {
      console.log("[LoadFast] ChatGptHandler already initialized");
      return true;
    }

    try {
      console.log("[LoadFast] Initializing ChatGptHandler...");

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

      this._isInitialized = true;
      console.log("[LoadFast] ChatGptHandler initialized successfully");
      return true;
    } catch (error) {
      console.error("[LoadFast] Error initializing ChatGptHandler:", error);
      this._isInitialized = false;
      return false;
    }
  }

  private isValidEditor(element: HTMLElement): boolean {
    // Check if we're on a ChatGPT platform
    const hostname = window.location.hostname;
    const isChatGpt =
      hostname.includes("chat.openai.com") || hostname.includes("chatgpt.com");

    if (!isChatGpt) return false;

    // Check for contenteditable elements or textboxes
    return (
      element.hasAttribute("contenteditable") ||
      element.getAttribute("role") === "textbox"
    );
  }

  private handleKeyDown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement;

    if (!this.isValidEditor(target)) {
      return;
    }

    if (event.key.length === 1 && !event.ctrlKey && !event.metaKey) {
      this.buffer += event.key;
      console.log("[LoadFast] Buffer updated:", this.buffer);
      void this.checkTriggers(target);
    } else if (event.key === "Backspace") {
      this.buffer = this.buffer.slice(0, -1);
    } else if (
      event.key === " " ||
      event.key === "Enter" ||
      this.buffer.length > 30
    ) {
      this.buffer = "";
    }
  }

  private handleInput(event: Event): void {
    const target = event.target as HTMLElement;
    if (!this.isValidEditor(target)) {
      return;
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

  private async deleteTriggerWord(
    element: HTMLElement,
    trigger: string
  ): Promise<boolean> {
    try {
      const selection = window.getSelection();
      if (!selection || !selection.rangeCount) {
        console.log("[LoadFast] No selection found");
        return false;
      }

      const range = selection.getRangeAt(0);
      const deleteRange = document.createRange();
      deleteRange.setStart(
        range.startContainer,
        Math.max(0, range.startOffset - trigger.length)
      );
      deleteRange.setEnd(range.startContainer, range.startOffset);

      // Dispatch beforeinput for deletion
      element.dispatchEvent(
        new InputEvent("beforeinput", {
          inputType: "deleteContentBackward",
          bubbles: true,
          cancelable: true,
        })
      );

      deleteRange.deleteContents();

      // Dispatch input for deletion
      element.dispatchEvent(
        new InputEvent("input", {
          inputType: "deleteContentBackward",
          bubbles: true,
          cancelable: true,
        })
      );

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
      // Force focus on the element
      element.focus();

      const selection = window.getSelection();
      if (!selection || !selection.rangeCount) {
        throw new Error("No selection found");
      }

      const range = selection.getRangeAt(0);
      range.deleteContents();

      const hasHTMLTags = /<[a-z][\s\S]*>/i.test(text);
      const format = options?.format || (hasHTMLTags ? "html" : "plainText");

      // Handle different formatting
      if (format === "html") {
        // Split text into paragraphs, preserving original structure
        const paragraphs = text
          .split(/<\/p>\s*<p[^>]*>/)
          .map((p) => p.replace(/<p[^>]*>|<\/p>/g, ""))
          .map((p) => p.replace(/<[^>]*>/g, ""))
          .filter((p) => p.trim());

        console.log(
          "[LoadFast] Processing paragraphs for ChatGPT editor:",
          paragraphs
        );

        // Insert paragraphs with proper spacing
        paragraphs.forEach((paragraph, index) => {
          if (paragraph.trim()) {
            const textNode = document.createTextNode(paragraph);
            range.insertNode(textNode);
            range.collapse(false);

            // Add line breaks between paragraphs
            if (index < paragraphs.length - 1) {
              const br = document.createElement("br");
              range.insertNode(br);

              // ChatGPT uses double line breaks
              const br2 = document.createElement("br");
              range.insertNode(br2);
              range.collapse(false);
            }
          }
        });
      } else {
        // Plain text insertion with preserved line breaks
        const lines = text.split(/\r?\n/);
        lines.forEach((line, index) => {
          if (line.trim()) {
            const textNode = document.createTextNode(line);
            range.insertNode(textNode);
            range.collapse(false);
          }

          // Add line breaks between non-empty lines
          if (index < lines.length - 1) {
            const br = document.createElement("br");
            range.insertNode(br);

            // Add a second break for ChatGPT's double line break style
            const br2 = document.createElement("br");
            range.insertNode(br2);
            range.collapse(false);
          }
        });
      }

      // Set cursor at the end
      range.collapse(false);
      selection.removeAllRanges();
      selection.addRange(range);

      // Dispatch events
      element.dispatchEvent(new InputEvent("input", { bubbles: true }));
      element.dispatchEvent(new Event("change", { bubbles: true }));

      return {
        success: true,
        method: format === "html" ? "chatgpt-html" : "chatgpt-text",
      };
    } catch (error) {
      console.error("[LoadFast] Error inserting text:", error);
      return {
        success: false,
        method: "chatgpt",
        error: error instanceof Error ? error : new Error("Unknown error"),
      };
    }
  }

  public cleanup(): void {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }

    // Remove event listeners
    document.removeEventListener("keydown", this.boundHandleKeydown, true);
    document.removeEventListener("input", this.boundHandleInput, true);

    // Reset state
    this.buffer = "";
    this.isProcessing = false;
    this._isInitialized = false;

    // Remove data-handler attribute if it's set to chatGpt
    if (document.documentElement.getAttribute("data-handler") === "chatGpt") {
      document.documentElement.removeAttribute("data-handler");
    }

    super.cleanup();
  }

  public isHandlerInitialized(): boolean {
    return this._isInitialized;
  }
}
