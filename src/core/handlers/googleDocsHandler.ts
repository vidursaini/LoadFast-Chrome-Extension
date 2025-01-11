import { MonitoringHandler } from "./monitoringHandler";

export class GoogleDocsHandler {
  private monitoringHandler: MonitoringHandler;
  private buffer: string = "";
  private isProcessing: boolean = false;

  constructor() {
    this.monitoringHandler = new MonitoringHandler();
    this.setupListeners();
    console.log("[LoadFast] Google Docs handler initialized");
  }

  private setupListeners(): void {
    // Listen to both composition and keydown events
    document.addEventListener(
      "keydown",
      async (event: KeyboardEvent) => {
        if (this.isProcessing) return;

        if (event.key.length === 1) {
          this.buffer += event.key;
          console.log("[LoadFast] Buffer updated:", this.buffer);
          await this.checkTriggers();
        }
      },
      true
    );
  }

  private async checkTriggers(): Promise<void> {
    try {
      this.isProcessing = true;
      const result = await chrome.storage.sync.get(["snippets"]);
      const snippets = result.snippets || {};

      console.log("[LoadFast] Checking triggers:", {
        buffer: this.buffer,
        snippets,
      });

      for (const [trigger, content] of Object.entries(snippets)) {
        if (this.buffer.endsWith(trigger)) {
          console.log("[LoadFast] Trigger matched:", trigger);
          await this.insertText(content as string, trigger.length);
          this.buffer = "";
          break;
        }
      }
    } finally {
      this.isProcessing = false;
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
