export class RedditHandler extends BaseHandler {
  private async waitForElement(element: HTMLElement): Promise<void> {
    return new Promise((resolve) => {
      const observer = new MutationObserver((mutations, obs) => {
        if (element.isConnected) {
          obs.disconnect();
          resolve();
        }
      });

      observer.observe(document.body, {
        childList: true,
        subtree: true,
      });
    });
  }

  async insertText(element: HTMLElement, text: string): Promise<boolean> {
    try {
      // Wait for the element to be properly mounted in the DOM
      await this.waitForElement(element);

      // Store selection state
      const selection = window.getSelection();
      const range = selection?.getRangeAt(0);
      if (!range) return false;

      // Create a temporary div to handle HTML content
      const tempDiv = document.createElement("div");
      tempDiv.innerHTML = text;
      const plainText = tempDiv.textContent || "";

      // Use a combined approach of clipboard API and direct insertion
      const originalClipboard = await navigator.clipboard
        .readText()
        .catch(() => "");
      await navigator.clipboard.writeText(plainText);

      // Focus the element
      element.focus();

      // Use a small delay to ensure focus is properly set
      await new Promise((resolve) => setTimeout(resolve, 50));

      // Try multiple insertion methods
      let success = false;

      // Method 1: Try clipboard API
      try {
        document.execCommand("paste");
        success = true;
      } catch (e) {
        console.log("Clipboard method failed, trying alternative...");
      }

      // Method 2: Direct insertion if clipboard fails
      if (!success) {
        const textNode = document.createTextNode(plainText);
        range.deleteContents();
        range.insertNode(textNode);

        // Update selection
        range.setStartAfter(textNode);
        range.setEndAfter(textNode);
        selection?.removeAllRanges();
        selection?.addRange(range);
      }

      // Restore clipboard
      await navigator.clipboard.writeText(originalClipboard);

      // Trigger Lexical editor update events
      const events = [
        new InputEvent("input", {
          bubbles: true,
          data: plainText,
          inputType: "insertText",
        }),
        new Event("change", { bubbles: true }),
        new Event("blur", { bubbles: true }),
        new Event("focus", { bubbles: true }),
      ];

      // Dispatch events with small delays
      for (const event of events) {
        await new Promise((resolve) => setTimeout(resolve, 10));
        element.dispatchEvent(event);
      }

      // Additional Reddit-specific event for rich text editor
      if (element.closest(".RichTextEditor-root")) {
        const customEvent = new CustomEvent("lexical-update", {
          bubbles: true,
          detail: { type: "insert", content: plainText },
        });
        element.dispatchEvent(customEvent);
      }

      return true;
    } catch (error) {
      console.error("Reddit insertion failed:", error);
      return false;
    }
  }
}
