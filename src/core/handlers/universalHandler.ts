import { BaseHandler } from "./baseHandler";
import { InsertionResult } from "../types/insertionResult";

export class UniversalHandler extends BaseHandler {
  private static instance: UniversalHandler | null = null;
  private buffer: string = "";
  private boundHandleKeydown: (event: KeyboardEvent) => void;
  private isProcessing: boolean = false;
  private isInitialized: boolean = false;

  protected constructor() {
    super({
      supportsClipboard: true,
      supportsDirectInsertion: true,
      supportsKeyboardEvents: true,
      supportsComposition: true,
      requiresFocus: true,
      requiresDelay: false,
    });

    console.log("[LoadFast] UniversalHandler constructor called");
    this.boundHandleKeydown = this.handleKeydown.bind(this);
    this.setupListeners();
    console.log("[LoadFast] UniversalHandler constructor completed");
  }

  private setupListeners(): void {
    if (this.isInitialized) {
      console.log("[LoadFast] Universal handler already initialized");
      return;
    }

    if (document.readyState === "loading") {
      console.log("[LoadFast] Document still loading, waiting...");
      document.addEventListener("DOMContentLoaded", () => {
        console.log("[LoadFast] Document ready, setting up listeners");
        this.setupListeners();
      });
      return;
    }

    console.log("[LoadFast] Setting up Universal handler listeners");
    document.addEventListener("keydown", this.boundHandleKeydown, true);
    this.isInitialized = true;
  }

  public initialize(): void {
    const hostname = window.location.hostname.toLowerCase();

    // Only initialize for non-special sites (not Reddit or Google Docs)
    if (
      !hostname.includes("reddit.com") &&
      !hostname.includes("docs.google.com")
    ) {
      console.log("[LoadFast] Initializing UniversalHandler for:", hostname);
      this.setupListeners();
    } else {
      console.log(
        "[LoadFast] Not initializing UniversalHandler on special site:",
        hostname
      );
    }
  }

  private handleKeydown(event: KeyboardEvent): void {
    try {
      if (event.key === "Escape" || event.key === "Enter") {
        console.log(
          "[LoadFast] Resetting buffer due to special key:",
          event.key
        );
        this.buffer = "";
        return;
      }

      if (event.key === "Backspace") {
        this.buffer = this.buffer.slice(0, -1);
        console.log("[LoadFast] Buffer after backspace:", this.buffer);
        return;
      }

      if (event.key.length === 1 && !event.ctrlKey && !event.metaKey) {
        this.buffer += event.key;
        console.log("[LoadFast] Buffer updated:", this.buffer);
        void this.checkTriggers();
      }
    } catch (error) {
      console.error("[LoadFast] Error in handleKeydown:", error);
      this.buffer = "";
    }
  }

