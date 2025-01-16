import { BaseHandler } from "./baseHandler";
import { EditorType } from "../detection/editorDetector";

export class ChatGPTHandler extends BaseHandler {
  type = EditorType.ChatGPT;

  async insertText(
    element: HTMLElement,
    text: string
  ): Promise<InsertionResult> {
    try {
      if (!(element instanceof HTMLTextAreaElement)) return false;

      const start = element.selectionStart;
      const end = element.selectionEnd;
      const value = element.value;

      element.value =
        value.substring(0, start - 3) + text + value.substring(end);
      element.selectionStart = element.selectionEnd = start - 3 + text.length;

      // Trigger input event
      element.dispatchEvent(new Event("input", { bubbles: true }));
      return {
        success: true,
        method: "chatgpt",
      };
    } catch (error) {
      console.error("ChatGPT handler error:", error);
      return {
        success: false,
        method: "chatgpt",
      };
    }
  }
}
