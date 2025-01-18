import { BaseHandler, InsertionResult } from "./baseHandler";
import { EditorCapabilities } from "../detection/capabilities";
import { getSiteConfig } from "../utils/siteConfig";

export class QuillHandler extends BaseHandler {
  protected config: SiteConfig;
  protected selectors: Record<string, string>;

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
    this.config = getSiteConfig(window.location.hostname);
    this.selectors = this.config.selectors;
  }

  public initialize(): boolean {
    try {
      // Basic initialization check
      if (!this.config || !this.selectors) {
        return false;
      }
      return true;
    } catch (error) {
      console.error(
        "[LoadFast] Failed to initialize ProseMirrorHandler:",
        error
      );
      return false;
    }
  }

  async insertText(
    element: HTMLElement,
    text: string
  ): Promise<InsertionResult> {
    try {
      const insertDelay = this.config.insertionDelay;
      const eventDelay = this.config.eventDelay;

      await this.waitForElement(element);

      // Try clipboard strategy with configured delay
      const clipboardResult = await this.useClipboardStrategy(element, text);
      if (clipboardResult.success) {
        await this.dispatchQuillEvents(element, text, eventDelay);
        return {
          success: true,
          method: "quill-clipboard",
        };
      }

      // If clipboard fails, try direct insertion
      const directResult = await this.useDirectInsertion(element, text);
      if (directResult.success) {
        await this.dispatchQuillEvents(element, text, eventDelay);
        return {
          success: true,
          method: "quill-direct",
        };
      }

      // If both fail, try keyboard simulation
      const keyboardResult = await this.simulateKeyboardEvents(element, text);
      if (keyboardResult.success) {
        await this.dispatchQuillEvents(element, text, eventDelay);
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
              await this.dispatchQuillEvents(element, text, eventDelay);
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
    text: string,
    delay: number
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
      element.dispatchEvent(event);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}
