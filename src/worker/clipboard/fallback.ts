import { ClipboardData } from "./manager";

export class ClipboardFallback {
  private textArea: HTMLTextAreaElement | null = null;
  private contentHolder: HTMLDivElement | null = null;

  constructor() {
    this.createElements();
  }

  private createElements(): void {
    // Create hidden textarea for text content
    this.textArea = document.createElement("textarea");
    this.textArea.style.cssText = `
      position: fixed;
      top: -9999px;
      left: -9999px;
      width: 1px;
      height: 1px;
      opacity: 0;
      pointer-events: none;
    `;
    document.body.appendChild(this.textArea);

    // Create hidden div for HTML content
    this.contentHolder = document.createElement("div");
    this.contentHolder.style.cssText = `
      position: fixed;
      top: -9999px;
      left: -9999px;
      width: 1px;
      height: 1px;
      opacity: 0;
      pointer-events: none;
    `;
    document.body.appendChild(this.contentHolder);
  }

  async copyToClipboard(data: ClipboardData): Promise<boolean> {
    if (!this.textArea || !this.contentHolder) {
      return false;
    }

    try {
      // Store original selection
      const selection = document.getSelection();
      const ranges: Range[] = [];
      for (let i = 0; i < (selection?.rangeCount || 0); i++) {
        ranges.push(selection!.getRangeAt(i));
      }

      // Set text content
      this.textArea.value = data.text;
      this.textArea.select();

      // Try execCommand first
      let success = false;
      try {
        success = document.execCommand("copy");
      } catch (e) {
        console.log("execCommand copy failed, trying alternative method");
      }

      // If execCommand fails and we have HTML content, try copying HTML
      if (!success && data.html) {
        this.contentHolder.innerHTML = data.html;
        const range = document.createRange();
        range.selectNodeContents(this.contentHolder);

        selection?.removeAllRanges();
        selection?.addRange(range);

        try {
          success = document.execCommand("copy");
        } catch (e) {
          console.log("HTML copy failed");
        }
      }

      // Restore original selection
      selection?.removeAllRanges();
      ranges.forEach((range) => selection?.addRange(range));

      return success;
    } catch (error) {
      console.error("Clipboard fallback failed:", error);
      return false;
    }
  }

  async readFromClipboard(): Promise<ClipboardData | null> {
    if (!this.textArea || !this.contentHolder) {
      return null;
    }

    try {
      // Store original selection
      const selection = document.getSelection();
      const ranges: Range[] = [];
      for (let i = 0; i < (selection?.rangeCount || 0); i++) {
        ranges.push(selection!.getRangeAt(i));
      }

      // Clear and focus textarea
      this.textArea.value = "";
      this.textArea.focus();

      // Try to paste
      let success = false;
      try {
        success = document.execCommand("paste");
      } catch (e) {
        console.log("execCommand paste failed");
      }

      const text = this.textArea.value;
      let html: string | undefined;

      // Try to get HTML content
      this.contentHolder.innerHTML = "";
      this.contentHolder.focus();
      try {
        if (document.execCommand("paste")) {
          html = this.contentHolder.innerHTML;
        }
      } catch (e) {
        console.log("HTML paste failed");
      }

      // Restore original selection
      selection?.removeAllRanges();
      ranges.forEach((range) => selection?.addRange(range));

      if (success || html) {
        return {
          text,
          html: html || undefined,
        };
      }

      return null;
    } catch (error) {
      console.error("Clipboard fallback read failed:", error);
      return null;
    }
  }

  cleanup(): void {
    this.textArea?.remove();
    this.contentHolder?.remove();
    this.textArea = null;
    this.contentHolder = null;
  }
}
