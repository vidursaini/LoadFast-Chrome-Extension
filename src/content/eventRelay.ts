import { EditorInfo } from "../core/detection/editorDetector";
import { EditorState, EditorMetrics } from "../core/detection/capabilities";
import { PlatformCapabilities } from "../core/detection/platformAnalyzer";
import { config } from "../config";

export interface EventMessage {
  type: string;
  payload: any;
}

export interface EditorUpdateEvent {
  info: EditorInfo;
  state: EditorState;
  metrics: EditorMetrics;
}

export interface PlatformUpdateEvent {
  capabilities: PlatformCapabilities;
}

// Get the allowed origins based on environment
const getAllowedOrigins = () => {
  const origins = ["https://your-domain.com"];
  if (process.env.NODE_ENV === "development") {
    origins.push("http://localhost:3000");
  }
  return origins;
};

export class EventRelay {
  private static instance: EventRelay;
  private port: chrome.runtime.Port;
  private listeners: Map<string, Set<(payload: any) => void>>;

  private constructor() {
    this.listeners = new Map();
    this.port = chrome.runtime.connect({ name: "content-script" });
    this.setupPortListeners();
    this.setupDOMListeners();
  }

  static getInstance(): EventRelay {
    if (!EventRelay.instance) {
      EventRelay.instance = new EventRelay();
    }
    return EventRelay.instance;
  }

  private setupPortListeners(): void {
    this.port.onMessage.addListener((message: EventMessage) => {
      this.notifyListeners(message.type, message.payload);
    });

    this.port.onDisconnect.addListener(() => {
      // Attempt to reconnect
      setTimeout(() => {
        this.port = chrome.runtime.connect({ name: "content-script" });
        this.setupPortListeners();
      }, 1000);
    });
  }

  private setupDOMListeners(): void {
    // Listen for editor-related events
    document.addEventListener("editor-update", ((
      e: CustomEvent<EditorUpdateEvent>
    ) => {
      this.sendMessage("editor-update", e.detail);
    }) as EventListener);

    document.addEventListener("platform-update", ((
      e: CustomEvent<PlatformUpdateEvent>
    ) => {
      this.sendMessage("platform-update", e.detail);
    }) as EventListener);

    // Listen for monitoring events
    document.addEventListener("monitoring-update", ((e: CustomEvent) => {
      this.sendMessage("monitoring-update", e.detail);
    }) as EventListener);

    // Listen for expansion events
    document.addEventListener("expansion-complete", ((e: CustomEvent) => {
      this.sendMessage("expansion-complete", e.detail);
    }) as EventListener);

    document.addEventListener("expansion-error", ((e: CustomEvent) => {
      this.sendMessage("expansion-error", e.detail);
    }) as EventListener);

    // Listen for messages from the web app
    window.addEventListener("message", (event) => {
      // Accept messages from allowed origins
      if (!config.allowedOrigins.includes(event.origin)) return;

      if (event.data.type === "EXTENSION_AUTH") {
        chrome.runtime.sendMessage({
          type: "STORE_AUTH_TOKEN",
          token: event.data.token,
        });
      }
    });
  }

  addListener(type: string, callback: (payload: any) => void): void {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, new Set());
    }
    this.listeners.get(type)!.add(callback);
  }

  removeListener(type: string, callback: (payload: any) => void): void {
    const typeListeners = this.listeners.get(type);
    if (typeListeners) {
      typeListeners.delete(callback);
      if (typeListeners.size === 0) {
        this.listeners.delete(type);
      }
    }
  }

  private notifyListeners(type: string, payload: any): void {
    const typeListeners = this.listeners.get(type);
    if (typeListeners) {
      typeListeners.forEach((callback) => {
        try {
          callback(payload);
        } catch (error) {
          console.error(`Error in event listener for ${type}:`, error);
        }
      });
    }
  }

  sendMessage(type: string, payload: any): void {
    try {
      this.port.postMessage({ type, payload });
    } catch (error) {
      console.error("Failed to send message:", error);
      // Attempt to reconnect on error
      this.port = chrome.runtime.connect({ name: "content-script" });
      this.setupPortListeners();
    }
  }

  dispatchDOMEvent<T>(type: string, detail: T): void {
    const event = new CustomEvent(type, {
      bubbles: true,
      cancelable: true,
      detail,
    });
    document.dispatchEvent(event);
  }

  // Helper methods for common events
  notifyEditorUpdate(update: EditorUpdateEvent): void {
    this.dispatchDOMEvent("editor-update", update);
  }

  notifyPlatformUpdate(update: PlatformUpdateEvent): void {
    this.dispatchDOMEvent("platform-update", update);
  }

  notifyExpansionComplete(result: any): void {
    this.dispatchDOMEvent("expansion-complete", result);
  }

  notifyExpansionError(error: Error): void {
    this.dispatchDOMEvent("expansion-error", { error });
  }

  notifyMonitoringUpdate(state: EditorState, metrics: EditorMetrics): void {
    this.dispatchDOMEvent("monitoring-update", { state, metrics });
  }

  // Cleanup method
  cleanup(): void {
    this.listeners.clear();
    this.port.disconnect();
  }
}

// Export a singleton instance
export const eventRelay = EventRelay.getInstance();
