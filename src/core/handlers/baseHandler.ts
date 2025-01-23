import {
  EditorCapabilities,
  DEFAULT_CAPABILITIES,
} from "../detection/capabilities";
import { ClipboardManager } from "../../worker/clipboard/manager";
import { ClipboardFallback } from "../../worker/clipboard/fallback";
import { getSiteConfig, SiteConfig } from "../../config/siteConfig";
import {
  InsertOptions,
  InsertionResult,
} from "../formatting/types/FormattingTypes";
import { ClipboardData } from "../../worker/clipboard/manager";

export abstract class BaseHandler {
  protected config: SiteConfig;
  protected selectors: Record<string, string>;
  protected capabilities: EditorCapabilities;
  protected clipboardManager: ClipboardManager;
  protected clipboardFallback: ClipboardFallback;
  private readonly DEFAULT_FOCUS_DELAY = 10;
  private readonly DEFAULT_OPERATION_DELAY = 100;
  private readonly KEYBOARD_EVENT_DELAY = 5;
  protected isInitialized: boolean = false;

  constructor(capabilities: EditorCapabilities) {
    this.capabilities = capabilities;
    this.config = getSiteConfig(window.location.hostname);
    this.selectors = this.config.selectors;

    this.clipboardManager = new ClipboardManager();
    this.clipboardFallback = new ClipboardFallback();
  }

  abstract insertText(
    element: HTMLElement,
    text: string,
    options?: InsertOptions
  ): Promise<InsertionResult>;

  protected async waitForElement(element: HTMLElement): Promise<void> {
    if (!element.isConnected) {
      throw new Error("Element is not connected to the DOM");
    }

    try {
      if (this.capabilities.requiresFocus) {
        const activeElement = document.activeElement;
        element.focus();

        // Verify focus was actually received
        await new Promise<void>((resolve, reject) => {
          setTimeout(() => {
            if (document.activeElement !== element) {
              reject(new Error("Failed to focus element"));
            }
            resolve();
          }, this.DEFAULT_FOCUS_DELAY);
        });
      }

      if (this.capabilities.requiresDelay) {
        await new Promise((resolve) =>
          setTimeout(resolve, this.DEFAULT_OPERATION_DELAY)
        );
      }
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Unknown error occurred";
      throw new Error(`Element preparation failed: ${message}`);
    }
  }

  protected async convertToNativeFormat(
    text: string,
    options?: InsertOptions
  ): Promise<string> {
    if (!options?.format || options.format !== "html") {
      return text;
    }

    // Create a temporary div to parse HTML
    const tempDiv = document.createElement("div");
    tempDiv.innerHTML = text;

    // If editor has its own HTML handling, return as is
    if (this.capabilities.supportsHTML) {
      return text;
    }

    // Convert to editor's native format if needed
    if (this.capabilities.nativeFormat === "plaintext") {
      return tempDiv.textContent || text;
    }

    return text;
  }

  protected async useClipboardStrategy(
    element: HTMLElement,
    text: string,
    options?: InsertOptions
  ): Promise<InsertionResult> {
    if (!this.capabilities.supportsClipboard) {
      return {
        success: false,
        method: "clipboard",
        error: new Error("Clipboard strategy not supported"),
        details: {
          stage: "capability-check",
          timestamp: Date.now(),
        },
      };
    }

    const attemptedMethods: string[] = [];

    try {
      // Save original clipboard content
      const originalClipboard =
        await this.clipboardManager.getClipboardContent();

      // Set content type and prepare data
      const contentType =
        options?.format === "html" ? "text/html" : "text/plain";
      const clipboardData: ClipboardData = {
        text: options?.format === "html" ? text.replace(/<[^>]+>/g, "") : text,
        type: contentType,
      };

      // If HTML format, add HTML content
      if (options?.format === "html") {
        clipboardData.html = text;
      }

      // Try native clipboard API
      const clipboardSuccess = await this.clipboardManager.setClipboardContent(
        clipboardData
      );
      attemptedMethods.push("native-clipboard");

      if (clipboardSuccess) {
        // Try execCommand paste
        try {
          const execSuccess = document.execCommand("paste");
          attemptedMethods.push("execCommand");

          if (execSuccess) {
            return {
              success: true,
              method: "clipboard-exec",
              details: { attemptedMethods },
            };
          }
        } catch (e) {
          console.warn("execCommand paste failed:", e);
        }

        // Try clipboard event
        try {
          const clipboardEvent = new ClipboardEvent("paste", {
            bubbles: true,
            cancelable: true,
            clipboardData: new DataTransfer(),
          });

          if (clipboardEvent.clipboardData) {
            if (options?.format === "html") {
              clipboardEvent.clipboardData.setData("text/html", text);
              clipboardEvent.clipboardData.setData(
                "text/plain",
                text.replace(/<[^>]+>/g, "")
              );
            } else {
              clipboardEvent.clipboardData.setData("text/plain", text);
            }
            attemptedMethods.push("clipboard-event");

            const eventSuccess = element.dispatchEvent(clipboardEvent);
            if (eventSuccess) {
              return {
                success: true,
                method: "clipboard-event",
                details: { attemptedMethods },
              };
            }
          }
        } catch (e) {
          console.warn("Clipboard event failed:", e);
        }
      }

      // Try fallback mechanism
      attemptedMethods.push("clipboard-fallback");
      const fallbackSuccess = await this.clipboardFallback.copyToClipboard({
        text: options?.format === "html" ? text : text.replace(/<[^>]+>/g, ""),
        html: options?.format === "html" ? text : undefined,
      });

      if (fallbackSuccess) {
        return {
          success: true,
          method: "clipboard-fallback",
          details: { attemptedMethods },
        };
      }

      return {
        success: false,
        method: "clipboard",
        error: new Error("All clipboard methods failed"),
        details: {
          stage: "all-methods-failed",
          attemptedMethods,
          timestamp: Date.now(),
        },
      };
    } catch (error) {
      return {
        success: false,
        method: "clipboard",
        error: error instanceof Error ? error : new Error("Unknown error"),
        details: {
          stage: "unexpected-error",
          attemptedMethods,
          timestamp: Date.now(),
        },
      };
    } finally {
      // Restore original clipboard content
      await this.clipboardManager.restoreClipboard().catch((error) => {
        console.error("Failed to restore clipboard:", error);
      });
    }
  }

