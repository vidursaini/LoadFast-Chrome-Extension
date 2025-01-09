export interface TextProcessorOptions {
  preserveFormatting?: boolean;
  preserveLineBreaks?: boolean;
  preserveLinks?: boolean;
  maxLength?: number;
  sanitize?: boolean;
}

export class TextProcessor {
  private options: Required<TextProcessorOptions>;

  constructor(options: TextProcessorOptions = {}) {
    this.options = {
      preserveFormatting: true,
      preserveLineBreaks: true,
      preserveLinks: true,
      maxLength: Infinity,
      sanitize: true,
      ...options,
    };
  }

  process(text: string): string {
    let processed = text;

    // Sanitize if needed
    if (this.options.sanitize) {
      processed = this.sanitizeText(processed);
    }

    // Handle formatting
    if (!this.options.preserveFormatting) {
      processed = this.stripFormatting(processed);
    }

    // Handle line breaks
    if (!this.options.preserveLineBreaks) {
      processed = this.normalizeLineBreaks(processed);
    }

    // Handle links
    if (!this.options.preserveLinks) {
      processed = this.stripLinks(processed);
    }

    // Truncate if needed
    if (this.options.maxLength < Infinity) {
      processed = this.truncateText(processed, this.options.maxLength);
    }

    return processed;
  }

  private sanitizeText(text: string): string {
    // Remove potentially dangerous content
    return text
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
      .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "")
      .replace(/<[^>]*>/g, "")
      .replace(/javascript:/gi, "")
      .replace(/data:/gi, "")
      .replace(/vbscript:/gi, "");
  }

  private stripFormatting(text: string): string {
    // Remove HTML tags while preserving content
    return text
      .replace(/<(br|p|div|h[1-6])[^>]*>/gi, "\n")
      .replace(/<[^>]+>/g, "")
      .replace(/&nbsp;/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  private normalizeLineBreaks(text: string): string {
    return text
      .replace(/\r\n/g, "\n")
      .replace(/\r/g, "\n")
      .replace(/\n\n+/g, "\n")
      .trim();
  }

  private stripLinks(text: string): string {
    // Remove URLs while preserving link text
    return text
      .replace(/<a[^>]*>(.*?)<\/a>/g, "$1")
      .replace(/https?:\/\/\S+/g, "")
      .replace(/www\.\S+/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  private truncateText(text: string, maxLength: number): string {
    if (text.length <= maxLength) {
      return text;
    }

    // Try to break at word boundary
    const truncated = text.substring(0, maxLength);
    const lastSpace = truncated.lastIndexOf(" ");

    if (lastSpace > maxLength * 0.8) {
      return truncated.substring(0, lastSpace) + "...";
    }

    return truncated + "...";
  }

  setOption<K extends keyof TextProcessorOptions>(
    option: K,
    value: TextProcessorOptions[K]
  ): void {
    this.options[option] = value as any;
  }

  getOption<K extends keyof TextProcessorOptions>(
    option: K
  ): TextProcessorOptions[K] {
    return this.options[option];
  }

  reset(): void {
    this.options = {
      preserveFormatting: true,
      preserveLineBreaks: true,
      preserveLinks: true,
      maxLength: Infinity,
      sanitize: true,
    };
  }
}
