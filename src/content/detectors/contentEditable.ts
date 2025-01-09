import { BaseDetector, DetectionResult } from "./baseDetector";

export class ContentEditableDetector extends BaseDetector {
  detect(element: HTMLElement): DetectionResult | null {
    if (!this.shouldHandle(element)) {
      return null;
    }

    return {
      element,
      isEditable: true,
      type: "contenteditable",
      features: {
        multiline: true,
        richText: this.supportsRichText(element),
        plainTextOnly: element.getAttribute("plaintext-only") === "true",
        customPaste: element.getAttribute("data-custom-paste") === "true",
        framework: this.detectFramework(element),
      },
    };
  }

  shouldHandle(element: HTMLElement): boolean {
    return (
      element.isContentEditable ||
      element.getAttribute("contenteditable") === "true" ||
      element.getAttribute("role") === "textbox" ||
      element.getAttribute("data-text") === "true" ||
      !!element.querySelector('[contenteditable="true"]')
    );
  }

  private supportsRichText(element: HTMLElement): boolean {
    // Check if element or its parent explicitly disables rich text
    const plainTextOnly =
      element.getAttribute("plaintext-only") === "true" ||
      element.closest('[plaintext-only="true"]') !== null;

    if (plainTextOnly) {
      return false;
    }

    // Check for common rich text editor frameworks
    return (
      element.classList.contains("ql-editor") || // Quill
      element.classList.contains("ProseMirror") || // ProseMirror
      element.getAttribute("data-lexical-editor") === "true" || // Lexical
      element.classList.contains("tiptap") || // TipTap
      element.classList.contains("slate-editor") || // Slate
      element.classList.contains("public-DraftEditor-content") // Draft.js
    );
  }

  private detectFramework(element: HTMLElement): string | undefined {
    if (element.classList.contains("ql-editor")) {
      return "quill";
    }
    if (element.classList.contains("ProseMirror")) {
      return "prosemirror";
    }
    if (element.getAttribute("data-lexical-editor") === "true") {
      return "lexical";
    }
    if (element.classList.contains("tiptap")) {
      return "tiptap";
    }
    if (element.classList.contains("slate-editor")) {
      return "slate";
    }
    if (element.classList.contains("public-DraftEditor-content")) {
      return "draft-js";
    }
    return undefined;
  }
}
