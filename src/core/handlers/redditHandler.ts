import { BaseHandler, InsertionResult } from "./baseHandler";

interface RedditEditor {
  _input?: HTMLTextAreaElement;
  setCommentText?: (text: string) => void;
  getCommentText?: () => string;
  insertText?: (text: string) => void;
}

interface LexicalElement extends HTMLElement {
  __lexicalLineBreak?: HTMLElement;
  __lexicalKey_?: string;
}

class RateLimiter {
  private requests: number[] = [];
  constructor(private maxRequests: number, private timeWindow: number) {}

  async throttle(): Promise<void> {
    const now = Date.now();
    this.requests = this.requests.filter(
      (time) => now - time < this.timeWindow
    );
    if (this.requests.length >= this.maxRequests) {
      const oldestRequest = this.requests[0];
      const waitTime = this.timeWindow - (now - oldestRequest);
      await new Promise((resolve) => setTimeout(resolve, waitTime));
    }
    this.requests.push(now);
  }
}

export class RedditHandler extends BaseHandler {
  private static instance: RedditHandler | null = null;
  private lastInsertTime: number = 0;
  private insertionQueue: Array<() => Promise<void>> = [];
  private isProcessing: boolean = false;
  private rateLimiter: RateLimiter;
  private static readonly MIN_INSERT_INTERVAL = 500; // ms
  private triggerBuffer: string = "";
  private lastKeyTime: number = 0;
  private _isInitialized: boolean = false;
  private readonly TRIGGER_TIMEOUT = 1500; // ms

  public get isInitialized(): boolean {
    return this._isInitialized;
  }

  public static readonly SELECTORS = {
    COMMENT_TEXTAREA: [
      'div[contenteditable="true"][role="textbox"]',
      'div[data-lexical-editor="true"]',
      "div.public-DraftEditor-content",
      'div.notranslate[role="textbox"]',
      'div[contenteditable="true"].RichTextJSON-root',
    ],
    EDITOR_CONTAINER: [
      ".RichTextEditorContainer",
      ".DraftEditor-root",
      ".reddit-editor-container",
    ],
    SUBMIT_BUTTON: [
      'button[type="submit"]',
      "button.save-button",
      'button[aria-label="Reply"]',
    ],
  };

  public static destroyInstance(): void {
    if (RedditHandler.instance) {
      RedditHandler.instance.destroy();
      RedditHandler.instance = null;
    }
  }

  constructor() {
    // Super must be called before any other initialization
    const redditCapabilities = {
      supportsClipboard: true,
      supportsDirectInsertion: true,
      supportsKeyboardEvents: true,
      supportsComposition: true,
      requiresFocus: true,
      requiresDelay: true,
      customEvents: ["input", "change", "beforeinput"],
      preventDefaultEvents: ["keydown", "paste"],
      hasCustomPaste: true,
    };

    super(redditCapabilities);

    // Return existing instance if available
    if (RedditHandler.instance) {
      console.log("[LoadFast] Returning existing RedditHandler instance");
      return RedditHandler.instance;
    }

    // Ensure we're on Reddit before initializing
    if (!window.location.hostname.includes("reddit.com")) {
      console.warn(
        "[LoadFast] Not on Reddit, skipping RedditHandler initialization"
      );
      return this;
    }

    console.log("[LoadFast] Creating new RedditHandler instance");

    // Set instance first
    RedditHandler.instance = this;

    try {
      this.rateLimiter = new RateLimiter(5, 5000);
      this.setupQueueProcessor();
      this.setupKeyboardListener();
      this._isInitialized = true;

      console.log("[LoadFast] RedditHandler initialized successfully");

      // Verify initialization
      window.addEventListener("load", () => {
        console.log("[LoadFast] Window loaded, RedditHandler status:", {
          isInitialized: this._isInitialized,
          hasInstance: !!RedditHandler.instance,
          triggerBuffer: this.triggerBuffer,
        });
      });
    } catch (error) {
      console.error("[LoadFast] Error initializing RedditHandler:", error);
      this._isInitialized = false;
      RedditHandler.instance = null;
    }
  }

