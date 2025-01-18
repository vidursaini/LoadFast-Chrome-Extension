import { BaseHandler, InsertionResult } from "./baseHandler";
import { EditorCapabilities } from "../detection/capabilities";
import { getSiteConfig } from "../utils/siteConfig";

interface DraftElement extends HTMLElement {
  __draftEditor?: any;
}

export class DraftHandler extends BaseHandler {
  protected config: SiteConfig;
  protected selectors: Record<string, string>;

  constructor() {
    const draftCapabilities: Partial<EditorCapabilities> = {
      supportsClipboard: true,
      supportsDirectInsertion: false,
      supportsKeyboardEvents: true,
      supportsComposition: true,
      requiresFocus: true,
      requiresDelay: true,
      customEvents: ["input", "change", "draft-update"],
      preventDefaultEvents: ["keydown", "paste"],
      hasCustomPaste: true,
    };

    super(draftCapabilities);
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
        await this.dispatchDraftEvents(element, text, eventDelay);
        return {
          success: true,
          method: "draft-clipboard",
        };
      }

      // Try to get Draft.js editor instance
      const draftEditor = this.getDraftEditor(element);
      if (draftEditor) {
        try {
          await this.insertWithDraftAPI(draftEditor, text);
          await this.dispatchDraftEvents(element, text, eventDelay);
          return {
            success: true,
            method: "draft-api",
          };
        } catch (error) {
          console.error("Failed to insert using Draft.js API:", error);
        }
      }

      // Draft.js doesn't support direct insertion, so skip that

      // Try keyboard simulation as last resort
      const keyboardResult = await this.simulateKeyboardEvents(element, text);
      if (keyboardResult.success) {
        await this.dispatchDraftEvents(element, text, eventDelay);
        return {
          success: true,
          method: "draft-keyboard",
        };
      }

      return {
        success: false,
        method: "draft",
        error: new Error("All Draft.js insertion methods failed"),
      };
    } catch (error) {
      return {
        success: false,
        method: "draft",
        error:
          error instanceof Error
            ? error
            : new Error("Unknown error in Draft.js handler"),
      };
    }
  }

  private getDraftEditor(element: HTMLElement): any {
    // Try to get editor from window.__draftEditor
    const win = window as any;
    if (win.__draftEditor) {
      return win.__draftEditor;
    }

    // Try to get editor from element's data
    if (element.dataset.draftEditor) {
      try {
        return JSON.parse(element.dataset.draftEditor);
      } catch {
        // Ignore parse errors
      }
    }

    // Try to get editor from parent elements
    let current = element as DraftElement;
    while (current && current !== document.body) {
      if (current.__draftEditor) {
        return current.__draftEditor;
      }
      current = current.parentElement as DraftElement;
    }

    // Try to find editor by class name
    const editorRoot = element.closest(".DraftEditor-root");
    if (editorRoot && (editorRoot as DraftElement).__draftEditor) {
      return (editorRoot as DraftElement).__draftEditor;
    }

    return null;
  }

  private async insertWithDraftAPI(editor: any, text: string): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        const editorState = editor.getEditorState();
        const selection = editorState.getSelection();
        const contentState = editorState.getCurrentContent();

        // Create new content state with inserted text
        const newContentState = contentState.createEntity(
          "INSERT_CHARACTERS",
          "IMMUTABLE",
          { text }
        );

        const newEditorState = editor.createWithContent(newContentState);
        editor.update(newEditorState);

        // Force update to ensure changes are applied
        setTimeout(() => {
          editor.forceUpdate();
          resolve();
        }, 50);
      } catch (error) {
        reject(error);
      }
    });
  }

  private async dispatchDraftEvents(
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
      new CustomEvent("draft-update", {
        bubbles: true,
        detail: { type: "insert", content: text },
      }),
    ];

    // Draft.js requires delays between events
    for (const event of events) {
      element.dispatchEvent(event);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}
