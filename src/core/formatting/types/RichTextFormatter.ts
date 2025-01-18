import {
  FormatType,
  FormattingHandler,
  FormatOptions,
  FormattedContent,
} from "../types/FormattingTypes";
import { LexicalFormatHandler } from "../handlers/LexicalFormatHandler";
import { HTMLFormatHandler } from "../handlers/HTMLFormatHandler";
import { MarkdownFormatHandler } from "../handlers/MarkdownFormatHandler";

export class RichTextFormatter {
  private handlers: Map<FormatType, FormattingHandler>;

  constructor() {
    this.handlers = new Map();
    this.initializeHandlers();
  }

  private initializeHandlers(): void {
    this.handlers.set("lexical", new LexicalFormatHandler());
    this.handlers.set("html", new HTMLFormatHandler());
    this.handlers.set("markdown", new MarkdownFormatHandler());
  }

  public async format(
    content: string,
    options: FormatOptions = {}
  ): Promise<FormattedContent> {
    const sourceFormat = this.detectFormat(content);
    const targetFormat = options.targetFormat || sourceFormat;

    try {
      // First convert HTML tags to rich text format
      const richTextContent = this.convertHTMLToRichText(content);

      const handler = this.handlers.get(targetFormat);
      if (!handler) {
        throw new Error(`No handler found for format: ${targetFormat}`);
      }

      const formattedContent = await handler.format(richTextContent);

      return {
        content: formattedContent,
        format: targetFormat,
        metadata: {
          originalFormat: sourceFormat,
          formatVersion: "1.0",
          timestamp: Date.now(),
        },
      };
    } catch (error) {
      if (options.fallbackToPlainText) {
        return {
          content: this.toPlainText(content),
          format: "plainText",
          metadata: {
            originalFormat: sourceFormat,
            formatVersion: "1.0",
            timestamp: Date.now(),
          },
        };
      }
      throw error;
    }
  }

  private convertHTMLToRichText(content: string): string {
    // Convert HTML tags to their rich text equivalents
    let richText = content;

    // Bold
    richText = richText.replace(/<strong>(.*?)<\/strong>/g, "**$1**");
    richText = richText.replace(/<b>(.*?)<\/b>/g, "**$1**");

    // Italic
    richText = richText.replace(/<em>(.*?)<\/em>/g, "*$1*");
    richText = richText.replace(/<i>(.*?)<\/i>/g, "*$1*");

    // Underline
    richText = richText.replace(/<u>(.*?)<\/u>/g, "__$1__");

    // Lists
    richText = richText.replace(/<ul>(.*?)<\/ul>/gs, (match, content) => {
      return content.replace(/<li>(.*?)<\/li>/g, "• $1").trim();
    });

    richText = richText.replace(/<ol>(.*?)<\/ol>/gs, (match, content) => {
      let index = 1;
      return content.replace(/<li>(.*?)<\/li>/g, () => `${index++}. $1`).trim();
    });

    // Line breaks
    richText = richText.replace(/<br\s*\/?>/g, "\n");
    richText = richText.replace(/<\/p>\s*<p>/g, "\n\n");

    // Clean up any remaining HTML tags
    richText = richText.replace(/<[^>]+>/g, "");

    return richText;
  }

  private detectFormat(content: string): FormatType {
    if (content.startsWith("{") && content.includes('"type":"root"')) {
      return "lexical";
    }
    if (/<[^>]+>/g.test(content)) {
      return "html";
    }
    if (/[*_~`]/.test(content)) {
      return "markdown";
    }
    return "plainText";
  }

  private toPlainText(content: string): string {
    // Strip all formatting
    return content.replace(/[*_~`#>]/g, "").trim();
  }

  // Helper method for real-time formatting
  public applyFormatting(element: HTMLElement, format: string): void {
    const selection = window.getSelection();
    if (!selection || !selection.rangeCount) return;

    const range = selection.getRangeAt(0);
    const selectedText = range.toString();

    if (!selectedText) return;

    let formattedText = selectedText;
    switch (format) {
      case "bold":
        formattedText = `**${selectedText}**`;
        break;
      case "italic":
        formattedText = `*${selectedText}*`;
        break;
      case "underline":
        formattedText = `__${selectedText}__`;
        break;
    }

    // Replace the selected text with the formatted version
    range.deleteContents();
    range.insertNode(document.createTextNode(formattedText));
  }
}
