import { ExpansionEngine } from "./content/expansionEngine";
import { TextBuffer } from "./content/textBuffer";
import { HandlerManager } from "./core/handlers/handlerManager";
import { BaseHandler } from "./core/handlers/baseHandler";
import { RichTextFormatter } from "./core/formatting/types/RichTextFormatter";
import { FormatOptions } from "./core/formatting/types/FormattingTypes";

// Only export the necessary utilities, remove handler initialization
export class ContentScript {
  private engine: ExpansionEngine;
  private buffer: TextBuffer;
  private isProcessing: boolean;
  private activeElement: HTMLElement | null;
  private handlerManager: HandlerManager;
  private activeHandler: BaseHandler;
  private formatter: RichTextFormatter;

  constructor() {
    console.log("[LoadFast] Content script starting...");
    this.engine = new ExpansionEngine();
    this.buffer = new TextBuffer();
    this.isProcessing = false;
    this.activeElement = null;
    this.handlerManager = HandlerManager.getInstance();
    this.formatter = new RichTextFormatter();

    this.initializeHandler();

    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      console.log("[LoadFast] Received message:", message);
      if (message.action === "insertContent") {
        this.insertFormattedContent(message.content, message.options || {})
          .then(() => sendResponse({ success: true }))
          .catch((error) => {
            console.error("[LoadFast] Insert error:", error);
            sendResponse({ success: false, error: error.message });
          });
        return true;
      }
    });

    console.log("[LoadFast] Content script initialized");
  }

  private initializeHandler(): void {
    const url = window.location.href;
    const hostname = window.location.hostname;

    console.log("[LoadFast] Initializing handler for:", hostname);

    try {
      this.activeHandler = this.handlerManager.getHandler(url);
      console.log(
        "[LoadFast] Handler initialized:",
        this.activeHandler.constructor.name
      );
    } catch (error) {
      console.error("[LoadFast] Error initializing handler:", error);
    }
  }

  public async insertFormattedContent(
    content: string,
    options: FormatOptions = {}
  ): Promise<void> {
    console.log("[LoadFast] Starting content insertion:", content);

    try {
      // Create a temporary div to parse HTML content
      const tempDiv = document.createElement("div");
      tempDiv.innerHTML = content;

      // Determine the target format based on the active handler
      const targetFormat = this.determineTargetFormat();

      // Format the content appropriately based on the target format
      let formattedContent: string;

      switch (targetFormat) {
        case "html":
          // Keep the HTML as is
          formattedContent = content;
          break;

        case "lexical":
          // Convert HTML to Lexical format
          formattedContent = await this.formatter.format(content, {
            targetFormat: "lexical",
            fallbackToPlainText: true,
          });
          break;

        case "markdown":
          // Convert HTML to Markdown
          formattedContent = this.formatter.convertToMarkdown(content);
          break;

        default:
          // Fallback to plain text only if explicitly required
          formattedContent = tempDiv.innerText;
      }

      console.log("[LoadFast] Processed content:", formattedContent);

      if (this.activeHandler) {
        // Pass the properly formatted content to the handler
        await this.activeHandler.insertContent(formattedContent, {
          format: targetFormat,
          ...options,
        });
        console.log("[LoadFast] Content inserted successfully");
      } else {
        console.error("[LoadFast] No active handler available");
        throw new Error("No active handler available");
      }
    } catch (error) {
      console.error("[LoadFast] Error inserting formatted content:", error);
      throw error;
    }
  }

  private determineTargetFormat(): FormatType {
    if (!this.activeHandler) {
      return "plainText";
    }

    // Get the handler's preferred format
    const handlerName = this.activeHandler.constructor.name;

    switch (handlerName) {
      case "LexicalHandler":
        return "lexical";
      case "GoogleDocsHandler":
        return "html";
      case "RedditHandler":
        return "markdown";
      case "NotionHandler":
        return "html";
      case "MediumHandler":
        return "html";
      default:
        return "plainText";
    }
  }

  public applyBold(): void {
    if (this.activeElement) {
      this.formatter.applyFormatting(this.activeElement, "bold");
    }
  }

  public applyItalic(): void {
    if (this.activeElement) {
      this.formatter.applyFormatting(this.activeElement, "italic");
    }
  }

  public applyUnderline(): void {
    if (this.activeElement) {
      this.formatter.applyFormatting(this.activeElement, "underline");
    }
  }

  public setActiveElement(element: HTMLElement): void {
    this.activeElement = element;
  }
}

// Create single instance
const contentScript = new ContentScript();
