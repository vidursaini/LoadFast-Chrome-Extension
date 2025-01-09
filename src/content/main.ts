import { InputMonitor } from "./inputMonitor";
import DOMPurify from "dompurify";

// Initialize DOMPurify with custom config
DOMPurify.setConfig({
  ALLOWED_TAGS: [
    "b",
    "i",
    "em",
    "strong",
    "a",
    "p",
    "br",
    "ul",
    "ol",
    "li",
    "code",
    "pre",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "blockquote",
    "hr",
    "table",
    "thead",
    "tbody",
    "tr",
    "th",
    "td",
  ],
  ALLOWED_ATTR: ["href", "target", "class", "id", "style"],
  ALLOW_DATA_ATTR: false,
  SAFE_FOR_TEMPLATES: true,
});

class ContentScript {
  private monitor: InputMonitor;
  private isEnabled: boolean = true;

  constructor() {
    this.monitor = new InputMonitor();
    this.setupMessageListeners();
    this.setupContextMenu();
  }

  private setupMessageListeners(): void {
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      switch (request.type) {
        case "TOGGLE_EXTENSION":
          this.toggleExtension(request.enabled);
          sendResponse({ success: true });
          break;

        case "UPDATE_SETTINGS":
          this.updateSettings(request.settings);
          sendResponse({ success: true });
          break;

        case "GET_EDITOR_INFO":
          const info = this.getEditorInfo();
          sendResponse({ success: true, info });
          break;

        default:
          sendResponse({ success: false, error: "Unknown message type" });
      }
    });
  }

  private setupContextMenu(): void {
    document.addEventListener("contextmenu", (e) => {
      const target = e.target as HTMLElement;
      if (this.isEnabled && this.isEditableElement(target)) {
        chrome.runtime.sendMessage({
          type: "SHOW_CONTEXT_MENU",
          editable: true,
        });
      }
    });
  }

  private toggleExtension(enabled: boolean): void {
    this.isEnabled = enabled;
    if (!enabled) {
      this.monitor.cleanup();
    } else {
      this.monitor = new InputMonitor();
    }
  }

  private updateSettings(settings: any): void {
    // Handle settings updates if needed
    console.log("Settings updated:", settings);
  }

  private getEditorInfo(): any {
    const activeElement = document.activeElement as HTMLElement;
    return {
      url: window.location.href,
      isEditable: this.isEditableElement(activeElement),
      elementType: activeElement.tagName.toLowerCase(),
      elementRole: activeElement.getAttribute("role"),
      isContentEditable: activeElement.isContentEditable,
    };
  }

  private isEditableElement(element: HTMLElement): boolean {
    return (
      element instanceof HTMLInputElement ||
      element instanceof HTMLTextAreaElement ||
      element.isContentEditable ||
      element.getAttribute("role") === "textbox" ||
      element.getAttribute("contenteditable") === "true" ||
      element.getAttribute("data-text") === "true" ||
      element.classList.contains("public-DraftEditor-content") ||
      element.classList.contains("notranslate") ||
      element.querySelector('[contenteditable="true"]') !== null
    );
  }
}

// Initialize the content script
const contentScript = new ContentScript();
