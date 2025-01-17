import { BaseHandler, InsertionResult } from "./baseHandler";
import { EditorCapabilities } from "../types/editorCapabilities";
import { getSiteConfig } from "../utils/siteConfig";
import { SiteConfig } from "../types/siteConfig";

export class LexicalHandler extends BaseHandler {
  protected config: SiteConfig;
  protected selectors: Record<string, string>;
  private static instance: LexicalHandler | null = null;
  private _isInitialized: boolean = false;
  private triggerBuffer: string = "";
  private isProcessing: boolean = false;

  constructor() {
    const lexicalCapabilities: Partial<EditorCapabilities> = {
      supportsClipboard: true,
      supportsDirectInsertion: true,
      supportsKeyboardEvents: true,
      supportsComposition: true,
      requiresFocus: true,
      requiresDelay: false,
      customEvents: ["input", "change", "lexical-update"],
      preventDefaultEvents: ["keydown", "paste"],
      hasCustomPaste: true,
    };

    super(lexicalCapabilities);
    this.config = getSiteConfig(window.location.hostname);
    this.selectors = this.config.selectors;
  }

  public static getInstance(): LexicalHandler {
    if (!LexicalHandler.instance) {
      LexicalHandler.instance = new LexicalHandler();
    }
    return LexicalHandler.instance;
  }

  public initialize(): void {
    if (this._isInitialized) {
      console.log("[LoadFast] LexicalHandler already initialized");
      return;
    }

    try {
      console.log("[LoadFast] Initializing LexicalHandler...");
      this.setupKeyboardListener();
      this._isInitialized = true;
      console.log("[LoadFast] LexicalHandler initialized successfully");
    } catch (error) {
      console.error("[LoadFast] Error initializing LexicalHandler:", error);
      this._isInitialized = false;
      throw error;
    }
  }

  private setupKeyboardListener() {
    console.log("[LoadFast] Setting up Lexical keyboard listener");

    this.handleKeyDown = async (event: KeyboardEvent) => {
      const activeElement = document.activeElement;

      if (!this.isLexicalEditor(activeElement as HTMLElement)) {
        return;
      }

      if (event.key.length === 1 || event.key === ".") {
        this.triggerBuffer += event.key;
        await this.checkTriggers(activeElement as HTMLElement);
      }

      if (
        event.key === " " ||
        event.key === "Enter" ||
        this.triggerBuffer.length > 30
      ) {
        this.triggerBuffer = "";
      }
    };

    document.addEventListener("keydown", this.handleKeyDown, true);
  }

  private isLexicalEditor(element: HTMLElement | null): boolean {
    if (!element) return false;
    return LexicalHandler.SELECTORS.EDITOR.some(
      (selector) =>
        element.matches(selector) || element.closest(selector) !== null
    );
  }

  private async checkTriggers(element: HTMLElement): Promise<void> {
    if (this.isProcessing) return;

    try {
      this.isProcessing = true;
      const result = await chrome.storage.sync.get(["snippets"]);
      const snippets = result.snippets || {};

      if (!this.triggerBuffer || Object.keys(snippets).length === 0) return;

      for (const [trigger, content] of Object.entries(snippets)) {
        if (this.triggerBuffer.endsWith(trigger)) {
          const insertResult = await this.insertText(
            element,
            content as string
          );
          if (insertResult.success) {
            this.triggerBuffer = "";
            return;
          }
        }
      }
    } catch (error) {
      console.error("[LoadFast] Error in checkTriggers:", error);
    } finally {
      this.isProcessing = false;
    }
  }

  async insertText(
    element: HTMLElement,
    text: string
  ): Promise<InsertionResult> {
    try {
      // Use config delay values
      const insertDelay = this.config.insertionDelay;
      const eventDelay = this.config.eventDelay;

      // Find editor root with configured selectors
      const editorRoot = element.closest(this.selectors.editor) || element;

      if (!editorRoot) {
        return {
          success: false,
          method: "lexical",
          error: new Error("No editor root found"),
        };
      }

      // Focus the editor
      (editorRoot as HTMLElement).focus();

      // Get selection and range
      const selection = window.getSelection();
      const range = selection?.getRangeAt(0);
      if (!range) {
        return {
          success: false,
          method: "lexical",
          error: new Error("No range"),
        };
      }

      // Store cursor position and trigger info
      const currentText = range.startContainer.textContent || "";
      const cursorPos = range.startOffset;
      const triggerChar = currentText[cursorPos - 1];

      // Delete trigger character if present
      if (triggerChar && [".", "/", "!", "@"].includes(triggerChar)) {
        range.setStart(range.startContainer, cursorPos - 1);
        range.setEnd(range.startContainer, cursorPos);
        range.deleteContents();
      }

      // Insert new text
      const textNode = document.createTextNode(text);
      range.insertNode(textNode);

      // Move cursor to end
      range.setStartAfter(textNode);
      range.setEndAfter(textNode);
      selection?.removeAllRanges();
      selection?.addRange(range);

      // Dispatch events that Lexical editors expect
      await this.dispatchLexicalEvents(
        editorRoot as HTMLElement,
        text,
        eventDelay
      );

      return { success: true, method: "lexical" };
    } catch (error) {
      console.error("Lexical insertion failed:", error);
      return { success: false, method: "lexical", error: error as Error };
    }
  }

  private async dispatchLexicalEvents(
    element: HTMLElement,
    text: string,
    delay: number
  ) {
    const events = [
      new InputEvent("beforeinput", {
        inputType: "insertText",
        data: text,
        bubbles: true,
        cancelable: true,
        composed: true,
      }),
      new Event("compositionstart", { bubbles: true }),
      new Event("compositionend", { bubbles: true }),
      new InputEvent("input", {
        inputType: "insertText",
        data: text,
        bubbles: true,
        cancelable: true,
        composed: true,
      }),
    ];

    for (const event of events) {
      element.dispatchEvent(event);
      // Use configured delay
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}
