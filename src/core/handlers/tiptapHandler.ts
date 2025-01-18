import { BaseHandler, InsertionResult } from "./baseHandler";
import { EditorCapabilities } from "../detection/capabilities";
import { getSiteConfig } from "../../config/siteConfig";
import { SiteConfig } from "../../config/siteConfig";

export class TipTapHandler extends BaseHandler {
  protected config: SiteConfig;
  protected selectors: Record<string, string>;
  private static instance: TipTapHandler | null = null;
  private _isInitialized: boolean = false;

  constructor() {
    const tiptapCapabilities: Partial<EditorCapabilities> = {
      supportsClipboard: true,
      supportsDirectInsertion: true,
      supportsKeyboardEvents: true,
      supportsComposition: true,
      requiresFocus: true,
      requiresDelay: true,
      customEvents: ["input", "change", "tiptap:update"],
      preventDefaultEvents: ["keydown", "paste"],
      hasCustomPaste: true,
    };

    super(tiptapCapabilities);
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

      // Find editor root with configured selectors
      const editorRoot = element.closest(this.selectors.editor) || element;

      if (!editorRoot) {
        return {
          success: false,
          method: "tiptap",
          error: new Error("No editor root found"),
        };
      }

      // Wait for the element to be properly mounted
      await this.waitForElement(editorRoot);

      // Try clipboard strategy first
      const clipboardResult = await this.useClipboardStrategy(editorRoot, text);
      if (clipboardResult.success) {
        await this.dispatchTipTapEvents(editorRoot, text, eventDelay);
        return {
          success: true,
          method: "tiptap-clipboard",
        };
      }

      // If clipboard fails, try direct insertion
      const directResult = await this.useDirectInsertion(editorRoot, text);
      if (directResult.success) {
        await this.dispatchTipTapEvents(editorRoot, text, eventDelay);
        return {
          success: true,
          method: "tiptap-direct",
        };
      }

      // If both fail, try keyboard simulation
      const keyboardResult = await this.simulateKeyboardEvents(
        editorRoot,
        text
      );
      if (keyboardResult.success) {
        await this.dispatchTipTapEvents(editorRoot, text, eventDelay);
        return {
          success: true,
          method: "tiptap-keyboard",
        };
      }

      // As a last resort, try to update TipTap's internal state
      try {
        const editor = (window as any).tiptapEditor;
        if (editor && typeof editor.commands?.insertContent === "function") {
          editor.commands.insertContent(text);
          await this.dispatchTipTapEvents(editorRoot, text, eventDelay);
          return {
            success: true,
            method: "tiptap-internal",
          };
        }
      } catch (error) {
        console.error("Failed to update TipTap internal state:", error);
      }

      return {
        success: false,
        method: "tiptap",
        error: new Error("All TipTap insertion methods failed"),
      };
    } catch (error) {
      console.error("[LoadFast] TipTap insertion failed:", error);
      return { success: false, method: "tiptap", error: error as Error };
    }
  }

  private async dispatchTipTapEvents(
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
      new CustomEvent("tiptap:update", {
        bubbles: true,
        detail: { type: "insert", text },
      }),
    ];

    for (const event of events) {
      element.dispatchEvent(event);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}