  destroy() {
    console.log("[LoadFast] Destroying RedditHandler instance");
    this.insertionQueue = [];
    this.isProcessing = false;
    this._isInitialized = false;
    // Remove event listeners if they exist
    document.removeEventListener("keydown", this.handleKeyDown);
    RedditHandler.instance = null;
  }

  private setupKeyboardListener() {
    console.log("[LoadFast] Setting up Reddit keyboard listener");

    this.handleKeyDown = (event: KeyboardEvent) => {
      const now = Date.now();
      const activeElement = document.activeElement;

      // Debug log for key events
      console.log("[LoadFast] Keydown event:", {
        key: event.key,
        activeElement: activeElement?.tagName,
        isRedditEditor: this.isRedditEditor(activeElement as HTMLElement),
      });

      // Only process if we're in a Reddit editor
      if (!this.isRedditEditor(activeElement as HTMLElement)) {
        return;
      }

      // Handle special characters and regular keys
      if (event.key === "." || event.key.length === 1) {
        this.triggerBuffer += event.key;
        console.log("[LoadFast] Reddit buffer updated:", {
          newChar: event.key,
          currentBuffer: this.triggerBuffer,
        });
      }

      // Reset conditions
      if (event.key === " " || event.key === "Enter") {
        this.triggerBuffer = "";
      }

      this.lastKeyTime = now;
    };

    document.addEventListener("keydown", this.handleKeyDown, true); // Use capture phase
  }

  private handleKeyDown: (event: KeyboardEvent) => void;

  private async processNextInQueue() {
    if (this.isProcessing || this.insertionQueue.length === 0) return;
    this.isProcessing = true;
    try {
      const nextOperation = this.insertionQueue.shift();
      if (nextOperation) {
        await nextOperation();
      }
    } finally {
      this.isProcessing = false;
    }
  }

  async insertText(
    element: HTMLElement,
    text: string
  ): Promise<InsertionResult> {
    console.log("[LoadFast] Insert text called:", {
      elementType: element.tagName,
      text,
      buffer: this.triggerBuffer,
      initialized: this.isInitialized,
    });

    if (!this.isInitialized) {
      console.error("[LoadFast] Handler not properly initialized!");
      return {
        success: false,
        method: "reddit",
        error: new Error("Handler not initialized"),
      };
    }

    try {
      const win = window as any;
      const lexicalEditor = win.__lexicalEditor || win.lexicalEditor;

      console.log("[LoadFast] Editor detection:", {
        hasLexicalEditor: !!lexicalEditor,
        editorType: lexicalEditor ? "lexical" : "unknown",
        elementIsEditable: element.isContentEditable,
      });

      if (lexicalEditor && typeof lexicalEditor.update === "function") {
        return await this.insertWithLexical(lexicalEditor, element, text);
      }

      return await this.tryDirectInsertion(element, text);
    } catch (error) {
      console.error("[LoadFast] Insertion failed:", error);
      return { success: false, method: "reddit", error: error as Error };
    }
  }

  private async insertWithLexical(
    lexicalEditor: any,
    element: HTMLElement,
    text: string
  ): Promise<InsertionResult> {
    return new Promise((resolve) => {
      console.log("[LoadFast] Starting Lexical insertion");

      // Add a small delay before starting the operation
      setTimeout(() => {
        lexicalEditor.update(() => {
          const selection = lexicalEditor.getSelection();
          if (!selection) {
            console.warn("[LoadFast] No selection in Lexical editor");
            resolve({ success: false, method: "reddit-lexical" });
            return;
          }

          try {
            // Calculate positions
            const triggerLength = this.triggerBuffer.length;
            const currentOffset = selection.anchor.offset;

            // First, just delete the trigger text
            selection.anchor.offset = Math.max(
              0,
              currentOffset - triggerLength
            );
            selection.focus.offset = currentOffset;
            selection.insertText("");

            // Force a small delay between delete and insert
            setTimeout(() => {
              lexicalEditor.update(() => {
                // Now insert the new text
                selection.insertText(text);
                selection.anchor.offset = selection.anchor.offset + text.length;
                selection.focus.offset = selection.anchor.offset;

                this.triggerBuffer = "";
                resolve({ success: true, method: "reddit-lexical" });
              });
            }, 50);
          } catch (error) {
            console.error("[LoadFast] Lexical insertion error:", error);
            resolve({
              success: false,
              method: "reddit-lexical",
              error: error as Error,
            });
          }
        });
      }, 50);
    });
  }

