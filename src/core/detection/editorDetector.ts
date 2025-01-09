export enum EditorType {
  Lexical = "lexical",
  DraftJs = "draft-js",
  ProseMirror = "prosemirror",
  Slate = "slate",
  TipTap = "tiptap",
  Quill = "quill",
  ContentEditable = "contenteditable",
  Input = "input",
  Unknown = "unknown",
}

export interface EditorInfo {
  type: EditorType;
  version?: string;
  framework?: string;
  features?: string[];
  element: HTMLElement;
}

export class EditorDetector {
  detect(element: HTMLElement): EditorInfo {
    // Check for Lexical editor
    if (
      element.getAttribute("data-lexical-editor") === "true" ||
      element.classList.contains("lexical-editor")
    ) {
      return {
        type: EditorType.Lexical,
        framework: "lexical",
        features: ["rich-text", "collaboration", "history"],
        element,
      };
    }

    // Check for Draft.js editor
    if (
      element.classList.contains("public-DraftEditor-content") ||
      element.closest(".DraftEditor-root")
    ) {
      return {
        type: EditorType.DraftJs,
        framework: "draft-js",
        features: ["rich-text", "entities", "decorators"],
        element,
      };
    }

    // Check for ProseMirror editor
    if (
      element.classList.contains("ProseMirror") ||
      element.getAttribute("data-prosemirror") === "true"
    ) {
      return {
        type: EditorType.ProseMirror,
        framework: "prosemirror",
        features: ["rich-text", "schema", "collaboration"],
        element,
      };
    }

    // Check for Slate editor
    if (
      element.classList.contains("slate-editor") ||
      element.getAttribute("data-slate-editor") === "true"
    ) {
      return {
        type: EditorType.Slate,
        framework: "slate",
        features: ["rich-text", "custom-nodes", "history"],
        element,
      };
    }

    // Check for TipTap editor
    if (
      element.classList.contains("tiptap") ||
      element.classList.contains("tiptap-editor") ||
      element.getAttribute("data-tiptap-editor") === "true"
    ) {
      return {
        type: EditorType.TipTap,
        framework: "tiptap",
        features: ["rich-text", "extensions", "collaboration"],
        element,
      };
    }

    // Check for Quill editor
    if (
      element.classList.contains("ql-editor") ||
      element.closest(".ql-container")
    ) {
      return {
        type: EditorType.Quill,
        framework: "quill",
        features: ["rich-text", "formats", "modules"],
        element,
      };
    }

    // Check for standard contenteditable
    if (
      element.isContentEditable ||
      element.getAttribute("contenteditable") === "true"
    ) {
      return {
        type: EditorType.ContentEditable,
        features: ["basic-formatting"],
        element,
      };
    }

    // Check for input/textarea elements
    if (
      element instanceof HTMLInputElement ||
      element instanceof HTMLTextAreaElement
    ) {
      return {
        type: EditorType.Input,
        features: ["plain-text"],
        element,
      };
    }

    // Unknown editor type
    return {
      type: EditorType.Unknown,
      element,
    };
  }

  private getEditorVersion(element: HTMLElement): string | undefined {
    // Try to get version from data attribute
    const version = element.getAttribute("data-editor-version");
    if (version) {
      return version;
    }

    // Try to get version from global variables
    const win = window as any;
    if (win.EDITOR_VERSION) {
      return win.EDITOR_VERSION;
    }

    return undefined;
  }

  private detectFramework(element: HTMLElement): string | undefined {
    // Check for React
    if (element.hasAttribute("data-reactroot") || element._reactRootContainer) {
      return "react";
    }

    // Check for Vue
    if (element.__vue__ || element.hasAttribute("data-v-")) {
      return "vue";
    }

    // Check for Angular
    if (element.hasAttribute("ng-version")) {
      return "angular";
    }

    return undefined;
  }

  private getFeatures(element: HTMLElement): string[] {
    const features: string[] = [];

    // Check for rich text support
    if (element.querySelector('[style*="font-weight"]')) {
      features.push("rich-text");
    }

    // Check for image support
    if (element.querySelector("img")) {
      features.push("images");
    }

    // Check for table support
    if (element.querySelector("table")) {
      features.push("tables");
    }

    // Check for list support
    if (element.querySelector("ul, ol")) {
      features.push("lists");
    }

    return features;
  }
}
