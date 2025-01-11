import { TextBuffer } from "../expansion/textBuffer";
import { MonitoringHandler } from "./monitoringHandler";

export class GoogleDocsHandler {
  private static instance: GoogleDocsHandler;
  private buffer: TextBuffer;
  private isProcessing: boolean = false;
  private boundHandleKeydown: (event: KeyboardEvent) => void;
  private boundHandleInput: (event: InputEvent) => void;
  private isInitialized: boolean = false;
  private activeFrame: HTMLIFrameElement | null = null;

  private constructor() {
    this.buffer = new TextBuffer();
    this.boundHandleKeydown = this.handleKeydown.bind(this);
    this.boundHandleInput = this.handleInput.bind(this);
    this.setupListeners();
    console.log("[LoadFast] Google Docs handler initialized");

    // Add message listener
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message.type === "LOADFAST_INSERT_TEXT") {
        void this.insertText(message.text, message.triggerLength).then(
          (success) => {
            console.log("[LoadFast] Insertion result:", success);
            sendResponse({ success });
          }
        );
        return true; // Keep the message channel open for async response
      }
    });
  }

  public static getInstance(): GoogleDocsHandler {
    if (!GoogleDocsHandler.instance) {
      GoogleDocsHandler.instance = new GoogleDocsHandler();
    }
    return GoogleDocsHandler.instance;
  }

  private setupListeners(): void {
    if (this.isInitialized) {
      console.log("[LoadFast] Listeners already initialized, skipping");
      return;
    }

    // Track focus across frames
    window.addEventListener(
      "blur",
      (e) => {
        if (e.target instanceof HTMLIFrameElement) {
          this.activeFrame = e.target;
          console.log("[LoadFast] Active frame updated:", this.activeFrame);
        }
      },
      true
    );

    // Setup iframe detection
    this.detectAndSetupFrames();
    this.observeFrameAddition();
  }

  private detectAndSetupFrames(): void {
    const frames = document.querySelectorAll("iframe");
    frames.forEach((frame) => this.setupFrame(frame as HTMLIFrameElement));
  }

  private observeFrameAddition(): void {
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        mutation.addedNodes.forEach((node) => {
          if (node instanceof HTMLIFrameElement) {
            this.setupFrame(node);
          }
        });
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });
  }

  private setupFrame(frame: HTMLIFrameElement): void {
    try {
      // Try to access frame content
      const frameDoc = frame.contentDocument || frame.contentWindow?.document;
      if (frameDoc) {
        frameDoc.addEventListener("keydown", this.boundHandleKeydown, true);
        frameDoc.addEventListener("input", this.boundHandleInput, true);
        console.log("[LoadFast] Added listeners to frame:", frame);
      } else {
        // Fall back to message passing for cross-origin frames
        frame.addEventListener("load", () => {
          frame.contentWindow?.postMessage(
            {
              type: "LOADFAST_INIT",
              source: "google-docs-handler",
            },
            "*"
          );
        });
      }
    } catch (e) {
      console.warn("[LoadFast] Cross-origin frame access restricted:", e);
    }
  }

  private handleKeydown(event: KeyboardEvent): void {
    console.log("[LoadFast] Keydown event received:", {
      key: event.key,
      target: event.target,
    });

    if (this.isProcessing) {
      console.log("[LoadFast] Skipping due to processing");
      return;
    }

    if (event.key.length === 1) {
      this.buffer.append(event.key);
      console.log(
        "[LoadFast] Buffer updated from keydown:",
        this.buffer.getText()
      );
      void this.checkTriggers();
    }
  }

  private handleInput(event: InputEvent): void {
    console.log("[LoadFast] Input event received:", {
      data: event.data,
      inputType: event.inputType,
      target: event.target,
    });

    if (this.isProcessing) {
      console.log("[LoadFast] Skipping due to processing");
      return;
    }

    if (event.data) {
      this.buffer.append(event.data);
      console.log(
        "[LoadFast] Buffer updated from input:",
        this.buffer.getText()
      );
      void this.checkTriggers();
    }
  }

  private async checkTriggers(): Promise<void> {
    try {
      this.isProcessing = true;
      const result = await chrome.storage.sync.get(["snippets"]);
      const snippets = result.snippets || {};
      const bufferText = this.buffer.getText();

      console.log("[LoadFast] Checking triggers:", {
        buffer: bufferText,
        snippets,
      });

      for (const [trigger, content] of Object.entries(snippets)) {
        if (bufferText.endsWith(trigger)) {
          console.log("[LoadFast] Trigger matched:", trigger);
          const success = await this.insertText(
            content as string,
            trigger.length
          );
          if (success) {
            this.buffer.reset();
            break;
          }
        }
      }
    } catch (error) {
      console.error("[LoadFast] Error checking triggers:", error);
    } finally {
      this.isProcessing = false;
    }
  }

  async insertText(text: string, triggerLength: number): Promise<boolean> {
    try {
      console.log("[LoadFast] Attempting to insert text via chrome.tabs");

      const frame =
        this.activeFrame ||
        (document.querySelector(
          ".docs-texteventtarget-iframe"
        ) as HTMLIFrameElement);

      if (!frame) {
        console.error("[LoadFast] Could not find active editor frame");
        return false;
      }

      // Try direct insertion first
      const success = await this.directInsertText(frame, text, triggerLength);

      // Notify background script of result
      chrome.runtime.sendMessage({
        type: "LOADFAST_INSERT_COMPLETE",
        success,
      });

      return success;
    } catch (error) {
      console.error("[LoadFast] Error inserting text:", error);
      return false;
    }
  }

  private canAccessFrame(frame: HTMLIFrameElement): boolean {
    try {
      return !!frame.contentDocument || !!frame.contentWindow?.document;
    } catch {
      return false;
    }
  }

  private async directInsertText(
    frame: HTMLIFrameElement,
    text: string,
    triggerLength: number
  ): Promise<boolean> {
    const doc = frame.contentDocument || frame.contentWindow?.document;
    if (!doc) return false;

    // Focus the frame
    frame.focus();
    frame.contentWindow?.focus();

    // Delete trigger if needed
    if (triggerLength > 0) {
      for (let i = 0; i < triggerLength; i++) {
        doc.execCommand("delete", false);
      }
    }

    // Insert new text
    const success = doc.execCommand("insertText", false, text);

    // Ensure proper event dispatch
    frame.contentWindow?.dispatchEvent(
      new InputEvent("input", {
        bubbles: true,
        cancelable: true,
        inputType: "insertText",
        data: text,
      })
    );

    return success;
  }

  private async messageInsertText(
    frame: HTMLIFrameElement,
    text: string,
    triggerLength: number
  ): Promise<boolean> {
    return new Promise((resolve) => {
      const timeout = setTimeout(() => resolve(false), 1000);

      const handler = (event: MessageEvent) => {
        if (event.data?.type === "LOADFAST_INSERT_COMPLETE") {
          window.removeEventListener("message", handler);
          clearTimeout(timeout);
          resolve(event.data.success);
        }
      };

      window.addEventListener("message", handler);

      frame.contentWindow?.postMessage(
        {
          type: "LOADFAST_INSERT",
          text,
          triggerLength,
        },
        "*"
      );
    });
  }
}
