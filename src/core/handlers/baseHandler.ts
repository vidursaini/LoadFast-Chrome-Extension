import {
  EditorCapabilities,
  DEFAULT_CAPABILITIES,
} from "../detection/capabilities";
import { ClipboardManager } from "../../worker/clipboard/manager";
import { ClipboardFallback } from "../../worker/clipboard/fallback";

export interface InsertionResult {
  success: boolean;
  method: string;
  error?: Error;
}

export abstract class BaseHandler {
  protected capabilities: Required<EditorCapabilities>;
  protected clipboardManager: ClipboardManager;
  protected clipboardFallback: ClipboardFallback;

  constructor(capabilities: Partial<EditorCapabilities> = {}) {
    this.capabilities = {
      ...DEFAULT_CAPABILITIES,
      ...capabilities,
    };

    this.clipboardManager = new ClipboardManager();
    this.clipboardFallback = new ClipboardFallback();
  }

  abstract insertText(
    element: HTMLElement,
    text: string
  ): Promise<InsertionResult>;

  protected async waitForElement(element: HTMLElement): Promise<void> {
    if (!element.isConnected) {
      throw new Error("Element is not connected to the DOM");
    }

    if (this.capabilities.requiresFocus) {
      element.focus();
      await new Promise((resolve) => setTimeout(resolve, 10));
    }

    if (this.capabilities.requiresDelay) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }

  protected async useClipboardStrategy(
    element: HTMLElement,
    text: string
  ): Promise<InsertionResult> {
    if (!this.capabilities.supportsClipboard) {
      return {
        success: false,
        method: "clipboard",
        error: new Error("Clipboard strategy not supported"),
      };
    }

    try {
      // Try native clipboard API first
      const clipboardSuccess = await this.clipboardManager.setClipboardContent({
        text,
      });

      if (clipboardSuccess) {
        // Try to paste using execCommand
        try {
          const execSuccess = document.execCommand("paste");
          if (execSuccess) {
            return {
              success: true,
              method: "clipboard-exec",
            };
          }
        } catch (e) {
          console.log("execCommand paste failed, trying fallback");
        }

        // Try clipboard event
        const clipboardEvent = new ClipboardEvent("paste", {
          bubbles: true,
          cancelable: true,
          clipboardData: new DataTransfer(),
        });
        clipboardEvent.clipboardData?.setData("text/plain", text);

        const eventSuccess = element.dispatchEvent(clipboardEvent);
        if (eventSuccess) {
          return {
            success: true,
            method: "clipboard-event",
          };
        }
      }

      // Try fallback mechanism
      const fallbackSuccess = await this.clipboardFallback.copyToClipboard({
        text,
      });

      if (fallbackSuccess) {
        return {
          success: true,
          method: "clipboard-fallback",
        };
      }

      return {
        success: false,
        method: "clipboard",
        error: new Error("All clipboard methods failed"),
      };
    } catch (error) {
      return {
        success: false,
        method: "clipboard",
        error: error instanceof Error ? error : new Error("Unknown error"),
      };
    } finally {
      // Restore original clipboard content
      await this.clipboardManager.restoreClipboard().catch(console.error);
    }
  }

  protected async useDirectInsertion(
    element: HTMLElement,
    text: string
  ): Promise<InsertionResult> {
    if (!this.capabilities.supportsDirectInsertion) {
      return {
        success: false,
        method: "direct",
        error: new Error("Direct insertion not supported"),
      };
    }

    try {
      if (
        element instanceof HTMLInputElement ||
        element instanceof HTMLTextAreaElement
      ) {
        const start = element.selectionStart || 0;
        const end = element.selectionEnd || 0;
        element.setRangeText(text, start, end, "end");

        // Dispatch input event
        element.dispatchEvent(new Event("input", { bubbles: true }));
        element.dispatchEvent(new Event("change", { bubbles: true }));

        return {
          success: true,
          method: "direct-input",
        };
      }

      if (element.isContentEditable) {
        const selection = window.getSelection();
        if (selection && selection.rangeCount > 0) {
          const range = selection.getRangeAt(0);
          const textNode = document.createTextNode(text);
          range.deleteContents();
          range.insertNode(textNode);
          range.setStartAfter(textNode);
          range.setEndAfter(textNode);
          selection.removeAllRanges();
          selection.addRange(range);

          // Dispatch input event
          element.dispatchEvent(
            new InputEvent("input", {
              bubbles: true,
              data: text,
              inputType: "insertText",
            })
          );
          element.dispatchEvent(new Event("change", { bubbles: true }));

          return {
            success: true,
            method: "direct-contenteditable",
          };
        }
      }

      return {
        success: false,
        method: "direct",
        error: new Error("Unsupported element type for direct insertion"),
      };
    } catch (error) {
      return {
        success: false,
        method: "direct",
        error: error instanceof Error ? error : new Error("Unknown error"),
      };
    }
  }

  protected async simulateKeyboardEvents(
    element: HTMLElement,
    text: string
  ): Promise<InsertionResult> {
    if (!this.capabilities.supportsKeyboardEvents) {
      return {
        success: false,
        method: "keyboard",
        error: new Error("Keyboard events not supported"),
      };
    }

    try {
      for (const char of text) {
        const events = [
          new KeyboardEvent("keydown", {
            key: char,
            bubbles: true,
            cancelable: true,
          }),
          new KeyboardEvent("keypress", {
            key: char,
            bubbles: true,
            cancelable: true,
          }),
          new InputEvent("beforeinput", {
            inputType: "insertText",
            data: char,
            bubbles: true,
            cancelable: true,
          }),
          new InputEvent("input", {
            inputType: "insertText",
            data: char,
            bubbles: true,
          }),
          new KeyboardEvent("keyup", {
            key: char,
            bubbles: true,
            cancelable: true,
          }),
        ];

        for (const event of events) {
          const cancelled = !element.dispatchEvent(event);
          if (cancelled && event.cancelable) {
            return {
              success: false,
              method: "keyboard",
              error: new Error("Event was cancelled by the application"),
            };
          }
          await new Promise((resolve) => setTimeout(resolve, 5));
        }
      }

      return {
        success: true,
        method: "keyboard",
      };
    } catch (error) {
      return {
        success: false,
        method: "keyboard",
        error: error instanceof Error ? error : new Error("Unknown error"),
      };
    }
  }

  getCapabilities(): EditorCapabilities {
    return { ...this.capabilities };
  }

  cleanup(): void {
    this.clipboardManager.cleanup();
    this.clipboardFallback.cleanup();
  }
}
