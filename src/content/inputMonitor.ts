import { TextBuffer } from "../core/expansion/textBuffer";
import { EditorDetector } from "../core/detection/editorDetector";
import { PlatformAnalyzer } from "../core/detection/platformAnalyzer";
import { ExpansionEngine } from "../core/expansion/engine";
import { MonitoringHandler } from "../core/handlers/monitoringHandler";
import { UniversalHandler } from "../core/handlers/universalHandler";

interface Snippet {
  trigger: string;
  label?: string;
  content: string;
  type: string;
}

export class InputMonitor {
  private buffer: TextBuffer;
  private activeElement: HTMLElement | null = null;
  private engine: ExpansionEngine;
  private isProcessing = false;

  constructor() {
    this.buffer = new TextBuffer();
    this.engine = new ExpansionEngine();
    this.setupEventListeners();
  }

  private setupEventListeners(): void {
    if (window.location.hostname.includes("docs.google.com")) {
      console.log("[LoadFast] Skipping InputMonitor setup for Google Docs");
      return;
    }

    document.addEventListener(
      "keydown",
      async (event) => {
        if (this.isProcessing) return;

        const target = event.target as HTMLElement;
        if (!this.isEditableElement(target)) return;

        this.activeElement = target;

        if (event.key.length === 1) {
          this.buffer.append(event.key);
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
      const result = await chrome.storage.local.get(["snippets"]);
      const snippets = result.snippets || {};
      const currentText = this.buffer.getText();

      console.log("[LoadFast] Checking triggers with buffer:", currentText);

      for (const [trigger, content] of Object.entries(snippets)) {
        if (currentText.endsWith(trigger)) {
          console.log("[LoadFast] Trigger matched:", trigger);
          const universalHandler = new UniversalHandler();
          const success = await universalHandler.insertText(
            this.activeElement,
            content as string,
            trigger.length
          );

          if (success) {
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

  private isEditableElement(element: HTMLElement): boolean {
    return (
      element instanceof HTMLInputElement ||
      element instanceof HTMLTextAreaElement ||
      element.isContentEditable ||
      element.getAttribute("role") === "textbox" ||
      element.getAttribute("contenteditable") === "true" ||
      element.getAttribute("data-text") === "true" ||
      element.classList.contains("public-DraftEditor-content") ||
      element.classList.contains("notranslate") ||
      element.querySelector('[contenteditable="true"]') !== null
    );
  }
}
