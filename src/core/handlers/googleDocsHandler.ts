import { BaseHandler } from "./baseHandler";
import {
  InsertOptions,
  InsertionResult,
} from "../formatting/types/FormattingTypes";
import { EditorCapabilities } from "../detection/capabilities";

export class GoogleDocsHandler extends BaseHandler {
  public static readonly handlerName = "GoogleDocsHandler";
  private static instance: GoogleDocsHandler | null = null;
  private buffer: string = "";
  private isProcessing: boolean = false;
  private boundHandleKeydown: (event: KeyboardEvent) => void;
  private boundHandleInput: (event: Event) => void;
  protected isInitialized: boolean = false;
  private activeFrame: HTMLIFrameElement | null = null;
  private static isInitializedForFrame = new WeakMap<
    HTMLIFrameElement,
    boolean
  >();

  protected constructor() {
    super({
      supportsClipboard: true,
      supportsDirectInsertion: true,
      supportsKeyboardEvents: true,
      supportsComposition: true,
      requiresFocus: true,
      requiresDelay: true,
      customEvents: [],
    });

    // Initialize properties
    this.buffer = "";
    this.isProcessing = false;
    this.boundHandleKeydown = this.handleKeydown.bind(this);
    this.boundHandleInput = ((event: Event) => {
      if (event instanceof InputEvent) {
        this.handleInput(event);
      }
    }).bind(this);
    this.isInitialized = false;
    this.activeFrame = null;

    console.log("[LoadFast] Google Docs handler initialized");
  }

  public initialize(): boolean {
    if (this.isInitialized) {
      console.log("[LoadFast] Google Docs handler already initialized");
      return true;
    }

    // Add check to ensure we're on a Google Docs page
    const isGoogleDoc = window.location.pathname.includes("/document");
    if (!isGoogleDoc) {
      console.log("[LoadFast] Not a Google Docs page, skipping initialization");
      return false;
    }

    try {
      console.log("[LoadFast] Setting up Google Docs handler");
      this.setupListeners();
      this.isInitialized = true;
      console.log("[LoadFast] Google Docs handler setup complete");
      return true;
    } catch (error) {
      console.error(
        "[LoadFast] Failed to initialize Google Docs handler:",
        error
      );
      return false;
    }
  }

