import { BaseHandler } from "./baseHandler";
import { InsertOptions } from "../formatting/types/FormattingTypes";

export class GoogleDocsHandler extends BaseHandler {
  public static readonly handlerName = "GoogleDocsHandler";
  private static instance: GoogleDocsHandler | null = null;
  private buffer: string = "";
  private isProcessing: boolean = false;
  private boundHandleKeydown: (event: KeyboardEvent) => void;
  private boundHandleInput: (event: InputEvent) => void;
  private isInitialized: boolean = false;
  private activeFrame: HTMLIFrameElement | null = null;

  protected constructor() {
    super({
      supportsClipboard: true,
      supportsDirectInsertion: true,
      supportsKeyboardEvents: true,
      supportsComposition: true,
      requiresFocus: true,
      requiresDelay: true,
    });

    // Initialize properties
    this.buffer = "";
    this.isProcessing = false;
    this.boundHandleKeydown = this.handleKeydown.bind(this);
    this.boundHandleInput = this.handleInput.bind(this);
    this.isInitialized = false;
    this.activeFrame = null;

    this.setupListeners();
    console.log("[LoadFast] Google Docs handler initialized");

    // Set up message listener
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message.type === "LOADFAST_INSERT_TEXT") {
        void this.insertText(message.text, message.triggerLength).then(
          (success) => {
            console.log("[LoadFast] Insertion result:", success);
            sendResponse({ success });
          }
        );
        return true;
      }
    });
  }

  public static getInstance(): GoogleDocsHandler {
    if (!GoogleDocsHandler.instance) {
      GoogleDocsHandler.instance = new GoogleDocsHandler();
    }
    return GoogleDocsHandler.instance;
  }

  private getActiveEditor(): Element | null {
    try {
      const frames = Array.from(document.querySelectorAll("iframe"));
      for (const frame of frames) {
        try {
          const doc = frame.contentDocument || frame.contentWindow?.document;
          if (doc) {
            const editor = doc.querySelector('div[contenteditable="true"]');
            if (editor && doc.activeElement === editor) {
              return editor;
            }
          }
        } catch (e) {
          continue;
        }
      }
      const mainFrame = document.querySelector(
        ".docs-texteventtarget-iframe"
      ) as HTMLIFrameElement;
      if (mainFrame) {
        const doc =
          mainFrame.contentDocument || mainFrame.contentWindow?.document;
        return doc?.querySelector('div[contenteditable="true"]') || null;
      }
      return null;
    } catch (e) {
      console.error("[LoadFast] Error getting active editor:", e);
      return null;
    }
  }

  private async ensureEditorReady(editor: Element): Promise<void> {
    return new Promise((resolve) => {
      (editor as HTMLElement).focus();
      setTimeout(resolve, 50);
    });
  }

  private setupListeners(): void {
    if (this.isInitialized) {
      console.log("[LoadFast] Listeners already initialized, skipping");
      return;
    }

    console.log("[LoadFast] Setting up Google Docs listeners");

    // Ensure we're running after DOM is ready
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", () =>
        this.setupListeners()
      );
      return;
    }

    // Initial frame detection
    this.detectAndSetupFrames();

    // Handle frame focus events
    window.addEventListener(
      "focus",
      (e) => {
        if (e.target instanceof HTMLIFrameElement) {
          console.log("[LoadFast] Frame focus detected");
          this.activeFrame = e.target;
          this.setupFrame(e.target);
        }
      },
      true
    );

    // Watch for new frames
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        mutation.addedNodes.forEach((node) => {
          if (node instanceof HTMLIFrameElement) {
            console.log("[LoadFast] New iframe detected");
            this.setupFrame(node as HTMLIFrameElement);
          }
        });
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: false,
    });

    this.isInitialized = true;
    console.log("[LoadFast] Google Docs listeners initialized");
  }

  private detectAndSetupFrames(): void {
    const frames = document.querySelectorAll("iframe");
    frames.forEach((frame) => this.setupFrame(frame as HTMLIFrameElement));
  }

  private setupFrame(frame: HTMLIFrameElement): void {
    try {
      // Try immediate setup
      const frameDoc = frame.contentDocument || frame.contentWindow?.document;
      if (frameDoc) {
        console.log("[LoadFast] Setting up frame listeners directly");
        frameDoc.addEventListener("keydown", this.boundHandleKeydown, true);
        frameDoc.addEventListener("input", this.boundHandleInput, true);
        return;
      }

      // If immediate setup fails, wait for load
      console.log("[LoadFast] Frame not ready, waiting for load");
      frame.addEventListener("load", () => {
        try {
          const loadedDoc =
            frame.contentDocument || frame.contentWindow?.document;
          if (loadedDoc) {
            loadedDoc.addEventListener(
              "keydown",
              this.boundHandleKeydown,
              true
            );
            loadedDoc.addEventListener("input", this.boundHandleInput, true);
            console.log("[LoadFast] Frame listeners added after load");
          }
        } catch (e) {
          console.warn("[LoadFast] Could not access frame after load:", e);
        }
      });
    } catch (e) {
      console.warn("[LoadFast] Frame setup failed:", e);
    }
  }

  private handleKeydown(event: KeyboardEvent): void {
    try {
      if (event.key.length === 1 && !event.ctrlKey && !event.metaKey) {
        this.buffer += event.key;
        console.log("[LoadFast] Keydown event received:", {
          key: event.key,
          target: event.target,
          buffer: this.buffer,
        });
        void this.checkTriggers();
      }
    } catch (error) {
      console.error("[LoadFast] Error in handleKeydown:", error);
      this.buffer = "";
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
      this.buffer += event.data;
      console.log("[LoadFast] Buffer updated from input:", this.buffer);
      void this.checkTriggers();
    }
  }

  private async checkTriggers(): Promise<void> {
    if (this.isProcessing) {
      return;
    }

    try {
      this.isProcessing = true;
      const result = await chrome.storage.sync.get(["snippets"]);
      const snippets = result.snippets || {};

      console.log("[LoadFast] Checking triggers:", {
        buffer: this.buffer,
        snippets,
      });

      for (const [trigger, content] of Object.entries(snippets)) {
        if (this.buffer.endsWith(trigger)) {
          console.log("[LoadFast] Trigger matched:", trigger);

          const editor = this.getActiveEditor();
          if (!editor) {
            console.error("[LoadFast] No active editor found");
            continue;
          }

          await this.ensureEditorReady(editor);

          // First, explicitly delete the trigger text
          console.log("[LoadFast] Deleting trigger text:", trigger);

          // Simulate Backspace key presses for each character in the trigger
          for (let i = 0; i < trigger.length; i++) {
            // Dispatch keydown event
            editor.dispatchEvent(
              new KeyboardEvent("keydown", {
                key: "Backspace",
                code: "Backspace",
                keyCode: 8,
                which: 8,
                bubbles: true,
                cancelable: true,
                composed: true,
              })
            );

            // Dispatch beforeinput event
            editor.dispatchEvent(
              new InputEvent("beforeinput", {
                inputType: "deleteContentBackward",
                bubbles: true,
                cancelable: true,
              })
            );

            // Dispatch input event
            editor.dispatchEvent(
              new InputEvent("input", {
                inputType: "deleteContentBackward",
                bubbles: true,
                cancelable: true,
              })
            );

            // Short delay between deletions
            await new Promise((resolve) => setTimeout(resolve, 5));
          }

          // Then proceed with insertion
          let success = await this.tryClipboardPaste(editor, content as string);
          if (!success) {
            success = await this.tryInputEvent(editor, content as string);
          }
          if (!success) {
            success = await this.tryCharacterSimulation(
              editor,
              content as string
            );
          }

          if (success) {
            console.log("[LoadFast] Text insertion completed");
            this.buffer = "";
            break;
          }
        }
      }
    } catch (error) {
      if (
        error instanceof Error &&
        error.message.includes("Extension context invalidated")
      ) {
        this.setupListeners();
        console.log("[LoadFast] Reinitialized after context invalidation");
      } else {
        console.error("[LoadFast] Error in checkTriggers:", error);
      }
    } finally {
      this.isProcessing = false;
    }
  }

  private async tryClipboardPaste(
    editor: Element,
    text: string
  ): Promise<boolean> {
    try {
      // Ensure editor is focused
      (editor as HTMLElement).focus();

      // Create clipboard data with multiple formats
      const clipboardData = new DataTransfer();
      clipboardData.setData("text/plain", text);
      clipboardData.setData("text/html", text);

      const pasteEvent = new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData: clipboardData,
      });

      // Delete the trigger text first
      await this.deleteText(editor, this.buffer.length);

      // Try clipboard paste
      const success = editor.dispatchEvent(pasteEvent);

      // Fallback to execCommand if event dispatch fails
      if (!success) {
        document.execCommand("insertText", false, text);
      }

      return true;
    } catch (error) {
      console.log("[LoadFast] Clipboard paste failed:", error);
      return false;
    }
  }

  private async tryInputEvent(editor: Element, text: string): Promise<boolean> {
    try {
      await this.deleteText(editor, this.buffer.length);

      editor.dispatchEvent(
        new InputEvent("beforeinput", {
          bubbles: true,
          cancelable: true,
          inputType: "insertText",
          data: text,
        })
      );

      editor.dispatchEvent(
        new InputEvent("input", {
          bubbles: true,
          cancelable: true,
          inputType: "insertText",
          data: text,
        })
      );

      return true;
    } catch (error) {
      console.log("[LoadFast] Input event failed:", error);
      return false;
    }
  }

  private async tryCharacterSimulation(
    editor: Element,
    text: string
  ): Promise<boolean> {
    try {
      await this.deleteText(editor, this.buffer.length);

      for (const char of text) {
        editor.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: char,
            code: `Key${char.toUpperCase()}`,
            bubbles: true,
            cancelable: true,
            composed: true,
          })
        );
        await new Promise((resolve) => setTimeout(resolve, 5));
      }
      return true;
    } catch (error) {
      console.log("[LoadFast] Character simulation failed:", error);
      return false;
    }
  }

  private async deleteText(editor: Element, length: number): Promise<boolean> {
    try {
      (editor as HTMLElement).focus();

      // Select the text to delete (last 'length' characters)
      const selection = window.getSelection();
      const range = document.createRange();

      // Move cursor to the end
      const textNodes = Array.from(editor.childNodes).filter(
        (node) => node.nodeType === Node.TEXT_NODE
      );
      if (textNodes.length > 0) {
        const lastTextNode = textNodes[textNodes.length - 1];
        range.setStart(
          lastTextNode,
          Math.max(0, lastTextNode.textContent?.length || 0 - length)
        );
        range.setEnd(lastTextNode, lastTextNode.textContent?.length || 0);
        selection?.removeAllRanges();
        selection?.addRange(range);
      }

      // Delete the selected text
      for (let i = 0; i < length; i++) {
        editor.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: "Backspace",
            code: "Backspace",
            bubbles: true,
            cancelable: true,
            composed: true,
          })
        );

        document.execCommand("delete", false);

        await new Promise((resolve) => setTimeout(resolve, 10));
      }

      return true;
    } catch (error) {
      console.error("[LoadFast] Delete text failed:", error);
      return false;
    }
  }

  async insertText(
    element: HTMLElement,
    text: string,
    options: InsertOptions = { format: "plainText" }
  ): Promise<InsertionResult> {
    try {
      console.log("[LoadFast] Attempting to insert text");
      const editor = this.getActiveEditor();

      if (!editor) {
        console.error("[LoadFast] Could not find active editor");
        return { success: false, method: "google-docs" };
      }

      await this.ensureEditorReady(editor);

      // Try all insertion methods
      let success = await this.tryClipboardPaste(editor, text);
      if (!success) {
        success = await this.tryInputEvent(editor, text);
      }
      if (!success) {
        success = await this.tryCharacterSimulation(editor, text);
      }

      return { success, method: "google-docs" };
    } catch (error) {
      console.error("[LoadFast] Error inserting text:", error);
      return { success: false, method: "google-docs", error: error as Error };
    }
  }

  private canAccessFrame(frame: HTMLIFrameElement): boolean {
    try {
      return !!frame.contentDocument || !!frame.contentWindow?.document;
    } catch {
      return false;
    }
  }

  public cleanup(): void {
    if (this.isInitialized) {
      document.querySelectorAll("iframe").forEach((frame) => {
        try {
          const frameDoc =
            frame.contentDocument || frame.contentWindow?.document;
          if (frameDoc) {
            frameDoc.removeEventListener(
              "keydown",
              this.boundHandleKeydown,
              true
            );
            frameDoc.removeEventListener("input", this.boundHandleInput, true);
          }
        } catch (e) {
          // Ignore cross-origin errors
        }
      });

      this.isInitialized = false;
      this.buffer = "";
      this.isProcessing = false;
      this.activeFrame = null;
      GoogleDocsHandler.instance = null;
    }
  }
}

export default GoogleDocsHandler;
