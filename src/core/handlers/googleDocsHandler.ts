import { MonitoringHandler } from "./monitoringHandler";

export class GoogleDocsHandler {
  private static instance: GoogleDocsHandler;
  private monitoringHandler: MonitoringHandler;
  private buffer: TextBuffer;
  private isProcessing: boolean = false;

  private constructor() {
    this.monitoringHandler = new MonitoringHandler();
    this.buffer = new TextBuffer();
    this.setupListeners();
    console.log("[LoadFast] Google Docs handler initialized");
  }

  public static getInstance(): GoogleDocsHandler {
    if (!GoogleDocsHandler.instance) {
      GoogleDocsHandler.instance = new GoogleDocsHandler();
    }
    return GoogleDocsHandler.instance;
  }

  private setupListeners(): void {
    // Use capture phase to ensure we get events first
    document.addEventListener("keydown", this.handleKeydown.bind(this), true);

    // Also listen to the editor element directly
    const editor = document.querySelector(".kix-appview-editor");
    if (editor) {
      editor.addEventListener("keydown", this.handleKeydown.bind(this), true);
    }

    // Set up mutation observer to catch dynamic editor creation
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.addedNodes.length) {
          const editor = document.querySelector(".kix-appview-editor");
          if (editor) {
            editor.addEventListener(
              "keydown",
              this.handleKeydown.bind(this),
              true
            );
            observer.disconnect();
            break;
          }
        }
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    console.log("[LoadFast] Event listeners set up for Google Docs");
  }

  private handleKeydown(event: KeyboardEvent): void {
    console.log("[LoadFast] Keydown event received:", {
      key: event.key,
      target: event.target,
    });

    if (this.isProcessing) {
      console.log("[LoadFast] Skipping due to processing");
      return;
    }

    if (event.key.length === 1) {
      this.buffer.append(event.key);
      console.log("[LoadFast] Buffer updated:", this.buffer.getText());
      void this.checkTriggers();
    }
  }

  private isEditableElement(element: HTMLElement): boolean {
    const isEditable =
      element.classList.contains("kix-appview-editor") ||
      element.classList.contains("docs-texteventtarget-iframe") ||
      element.contentEditable === "true";

    console.log("[LoadFast] Checking if element is editable:", {
      element: element.tagName,
      classes: element.className,
      contentEditable: element.contentEditable,
      isEditable,
    });

    return isEditable;
  }

  private async checkTriggers(): Promise<void> {
    try {
      this.isProcessing = true;
      const result = await chrome.storage.sync.get(["snippets"]);
      const snippets = result.snippets || {};
      const bufferText = this.buffer.getText();

      console.log("[LoadFast] Checking triggers:", {
        buffer: bufferText,
        snippets,
        processingState: this.isProcessing,
      });

      for (const [trigger, content] of Object.entries(snippets)) {
        console.log("[LoadFast] Checking trigger:", {
          trigger,
          content,
          matches: bufferText.endsWith(trigger),
        });

        if (bufferText.endsWith(trigger)) {
          console.log("[LoadFast] Trigger matched:", trigger);
          const success = await this.insertText(
            content as string,
            trigger.length
          );
          console.log("[LoadFast] Insertion result:", {
            trigger,
            success,
          });

          if (success) {
            this.buffer.reset();
            console.log("[LoadFast] Buffer reset after successful insertion");
            break;
          }
        }
      }
    } catch (error) {
      console.error("[LoadFast] Error in checkTriggers:", error);
    } finally {
      this.isProcessing = false;
      console.log("[LoadFast] Trigger check completed, processing state reset");
    }
  }

  async insertText(text: string, triggerLength: number): Promise<boolean> {
    const editor = document.querySelector(".kix-appview-editor");
    if (!editor) return false;

    const result = await this.monitoringHandler.insertText(
      editor as HTMLElement,
      text
    );
    return result.success;
  }
}