  public get isInitializedState(): boolean {
    return this.isInitialized;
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

    // Set up message listener
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message.type === "LOADFAST_INSERT_TEXT") {
        console.log("[LoadFast] Received insert text message:", message);
        void this.insertText(message.text, message.triggerLength).then(
          (success) => {
            console.log("[LoadFast] Insertion result:", success);
            sendResponse({ success });
          }
        );
        return true;
      }
    });

    this.isInitialized = true;
    console.log("[LoadFast] Google Docs listeners initialized");
  }

  private detectAndSetupFrames(): void {
    const frames = document.querySelectorAll("iframe");
    frames.forEach((frame) => this.setupFrame(frame as HTMLIFrameElement));
  }

  private setupFrame(frame: HTMLIFrameElement): void {
    // Skip if frame is already initialized
    if (GoogleDocsHandler.isInitializedForFrame.get(frame)) {
      console.log("[LoadFast] Frame already initialized, skipping");
      return;
    }

    try {
      const frameDoc = frame.contentDocument || frame.contentWindow?.document;
      if (frameDoc) {
        console.log("[LoadFast] Setting up frame listeners");
        frameDoc.addEventListener("keydown", this.boundHandleKeydown, true);
        frameDoc.addEventListener("input", this.boundHandleInput, true);
        GoogleDocsHandler.isInitializedForFrame.set(frame, true);
        return;
      }

      // If immediate setup fails, wait for load
      frame.addEventListener("load", () => {
        if (GoogleDocsHandler.isInitializedForFrame.get(frame)) return;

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
            GoogleDocsHandler.isInitializedForFrame.set(frame, true);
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
      const snippets = result.snippets || [];

      console.log("[LoadFast] Checking triggers:", {
        buffer: this.buffer,
        snippets,
      });

      for (const snippet of snippets) {
        if (this.buffer.endsWith(snippet.trigger)) {
          console.log("[LoadFast] Trigger matched:", snippet.trigger);

          const editor = this.getActiveEditor();
          if (!editor) {
            console.error("[LoadFast] No active editor found");
            continue;
          }

          await this.ensureEditorReady(editor);

          // First, explicitly delete the trigger text
          console.log("[LoadFast] Deleting trigger text:", snippet.trigger);

          // Simulate Backspace key presses for each character in the trigger
          for (let i = 0; i < snippet.trigger.length; i++) {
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

          // Wait a bit after deletion
          await new Promise((resolve) => setTimeout(resolve, 20));

          // Check if content contains HTML tags
          const hasHTMLTags = /<[a-z][\s\S]*>/i.test(snippet.content);
          const options: InsertOptions = {
            format: hasHTMLTags ? "html" : "plainText",
          };

          console.log("[LoadFast] Content analysis:", {
            hasHTMLTags,
            format: options.format,
            content: snippet.content,
          });

          // Then proceed with insertion using proper format
          let success = await this.tryClipboardPaste(
            editor,
            snippet.content,
            options
          );
          if (!success) {
            success = await this.tryInputEvent(editor, snippet.content);
          }
          if (!success) {
            success = await this.tryCharacterSimulation(
              editor,
              snippet.content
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
    text: string,
    options?: InsertOptions
  ): Promise<boolean> {
    try {
      console.log("[LoadFast] Starting clipboard paste with:", {
        text,
        format: options?.format,
        isHTML: options?.format === "html",
      });

      // Ensure editor is focused
      (editor as HTMLElement).focus();

      // Create clipboard data
      const clipboardData = new DataTransfer();

      if (options?.format === "html") {
        console.log("[LoadFast] Processing HTML content:", text);

        // Parse the HTML content
        const parser = new DOMParser();
        const doc = parser.parseFromString(text, "text/html");

        // Create a structured HTML document for Google Docs
        let richText = "";
        let plainText = "";

        // Process each paragraph
        Array.from(doc.body.childNodes).forEach((node) => {
          if (
            node.nodeType === Node.ELEMENT_NODE &&
            (node as Element).tagName.toLowerCase() === "p"
          ) {
            const p = node as Element;
            let paragraphContent = "";
            let paragraphPlainText = "";

            // Process paragraph content
            Array.from(p.childNodes).forEach((child) => {
              if (child.nodeType === Node.TEXT_NODE) {
                paragraphContent += child.textContent;
                paragraphPlainText += child.textContent;
              } else if (child.nodeType === Node.ELEMENT_NODE) {
                const el = child as Element;
                const tag = el.tagName.toLowerCase();
                const text = el.textContent || "";

                if (tag === "strong" || tag === "b") {
                  // Use Google Docs' native bold text formatting structure
                  paragraphContent += `<span style="font-weight:700" class="kix-text docs-font-weight-bold kix-font-weight-bold kix-line-break-before">${text}</span>`;
                } else {
                  paragraphContent += text;
                }
                paragraphPlainText += text;
              }
            });

            // Add paragraph with Google Docs styling
            richText += `<div style="line-height:1.38;margin-top:0pt;margin-bottom:0pt;" class="kix-line-break kix-style-left">${paragraphContent}</div><br>`;
            plainText += paragraphPlainText + "\n";
          }
        });

        // Remove trailing <br> if it exists
        richText = richText.replace(/<br>$/, "");

        // Wrap in proper Google Docs structure
        const wrappedHtml = `<div class="kix-selection-overlay kix-overlay" contenteditable="true" role="textbox" aria-label="Document content" g_editable="true" tabindex="0"><div class="kix-paragraphs-blocks-container">${richText}</div></div>`;

        console.log("[LoadFast] Converted HTML:", wrappedHtml);

        // Set both text/html and text/plain formats
        clipboardData.setData("text/html", wrappedHtml);
        clipboardData.setData("text/plain", plainText.trim());

        // Create and dispatch paste event with appropriate MIME types
        const pasteEvent = new ClipboardEvent("paste", {
          bubbles: true,
          cancelable: true,
          clipboardData: clipboardData,
        });

        console.log("[LoadFast] Dispatching paste event with HTML");
        const success = editor.dispatchEvent(pasteEvent);

        if (!success) {
          console.log("[LoadFast] Paste event failed, trying execCommand");
          // Try execCommand as fallback
          document.execCommand("insertHTML", false, wrappedHtml);
        }

        return true;
      }

      // For plain text, use original clipboard paste method
      clipboardData.setData("text/plain", text);

      const pasteEvent = new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData: clipboardData,
      });

      console.log("[LoadFast] Dispatching paste event");
      const success = editor.dispatchEvent(pasteEvent);

      if (!success) {
        document.execCommand("insertText", false, text);
      }

      return true;
    } catch (error) {
      console.error("[LoadFast] Clipboard paste failed:", error);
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
      // Detect if content contains HTML tags
      const hasHTMLTags = /<[a-z][\s\S]*>/i.test(text);

      // Override format to html if HTML tags are detected
      if (hasHTMLTags && options.format === "plainText") {
        console.log("[LoadFast] HTML tags detected, setting format to html");
        options.format = "html";
      }

      console.log("[LoadFast] insertText called with:", {
        text,
        format: options.format,
        element: element.tagName,
        hasFormatting: hasHTMLTags,
      });

      const editor = this.getActiveEditor();

      if (!editor) {
        console.error("[LoadFast] Could not find active editor");
        return { success: false, method: "google-docs" };
      }

      console.log("[LoadFast] Found active editor:", {
        tagName: editor.tagName,
        isContentEditable: (editor as HTMLElement).isContentEditable,
        innerHTML: editor.innerHTML.substring(0, 100) + "...",
      });

      await this.ensureEditorReady(editor);

      // Try all insertion methods
      let success = await this.tryClipboardPaste(editor, text, options);
      console.log("[LoadFast] Clipboard paste result:", success);

      if (!success) {
        success = await this.tryInputEvent(editor, text);
        console.log("[LoadFast] Input event result:", success);
      }
      if (!success) {
        success = await this.tryCharacterSimulation(editor, text);
        console.log("[LoadFast] Character simulation result:", success);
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
            GoogleDocsHandler.isInitializedForFrame.delete(frame);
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
