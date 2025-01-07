export class TwitterHandler extends BaseHandler {
  async insertText(element: HTMLElement, text: string): Promise<boolean> {
    try {
      // Store selection state
      const selection = window.getSelection();
      const range = selection?.getRangeAt(0);
      if (!range) return false;

      // Save the current position
      const startContainer = range.startContainer;
      const startOffset = range.startOffset;

      // Instead of simulating keyboard events, we'll use clipboard API
      const originalClipboard = await navigator.clipboard
        .readText()
        .catch(() => "");

      // Create a temporary div to handle HTML content
      const tempDiv = document.createElement("div");
      tempDiv.innerHTML = text;
      const plainText = tempDiv.textContent || "";

      await navigator.clipboard.writeText(plainText);

      // Focus the element
      if (element.getAttribute("role") === "textbox") {
        (element as HTMLElement).focus();
      }

      // Use execCommand for better compatibility with Draft.js
      document.execCommand("paste");

      // Restore clipboard
      await navigator.clipboard.writeText(originalClipboard);

      // Force Draft.js to update its internal state
      const inputEvent = new InputEvent("input", {
        bubbles: true,
        cancelable: true,
        data: plainText,
        inputType: "insertFromPaste",
      });
      element.dispatchEvent(inputEvent);

      // Dispatch additional events that Draft.js listens for
      ["change", "blur", "focus"].forEach((eventType) => {
        const event = new Event(eventType, { bubbles: true });
        element.dispatchEvent(event);
      });

      return true;
    } catch (error) {
      console.error("Twitter insertion failed:", error);
      return false;
    }
  }
}
