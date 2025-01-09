import {
  BaseHandler,
  InsertionResult,
} from "../../../src/core/handlers/baseHandler";
import { EditorCapabilities } from "../../../src/core/detection/capabilities";

// Mock implementation of BaseHandler for testing
class TestHandler extends BaseHandler {
  constructor(capabilities?: Partial<EditorCapabilities>) {
    super(capabilities);
  }

  async insertText(
    element: HTMLElement,
    text: string
  ): Promise<InsertionResult> {
    await this.waitForElement(element);
    return this.useClipboardStrategy(element, text);
  }
}

describe("BaseHandler", () => {
  let handler: TestHandler;
  let element: HTMLElement;

  beforeEach(() => {
    handler = new TestHandler();
    element = document.createElement("div");
    element.contentEditable = "true";
    document.body.appendChild(element);
  });

  afterEach(() => {
    element.remove();
    handler.cleanup();
  });

  describe("waitForElement", () => {
    it("should resolve when element is connected", async () => {
      await expect(handler["waitForElement"](element)).resolves.toBeUndefined();
    });

    it("should reject when element is not connected", async () => {
      element.remove();
      await expect(handler["waitForElement"](element)).rejects.toThrow(
        "Element is not connected to the DOM"
      );
    });
  });

  describe("useClipboardStrategy", () => {
    beforeEach(() => {
      // Mock clipboard API
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: jest.fn().mockResolvedValue(undefined),
          readText: jest.fn().mockResolvedValue(""),
        },
        configurable: true,
      });

      // Mock execCommand
      document.execCommand = jest.fn().mockReturnValue(true);
    });

    it("should succeed with clipboard API", async () => {
      const result = await handler["useClipboardStrategy"](element, "test");
      expect(result.success).toBe(true);
      expect(result.method).toBe("clipboard-exec");
    });

    it("should fail when clipboard is not supported", async () => {
      handler = new TestHandler({ supportsClipboard: false });
      const result = await handler["useClipboardStrategy"](element, "test");
      expect(result.success).toBe(false);
      expect(result.error?.message).toBe("Clipboard strategy not supported");
    });

    it("should try fallback when clipboard API fails", async () => {
      (navigator.clipboard.writeText as jest.Mock).mockRejectedValue(
        new Error("Clipboard API failed")
      );
      const result = await handler["useClipboardStrategy"](element, "test");
      expect(result.success).toBe(true);
      expect(result.method).toBe("clipboard-exec");
    });
  });

  describe("useDirectInsertion", () => {
    it("should succeed with contentEditable element", async () => {
      const result = await handler["useDirectInsertion"](element, "test");
      expect(result.success).toBe(true);
      expect(result.method).toBe("direct-contenteditable");
    });

    it("should succeed with input element", async () => {
      const input = document.createElement("input");
      document.body.appendChild(input);
      const result = await handler["useDirectInsertion"](input, "test");
      expect(result.success).toBe(true);
      expect(result.method).toBe("direct-input");
      input.remove();
    });

    it("should fail when direct insertion is not supported", async () => {
      handler = new TestHandler({ supportsDirectInsertion: false });
      const result = await handler["useDirectInsertion"](element, "test");
      expect(result.success).toBe(false);
      expect(result.error?.message).toBe("Direct insertion not supported");
    });
  });

  describe("simulateKeyboardEvents", () => {
    it("should succeed with keyboard events", async () => {
      const result = await handler["simulateKeyboardEvents"](element, "test");
      expect(result.success).toBe(true);
      expect(result.method).toBe("keyboard");
    });

    it("should fail when keyboard events are not supported", async () => {
      handler = new TestHandler({ supportsKeyboardEvents: false });
      const result = await handler["simulateKeyboardEvents"](element, "test");
      expect(result.success).toBe(false);
      expect(result.error?.message).toBe("Keyboard events not supported");
    });

    it("should handle cancelled events", async () => {
      element.addEventListener("keydown", (e) => e.preventDefault());
      const result = await handler["simulateKeyboardEvents"](element, "test");
      expect(result.success).toBe(false);
      expect(result.error?.message).toBe(
        "Event was cancelled by the application"
      );
    });
  });

  describe("getCapabilities", () => {
    it("should return a copy of capabilities", () => {
      const capabilities = handler.getCapabilities();
      expect(capabilities).toEqual(expect.any(Object));
      expect(capabilities).not.toBe(handler["capabilities"]);
    });

    it("should merge custom capabilities", () => {
      const customCapabilities = {
        supportsClipboard: false,
        customEvents: ["custom-event"],
      };
      handler = new TestHandler(customCapabilities);
      const capabilities = handler.getCapabilities();
      expect(capabilities.supportsClipboard).toBe(false);
      expect(capabilities.customEvents).toContain("custom-event");
    });
  });

  describe("cleanup", () => {
    it("should cleanup resources", () => {
      const clipboardManagerCleanup = jest.spyOn(
        handler["clipboardManager"],
        "cleanup"
      );
      const clipboardFallbackCleanup = jest.spyOn(
        handler["clipboardFallback"],
        "cleanup"
      );

      handler.cleanup();

      expect(clipboardManagerCleanup).toHaveBeenCalled();
      expect(clipboardFallbackCleanup).toHaveBeenCalled();
    });
  });
});
