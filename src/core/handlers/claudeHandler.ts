import { BaseHandler } from "./baseHandler";
import { EditorType } from "../detection/editorDetector";

export class ClaudeHandler extends BaseHandler {
  type = EditorType.Claude;

  async insertText(
    element: HTMLElement,
    text: string
  ): Promise<InsertionResult> {
    try {
      const selection = window.getSelection();
      if (!selection || !selection.rangeCount) return false;

      const range = selection.getRangeAt(0);

      // Get the current text and cursor position
      const currentText = range.startContainer.textContent || "";
      const cursorPos = range.startOffset;

      // Create text node with new content
      const textNode = document.createTextNode(text);

      // Delete the trigger text (last few characters)
      range.setStart(range.startContainer, cursorPos);
      range.deleteContents();

      // Insert the new content
      range.insertNode(textNode);

      // Move cursor to end
      range.setStartAfter(textNode);
      range.setEndAfter(textNode);
      selection.removeAllRanges();
      selection.addRange(range);

      // Trigger input event
      element.dispatchEvent(new Event("input", { bubbles: true }));
      return {
        success: true,
        method: "claude",
      };
    } catch (error) {
      console.error("Claude handler error:", error);
      return {
        success: false,
        method: "claude",
      };
    }
  }
}
