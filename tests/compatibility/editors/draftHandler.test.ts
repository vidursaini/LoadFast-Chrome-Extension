import { DraftHandler } from "../../../src/core/handlers/draftHandler";

describe("DraftHandler", () => {
  let handler: DraftHandler;
  let element: HTMLElement;

  beforeEach(() => {
    handler = new DraftHandler();
    element = document.createElement("div");
    element.contentEditable = "true";
    element.classList.add("public-DraftEditor-content");
    document.body.appendChild(element);
  });

  afterEach(() => {
    element.remove();
    handler.cleanup();
    // Clean up global Draft.js editor instance
    delete (window as any).__draftEditor;
  });

  describe("insertText", () => {
    it("should use Draft.js API when available", async () => {
      // Mock Draft.js editor instance
      const mockDraftEditor = {
        getEditorState: jest.fn(() => ({
          getSelection: jest.fn(),
          getCurrentContent: jest.fn(() => ({
            createEntity: jest.fn(() => mockDraftEditor.getEditorState()),
          })),
        })),
        createWithContent: jest.fn(),
        update: jest.fn(),
        forceUpdate: jest.fn(),
      };
      (window as any).__draftEditor = mockDraftEditor;

      const result = await handler.insertText(element, "test");

      expect(result.success).toBe(true);
      expect(result.method).toBe("draft-api");
      expect(mockDraftEditor.getEditorState).toHaveBeenCalled();
      expect(mockDraftEditor.update).toHaveBeenCalled();
    });

    it("should fall back to clipboard strategy when Draft.js API fails", async () => {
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
      expect(result.method).toBe("draft-clipboard");
    });

    it("should skip direct insertion and try keyboard simulation", async () => {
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
      expect(result.method).toBe("draft-keyboard");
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
      element.addEventListener("keydown", (e) => e.preventDefault());

      const result = await handler.insertText(element, "test");

      expect(result.success).toBe(false);
      expect(result.method).toBe("draft");
      expect(result.error?.message).toBe(
        "All Draft.js insertion methods failed"
      );
    });
  });

  describe("getDraftEditor", () => {
    it("should get editor from window.__draftEditor", async () => {
      const mockEditor = {
        getEditorState: jest.fn(() => ({
          getSelection: jest.fn(),
          getCurrentContent: jest.fn(() => ({
            createEntity: jest.fn(),
          })),
        })),
        createWithContent: jest.fn(),
        update: jest.fn(),
        forceUpdate: jest.fn(),
      };
      (window as any).__draftEditor = mockEditor;

      const result = await handler.insertText(element, "test");
      expect(result.method).toBe("draft-api");
    });

    it("should get editor from element's data attribute", async () => {
      const mockEditor = {
        getEditorState: jest.fn(() => ({
          getSelection: jest.fn(),
          getCurrentContent: jest.fn(() => ({
            createEntity: jest.fn(),
          })),
        })),
        createWithContent: jest.fn(),
        update: jest.fn(),
        forceUpdate: jest.fn(),
      };
      element.dataset.draftEditor = JSON.stringify(mockEditor);

      const result = await handler.insertText(element, "test");
      expect(result.method).toBe("draft-api");
    });

    it("should get editor from parent element", async () => {
      const mockEditor = {
        getEditorState: jest.fn(() => ({
          getSelection: jest.fn(),
          getCurrentContent: jest.fn(() => ({
            createEntity: jest.fn(),
          })),
        })),
        createWithContent: jest.fn(),
        update: jest.fn(),
        forceUpdate: jest.fn(),
      };
      const parent = document.createElement("div");
      parent.classList.add("DraftEditor-root");
      (parent as any).__draftEditor = mockEditor;
      parent.appendChild(element);
      document.body.appendChild(parent);

      const result = await handler.insertText(element, "test");
      expect(result.method).toBe("draft-api");

      parent.remove();
    });
  });

  describe("dispatchDraftEvents", () => {
    it("should dispatch all required events", async () => {
      const events: string[] = [];
      ["input", "change", "draft-update"].forEach((eventType) => {
        element.addEventListener(eventType, () => events.push(eventType));
      });

      await handler.insertText(element, "test");

      expect(events).toContain("input");
      expect(events).toContain("change");
      expect(events).toContain("draft-update");
    });

    it("should include correct event details", async () => {
      let updateEvent: CustomEvent | null = null;
      element.addEventListener("draft-update", ((e: CustomEvent) => {
        updateEvent = e;
      }) as EventListener);

      await handler.insertText(element, "test");

      expect(updateEvent).toBeTruthy();
      expect(updateEvent?.detail).toEqual({
        type: "insert",
        content: "test",
      });
    });

    it("should respect delay between events", async () => {
      const events: Array<{ type: string; time: number }> = [];
      ["input", "change", "draft-update"].forEach((eventType) => {
        element.addEventListener(eventType, () =>
          events.push({ type: eventType, time: Date.now() })
        );
      });

      await handler.insertText(element, "test");

      // Check that events are spaced by at least 50ms
      for (let i = 1; i < events.length; i++) {
        const timeDiff = events[i].time - events[i - 1].time;
        expect(timeDiff).toBeGreaterThanOrEqual(45); // Allow for small timing variations
      }
    });
  });
});
