import { ExpansionEngine } from "./content/expansionEngine";
import { TextBuffer } from "./content/textBuffer";
import { UniversalHandler } from "./core/handlers/universalHandler";

class ContentScript {
  private engine: ExpansionEngine;
  private buffer: TextBuffer;
  private isProcessing: boolean;
  private activeElement: HTMLElement | null;

  constructor() {
    this.engine = new ExpansionEngine();
    this.buffer = new TextBuffer();
    this.isProcessing = false;
    this.activeElement = null;
    this.setupEventListeners();
  }

  private setupEventListeners(): void {
    // Listen for input events
    document.addEventListener(
      "input",
      async (e: Event) => {
        if (this.isProcessing) return;

        const target = e.target as HTMLElement;
        if (!this.isEditableElement(target)) return;

        this.activeElement = target;

        if (e instanceof InputEvent && e.data) {
          this.buffer.append(e.data);
          await this.checkForTriggers();
        }
      },
      true
    );
  }

  private async checkForTriggers(): Promise<void> {
    if (!this.activeElement) return;

    try {
      this.isProcessing = true;
      const snippets = await this.getSnippets();
      const bufferText = this.buffer.getText();

      for (const [trigger, content] of Object.entries(snippets)) {
        if (bufferText.endsWith(trigger)) {
          console.log("[LoadFast] Trigger matched:", trigger);
          const handler = new UniversalHandler();

          if (
            await handler.insertText(
              this.activeElement,
              content,
              trigger.length
            )
          ) {
            this.buffer.reset();
            break;
          }
        }
      }
    } catch (error) {
      console.error("[LoadFast] Error checking triggers:", error);
    } finally {
      this.isProcessing = false;
    }
  }

  private async getSnippets(): Promise<Record<string, string>> {
    try {
      const result = await chrome.storage.sync.get(["snippets"]);
      return result.snippets || {};
    } catch (error) {
      console.error("[LoadFast] Error getting snippets:", error);
      return {};
    }
  }

  private isEditableElement(element: HTMLElement): boolean {
    return (
      element instanceof HTMLInputElement ||
      element instanceof HTMLTextAreaElement ||
      element.isContentEditable ||
      element.getAttribute("role") === "textbox" ||
      element.getAttribute("contenteditable") === "true"
    );
  }
}

// Initialize content script
console.log("[LoadFast] Content script starting...");
new ContentScript();
