export class ExpansionEngine {
  async insertText(element: HTMLElement, text: string): Promise<boolean> {
    try {
      if (
        element instanceof HTMLInputElement ||
        element instanceof HTMLTextAreaElement
      ) {
        const start = element.selectionStart || 0;
        element.value =
          element.value.substring(0, start) +
          text +
          element.value.substring(start);
        element.selectionStart = element.selectionEnd = start + text.length;
      } else if (element.isContentEditable) {
        const selection = window.getSelection();
        if (!selection?.rangeCount) return false;
        const range = selection.getRangeAt(0);
        range.deleteContents();
        range.insertNode(document.createTextNode(text));
      }
      element.dispatchEvent(new Event("input", { bubbles: true }));
      return true;
    } catch (error) {
      console.error("[LoadFast] Error inserting text:", error);
      return false;
    }
  }
}
