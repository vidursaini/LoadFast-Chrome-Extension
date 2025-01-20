export interface ClipboardData {
  text: string;
  html?: string;
  rtf?: string;
  metadata?: Record<string, any>;
  type?: string;
}

export class ClipboardManager {
  private originalContent: ClipboardData | null = null;
  private fallbackContent: string = "";

  async saveCurrentClipboard(): Promise<void> {
    try {
      const items = await navigator.clipboard.read();
      const textContent = await this.getTextFromClipboard(items);
      const htmlContent = await this.getHtmlFromClipboard(items);
      const rtfContent = await this.getRtfFromClipboard(items);

      this.originalContent = {
        text: textContent,
        html: htmlContent,
        rtf: rtfContent,
      };
    } catch (error) {
      // Fallback to older API
      try {
        this.fallbackContent = await navigator.clipboard.readText();
      } catch (fallbackError) {
        console.error("Failed to save clipboard content:", error);
      }
    }
  }

  async restoreClipboard(): Promise<void> {
    if (this.originalContent) {
      try {
        const clipboardItem = new ClipboardItem({
          "text/plain": new Blob([this.originalContent.text], {
            type: "text/plain",
          }),
          ...(this.originalContent.html && {
            "text/html": new Blob([this.originalContent.html], {
              type: "text/html",
            }),
          }),
          ...(this.originalContent.rtf && {
            "text/rtf": new Blob([this.originalContent.rtf], {
              type: "text/rtf",
            }),
          }),
        });

        await navigator.clipboard.write([clipboardItem]);
      } catch (error) {
        // Fallback to text-only
        try {
          await navigator.clipboard.writeText(this.originalContent.text);
        } catch (fallbackError) {
          console.error("Failed to restore clipboard:", error);
        }
      }
    } else if (this.fallbackContent) {
      try {
        await navigator.clipboard.writeText(this.fallbackContent);
      } catch (error) {
        console.error("Failed to restore fallback clipboard:", error);
      }
    }
  }

  async setClipboardContent(data: ClipboardData): Promise<boolean> {
    try {
      const contentType = data.type || "text/plain";
      const clipboardItem = new ClipboardItem({
        [contentType]: new Blob([data.text], { type: contentType }),
        ...(data.html && {
          "text/html": new Blob([data.html], { type: "text/html" }),
        }),
        ...(data.rtf && {
          "text/rtf": new Blob([data.rtf], { type: "text/rtf" }),
        }),
      });

      await navigator.clipboard.write([clipboardItem]);
      return true;
    } catch (error) {
      // Fallback to older API
      try {
        await navigator.clipboard.writeText(data.text);
        return true;
      } catch (fallbackError) {
        console.error("Failed to set clipboard content:", error);
        return false;
      }
    }
  }

  private async getTextFromClipboard(items: ClipboardItems): Promise<string> {
    for (const item of items) {
      if (item.types.includes("text/plain")) {
        const blob = await item.getType("text/plain");
        return await blob.text();
      }
    }
    return "";
  }

  private async getHtmlFromClipboard(
    items: ClipboardItems
  ): Promise<string | undefined> {
    for (const item of items) {
      if (item.types.includes("text/html")) {
        const blob = await item.getType("text/html");
        return await blob.text();
      }
    }
    return undefined;
  }

  private async getRtfFromClipboard(
    items: ClipboardItems
  ): Promise<string | undefined> {
    for (const item of items) {
      if (item.types.includes("text/rtf")) {
        const blob = await item.getType("text/rtf");
        return await blob.text();
      }
    }
    return undefined;
  }

  async getClipboardContent(): Promise<ClipboardData> {
    try {
      const items = await navigator.clipboard.read();
      const textContent = await this.getTextFromClipboard(items);
      const htmlContent = await this.getHtmlFromClipboard(items);
      const rtfContent = await this.getRtfFromClipboard(items);

      return {
        text: textContent,
        html: htmlContent,
        rtf: rtfContent,
      };
    } catch (error) {
      // Fallback to older API
      try {
        const text = await navigator.clipboard.readText();
        return { text };
      } catch (fallbackError) {
        console.error("Failed to get clipboard content:", error);
        return { text: "" };
      }
    }
  }

  cleanup(): void {
    this.originalContent = null;
    this.fallbackContent = "";
  }
}
