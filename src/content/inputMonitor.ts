import { TextBuffer } from "../core/expansion/textBuffer";
import { EditorDetector } from "../core/detection/editorDetector";
import { PlatformAnalyzer } from "../core/detection/platformAnalyzer";
import { ExpansionEngine } from "../core/expansion/engine";
import { MonitoringHandler } from "../core/handlers/monitoringHandler";

interface Snippet {
  trigger: string;
  content: string;
  type: string;
}

export class InputMonitor {
  private buffer: TextBuffer;
  private engine: ExpansionEngine;
  private activeElement: HTMLElement | null = null;
  private observer: MutationObserver;
  private boundHandleInput: (e: Event) => void;

  constructor() {
    this.buffer = new TextBuffer();
    this.engine = new ExpansionEngine(new MonitoringHandler());
    this.boundHandleInput = this.handleInput.bind(this);
    this.observer = this.createObserver();
    this.setupListeners();
  }

  private createObserver(): MutationObserver {
    return new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.type === "childList") {
          mutation.addedNodes.forEach((node) => {
            if (node instanceof HTMLElement && this.isEditableElement(node)) {
              this.attachListeners(node);
            }
          });
        }
      });
    });
  }

  private setupListeners(): void {
    // Attach to existing editable elements
    document
      .querySelectorAll('input, textarea, [contenteditable="true"]')
      .forEach((element) => {
        if (element instanceof HTMLElement) {
          this.attachListeners(element);
        }
      });

    // Start observing for new elements
    this.observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    // Global event listeners for focus tracking
    document.addEventListener("focusin", (e) => {
      const target = e.target as HTMLElement;
      if (this.isEditableElement(target)) {
        this.activeElement = target;
      }
    });

    document.addEventListener("focusout", () => {
      this.activeElement = null;
      this.buffer.reset();
    });
  }

  private attachListeners(element: HTMLElement): void {
    const events = ["keydown", "keypress", "input", "paste", "compositionend"];

    events.forEach((eventType) => {
      element.addEventListener(eventType, this.boundHandleInput, true);
    });
  }

  private async handleInput(e: Event): void {
    const target = e.target as HTMLElement;
    if (!this.isEditableElement(target)) return;

    // Update active element
    this.activeElement = target;

    // Handle different types of input events
    let char = "";
    if (e instanceof KeyboardEvent && e.key.length === 1) {
      char = e.key;
    } else if (e instanceof InputEvent) {
      char = e.data || "";
    }

    if (char) {
      this.buffer.append(char);
      await this.checkForTriggers();
    }
  }

  private async checkForTriggers(): Promise<void> {
    if (!this.activeElement || this.buffer.isStale()) {
      this.buffer.reset();
      return;
    }

    try {
      const snippets = await this.getSnippets();
      for (const snippet of snippets) {
        if (this.buffer.hasTrigger(snippet.trigger)) {
          const success = await this.expandSnippet(snippet);
          if (success) {
            this.buffer.reset();
            break;
          }
        }
      }
    } catch (error) {
      console.error("Error checking triggers:", error);
    }
  }

  private async expandSnippet(snippet: Snippet): Promise<boolean> {
    if (!this.activeElement) return false;

    try {
      const result = await this.engine.expand(
        this.activeElement,
        snippet.content
      );

      if (result.success) {
        // Remove the trigger text
        this.buffer.removeTrigger(snippet.trigger);
        return true;
      }

      console.error("Expansion failed:", result.error);
      return false;
    } catch (error) {
      console.error("Error expanding snippet:", error);
      return false;
    }
  }

  private async getSnippets(): Promise<Snippet[]> {
    try {
      const result = await chrome.storage.sync.get(["snippets"]);
      return result.snippets || [];
    } catch (error) {
      console.error("Error loading snippets:", error);
      return [];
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

  cleanup(): void {
    this.observer.disconnect();
    document.removeEventListener("focusin", this.boundHandleInput, true);
    document.removeEventListener("focusout", this.boundHandleInput, true);
    this.buffer.reset();
    this.activeElement = null;
  }
}
