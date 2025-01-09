import {
  EventRelay,
  eventRelay,
  EventMessage,
} from "../../src/content/eventRelay";
import {
  EditorInfo,
  EditorType,
} from "../../src/core/detection/editorDetector";
import {
  EditorState,
  EditorMetrics,
} from "../../src/core/detection/capabilities";
import { PlatformCapabilities } from "../../src/core/detection/platformAnalyzer";

describe("EventRelay", () => {
  let mockPort: chrome.runtime.Port;

  beforeEach(() => {
    // Mock chrome.runtime.connect
    mockPort = {
      name: "content-script",
      disconnect: jest.fn(),
      onDisconnect: {
        addListener: jest.fn(),
      },
      onMessage: {
        addListener: jest.fn(),
      },
      postMessage: jest.fn(),
    } as unknown as chrome.runtime.Port;

    (chrome.runtime.connect as jest.Mock) = jest.fn(() => mockPort);
  });

  afterEach(() => {
    eventRelay.cleanup();
    jest.clearAllMocks();
  });

  describe("Singleton Pattern", () => {
    it("should return the same instance", () => {
      const instance1 = EventRelay.getInstance();
      const instance2 = EventRelay.getInstance();
      expect(instance1).toBe(instance2);
    });

    it("should export a singleton instance", () => {
      expect(eventRelay).toBe(EventRelay.getInstance());
    });
  });

  describe("Message Handling", () => {
    it("should add and notify listeners", () => {
      const callback = jest.fn();
      eventRelay.addListener("test-event", callback);

      // Simulate receiving a message
      const message: EventMessage = {
        type: "test-event",
        payload: { data: "test" },
      };
      const messageListener = (mockPort.onMessage.addListener as jest.Mock).mock
        .calls[0][0];
      messageListener(message);

      expect(callback).toHaveBeenCalledWith(message.payload);
    });

    it("should remove listeners", () => {
      const callback = jest.fn();
      eventRelay.addListener("test-event", callback);
      eventRelay.removeListener("test-event", callback);

      // Simulate receiving a message
      const message: EventMessage = {
        type: "test-event",
        payload: { data: "test" },
      };
      const messageListener = (mockPort.onMessage.addListener as jest.Mock).mock
        .calls[0][0];
      messageListener(message);

      expect(callback).not.toHaveBeenCalled();
    });

    it("should handle multiple listeners for the same event", () => {
      const callback1 = jest.fn();
      const callback2 = jest.fn();
      eventRelay.addListener("test-event", callback1);
      eventRelay.addListener("test-event", callback2);

      // Simulate receiving a message
      const message: EventMessage = {
        type: "test-event",
        payload: { data: "test" },
      };
      const messageListener = (mockPort.onMessage.addListener as jest.Mock).mock
        .calls[0][0];
      messageListener(message);

      expect(callback1).toHaveBeenCalledWith(message.payload);
      expect(callback2).toHaveBeenCalledWith(message.payload);
    });
  });

  describe("Port Connection", () => {
    it("should attempt to reconnect on disconnect", () => {
      const disconnectListener = (
        mockPort.onDisconnect.addListener as jest.Mock
      ).mock.calls[0][0];
      disconnectListener();

      jest.advanceTimersByTime(1000);
      expect(chrome.runtime.connect).toHaveBeenCalledTimes(2);
    });

    it("should handle connection errors", () => {
      const error = new Error("Connection failed");
      (mockPort.postMessage as jest.Mock).mockImplementationOnce(() => {
        throw error;
      });

      eventRelay.sendMessage("test-event", { data: "test" });
      expect(chrome.runtime.connect).toHaveBeenCalledTimes(2);
    });
  });

  describe("DOM Events", () => {
    it("should dispatch DOM events", () => {
      const listener = jest.fn();
      document.addEventListener("test-event", listener);

      eventRelay.dispatchDOMEvent("test-event", { data: "test" });
      expect(listener).toHaveBeenCalled();

      document.removeEventListener("test-event", listener);
    });

    it("should handle editor update events", () => {
      const editorInfo: EditorInfo = {
        type: EditorType.Lexical,
        framework: "lexical",
        element: document.createElement("div"),
      };

      const state: EditorState = {
        focused: true,
        enabled: true,
        readOnly: false,
        empty: true,
        length: 0,
        selection: { start: 0, end: 0, direction: "none" },
        cursor: { line: 0, column: 0 },
      };

      const metrics: EditorMetrics = {
        performance: { insertionTime: 0, eventDispatchTime: 0, renderTime: 0 },
        reliability: { successRate: 1, errorRate: 0, retryCount: 0 },
        compatibility: { browserScore: 1, platformScore: 1, featureScore: 1 },
      };

      const listener = jest.fn();
      document.addEventListener("editor-update", listener);

      eventRelay.notifyEditorUpdate({ info: editorInfo, state, metrics });
      expect(listener).toHaveBeenCalled();

      document.removeEventListener("editor-update", listener);
    });

    it("should handle platform update events", () => {
      const capabilities: PlatformCapabilities = {
        browser: {
          name: "Chrome",
          version: "91.0",
          engine: "Blink",
          supportsClipboard: true,
          supportsCustomEvents: true,
          supportsShadowDOM: true,
          supportsComposition: true,
        },
        os: {
          name: "Windows",
          version: "10",
          platform: "Win32",
          mobile: false,
          touch: false,
        },
        features: {
          clipboard: {
            read: true,
            write: true,
            richText: true,
            events: true,
          },
          keyboard: {
            events: true,
            composition: true,
            layout: "en-US",
          },
          dom: {
            mutation: true,
            selection: true,
            focus: true,
            contentEditable: true,
          },
        },
      };

      const listener = jest.fn();
      document.addEventListener("platform-update", listener);

      eventRelay.notifyPlatformUpdate({ capabilities });
      expect(listener).toHaveBeenCalled();

      document.removeEventListener("platform-update", listener);
    });

    it("should handle expansion events", () => {
      const completeListener = jest.fn();
      const errorListener = jest.fn();
      document.addEventListener("expansion-complete", completeListener);
      document.addEventListener("expansion-error", errorListener);

      eventRelay.notifyExpansionComplete({ success: true });
      expect(completeListener).toHaveBeenCalled();

      const error = new Error("Expansion failed");
      eventRelay.notifyExpansionError(error);
      expect(errorListener).toHaveBeenCalled();

      document.removeEventListener("expansion-complete", completeListener);
      document.removeEventListener("expansion-error", errorListener);
    });
  });

  describe("Cleanup", () => {
    it("should clear listeners and disconnect port", () => {
      const callback = jest.fn();
      eventRelay.addListener("test-event", callback);

      eventRelay.cleanup();

      // Simulate receiving a message after cleanup
      const message: EventMessage = {
        type: "test-event",
        payload: { data: "test" },
      };
      const messageListener = (mockPort.onMessage.addListener as jest.Mock).mock
        .calls[0][0];
      messageListener(message);

      expect(callback).not.toHaveBeenCalled();
      expect(mockPort.disconnect).toHaveBeenCalled();
    });
  });
});
