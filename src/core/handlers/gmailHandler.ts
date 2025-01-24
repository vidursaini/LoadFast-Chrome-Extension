import { BaseHandler } from "./baseHandler";
import { EditorCapabilities } from "../detection/capabilities";
import { InsertionResult, InsertOptions } from "../types/insertionResult";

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

  public initialize(): boolean {
    try {
      console.log("[LoadFast] Initializing GmailHandler...");

      // Add global event listeners for keydown and input
      document.addEventListener("keydown", this.boundHandleKeydown, true);
      document.addEventListener("input", this.boundHandleInput, true);

      console.log("[LoadFast] Added global event listeners");
      return true;
    } catch (error) {
      console.error("[LoadFast] Error initializing GmailHandler:", error);
      return false;
    }
  }

  private handleKeyDown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement;

    // Only process if target is contenteditable
    if (!target.hasAttribute("contenteditable")) {
      return;
    }

    // Don't process if event was already handled
    if (event.defaultPrevented) {
      return;
    }

    console.log("[LoadFast] Keydown in contenteditable:", event.key);

    if (event.key.length === 1 && !event.ctrlKey && !event.metaKey) {
      this.buffer += event.key;
      console.log("[LoadFast] Buffer updated:", this.buffer);
      void this.checkTriggers(target);
    } else if (event.key === "Backspace") {
      this.buffer = this.buffer.slice(0, -1);
      console.log("[LoadFast] Buffer after backspace:", this.buffer);
    }
  }

  private handleInput(event: Event): void {
    const target = event.target as HTMLElement;

    // Only process if target is contenteditable
    if (!target.hasAttribute("contenteditable")) {
      return;
    }

    // Don't process if event was already handled
    if (event.defaultPrevented) {
      return;
    }

    if (event instanceof InputEvent && event.data) {
      console.log("[LoadFast] Input in contenteditable:", event.data);
      // Don't update buffer here since we already did it in keydown
      // this.buffer += event.data;
      // console.log("[LoadFast] Buffer updated from input:", this.buffer);
      // void this.checkTriggers(target);
    }
  }

  private async checkTriggers(element: HTMLElement): Promise<void> {
    if (this.isProcessing) {
      console.log("[LoadFast] Already checking triggers, skipping");
      return;
    }

    try {
      this.isProcessing = true;
      console.log(
        "[LoadFast] Checking Gmail triggers with buffer:",
        this.buffer
      );

      const result = await chrome.storage.sync.get(["snippets"]);
      const snippets = result.snippets || {};

      console.log("[LoadFast] Retrieved snippets:", snippets);

      for (const [trigger, content] of Object.entries(snippets)) {
        if (this.buffer.endsWith(trigger)) {
          console.log("[LoadFast] Gmail trigger matched:", {
            trigger,
            content,
          });

          const deleteSuccess = await this.deleteTriggerWord(element, trigger);
          console.log("[LoadFast] Trigger deletion result:", deleteSuccess);

          if (deleteSuccess) {
            const contentStr = content as string;
            const hasHTMLTags = /<[a-z][\s\S]*>/i.test(contentStr);

            const insertResult = await this.insertText(element, contentStr, {
              format: hasHTMLTags ? "html" : "plainText",
            });

            console.log("[LoadFast] Gmail insertion result:", insertResult);
          }

          this.buffer = "";
          break;
        }
      }
    } catch (error) {
      console.error("[LoadFast] Error in Gmail checkTriggers:", error);
    } finally {
      this.isProcessing = false;
    }
  }

  protected async deleteTriggerWord(
    element: HTMLElement,
    trigger: string
  ): Promise<boolean> {
    try {
      const selection = element.ownerDocument?.getSelection();
      if (!selection?.rangeCount) return false;

      // Create a range to delete the trigger word
      const range = selection.getRangeAt(0);
      const deleteRange = range.cloneRange();
      deleteRange.setStart(
        range.startContainer,
        Math.max(0, range.startOffset - trigger.length)
      );
      deleteRange.setEnd(range.startContainer, range.startOffset);

      // Delete the trigger word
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
      const selection = element.ownerDocument?.getSelection();
      if (!selection?.rangeCount) {
        throw new Error("No selection found");
      }

      const range = selection.getRangeAt(0);

      if (options?.format === "html") {
        // For HTML content, use a temporary div to parse HTML
        const tempDiv = document.createElement("div");
        tempDiv.innerHTML = text;

        // Insert each child node
        const fragment = document.createDocumentFragment();
        while (tempDiv.firstChild) {
          fragment.appendChild(tempDiv.firstChild);
        }
        range.insertNode(fragment);
      } else {
        // For plain text, use text node
        const textNode = document.createTextNode(text);
        range.insertNode(textNode);
      }

      // Move cursor to end
      range.collapse(false);
      selection.removeAllRanges();
      selection.addRange(range);

      // Fire input event to ensure Gmail registers the change
      element.dispatchEvent(
        new InputEvent("input", {
          bubbles: true,
          cancelable: true,
        })
      );

      return {
        success: true,
        method: "contenteditable",
      };
    } catch (error) {
      return {
        success: false,
        method: "contenteditable",
        error: error instanceof Error ? error : new Error("Unknown error"),
      };
    }
  }

  public cleanup(): void {
    document.removeEventListener("keydown", this.boundHandleKeydown, true);
    document.removeEventListener("input", this.boundHandleInput, true);
    this.buffer = "";
    this.isProcessing = false;
    super.cleanup();
  }
}
