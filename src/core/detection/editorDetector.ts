export enum EditorType {
  Unknown = "unknown",
  Lexical = "lexical",
  DraftJs = "draft",
  ProseMirror = "prosemirror",
  Slate = "slate",
  TipTap = "tiptap",
  Quill = "quill",
  Reddit = "reddit",
  Universal = "universal",
  GoogleDocs = "googleDocs",
  UniversalHandler = "universalHandler",
  Gmail = "gmail",
  GoogleChat = "googleChat",
}

export interface EditorInfo {
  type: EditorType;
  framework?: string;
  features?: string[];
}

export class EditorDetector {
  detect(element: HTMLElement): EditorInfo {
    // Add Google Chat detection before Gmail detection
    if (
      window.location.href.match(
        /mail\.google\.com\/(mail|chat)\/u\/\d+\/#chat/
      ) &&
      (element.matches('[role="textbox"]') ||
        element.matches('[contenteditable="true"]'))
    ) {
      return { type: EditorType.GoogleChat };
    }

    // Check for Reddit editor
    if (
      window.location.hostname.includes("reddit.com") &&
      (element.matches('[role="textbox"]') ||
        element.matches('[contenteditable="true"]') ||
        element.matches("textarea") ||
        element.matches(".RichTextJSON-root") ||
        element.matches(".public-DraftEditor-content") ||
        element.matches(".ProseMirror") ||
        element.matches(".usertext-edit textarea") ||
        element.matches(".commentarea textarea"))
    ) {
      return { type: EditorType.Reddit };
    }

    // Check for Lexical editor
    if (
      element.matches('[data-lexical-editor="true"]') ||
      element.closest('[data-lexical-editor="true"]')
    ) {
      return { type: EditorType.Lexical };
    }

    // Check for Draft.js editor
    if (
      element.matches(".DraftEditor-root") ||
      element.closest(".DraftEditor-root") ||
      element.matches(".public-DraftEditor-content") ||
      element.closest(".public-DraftEditor-content")
    ) {
      return { type: EditorType.DraftJs };
    }

    // Check for ProseMirror editor
    if (
      element.matches(".ProseMirror") ||
      element.closest(".ProseMirror") ||
      element.getAttribute("data-pm-slice")
    ) {
      return { type: EditorType.ProseMirror };
    }

    // Check for Slate editor
    if (
      element.getAttribute("data-slate-editor") ||
      element.closest("[data-slate-editor]")
    ) {
      return { type: EditorType.Slate };
    }

    // Check for TipTap editor
    if (
      element.matches(".tiptap") ||
      element.closest(".tiptap") ||
      element.getAttribute("data-tiptap-root")
    ) {
      return { type: EditorType.TipTap };
    }

    // Check for Quill editor
    if (
      element.matches(".ql-editor") ||
      element.closest(".ql-editor") ||
      element.getAttribute("data-quill")
    ) {
      return { type: EditorType.Quill };
    }

    // Check for basic editable elements (Universal handler)
    if (
      element instanceof HTMLInputElement ||
      element instanceof HTMLTextAreaElement ||
      element.isContentEditable ||
      element.getAttribute("role") === "textbox" ||
      element.getAttribute("contenteditable") === "true"
    ) {
      return { type: EditorType.Universal };
    }

    return { type: EditorType.Unknown };
  }
}
