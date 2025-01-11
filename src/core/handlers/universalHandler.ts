import { GoogleDocsHandler } from "./googleDocsHandler";

export class UniversalHandler {
  private static isProcessing = false;
  private static lastTriggerTime = 0;
  private static readonly TRIGGER_COOLDOWN = 500; // ms

  async insertText(
    element: HTMLElement,
    text: string,
    triggerLength: number
  ): Promise<boolean> {
    const now = Date.now();

    // Prevent multiple triggers within cooldown period
    if (
      now - UniversalHandler.lastTriggerTime <
      UniversalHandler.TRIGGER_COOLDOWN
    ) {
      console.log("[LoadFast] Skipping trigger due to cooldown");
      return false;
    }

    // Prevent multiple simultaneous insertions
    if (UniversalHandler.isProcessing) {
      console.log("[LoadFast] Already processing an insertion, skipping");
      return false;
    }

    try {
      UniversalHandler.isProcessing = true;
      UniversalHandler.lastTriggerTime = now;

      // Check if it's Google Docs
      if (window.location.hostname.includes("docs.google.com")) {
        const googleHandler = GoogleDocsHandler.getInstance();
        return await googleHandler.insertText(text, triggerLength);
      }

      // Handle regular inputs
      if (
        element instanceof HTMLInputElement ||
        element instanceof HTMLTextAreaElement
      ) {
        const start = element.selectionStart || 0;
        const end = element.selectionEnd || 0;

        const deleteLength = start === end ? triggerLength : 0;
        const startPos = start - deleteLength;

        element.setRangeText(text, startPos, end);
        element.selectionStart = element.selectionEnd = startPos + text.length;

        const inputEvent = new InputEvent("input", {
          bubbles: true,
          cancelable: true,
          inputType: "insertText",
          data: text,
        });

        element.dispatchEvent(inputEvent);
        return true;
      }

      // Handle contentEditable
      if (element.isContentEditable) {
        const selection = window.getSelection();
        if (!selection?.rangeCount) return false;

        const range = selection.getRangeAt(0);

        if (range.collapsed) {
          try {
            const container = range.startContainer;
            const offset = range.startOffset;

            if (container.nodeType === Node.TEXT_NODE) {
              const content = container.textContent || "";
              const newText =
                content.slice(0, offset - triggerLength) +
                content.slice(offset);
              container.textContent = newText;
              range.setStart(container, offset - triggerLength);
            }
          } catch (error) {
            console.error("[LoadFast] Error removing trigger:", error);
          }
        }

        const textNode = document.createTextNode(text);
        range.deleteContents();
        range.insertNode(textNode);

        range.selectNode(textNode);
        range.collapse(false);
        selection.removeAllRanges();
        selection.addRange(range);

        const inputEvent = new InputEvent("input", {
          bubbles: true,
          cancelable: true,
          inputType: "insertText",
          data: text,
        });

        element.dispatchEvent(inputEvent);
        return true;
      }

      return false;
    } catch (error) {
      console.error("[LoadFast] Error in universal handler:", error);
      return false;
    } finally {
      UniversalHandler.isProcessing = false;
    }
  }
}
