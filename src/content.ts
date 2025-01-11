import { ExpansionEngine } from "./content/expansionEngine";
import { TextBuffer } from "./content/textBuffer";
import { UniversalHandler } from "./core/handlers/universalHandler";
import { GoogleDocsHandler } from "./core/handlers/googleDocsHandler";

class ContentScript {
  private engine: ExpansionEngine;
  private buffer: TextBuffer;
  private isProcessing: boolean;
  private activeElement: HTMLElement | null;
  private isGoogleDocs: boolean;

  constructor() {
    this.engine = new ExpansionEngine();
    this.buffer = new TextBuffer();
    this.isProcessing = false;
    this.activeElement = null;
    this.isGoogleDocs = window.location.hostname.includes("docs.google.com");
    this.setupEventListeners();
  }

  private setupEventListeners(): void {
    // For Google Docs, we need to listen to keydown events
    if (this.isGoogleDocs) {
      document.addEventListener(
        "keydown",
        async (e: KeyboardEvent) => {
          if (this.isProcessing) return;

          const target = e.target as HTMLElement;
          if (!this.isEditableElement(target)) return;

          this.activeElement = target;

          if (e.key.length === 1) {
            console.log("[LoadFast] Key pressed in Google Docs:", e.key);
            this.buffer.append(e.key);
            await this.checkForTriggers();
          }
        },
        true
      );
    } else {
      // For other sites, use input events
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
  }
  private isEditableElement(element: HTMLElement): boolean {
    if (this.isGoogleDocs) {
      // Google Docs specific checks
      return (
        element.classList.contains("kix-appview-editor") ||
        element.classList.contains("docs-texteventtarget-iframe") ||
        element.contentEditable === "true"
      );
    }

    return (
      element instanceof HTMLInputElement ||
      element instanceof HTMLTextAreaElement ||
      element.isContentEditable ||
      element.getAttribute("role") === "textbox" ||
      element.getAttribute("contenteditable") === "true"
    );
  }

  private async checkForTriggers(): Promise<void> {
    if (!this.activeElement) return;

    try {
      this.isProcessing = true;
      const snippets = await this.getSnippets();
      const bufferText = this.buffer.getText();

      console.log("[LoadFast] Checking triggers:", {
        buffer: bufferText,
        snippets: snippets,
      });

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
}

// Initialize appropriate handler based on site
if (window.location.hostname.includes("docs.google.com")) {
  console.log("[LoadFast] Initializing Google Docs handler");
  new GoogleDocsHandler();
} else {
  console.log("[LoadFast] Initializing universal handler");
  new ContentScript();
}

// Initialize content script
console.log("[LoadFast] Content script starting...");
new ContentScript();
