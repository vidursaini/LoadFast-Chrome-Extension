import { BaseHandler } from "./baseHandler";
import { InsertionResult } from "../types/insertionResult";
import { SiteConfig } from "../types/siteConfig";

export class UniversalHandler extends BaseHandler {
  protected config: SiteConfig;
  protected selectors: Record<string, string>;
  private static instance: UniversalHandler | null = null;
  private _isInitialized: boolean = false;

  constructor() {
    const universalCapabilities: Partial<EditorCapabilities> = {
      supportsClipboard: true,
      supportsDirectInsertion: true,
      supportsKeyboardEvents: true,
      supportsComposition: false,
      requiresFocus: true,
      requiresDelay: false,
      customEvents: ["input", "change"],
      preventDefaultEvents: [],
      hasCustomPaste: false,
    };

    super(universalCapabilities);
    this.config = getSiteConfig(window.location.hostname);
    this.selectors = this.config.selectors;
  }

  public initialize(): boolean {
    if (this._isInitialized) {
      console.log("[LoadFast] UniversalHandler already initialized");
      return true;
    }

    try {
      console.log("[LoadFast] Initializing UniversalHandler...");
      this._isInitialized = true;
      console.log("[LoadFast] UniversalHandler initialized successfully");
      return true;
    } catch (error) {
      console.error("[LoadFast] Error initializing UniversalHandler:", error);
      this._isInitialized = false;
      return false;
    }
  }

  async insertText(
    element: HTMLElement,
    text: string
  ): Promise<InsertionResult> {
    try {
      const insertDelay = this.config.insertionDelay;
      const eventDelay = this.config.eventDelay;

      // Try direct insertion first
      if (
        element instanceof HTMLInputElement ||
        element instanceof HTMLTextAreaElement
      ) {
        const start = element.selectionStart || 0;
        const end = element.selectionEnd || 0;
        element.setRangeText(text, start, end, "end");

        await this.dispatchUniversalEvents(element, text, eventDelay);
        return { success: true, method: "universal-input" };
      }

      // Fallback for contenteditable
      if (element.isContentEditable) {
        const selection = window.getSelection();
        const range = selection?.getRangeAt(0);

        if (range) {
          const textNode = document.createTextNode(text);
          range.deleteContents();
          range.insertNode(textNode);
          range.setStartAfter(textNode);
          range.setEndAfter(textNode);
          selection?.removeAllRanges();
          selection?.addRange(range);

          await this.dispatchUniversalEvents(element, text, eventDelay);
          return { success: true, method: "universal-contenteditable" };
        }
      }

      return {
        success: false,
        method: "universal",
        error: new Error("Unsupported element type"),
      };
    } catch (error) {
      console.error("[LoadFast] Universal insertion failed:", error);
      return { success: false, method: "universal", error: error as Error };
    }
  }

  private async dispatchUniversalEvents(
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
      }),
      new Event("input", { bubbles: true }),
      new Event("change", { bubbles: true }),
    ];

    for (const event of events) {
      element.dispatchEvent(event);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}
