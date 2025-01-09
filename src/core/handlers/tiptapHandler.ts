import { BaseHandler, InsertionResult } from "./baseHandler";
import { EditorCapabilities } from "../detection/capabilities";

export class TipTapHandler extends BaseHandler {
  constructor() {
    const tiptapCapabilities: Partial<EditorCapabilities> = {
      supportsClipboard: true,
      supportsDirectInsertion: true,
      supportsKeyboardEvents: true,
      supportsComposition: false,
      requiresFocus: true,
      requiresDelay: false,
      customEvents: ["input", "change", "tiptap:update"],
    };

    super(tiptapCapabilities);
  }

  async insertText(
    element: HTMLElement,
    text: string
  ): Promise<InsertionResult> {
    try {
      // Wait for the element to be properly mounted
      await this.waitForElement(element);

      // Try clipboard strategy first
      const clipboardResult = await this.useClipboardStrategy(element, text);
      if (clipboardResult.success) {
        await this.dispatchTipTapEvents(element, text);
        return {
          success: true,
          method: "tiptap-clipboard",
        };
      }

      // If clipboard fails, try direct insertion
      const directResult = await this.useDirectInsertion(element, text);
      if (directResult.success) {
        await this.dispatchTipTapEvents(element, text);
        return {
          success: true,
          method: "tiptap-direct",
        };
      }

      // If both fail, try keyboard simulation
      const keyboardResult = await this.simulateKeyboardEvents(element, text);
      if (keyboardResult.success) {
        await this.dispatchTipTapEvents(element, text);
        return {
          success: true,
          method: "tiptap-keyboard",
        };
      }

      // As a last resort, try to update TipTap's internal state
      try {
        const editor = (window as any).tiptapEditor;
        if (editor && typeof editor.commands?.insertContent === "function") {
          editor.commands.insertContent(text);
          await this.dispatchTipTapEvents(element, text);
          return {
            success: true,
            method: "tiptap-internal",
          };
        }
      } catch (error) {
        console.error("Failed to update TipTap internal state:", error);
      }

      return {
        success: false,
        method: "tiptap",
        error: new Error("All TipTap insertion methods failed"),
      };
    } catch (error) {
      return {
        success: false,
        method: "tiptap",
        error:
          error instanceof Error
            ? error
            : new Error("Unknown error in TipTap handler"),
      };
    }
  }

  private async dispatchTipTapEvents(
    element: HTMLElement,
    text: string
  ): Promise<void> {
    const events = [
      new InputEvent("input", {
        bubbles: true,
        data: text,
        inputType: "insertText",
      }),
      new Event("change", { bubbles: true }),
      new CustomEvent("tiptap:update", {
        bubbles: true,
        detail: { type: "insert", content: text },
      }),
    ];

    for (const event of events) {
      await new Promise((resolve) => setTimeout(resolve, 10));
      element.dispatchEvent(event);
    }
  }
}
