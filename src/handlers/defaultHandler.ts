export class DefaultHandler extends BaseHandler {
  async insertText(element: HTMLElement, text: string): Promise<boolean> {
    if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
      try {
        const start = element.selectionStart || 0;
        const end = element.selectionEnd || 0;
        const currentValue = element.value;
        
        // Insert text at cursor position
        element.value = currentValue.substring(0, start) + 
                       text + 
                       currentValue.substring(end);
        
        // Update cursor position
        const newPosition = start + text.length;
        element.setSelectionRange(newPosition, newPosition);
        
        // Trigger input event for reactive frameworks
        const inputEvent = new Event('input', { bubbles: true });
        element.dispatchEvent(inputEvent);
        
        return true;
      } catch (error) {
        console.error('Default insertion failed:', error);
        return false;
      }
    }
    
    // For contenteditable elements
    if (element.isContentEditable) {
      try {
        const selection = window.getSelection();
        if (!selection) return false;
        
        const range = selection.getRangeAt(0);
        const textNode = document.createTextNode(text);
        
        range.deleteContents();
        range.insertNode(textNode);
        
        // Move cursor to end of inserted text
        range.setStartAfter(textNode);
        range.setEndAfter(textNode);
        selection.removeAllRanges();
        selection.addRange(range);
        
        return true;
      } catch (error) {
        console.error('Contenteditable insertion failed:', error);
        return false;
      }
    }
    
    return false;
  }
}