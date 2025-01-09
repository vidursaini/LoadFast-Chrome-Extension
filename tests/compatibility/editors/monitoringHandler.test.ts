import { MonitoringHandler } from "../../../src/core/handlers/monitoringHandler";
import {
  EditorState,
  EditorMetrics,
} from "../../../src/core/detection/capabilities";

describe("MonitoringHandler", () => {
  let handler: MonitoringHandler;
  let element: HTMLElement;

  beforeEach(() => {
    handler = new MonitoringHandler();
    element = document.createElement("div");
    element.contentEditable = "true";
    document.body.appendChild(element);
  });

  afterEach(() => {
    element.remove();
    handler.cleanup();
  });

  describe("insertText", () => {
    beforeEach(() => {
      // Mock clipboard API
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: jest.fn().mockResolvedValue(undefined),
          readText: jest.fn().mockResolvedValue(""),
        },
        configurable: true,
      });
      document.execCommand = jest.fn().mockReturnValue(true);
    });

    it("should track successful insertion", async () => {
      const result = await handler.insertText(element, "test");

      expect(result.success).toBe(true);
      const metrics = handler.getMetrics();
      expect(metrics.reliability.successRate).toBe(1);
      expect(metrics.reliability.errorRate).toBe(0);
    });

    it("should track failed insertion", async () => {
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
      const metrics = handler.getMetrics();
      expect(metrics.reliability.successRate).toBe(0);
      expect(metrics.reliability.errorRate).toBe(1);
    });

    it("should track performance metrics", async () => {
      const result = await handler.insertText(element, "test");

      const metrics = handler.getMetrics();
      expect(metrics.performance.insertionTime).toBeGreaterThan(0);
      expect(metrics.performance.eventDispatchTime).toBeGreaterThan(0);
      expect(metrics.performance.renderTime).toBeGreaterThan(0);
    });
  });

  describe("state tracking", () => {
    it("should track focus state", () => {
      element.focus();
      const state = handler.getState();
      expect(state.focused).toBe(true);

      element.blur();
      const newState = handler.getState();
      expect(newState.focused).toBe(false);
    });

    it("should track content state", () => {
      const state = handler.getState();
      expect(state.empty).toBe(true);
      expect(state.length).toBe(0);

      element.textContent = "test";
      const newState = handler.getState();
      expect(newState.empty).toBe(false);
      expect(newState.length).toBe(4);
    });

    it("should track selection state", () => {
      element.textContent = "test";
      const range = document.createRange();
      range.setStart(element.firstChild!, 0);
      range.setEnd(element.firstChild!, 2);

      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);

      const state = handler.getState();
      expect(state.selection.start).toBe(0);
      expect(state.selection.end).toBe(2);
      expect(state.selection.direction).toBe("forward");
    });

    it("should track cursor position", () => {
      element.textContent = "test\ntext";
      const range = document.createRange();
      range.setStart(element.firstChild!, 6);
      range.setEnd(element.firstChild!, 6);

      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);

      const state = handler.getState();
      expect(state.cursor.line).toBe(1);
      expect(state.cursor.column).toBe(1);
    });
  });

  describe("event dispatching", () => {
    it("should dispatch monitoring update events", async () => {
      const events: CustomEvent[] = [];
      element.addEventListener("monitoring-update", ((e: CustomEvent) => {
        events.push(e);
      }) as EventListener);

      await handler.insertText(element, "test");

      expect(events.length).toBeGreaterThan(0);
      expect(events[0].detail).toHaveProperty("state");
      expect(events[0].detail).toHaveProperty("metrics");
    });

    it("should include current state in events", async () => {
      let lastEvent: CustomEvent | null = null;
      element.addEventListener("monitoring-update", ((e: CustomEvent) => {
        lastEvent = e;
      }) as EventListener);

      element.textContent = "test";
      element.focus();

      const state = lastEvent?.detail.state as EditorState;
      expect(state.focused).toBe(true);
      expect(state.empty).toBe(false);
      expect(state.length).toBe(4);
    });

    it("should include current metrics in events", async () => {
      let lastEvent: CustomEvent | null = null;
      element.addEventListener("monitoring-update", ((e: CustomEvent) => {
        lastEvent = e;
      }) as EventListener);

      await handler.insertText(element, "test");

      const metrics = lastEvent?.detail.metrics as EditorMetrics;
      expect(metrics.performance.insertionTime).toBeGreaterThan(0);
      expect(metrics.reliability.successRate).toBe(1);
    });
  });

  describe("cleanup", () => {
    it("should stop monitoring on cleanup", () => {
      const events: CustomEvent[] = [];
      element.addEventListener("monitoring-update", ((e: CustomEvent) => {
        events.push(e);
      }) as EventListener);

      handler.cleanup();
      element.focus();
      element.textContent = "test";

      expect(events.length).toBe(0);
    });

    it("should reset state on cleanup", () => {
      element.textContent = "test";
      element.focus();

      handler.cleanup();
      const state = handler.getState();

      expect(state.focused).toBe(false);
      expect(state.empty).toBe(true);
      expect(state.length).toBe(0);
    });

    it("should maintain metrics after cleanup", () => {
      const originalMetrics = handler.getMetrics();
      handler.cleanup();
      const newMetrics = handler.getMetrics();

      expect(newMetrics).toEqual(originalMetrics);
    });
  });
});
