import { BaseHandler, InsertionResult } from "./baseHandler";
import { EditorCapabilities } from "../detection/capabilities";

export class SlateHandler extends BaseHandler {
  constructor() {
    const slateCapabilities: Partial<EditorCapabilities> = {
      supportsClipboard: true,
      supportsDirectInsertion: true,
      supportsKeyboardEvents: true,
      supportsComposition: false,
      requiresFocus: true,
      requiresDelay: false,
      customEvents: ["input", "change", "slate-change"],
    };

    super(slateCapabilities);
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
        await this.dispatchSlateEvents(element, text);
        return {
          success: true,
          method: "slate-clipboard",
        };
      }

      // If clipboard fails, try direct insertion
      const directResult = await this.useDirectInsertion(element, text);
      if (directResult.success) {
        await this.dispatchSlateEvents(element, text);
        return {
          success: true,
          method: "slate-direct",
        };
      }

      // If both fail, try keyboard simulation
      const keyboardResult = await this.simulateKeyboardEvents(element, text);
      if (keyboardResult.success) {
        await this.dispatchSlateEvents(element, text);
        return {
          success: true,
          method: "slate-keyboard",
        };
      }

      // As a last resort, try to update Slate's internal state
      try {
        const slateEditor = (window as any).__SLATE_EDITOR__;
        if (slateEditor && typeof slateEditor.insertText === "function") {
          slateEditor.insertText(text);
          await this.dispatchSlateEvents(element, text);
          return {
            success: true,
            method: "slate-internal",
          };
        }
      } catch (error) {
        console.error("Failed to update Slate internal state:", error);
      }

      return {
        success: false,
        method: "slate",
        error: new Error("All Slate insertion methods failed"),
      };
    } catch (error) {
      return {
        success: false,
        method: "slate",
        error:
          error instanceof Error
            ? error
            : new Error("Unknown error in Slate handler"),
      };
    }
  }

  private async dispatchSlateEvents(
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
      new CustomEvent("slate-change", {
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
