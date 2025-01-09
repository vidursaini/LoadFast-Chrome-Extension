import { BaseHandler, InsertionResult } from "./baseHandler";
import { EditorCapabilities } from "../detection/capabilities";

export class ProseMirrorHandler extends BaseHandler {
  constructor() {
    const prosemirrorCapabilities: Partial<EditorCapabilities> = {
      supportsClipboard: true,
      supportsDirectInsertion: true,
      supportsKeyboardEvents: true,
      supportsComposition: false,
      requiresFocus: true,
      requiresDelay: false,
      customEvents: ["input", "change", "prosemirror-update"],
    };

    super(prosemirrorCapabilities);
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
        await this.dispatchProseMirrorEvents(element, text);
        return {
          success: true,
          method: "prosemirror-clipboard",
        };
      }

      // If clipboard fails, try direct insertion
      const directResult = await this.useDirectInsertion(element, text);
      if (directResult.success) {
        await this.dispatchProseMirrorEvents(element, text);
        return {
          success: true,
          method: "prosemirror-direct",
        };
      }

      // If both fail, try keyboard simulation
      const keyboardResult = await this.simulateKeyboardEvents(element, text);
      if (keyboardResult.success) {
        await this.dispatchProseMirrorEvents(element, text);
        return {
          success: true,
          method: "prosemirror-keyboard",
        };
      }

      return {
        success: false,
        method: "prosemirror",
        error: new Error("All ProseMirror insertion methods failed"),
      };
    } catch (error) {
      return {
        success: false,
        method: "prosemirror",
        error:
          error instanceof Error
            ? error
            : new Error("Unknown error in ProseMirror handler"),
      };
    }
  }

  private async dispatchProseMirrorEvents(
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
      new CustomEvent("prosemirror-update", {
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
