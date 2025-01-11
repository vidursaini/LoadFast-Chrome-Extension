import { BaseHandler, InsertionResult } from "./baseHandler";
import { EditorCapabilities } from "../detection/capabilities";

interface LexicalElement extends HTMLElement {
  __lexicalEditor?: any;
}

export class LexicalHandler extends BaseHandler {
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
  }

  async insertText(
    element: HTMLElement,
    text: string
  ): Promise<InsertionResult> {
    try {
      // Find editor root with multiple possible selectors
      const editorRoot =
        element.closest('[contenteditable="true"][role="textbox"]') ||
        element.closest('[data-lexical-editor="true"]') ||
        element.closest(".notion-frame") ||
        element;

      if (!editorRoot) {
        return {
          success: false,
          method: "lexical",
          error: new Error("No editor root"),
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
      await this.dispatchLexicalEvents(editorRoot as HTMLElement, text);

      return { success: true, method: "lexical" };
    } catch (error) {
      console.error("Lexical insertion failed:", error);
      return { success: false, method: "lexical", error: error as Error };
    }
  }

  private async dispatchLexicalEvents(element: HTMLElement, text: string) {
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
      // Small delay to ensure event processing
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
  }
}
