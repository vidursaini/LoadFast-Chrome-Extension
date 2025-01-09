import { BaseHandler, InsertionResult } from "./baseHandler";
import { EditorCapabilities } from "../detection/capabilities";

export class QuillHandler extends BaseHandler {
  constructor() {
    const quillCapabilities: Partial<EditorCapabilities> = {
      supportsClipboard: true,
      supportsDirectInsertion: true,
      supportsKeyboardEvents: true,
      supportsComposition: false,
      requiresFocus: true,
      requiresDelay: false,
      customEvents: ["text-change", "input", "change"],
    };

    super(quillCapabilities);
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
        await this.dispatchQuillEvents(element, text);
        return {
          success: true,
          method: "quill-clipboard",
        };
      }

      // If clipboard fails, try direct insertion
      const directResult = await this.useDirectInsertion(element, text);
      if (directResult.success) {
        await this.dispatchQuillEvents(element, text);
        return {
          success: true,
          method: "quill-direct",
        };
      }

      // If both fail, try keyboard simulation
      const keyboardResult = await this.simulateKeyboardEvents(element, text);
      if (keyboardResult.success) {
        await this.dispatchQuillEvents(element, text);
        return {
          success: true,
          method: "quill-keyboard",
        };
      }

      // As a last resort, try to update Quill's internal state
      try {
        const quill = (window as any).Quill;
        if (quill) {
          const editorInstance = quill.find(element);
          if (editorInstance) {
            const range = editorInstance.getSelection();
            if (range) {
              editorInstance.insertText(range.index, text, "user");
              await this.dispatchQuillEvents(element, text);
              return {
                success: true,
                method: "quill-internal",
              };
            }
          }
        }
      } catch (error) {
        console.error("Failed to update Quill internal state:", error);
      }

      return {
        success: false,
        method: "quill",
        error: new Error("All Quill insertion methods failed"),
      };
    } catch (error) {
      return {
        success: false,
        method: "quill",
        error:
          error instanceof Error
            ? error
            : new Error("Unknown error in Quill handler"),
      };
    }
  }

  private async dispatchQuillEvents(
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
      new CustomEvent("text-change", {
        bubbles: true,
        detail: {
          type: "insert",
          content: text,
          source: "user",
        },
      }),
    ];

    for (const event of events) {
      await new Promise((resolve) => setTimeout(resolve, 10));
      element.dispatchEvent(event);
    }
  }
}
