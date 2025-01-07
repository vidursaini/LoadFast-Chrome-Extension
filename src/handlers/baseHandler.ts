import { EditorType } from "../types/editor";

export interface TextInsertionStrategy {
  insertText(element: HTMLElement, text: string): Promise<boolean>;
  cleanup(): void;
}

export abstract class BaseHandler implements TextInsertionStrategy {
  protected element: HTMLElement | null = null;
  protected originalText: string = "";

  abstract insertText(element: HTMLElement, text: string): Promise<boolean>;

  cleanup(): void {
    this.element = null;
    this.originalText = "";
  }

  protected async simulateKeyboardEvents(
    element: HTMLElement,
    text: string
  ): Promise<void> {
    const events = ["keydown", "keypress", "keyup", "input"];

    for (const char of text) {
      for (const eventType of events) {
        const event = new KeyboardEvent(eventType, {
          key: char,
          bubbles: true,
          cancelable: true,
          composed: true,
        });
        element.dispatchEvent(event);
      }
      await new Promise((resolve) => setTimeout(resolve, 10)); // Small delay between characters
    }
  }

  protected async useClipboardStrategy(
    element: HTMLElement,
    text: string
  ): Promise<boolean> {
    const originalClipboard = await navigator.clipboard
      .readText()
      .catch(() => "");

    try {
      await navigator.clipboard.writeText(text);

      const pasteEvent = new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData: new DataTransfer(),
      });

      element.dispatchEvent(pasteEvent);

      // Restore original clipboard content
      await navigator.clipboard.writeText(originalClipboard);
      return true;
    } catch (error) {
      console.error("Clipboard strategy failed:", error);
      return false;
    }
  }
}
