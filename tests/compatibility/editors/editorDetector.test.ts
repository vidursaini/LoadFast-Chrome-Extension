import {
  EditorDetector,
  EditorType,
} from "../../../src/core/detection/editorDetector";

describe("EditorDetector", () => {
  let detector: EditorDetector;
  let element: HTMLElement;

  beforeEach(() => {
    detector = new EditorDetector();
    element = document.createElement("div");
    document.body.appendChild(element);
  });

  afterEach(() => {
    element.remove();
  });

  describe("Lexical editor detection", () => {
    it("should detect Lexical editor by data attribute", () => {
      element.setAttribute("data-lexical-editor", "true");
      const info = detector.detect(element);
      expect(info.type).toBe(EditorType.Lexical);
      expect(info.framework).toBe("lexical");
      expect(info.features).toContain("rich-text");
    });

    it("should detect Lexical editor by class name", () => {
      element.classList.add("lexical-editor");
      const info = detector.detect(element);
      expect(info.type).toBe(EditorType.Lexical);
      expect(info.framework).toBe("lexical");
    });
  });

  describe("Draft.js editor detection", () => {
    it("should detect Draft.js editor by class name", () => {
      element.classList.add("public-DraftEditor-content");
      const info = detector.detect(element);
      expect(info.type).toBe(EditorType.DraftJs);
      expect(info.framework).toBe("draft-js");
      expect(info.features).toContain("rich-text");
    });

    it("should detect Draft.js editor by parent element", () => {
      const parent = document.createElement("div");
      parent.classList.add("DraftEditor-root");
      parent.appendChild(element);
      document.body.appendChild(parent);

      const info = detector.detect(element);
      expect(info.type).toBe(EditorType.DraftJs);
      expect(info.framework).toBe("draft-js");

      parent.remove();
    });
  });

  describe("ProseMirror editor detection", () => {
    it("should detect ProseMirror editor by class name", () => {
      element.classList.add("ProseMirror");
      const info = detector.detect(element);
      expect(info.type).toBe(EditorType.ProseMirror);
      expect(info.framework).toBe("prosemirror");
      expect(info.features).toContain("rich-text");
    });

    it("should detect ProseMirror editor by data attribute", () => {
      element.setAttribute("data-prosemirror", "true");
      const info = detector.detect(element);
      expect(info.type).toBe(EditorType.ProseMirror);
      expect(info.framework).toBe("prosemirror");
    });
  });

  describe("Slate editor detection", () => {
    it("should detect Slate editor by class name", () => {
      element.classList.add("slate-editor");
      const info = detector.detect(element);
      expect(info.type).toBe(EditorType.Slate);
      expect(info.framework).toBe("slate");
      expect(info.features).toContain("rich-text");
    });

    it("should detect Slate editor by data attribute", () => {
      element.setAttribute("data-slate-editor", "true");
      const info = detector.detect(element);
      expect(info.type).toBe(EditorType.Slate);
      expect(info.framework).toBe("slate");
    });
  });

  describe("TipTap editor detection", () => {
    it("should detect TipTap editor by class name", () => {
      element.classList.add("tiptap");
      const info = detector.detect(element);
      expect(info.type).toBe(EditorType.TipTap);
      expect(info.framework).toBe("tiptap");
      expect(info.features).toContain("rich-text");
    });

    it("should detect TipTap editor by editor class", () => {
      element.classList.add("tiptap-editor");
      const info = detector.detect(element);
      expect(info.type).toBe(EditorType.TipTap);
      expect(info.framework).toBe("tiptap");
    });

    it("should detect TipTap editor by data attribute", () => {
      element.setAttribute("data-tiptap-editor", "true");
      const info = detector.detect(element);
      expect(info.type).toBe(EditorType.TipTap);
      expect(info.framework).toBe("tiptap");
    });
  });

  describe("Quill editor detection", () => {
    it("should detect Quill editor by class name", () => {
      element.classList.add("ql-editor");
      const info = detector.detect(element);
      expect(info.type).toBe(EditorType.Quill);
      expect(info.framework).toBe("quill");
      expect(info.features).toContain("rich-text");
    });

    it("should detect Quill editor by container", () => {
      const parent = document.createElement("div");
      parent.classList.add("ql-container");
      parent.appendChild(element);
      document.body.appendChild(parent);

      const info = detector.detect(element);
      expect(info.type).toBe(EditorType.Quill);
      expect(info.framework).toBe("quill");

      parent.remove();
    });
  });

  describe("ContentEditable detection", () => {
    it("should detect contenteditable attribute", () => {
      element.setAttribute("contenteditable", "true");
      const info = detector.detect(element);
      expect(info.type).toBe(EditorType.ContentEditable);
      expect(info.features).toContain("basic-formatting");
    });

    it("should detect contenteditable property", () => {
      element.contentEditable = "true";
      const info = detector.detect(element);
      expect(info.type).toBe(EditorType.ContentEditable);
    });
  });

  describe("Input element detection", () => {
    it("should detect input elements", () => {
      const input = document.createElement("input");
      input.type = "text";
      document.body.appendChild(input);

      const info = detector.detect(input);
      expect(info.type).toBe(EditorType.Input);
      expect(info.features).toContain("plain-text");

      input.remove();
    });

    it("should detect textarea elements", () => {
      const textarea = document.createElement("textarea");
      document.body.appendChild(textarea);

      const info = detector.detect(textarea);
      expect(info.type).toBe(EditorType.Input);
      expect(info.features).toContain("plain-text");

      textarea.remove();
    });
  });

  describe("Unknown editor detection", () => {
    it("should return unknown type for unrecognized elements", () => {
      const info = detector.detect(element);
      expect(info.type).toBe(EditorType.Unknown);
    });

    it("should still return element reference for unknown type", () => {
      const info = detector.detect(element);
      expect(info.element).toBe(element);
    });
  });

  describe("Feature detection", () => {
    it("should detect rich text support", () => {
      element.classList.add("ql-editor");
      element.innerHTML = '<span style="font-weight: bold;">test</span>';
      const info = detector.detect(element);
      expect(info.features).toContain("rich-text");
    });

    it("should detect table support", () => {
      element.classList.add("ProseMirror");
      element.innerHTML = "<table><tr><td>test</td></tr></table>";
      const info = detector.detect(element);
      expect(info.features).toContain("tables");
    });

    it("should detect list support", () => {
      element.classList.add("tiptap");
      element.innerHTML = "<ul><li>test</li></ul>";
      const info = detector.detect(element);
      expect(info.features).toContain("lists");
    });

    it("should detect image support", () => {
      element.classList.add("slate-editor");
      element.innerHTML = '<img src="test.jpg" alt="test">';
      const info = detector.detect(element);
      expect(info.features).toContain("images");
    });

    it("should detect link support", () => {
      element.classList.add("lexical-editor");
      element.innerHTML = '<a href="test.com">test</a>';
      const info = detector.detect(element);
      expect(info.features).toContain("links");
    });
  });
});
