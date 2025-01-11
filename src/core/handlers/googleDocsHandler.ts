import { MonitoringHandler } from "./monitoringHandler";

export class GoogleDocsHandler {
  private static instance: GoogleDocsHandler;
  private monitoringHandler: MonitoringHandler;
  private buffer: string = "";
  private isProcessing: boolean = false;

  private constructor() {
    this.monitoringHandler = new MonitoringHandler();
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
    document.addEventListener(
      "keydown",
      async (event: KeyboardEvent) => {
        if (this.isProcessing) return;

        const target = event.target as HTMLElement;
        if (!this.isEditableElement(target)) return;

        if (event.key.length === 1) {
          this.buffer += event.key;
          console.log("[LoadFast] Buffer updated:", this.buffer);
          await this.checkTriggers();
        }
      },
      true
    );
  }

  private isEditableElement(element: HTMLElement): boolean {
    return (
      element.classList.contains("kix-appview-editor") ||
      element.classList.contains("docs-texteventtarget-iframe") ||
      element.contentEditable === "true"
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
