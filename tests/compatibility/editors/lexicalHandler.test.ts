import { LexicalHandler } from "../../../src/core/handlers/lexicalHandler";

describe("LexicalHandler", () => {
  let handler: LexicalHandler;
  let element: HTMLElement;

  beforeEach(() => {
    handler = new LexicalHandler();
    element = document.createElement("div");
    element.contentEditable = "true";
    element.setAttribute("data-lexical-editor", "true");
    document.body.appendChild(element);
  });

  afterEach(() => {
    element.remove();
    handler.cleanup();
    // Clean up global Lexical editor instance
    delete (window as any).__lexicalEditor;
  });

  describe("insertText", () => {
    it("should use Lexical API when available", async () => {
      // Mock Lexical editor instance
      const mockLexicalEditor = {
        update: jest.fn((callback: () => void) => callback()),
        getSelection: jest.fn(() => ({
          insertText: jest.fn(),
        })),
      };
      (window as any).__lexicalEditor = mockLexicalEditor;

      const result = await handler.insertText(element, "test");

      expect(result.success).toBe(true);
      expect(result.method).toBe("lexical-api");
      expect(mockLexicalEditor.update).toHaveBeenCalled();
      expect(mockLexicalEditor.getSelection).toHaveBeenCalled();
    });

    it("should fall back to clipboard strategy when Lexical API fails", async () => {
      // Mock clipboard API
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: jest.fn().mockResolvedValue(undefined),
          readText: jest.fn().mockResolvedValue(""),
        },
        configurable: true,
      });
      document.execCommand = jest.fn().mockReturnValue(true);

      const result = await handler.insertText(element, "test");

      expect(result.success).toBe(true);
      expect(result.method).toBe("lexical-clipboard");
    });

    it("should fall back to direct insertion when clipboard fails", async () => {
      // Mock failed clipboard API
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: jest.fn().mockRejectedValue(new Error("Clipboard failed")),
          readText: jest.fn().mockRejectedValue(new Error("Clipboard failed")),
        },
        configurable: true,
      });
      document.execCommand = jest.fn().mockReturnValue(false);

      const result = await handler.insertText(element, "test");

      expect(result.success).toBe(true);
      expect(result.method).toBe("lexical-direct");
    });

    it("should fall back to keyboard simulation as last resort", async () => {
      // Mock failed clipboard and make element non-contenteditable
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: jest.fn().mockRejectedValue(new Error("Clipboard failed")),
          readText: jest.fn().mockRejectedValue(new Error("Clipboard failed")),
        },
        configurable: true,
      });
      document.execCommand = jest.fn().mockReturnValue(false);
      element.contentEditable = "false";

      const result = await handler.insertText(element, "test");

      expect(result.success).toBe(true);
      expect(result.method).toBe("lexical-keyboard");
    });

    it("should fail when all methods fail", async () => {
      // Mock all failures
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: jest.fn().mockRejectedValue(new Error("Clipboard failed")),
          readText: jest.fn().mockRejectedValue(new Error("Clipboard failed")),
        },
        configurable: true,
      });
      document.execCommand = jest.fn().mockReturnValue(false);
      element.contentEditable = "false";
      element.addEventListener("keydown", (e) => e.preventDefault());

      const result = await handler.insertText(element, "test");

      expect(result.success).toBe(false);
      expect(result.method).toBe("lexical");
      expect(result.error?.message).toBe(
        "All Lexical insertion methods failed"
      );
    });
  });

  describe("getLexicalEditor", () => {
    it("should get editor from window.__lexicalEditor", async () => {
      const mockEditor = { test: true };
      (window as any).__lexicalEditor = mockEditor;

      const result = await handler.insertText(element, "test");
      expect(result.method).toBe("lexical-api");
    });

    it("should get editor from element's data attribute", async () => {
      const mockEditor = { test: true };
      element.dataset.lexicalEditor = JSON.stringify(mockEditor);

      const result = await handler.insertText(element, "test");
      expect(result.method).toBe("lexical-api");
    });

    it("should get editor from parent element", async () => {
      const mockEditor = { test: true };
      const parent = document.createElement("div");
      (parent as any).__lexicalEditor = mockEditor;
      parent.appendChild(element);
      document.body.appendChild(parent);

      const result = await handler.insertText(element, "test");
      expect(result.method).toBe("lexical-api");

      parent.remove();
    });
  });

  describe("dispatchLexicalEvents", () => {
    it("should dispatch all required events", async () => {
      const events: string[] = [];
      ["input", "change", "lexical-update"].forEach((eventType) => {
        element.addEventListener(eventType, () => events.push(eventType));
      });

      await handler.insertText(element, "test");

      expect(events).toContain("input");
      expect(events).toContain("change");
      expect(events).toContain("lexical-update");
    });

    it("should include correct event details", async () => {
      let updateEvent: CustomEvent | null = null;
      element.addEventListener("lexical-update", ((e: CustomEvent) => {
        updateEvent = e;
      }) as EventListener);

      await handler.insertText(element, "test");

      expect(updateEvent).toBeTruthy();
      expect(updateEvent?.detail).toEqual({
        type: "insert",
        content: "test",
      });
    });
  });
});
