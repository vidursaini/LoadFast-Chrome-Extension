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
      const editorRoot = element.closest(
        '[contenteditable="true"][role="textbox"]'
      );
      if (!editorRoot)
        return {
          success: false,
          method: "lexical",
          error: new Error("No editor root"),
        };

      // Get selection and range
      const selection = window.getSelection();
      const range = selection?.getRangeAt(0);
      if (!range)
        return {
          success: false,
          method: "lexical",
          error: new Error("No range"),
        };

      // Delete trigger character
      const triggerPos = range.startOffset;
      if (triggerPos > 0) {
        range.setStart(range.startContainer, triggerPos - 1);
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

      // Dispatch necessary events
      const events = [
        new InputEvent("beforeinput", {
          inputType: "insertText",
          data: text,
          bubbles: true,
        }),
        new InputEvent("input", {
          inputType: "insertText",
          data: text,
          bubbles: true,
        }),
      ];

      for (const event of events) {
        editorRoot.dispatchEvent(event);
      }

      return { success: true, method: "lexical" };
    } catch (error) {
      console.error("Lexical insertion failed:", error);
      return { success: false, method: "lexical", error: error as Error };
    }
  }
}