  private async checkTriggers(): Promise<void> {
    if (this.isProcessing) return;

    try {
      this.isProcessing = true;
      const result = await chrome.storage.sync.get(["snippets"]);
      const snippets = result.snippets || {};

      console.log("[LoadFast] Checking triggers:", {
        buffer: this.buffer,
        snippets,
      });

      for (const [trigger, content] of Object.entries(snippets)) {
        if (this.buffer.endsWith(trigger)) {
          console.log("[LoadFast] Trigger matched:", trigger);

          const activeElement = document.activeElement as HTMLElement;
          if (!this.isValidTarget(activeElement)) {
            console.error("[LoadFast] No valid target element found");
            continue;
          }

          // First delete the trigger text
          await this.deleteText(activeElement, trigger.length);

          // Then insert the new content using the appropriate method
          if (
            activeElement instanceof HTMLInputElement ||
            activeElement instanceof HTMLTextAreaElement
          ) {
            const cursorPos = activeElement.selectionStart || 0;
            const currentValue = activeElement.value;

            // Insert new content at cursor position
            activeElement.value =
              currentValue.slice(0, cursorPos) +
              content +
              currentValue.slice(cursorPos);

            // Move cursor to end of inserted content
            const newPos = cursorPos + content.toString().length;
            activeElement.setSelectionRange(newPos, newPos);

            // Trigger input event for reactive frameworks
            activeElement.dispatchEvent(new Event("input", { bubbles: true }));
            activeElement.dispatchEvent(new Event("change", { bubbles: true }));
          } else if (activeElement.isContentEditable) {
            // Handle contenteditable elements
            const selection = window.getSelection();
            if (!selection?.rangeCount) continue;

            const range = selection.getRangeAt(0);

            // Create and insert text node
            const textNode = document.createTextNode(content);
            range.insertNode(textNode);

            // Move cursor to end of inserted content
            range.setStartAfter(textNode);
            range.setEndAfter(textNode);
            selection.removeAllRanges();
            selection.addRange(range);

            // Trigger input event
            activeElement.dispatchEvent(
              new InputEvent("input", {
                bubbles: true,
                cancelable: true,
                inputType: "insertText",
                data: content,
              })
            );
          }

          console.log("[LoadFast] Text insertion completed");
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

  private async deleteText(
    element: HTMLElement,
    length: number
  ): Promise<void> {
    if (
      element instanceof HTMLInputElement ||
      element instanceof HTMLTextAreaElement
    ) {
      const cursorPos = element.selectionStart || 0;
      const currentValue = element.value;

      // Delete trigger text
      element.value =
        currentValue.slice(0, cursorPos - length) +
        currentValue.slice(cursorPos);

      // Move cursor to deletion point
      const newPos = cursorPos - length;
      element.setSelectionRange(newPos, newPos);

      // Trigger input event
      element.dispatchEvent(new Event("input", { bubbles: true }));
    } else if (element.isContentEditable) {
      const selection = window.getSelection();
      if (!selection?.rangeCount) return;

      const range = selection.getRangeAt(0);
      const start = range.startOffset;

      if (range.startContainer.nodeType === Node.TEXT_NODE) {
        const text = range.startContainer.textContent || "";
        range.startContainer.textContent =
          text.slice(0, start - length) + text.slice(start);

        // Move cursor to deletion point
        range.setStart(range.startContainer, start - length);
        range.setEnd(range.startContainer, start - length);
        selection.removeAllRanges();
        selection.addRange(range);
      }
    }
  }

  private async tryClipboardPaste(
    editor: Element,
    text: string
  ): Promise<boolean> {
    try {
      (editor as HTMLElement).focus();

      const clipboardData = new DataTransfer();
      clipboardData.setData("text/plain", text);
      clipboardData.setData("text/html", text);

      const pasteEvent = new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData: clipboardData,
      });

      const success = editor.dispatchEvent(pasteEvent);

      if (!success) {
        document.execCommand("insertText", false, text);
      }

      return true;
    } catch (error) {
      console.log("[LoadFast] Clipboard paste failed:", error);
      return false;
    }
  }

  private async tryInputEvent(editor: Element, text: string): Promise<boolean> {
    try {
      editor.dispatchEvent(
        new InputEvent("beforeinput", {
          bubbles: true,
          cancelable: true,
          inputType: "insertText",
          data: text,
        })
      );

      editor.dispatchEvent(
        new InputEvent("input", {
          bubbles: true,
          cancelable: true,
          inputType: "insertText",
          data: text,
        })
      );

      return true;
    } catch (error) {
      console.log("[LoadFast] Input event failed:", error);
      return false;
    }
  }

  private async tryCharacterSimulation(
    editor: Element,
    text: string
  ): Promise<boolean> {
    try {
      for (const char of text) {
        editor.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: char,
            code: `Key${char.toUpperCase()}`,
            bubbles: true,
            cancelable: true,
            composed: true,
          })
        );
        await new Promise((resolve) => setTimeout(resolve, 5));
      }
      return true;
    } catch (error) {
      console.log("[LoadFast] Character simulation failed:", error);
      return false;
    }
  }

  private isSpecialSite(): boolean {
    const hostname = window.location.hostname.toLowerCase();
    return (
      hostname.includes("docs.google.com") || hostname.includes("reddit.com")
    );
  }

  public static getInstance(): UniversalHandler {
    if (!UniversalHandler.instance) {
      UniversalHandler.instance = new UniversalHandler();
    }
    return UniversalHandler.instance;
  }

  public static destroyInstance(): void {
    if (UniversalHandler.instance) {
      UniversalHandler.instance.destroy();
      UniversalHandler.instance = null;
    }
  }

  public destroy(): void {
    if (this.isInitialized) {
      document.removeEventListener("keydown", this.boundHandleKeydown, true);
      this.isInitialized = false;
      this.buffer = "";
      this.isProcessing = false;
    }
  }

  public isValidTarget(element: HTMLElement): boolean {
    return (
      element.isContentEditable ||
      element instanceof HTMLInputElement ||
      element instanceof HTMLTextAreaElement
    );
  }

  public async insertText(
    element: HTMLElement,
    text: string,
    triggerLength: number = 0
  ): Promise<InsertionResult> {
    try {
      // Delete trigger text if needed
      if (triggerLength > 0) {
        await this.deleteText(element, triggerLength);
      }

      // Try each insertion method in sequence
      let success = await this.tryClipboardPaste(element, text);
      if (!success) {
        success = await this.tryInputEvent(element, text);
      }
      if (!success) {
        success = await this.tryCharacterSimulation(element, text);
      }

      return {
        success,
        method: "universal",
      };
    } catch (error) {
      return {
        success: false,
        method: "universal",
        error: error instanceof Error ? error : new Error("Unknown error"),
      };
    }
  }
}
