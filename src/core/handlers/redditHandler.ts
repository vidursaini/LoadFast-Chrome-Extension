import { BaseHandler, InsertionResult } from "./baseHandler";

interface RedditEditor {
  _input?: HTMLTextAreaElement;
  setCommentText?: (text: string) => void;
  getCommentText?: () => string;
  insertText?: (text: string) => void;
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
    // Add to queue if we're too close to the last insertion
    const now = Date.now();
    if (now - this.lastInsertTime < RedditHandler.MIN_INSERT_INTERVAL) {
      return new Promise((resolve) => {
        this.insertionQueue.push(async () => {
          const result = await this.performInsertion(element, text);
          resolve(result);
        });
      });
    }

    return this.performInsertion(element, text);
  }

  private async performInsertion(
    element: HTMLElement,
    text: string
  ): Promise<InsertionResult> {
    try {
      this.lastInsertTime = Date.now();
      await this.waitForElement(element);

      // Focus the element first
      element.focus();
      await new Promise((resolve) => setTimeout(resolve, 50));

      // Try to get the editor instance
      const editor = this.getRedditEditor(element);

      // First attempt: Direct React state update
      if (editor?.setCommentText) {
        try {
          const currentText = editor.getCommentText?.() || "";
          const selection = window.getSelection();
          const range = selection?.getRangeAt(0);

          if (range) {
            const start = range.startOffset;
            const end = range.endOffset;
            const newText =
              currentText.slice(0, start) + text + currentText.slice(end);

            // Update the text
            editor.setCommentText(newText);

            // Wait for React to process the update
            await new Promise((resolve) => setTimeout(resolve, 50));

            // Dispatch a minimal set of events
            await this.dispatchRedditEvents(element, text);
            return { success: true, method: "reddit-direct" };
          }
        } catch (error) {
          console.error("Direct insertion failed:", error);
        }
      }

      // Second attempt: ContentEditable manipulation
      try {
        const selection = window.getSelection();
        if (selection && selection.rangeCount > 0) {
          const range = selection.getRangeAt(0);
          range.deleteContents();

          // Create and insert the text node
          const textNode = document.createTextNode(text);
          range.insertNode(textNode);

          // Update selection
          range.setStartAfter(textNode);
          range.setEndAfter(textNode);
          selection.removeAllRanges();
          selection.addRange(range);

          // Dispatch minimal events
          await this.dispatchRedditEvents(element, text);
          return { success: true, method: "reddit-contenteditable" };
        }
      } catch (error) {
        console.error("ContentEditable insertion failed:", error);
      }

      return {
        success: false,
        method: "reddit",
        error: new Error("All insertion methods failed"),
      };
    } catch (error) {
      return {
        success: false,
        method: "reddit",
        error:
          error instanceof Error
            ? error
            : new Error("Unknown error in Reddit handler"),
      };
    }
  }

  private async dispatchRedditEvents(
    element: HTMLElement,
    text: string
  ): Promise<void> {
    // Minimal set of events that Reddit needs
    const events = [
      new InputEvent("beforeinput", {
        bubbles: true,
        cancelable: true,
        data: text,
        inputType: "insertText",
      }),
      new InputEvent("input", {
        bubbles: true,
        cancelable: false,
        data: text,
        inputType: "insertText",
      }),
    ];

    // Dispatch events with delay
    for (const event of events) {
      element.dispatchEvent(event);
      await new Promise((resolve) => setTimeout(resolve, 50));
    }

    // Update React's internal state if possible
    const reactInstance = this.getReactInstance(element);
    if (reactInstance?.memoizedProps?.onChange) {
      try {
        reactInstance.memoizedProps.onChange({
          target: element,
          type: "change",
          preventDefault: () => {},
        });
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
          const startContainer =
            range.startContainer instanceof Text ||
            range.startContainer instanceof HTMLElement
              ? range.startContainer
              : null;
          const endContainer =
            range.endContainer instanceof Text ||
            range.endContainer instanceof HTMLElement
              ? range.endContainer
              : null;

          if (!startContainer || !endContainer) {
            return { success: false, method: "reddit-direct" };
          }

          const start = this.getTextOffset(
            editor._input || startContainer,
            range.startOffset
          );
          const end = this.getTextOffset(
            editor._input || endContainer,
            range.endOffset
          );

          const newText =
            currentText.slice(0, start) + text + currentText.slice(end);
          editor.setCommentText(newText);

          await this.dispatchRedditEvents(element, text);
          return { success: true, method: "reddit-direct" };
        }
      }

      return { success: false, method: "reddit-direct" };
    } catch (error) {
      return {
        success: false,
        method: "reddit-direct",
        error:
          error instanceof Error
            ? error
            : new Error("Unknown error in direct insertion"),
      };
    }
  }

  private getRedditEditor(element: HTMLElement): RedditEditor | null {
    try {
      // Try to get editor from window.__reddit
      const win = window as any;
      if (win.__reddit?.editor) {
        return win.__reddit.editor;
      }

      // Try to get from element's data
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

      // Try to get from parent elements
      let current = element;
      while (current && current !== document.body) {
        if ((current as any).__redditEditor) {
          return (current as any).__redditEditor;
        }
        current = current.parentElement as HTMLElement;
      }

      // Try to get from closest editor container
      const container = RedditHandler.SELECTORS.EDITOR_CONTAINER.map(
        (selector) => element.closest(selector)
      ).find((el) => el);

      if (container) {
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
          insertText: (text: string) => {
            const selection = window.getSelection();
            if (selection && selection.rangeCount > 0) {
              const range = selection.getRangeAt(0);
              const textNode = document.createTextNode(text);
              range.deleteContents();
              range.insertNode(textNode);
              range.setStartAfter(textNode);
              range.setEndAfter(textNode);
              selection.removeAllRanges();
              selection.addRange(range);
            }
          },
        };
      }
    } catch (error) {
      console.error("Error getting Reddit editor:", error);
    }
    return null;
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
    // Nothing to clean up in the simplified version
  }
}