  private async dispatchEnhancedRedditEvents(
    element: HTMLElement,
    text: string
  ): Promise<void> {
    console.log("[LoadFast] Dispatching enhanced events");

    // First, dispatch the delete events
    const deleteEvents = [
      new KeyboardEvent("keydown", {
        key: "Backspace",
        code: "Backspace",
        bubbles: true,
        cancelable: true,
      }),
      new InputEvent("beforeinput", {
        inputType: "deleteContentBackward",
        data: null,
        bubbles: true,
        cancelable: true,
      }),
      new InputEvent("input", {
        inputType: "deleteContentBackward",
        data: null,
        bubbles: true,
        cancelable: true,
      }),
    ];

    // Then, dispatch the insert events
    const insertEvents = [
      new InputEvent("beforeinput", {
        inputType: "insertText",
        data: text,
        bubbles: true,
        cancelable: true,
      }),
      new InputEvent("input", {
        inputType: "insertText",
        data: text,
        bubbles: true,
        cancelable: true,
      }),
      new Event("change", { bubbles: true }),
      new CustomEvent("lexical-update", {
        bubbles: true,
        detail: { type: "insertText", text, source: "user" },
      }),
    ];

    // Dispatch all events with small delays
    const allEvents = [...deleteEvents, ...insertEvents];
    for (const event of allEvents) {
      console.log("[LoadFast] Dispatching event:", event.type);
      element.dispatchEvent(event);
      await new Promise((resolve) => setTimeout(resolve, 10));
    }

    // Update React state if possible
    const reactInstance = this.getReactInstance(element);
    if (reactInstance?.memoizedProps?.onChange) {
      try {
        console.log("[LoadFast] Updating React state");
        const syntheticEvent = {
          target: element,
          type: "change",
          preventDefault: () => {},
          nativeEvent: new InputEvent("input", {
            inputType: "insertText",
            data: text,
            bubbles: true,
          }),
        };
        reactInstance.memoizedProps.onChange(syntheticEvent);
      } catch (error) {
        console.error("[LoadFast] Failed to update React state:", error);
      }
    }
  }

  private async tryDirectInsertion(
    element: HTMLElement,
    text: string
  ): Promise<InsertionResult> {
    try {
      const editor = this.getRedditEditor(element);
      if (!editor) {
        console.log("[LoadFast] No Reddit editor found");
        return { success: false, method: "reddit-direct" };
      }

      if (editor.setCommentText) {
        const currentText = editor.getCommentText?.() || "";
        const selection = window.getSelection();
        const range = selection?.getRangeAt(0);

        if (range) {
          const start = this.getTextOffset(
            editor._input || range.startContainer,
            range.startOffset
          );
          const end = this.getTextOffset(
            editor._input || range.endContainer,
            range.endOffset
          );

          // Delete trigger text and insert new text
          const triggerLength = this.triggerBuffer.length;
          const newText =
            currentText.slice(0, start - triggerLength) +
            text +
            currentText.slice(end);
          await editor.setCommentText(newText);
          this.triggerBuffer = ""; // Clear the buffer

          // Dispatch events
          await this.dispatchEnhancedRedditEvents(element, text);
          return { success: true, method: "reddit-direct" };
        }
      }

      if (editor.insertText) {
        await editor.insertText(text);
        await this.dispatchEnhancedRedditEvents(element, text);
        return { success: true, method: "reddit-direct" };
      }

      return { success: false, method: "reddit-direct" };
    } catch (error) {
      console.error("[LoadFast] Direct insertion failed:", error);
      return {
        success: false,
        method: "reddit-direct",
        error: error instanceof Error ? error : new Error("Unknown error"),
      };
    }
  }

