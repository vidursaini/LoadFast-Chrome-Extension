import { BaseHandler } from "./baseHandler";
import { GoogleDocsHandler } from "./googleDocsHandler";

export class UniversalHandler extends BaseHandler {
  constructor() {
    super({
      supportsClipboard: true,
      supportsDirectInsertion: true,
      supportsKeyboardEvents: true,
      supportsComposition: true,
      requiresFocus: true,
      requiresDelay: false,
    });
  }

  private static isProcessing = false;
  private static lastTriggerTime = 0;
  private static readonly TRIGGER_COOLDOWN = 500; // ms
  private isInitialized: boolean = false;

  constructor() {
    // Return existing instance if it exists
    if (UniversalHandler.instance) {
      console.log("[LoadFast] Returning existing UniversalHandler instance");
      return UniversalHandler.instance;
    }

    // Don't initialize on special sites
    if (this.isSpecialSite()) {
      console.log(
        "[LoadFast] Not initializing UniversalHandler on special site"
      );
      return this;
    }

    UniversalHandler.instance = this;
    this.isInitialized = true;
    console.log("[LoadFast] UniversalHandler initialized");
  }

  private isSpecialSite(): boolean {
    const hostname = window.location.hostname;
    return (
      hostname.includes("reddit.com") || hostname.includes("docs.google.com")
    );
  }

  public static getInstance(): UniversalHandler {
    if (!UniversalHandler.instance) {
      UniversalHandler.instance = new UniversalHandler();
    }
    return UniversalHandler.instance;
  }

  public static destroyInstance(): void {
    if (UniversalHandler.instance) {
      UniversalHandler.instance.destroy();
      UniversalHandler.instance = null;
    }
  }

  public destroy(): void {
    UniversalHandler.isProcessing = false;
    UniversalHandler.lastTriggerTime = 0;
    this.isInitialized = false;
    UniversalHandler.instance = null;
  }

  async insertText(
    element: HTMLElement,
    text: string
  ): Promise<InsertionResult> {
    const now = Date.now();
    if (
      now - UniversalHandler.lastTriggerTime <
      UniversalHandler.TRIGGER_COOLDOWN
    ) {
      return { success: false, method: "universal" };
    }
    if (UniversalHandler.isProcessing) {
      return { success: false, method: "universal" };
    }

    try {
      UniversalHandler.isProcessing = true;
      UniversalHandler.lastTriggerTime = now;

      if (window.location.hostname.includes("docs.google.com")) {
        const googleHandler = GoogleDocsHandler.getInstance();
        return await googleHandler.insertText(element, text);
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
        return { success: true, method: "universal" };
      }

      if (element.isContentEditable) {
        const selection = window.getSelection();
        if (!selection?.rangeCount)
          return { success: false, method: "universal" };

        const range = selection.getRangeAt(0);
        if (range.collapsed) {
          try {
            const container = range.startContainer;
            const offset = range.startOffset;

            if (container.nodeType === Node.TEXT_NODE) {
              const content = container.textContent || "";
              container.textContent =
                content.slice(0, offset - triggerLength) +
                content.slice(offset);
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
        return { success: true, method: "universal" };
      }

      return { success: false, method: "universal" };
    } catch (error) {
      return { success: false, method: "universal", error: error as Error };
    } finally {
      UniversalHandler.isProcessing = false;
    }
  }
}
