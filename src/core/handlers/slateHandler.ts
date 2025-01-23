import { BaseHandler } from "./baseHandler";
import { EditorCapabilities } from "../detection/capabilities";
import { getSiteConfig, SiteConfig } from "../../config/siteConfig";
import { InsertionResult } from "../formatting/types/FormattingTypes";

export class SlateHandler extends BaseHandler {
  protected config: SiteConfig;
  protected selectors: Record<string, string>;
  private static instance: SlateHandler | null = null;
  private _isInitialized: boolean = false;

  constructor() {
    const slateCapabilities: Partial<EditorCapabilities> = {
      supportsClipboard: true,
      supportsDirectInsertion: true,
      supportsKeyboardEvents: true,
      supportsComposition: true,
      requiresFocus: true,
      requiresDelay: true,
      customEvents: ["input", "change", "slate-change"],
      preventDefaultEvents: ["keydown", "paste"],
      hasCustomPaste: true,
    };

    super(slateCapabilities);
    this.config = getSiteConfig(window.location.hostname);
    this.selectors = this.config.selectors;
  }

  async insertText(
    element: HTMLElement,
    text: string
  ): Promise<InsertionResult> {
    try {
      const insertDelay = this.config.insertionDelay;
      const eventDelay = this.config.eventDelay;

      // Find editor root with configured selectors
      const editorRoot = element.closest(this.selectors.editor) || element;

      if (!editorRoot) {
        return {
          success: false,
          method: "slate",
          error: new Error("No editor root found"),
        };
      }

      // Wait for the element to be properly mounted
      await this.waitForElement(editorRoot);

      // Try clipboard strategy first
      const clipboardResult = await this.useClipboardStrategy(editorRoot, text);
      if (clipboardResult.success) {
        await this.dispatchSlateEvents(editorRoot, text, eventDelay);
        return { success: true, method: "slate-clipboard" };
      }

      // If clipboard fails, try direct insertion
      const directResult = await this.useDirectInsertion(editorRoot, text);
      if (directResult.success) {
        await this.dispatchSlateEvents(editorRoot, text, eventDelay);
        return { success: true, method: "slate-direct" };
      }

      // If both fail, try keyboard simulation
      const keyboardResult = await this.simulateKeyboardEvents(
        editorRoot,
        text
      );
      if (keyboardResult.success) {
        await this.dispatchSlateEvents(editorRoot, text, eventDelay);
        return { success: true, method: "slate-keyboard" };
      }

      // As a last resort, try to update Slate's internal state
      try {
        const slateEditor = (window as any).__SLATE_EDITOR__;
        if (slateEditor && typeof slateEditor.insertText === "function") {
          slateEditor.insertText(text);
          await this.dispatchSlateEvents(editorRoot, text, eventDelay);
          return { success: true, method: "slate-internal" };
        }
      } catch (error) {
        console.error("Failed to update Slate internal state:", error);
      }

      return {
        success: false,
        method: "slate",
        error: new Error("All Slate insertion methods failed"),
      };
    } catch (error) {
      console.error("[LoadFast] Slate insertion failed:", error);
      return { success: false, method: "slate", error: error as Error };
    }
  }

  private async dispatchSlateEvents(
    element: HTMLElement,
    text: string,
    delay: number
  ) {
    const events = [
      new InputEvent("beforeinput", {
        inputType: "insertText",
        data: text,
        bubbles: true,
        cancelable: true,
      }),
      new CustomEvent("slate-change", {
        bubbles: true,
        detail: { type: "insert-text", text },
      }),
    ];

    for (const event of events) {
      element.dispatchEvent(event);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}
