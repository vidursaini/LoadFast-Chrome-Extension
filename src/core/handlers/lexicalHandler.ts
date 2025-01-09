import { BaseHandler, InsertionResult } from "./baseHandler";
import { EditorCapabilities } from "../detection/capabilities";

interface LexicalElement extends HTMLElement {
  __lexicalEditor?: any;
}

export class LexicalHandler extends BaseHandler {
  constructor() {
    const lexicalCapabilities: Partial<EditorCapabilities> = {
      supportsClipboard: true,
      supportsDirectInsertion: true,
      supportsKeyboardEvents: true,
      supportsComposition: true,
      requiresFocus: true,
      requiresDelay: false,
      customEvents: ["input", "change", "lexical-update"],
      preventDefaultEvents: ["keydown", "paste"],
      hasCustomPaste: true,
    };

    super(lexicalCapabilities);
  }

  async insertText(
    element: HTMLElement,
    text: string
  ): Promise<InsertionResult> {
    try {
      // Wait for the element to be properly mounted
      await this.waitForElement(element);

      // Try to get Lexical editor instance
      const lexicalEditor = this.getLexicalEditor(element);
      if (lexicalEditor) {
        try {
          await this.insertWithLexicalAPI(lexicalEditor, text);
          await this.dispatchLexicalEvents(element, text);
          return {
            success: true,
            method: "lexical-api",
          };
        } catch (error) {
          console.error("Failed to insert using Lexical API:", error);
        }
      }

      // Try clipboard strategy first
      const clipboardResult = await this.useClipboardStrategy(element, text);
      if (clipboardResult.success) {
        await this.dispatchLexicalEvents(element, text);
        return {
          success: true,
          method: "lexical-clipboard",
        };
      }

      // If clipboard fails, try direct insertion
      const directResult = await this.useDirectInsertion(element, text);
      if (directResult.success) {
        await this.dispatchLexicalEvents(element, text);
        return {
          success: true,
          method: "lexical-direct",
        };
      }

      // If both fail, try keyboard simulation
      const keyboardResult = await this.simulateKeyboardEvents(element, text);
      if (keyboardResult.success) {
        await this.dispatchLexicalEvents(element, text);
        return {
          success: true,
          method: "lexical-keyboard",
        };
      }

      return {
        success: false,
        method: "lexical",
        error: new Error("All Lexical insertion methods failed"),
      };
    } catch (error) {
      return {
        success: false,
        method: "lexical",
        error:
          error instanceof Error
            ? error
            : new Error("Unknown error in Lexical handler"),
      };
    }
  }

  private getLexicalEditor(element: HTMLElement): any {
    // Try to get editor from window.__lexicalEditor
    const win = window as any;
    if (win.__lexicalEditor) {
      return win.__lexicalEditor;
    }

    // Try to get editor from element's data
    if (element.dataset.lexicalEditor) {
      try {
        return JSON.parse(element.dataset.lexicalEditor);
      } catch {
        // Ignore parse errors
      }
    }

    // Try to get editor from parent elements
    let current = element as LexicalElement;
    while (current && current !== document.body) {
      if (current.__lexicalEditor) {
        return current.__lexicalEditor;
      }
      current = current.parentElement as LexicalElement;
    }

    return null;
  }

  private async insertWithLexicalAPI(editor: any, text: string): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        editor.update(() => {
          const selection = editor.getSelection();
          if (selection) {
            selection.insertText(text);
          } else {
            const root = editor.getRootElement();
            if (root) {
              root.textContent = text;
            }
          }
        });
        resolve();
      } catch (error) {
        reject(error);
      }
    });
  }

  private async dispatchLexicalEvents(
    element: HTMLElement,
    text: string
  ): Promise<void> {
    const events = [
      new InputEvent("input", {
        bubbles: true,
        data: text,
        inputType: "insertText",
      }),
      new Event("change", { bubbles: true }),
      new CustomEvent("lexical-update", {
        bubbles: true,
        detail: { type: "insert", content: text },
      }),
    ];

    for (const event of events) {
      await new Promise((resolve) => setTimeout(resolve, 10));
      element.dispatchEvent(event);
    }
  }
}
