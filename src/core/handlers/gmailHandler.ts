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

      // Add global event listeners
      document.addEventListener("keydown", this.boundHandleKeydown, true);
      document.addEventListener("input", this.boundHandleInput, true);

      return true;
    } catch (error) {
      console.error("[LoadFast] Error initializing GmailHandler:", error);
      return false;
    }
  }

  private isGoogleChat(): boolean {
    return window.location.hash.includes("#chat");
  }

  private isValidEditor(element: HTMLElement): boolean {
    // Log the specific editor details for debugging
    console.log("[LoadFast] Checking editor:", {
      tagName: element.tagName,
      id: element.id,
      className: element.className,
      role: element.getAttribute("role"),
      contenteditable: element.isContentEditable,
      ariaLabel: element.getAttribute("aria-label"),
      isChat: this.isGoogleChat(),
    });

    // Check for Gmail compose editor - preserve existing functionality
    if (!this.isGoogleChat() && element.hasAttribute("contenteditable")) {
      console.log("[LoadFast] Gmail compose editor detected");
      return true;
    }

    // Enhanced Google Chat editor detection
    if (this.isGoogleChat()) {
      const isValidChatEditor =
        // Direct contenteditable check
        element.isContentEditable ||
        // Role-based check
        element.getAttribute("role") === "textbox" ||
        // Parent element checks
        element.closest('[role="textbox"]') !== null ||
        // Specific Chat container checks
        element.matches(".chat-message-input") ||
        element.closest(".chat-message-input") !== null ||
        // Additional Chat-specific selectors
        element.matches('[aria-label*="message"]') ||
        element.closest('[aria-label*="message"]') !== null;

      if (isValidChatEditor) {
        console.log("[LoadFast] Google Chat editor detected");
        return true;
      }
    }

    return false;
  }

  private handleKeyDown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement;
    console.log("[LoadFast] Keydown event:", event.key);

    if (!this.isValidEditor(target)) {
      return;
    }

    if (event.defaultPrevented) {
      return;
    }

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

    if (!this.isValidEditor(target)) {
      return;
    }

    if (event.defaultPrevented) {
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
      const snippets = result.snippets || {};

      console.log("[LoadFast] Retrieved snippets:", snippets);

      for (const [trigger, content] of Object.entries(snippets)) {
        if (this.buffer.endsWith(trigger)) {
          console.log("[LoadFast] Trigger matched:", {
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
      // Get the correct target element for insertion
      const targetElement = this.isGoogleChat()
        ? this.getChatTargetElement(element)
        : element;

      if (!targetElement) {
        throw new Error("No valid target element found");
      }

      const selection = targetElement.ownerDocument?.getSelection();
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

      // Fire appropriate events based on context
      if (this.isGoogleChat()) {
        // Fire input and change events for Chat
        targetElement.dispatchEvent(new Event("input", { bubbles: true }));
        targetElement.dispatchEvent(new Event("change", { bubbles: true }));
      } else {
        // Fire input event for Gmail
        targetElement.dispatchEvent(
          new InputEvent("input", {
            bubbles: true,
            cancelable: true,
          })
        );
      }

      return {
        success: true,
        method: "contenteditable",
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

  private getChatTargetElement(element: HTMLElement): HTMLElement | null {
    // Try to find the actual editable element in Chat
    if (element.isContentEditable) {
      return element;
    }

    // Check for parent contenteditable
    const editableParent = element.closest('[contenteditable="true"]');
    if (editableParent) {
      return editableParent as HTMLElement;
    }

    // Check for textbox role
    const textbox = element.closest('[role="textbox"]');
    if (textbox) {
      return textbox as HTMLElement;
    }

    // Check for message input
    const messageInput = element.closest(".chat-message-input");
    if (messageInput) {
      return messageInput as HTMLElement;
    }

    return null;
  }

  public cleanup(): void {
    document.removeEventListener("keydown", this.boundHandleKeydown, true);
    document.removeEventListener("input", this.boundHandleInput, true);
    this.buffer = "";
    this.isProcessing = false;
    super.cleanup();
  }

  private getElementPath(element: HTMLElement): string {
    const path: string[] = [];
    let current: HTMLElement | null = element;

    while (current && current !== document.body) {
      const tag = current.tagName.toLowerCase();
      const id = current.id ? `#${current.id}` : "";
      const classes = Array.from(current.classList)
        .map((c) => `.${c}`)
        .join("");
      path.unshift(`${tag}${id}${classes}`);
      current = current.parentElement;
    }

    return path.join(" > ");
  }
}