  protected async useDirectInsertion(
    element: HTMLElement,
    text: string,
    options?: InsertOptions
  ): Promise<InsertionResult> {
    if (!this.capabilities.supportsDirectInsertion) {
      return {
        success: false,
        method: "direct",
        error: new Error("Direct insertion not supported"),
        details: { stage: "capability-check" },
      };
    }

    try {
      if (
        element instanceof HTMLInputElement ||
        element instanceof HTMLTextAreaElement
      ) {
        const start = element.selectionStart ?? 0;
        const end = element.selectionEnd ?? 0;

        // Save current scroll position
        const scrollTop = element.scrollTop;

        element.setRangeText(text, start, end, "end");

        // Restore scroll position to prevent jumping
        element.scrollTop = scrollTop;

        // Dispatch events
        const events = [
          new Event("input", { bubbles: true }),
          new Event("change", { bubbles: true }),
        ];

        for (const event of events) {
          element.dispatchEvent(event);
        }

        return {
          success: true,
          method: "direct-input",
        };
      }

      if (element.isContentEditable) {
        const selection = window.getSelection();
        if (!selection) {
          throw new Error("No selection available");
        }

        if (selection.rangeCount === 0) {
          throw new Error("No range available");
        }

        const range = selection.getRangeAt(0);

        // Handle HTML content if format is specified
        if (options?.format === "html") {
          const temp = document.createElement("div");
          temp.innerHTML = text;

          range.deleteContents();
          range.insertNode(temp.firstChild || document.createTextNode(text));
        } else {
          const textNode = document.createTextNode(text);
          range.deleteContents();
          range.insertNode(textNode);
        }

        // Dispatch events
        const events = [
          new InputEvent("input", {
            bubbles: true,
            data: text,
            inputType: "insertText",
          }),
          new Event("change", { bubbles: true }),
        ];

        for (const event of events) {
          element.dispatchEvent(event);
        }

        return {
          success: true,
          method: "direct-contenteditable",
        };
      }

      return {
        success: false,
        method: "direct",
        error: new Error("Unsupported element type for direct insertion"),
        details: { stage: "element-type-check" },
      };
    } catch (error) {
      return {
        success: false,
        method: "direct",
        error: error instanceof Error ? error : new Error("Unknown error"),
        details: {
          stage: "insertion-attempt",
          timestamp: Date.now(),
        },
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
        details: { stage: "capability-check" },
      };
    }

    const attemptedChars: string[] = [];

    try {
      for (const char of text) {
        attemptedChars.push(char);

        const events = [
          new KeyboardEvent("keydown", {
            key: char,
            code: `Key${char.toUpperCase()}`,
            bubbles: true,
            cancelable: true,
          }),
          new KeyboardEvent("keypress", {
            key: char,
            code: `Key${char.toUpperCase()}`,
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
            code: `Key${char.toUpperCase()}`,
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
              error: new Error(
                `Event '${event.type}' was cancelled by the application`
              ),
              details: {
                stage: "event-dispatch",
                attemptedChars: attemptedChars.join(""),
                timestamp: Date.now(),
              },
            };
          }
          await new Promise((resolve) =>
            setTimeout(resolve, this.KEYBOARD_EVENT_DELAY)
          );
        }
      }

      return {
        success: true,
        method: "keyboard",
        details: {
          stage: "complete",
          attemptedChars: attemptedChars.join(""),
        },
      };
    } catch (error) {
      return {
        success: false,
        method: "keyboard",
        error: error instanceof Error ? error : new Error("Unknown error"),
        details: {
          stage: "keyboard-simulation",
          attemptedChars: attemptedChars.join(""),
          timestamp: Date.now(),
        },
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

  public static getInstance(): BaseHandler {
    throw new Error("getInstance must be implemented by handler");
  }

  public abstract initialize(): boolean;

  public isHandlerInitialized(): boolean {
    return this.isInitialized;
  }
}
