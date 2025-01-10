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

  constructor() {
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

    if (RedditHandler.instance) {
      return RedditHandler.instance;
    }

    super(redditCapabilities);
    RedditHandler.instance = this;
    this.rateLimiter = new RateLimiter(5, 5000); // 5 requests per 5 seconds
    this.setupQueueProcessor();
  }

  private setupQueueProcessor() {
    setInterval(() => {
      if (!this.isProcessing && this.insertionQueue.length > 0) {
        this.processNextInQueue();
      }
    }, 100);
  }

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
    await this.rateLimiter.throttle();

    try {
      // First try using Lexical editor directly
      const win = window as any;
      const lexicalEditor = win.__lexicalEditor || win.lexicalEditor;

      if (lexicalEditor && typeof lexicalEditor.update === "function") {
        await new Promise<void>((resolve) => {
          lexicalEditor.update(() => {
            const selection = lexicalEditor.getSelection();
            if (selection) {
              // Get cursor position and handle trigger character
              const currentText = selection.getTextContent();
              const anchor = selection.anchor;

              // Delete trigger character if present
              if (anchor.offset > 0) {
                selection.anchor.offset -= 1;
                selection.focus.offset -= 1;
              }

              // Insert the new text
              selection.insertText(text);
            }
            resolve();
          });
        });

        // Dispatch necessary events
        await this.dispatchRedditEvents(element, text);
        return { success: true, method: "reddit-lexical" };
      }

      // Try direct insertion if Lexical editor not found
      return await this.tryDirectInsertion(element, text);
    } catch (error) {
      console.error("Reddit insertion failed:", error);
      return { success: false, method: "reddit", error: error as Error };
    }
  }

  private async dispatchRedditEvents(
    element: HTMLElement,
    text: string
  ): Promise<void> {
    const inputEventInit: InputEventInit = {
      bubbles: true,
      cancelable: true,
      data: text,
      inputType: "insertText",
      isComposing: false,
    };

    // Create and dispatch events in sequence
    const events = [
      new InputEvent("beforeinput", {
        ...inputEventInit,
        cancelable: true,
      }),
      new InputEvent("input", {
        ...inputEventInit,
        cancelable: false,
      }),
      new CustomEvent("lexical-update", {
        bubbles: true,
        detail: {
          type: "insertText",
          text,
          source: "user",
        },
      }),
    ];

    for (const event of events) {
      element.dispatchEvent(event);
      await new Promise((resolve) => setTimeout(resolve, 10));
    }

    // Update React state if possible
    const reactInstance = this.getReactInstance(element);
    if (reactInstance?.memoizedProps?.onChange) {
      try {
        const syntheticEvent = {
          target: element,
          type: "change",
          preventDefault: () => {},
          nativeEvent: new InputEvent("input", inputEventInit),
        };
        reactInstance.memoizedProps.onChange(syntheticEvent);
      } catch (error) {
        console.error("Failed to update React state:", error);
      }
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

  private async tryDirectInsertion(
    element: HTMLElement,
    text: string
  ): Promise<InsertionResult> {
    try {
      const editor = this.getRedditEditor(element);
      if (!editor) return { success: false, method: "reddit-direct" };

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

          const newText =
            currentText.slice(0, start - 1) + text + currentText.slice(end);
          await editor.setCommentText(newText);

          await this.dispatchRedditEvents(element, text);
          return { success: true, method: "reddit-direct" };
        }
      }

      if (editor.insertText) {
        await editor.insertText(text);
        await this.dispatchRedditEvents(element, text);
        return { success: true, method: "reddit-direct" };
      }

      return { success: false, method: "reddit-direct" };
    } catch (error) {
      return {
        success: false,
        method: "reddit-direct",
        error: error instanceof Error ? error : new Error("Unknown error"),
      };
    }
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
      const editorKey = Object.keys(element).find(
        (key) =>
          key.startsWith("__reactFiber$") ||
          key.startsWith("__reactProps$") ||
          key.startsWith("__reactInternalInstance$")
      );

      if (editorKey) {
        let fiber = (element as any)[editorKey];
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
      console.error("Error getting Reddit editor:", error);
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

    // Check Shadow DOM
    if (element.shadowRoot) {
      for (const selector of RedditHandler.SELECTORS.COMMENT_TEXTAREA) {
        const editor = element.shadowRoot.querySelector(selector);
        if (editor instanceof HTMLElement) {
          return editor;
        }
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

  destroy() {
    this.insertionQueue = [];
    this.isProcessing = false;
    RedditHandler.instance = null;
  }
}