  private getTextOffset(element: HTMLElement | Text, offset: number): number {
    if (element instanceof HTMLTextAreaElement) {
      return offset;
    }

    let totalOffset = 0;
    const walker = document.createTreeWalker(
      element instanceof Text ? element.parentElement! : element,
      NodeFilter.SHOW_TEXT
    );

    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (node === element) {
        return totalOffset + offset;
      }
      totalOffset += node.textContent?.length || 0;
    }

    return totalOffset;
  }

  private getRedditEditor(element: HTMLElement): RedditEditor | null {
    try {
      // Try to get Lexical editor first
      const win = window as any;
      const lexicalEditor = win.__lexicalEditor || win.lexicalEditor;

      if (lexicalEditor) {
        return {
          insertText: async (text: string) => {
            await new Promise<void>((resolve) => {
              lexicalEditor.update(() => {
                const selection = lexicalEditor.getSelection();
                if (selection) {
                  selection.insertText(text);
                }
                resolve();
              });
            });
          },
          getCommentText: () => {
            let text = "";
            lexicalEditor.read(() => {
              text = lexicalEditor.getRootElement()?.textContent || "";
            });
            return text;
          },
          setCommentText: async (text: string) => {
            await new Promise<void>((resolve) => {
              lexicalEditor.update(() => {
                const selection = lexicalEditor.getSelection();
                if (selection) {
                  selection.setTextContent(text);
                }
                resolve();
              });
            });
          },
        };
      }

      // Try window.__reddit editor
      if (win.__reddit?.editor) {
        return win.__reddit.editor;
      }

      // Try React fiber
      const fiberKey = Object.keys(element).find(
        (key) =>
          key.startsWith("__reactFiber$") ||
          key.startsWith("__reactProps$") ||
          key.startsWith("__reactInternalInstance$")
      );

      if (fiberKey) {
        let fiber = (element as any)[fiberKey];
        while (fiber) {
          if (fiber.stateNode?.editor) {
            return fiber.stateNode.editor;
          }
          if (fiber.return) {
            fiber = fiber.return;
          } else {
            break;
          }
        }
      }

      // Fallback to basic editor interface
      return {
        _input: element as HTMLTextAreaElement,
        setCommentText: (text: string) => {
          if (element instanceof HTMLTextAreaElement) {
            element.value = text;
          } else {
            element.textContent = text;
          }
        },
        getCommentText: () => {
          return element instanceof HTMLTextAreaElement
            ? element.value
            : element.textContent || "";
        },
      };
    } catch (error) {
      console.error("[LoadFast] Error getting Reddit editor:", error);
      return null;
    }
  }

  public findRedditInput(element: HTMLElement): HTMLElement | null {
    // Check if element itself is an editor
    if (
      RedditHandler.SELECTORS.COMMENT_TEXTAREA.some((selector) =>
        element.matches(selector)
      )
    ) {
      return element;
    }

    // Look for editor in descendants
    for (const selector of RedditHandler.SELECTORS.COMMENT_TEXTAREA) {
      const editor = element.querySelector(selector);
      if (editor instanceof HTMLElement) {
        return editor;
      }
    }

    // Look in parent elements
    let current = element;
    while (current && current !== document.body) {
      if (
        RedditHandler.SELECTORS.COMMENT_TEXTAREA.some((selector) =>
          current.matches(selector)
        )
      ) {
        return current;
      }
      current = current.parentElement as HTMLElement;
    }

    return null;
  }

  private getReactInstance(element: HTMLElement): any {
    const key = Object.keys(element).find(
      (key) =>
        key.startsWith("__reactFiber$") ||
        key.startsWith("__reactInternalInstance$")
    );
    return key ? (element as any)[key] : null;
  }

  private isRedditEditor(element: HTMLElement | null): boolean {
    if (!element) return false;
    return RedditHandler.SELECTORS.COMMENT_TEXTAREA.some((selector) =>
      element.matches(selector)
    );
  }
}

export default RedditHandler;
