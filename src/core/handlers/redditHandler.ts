import { BaseHandler, InsertionResult } from "./baseHandler";

interface RedditEditor {
  _input?: HTMLTextAreaElement;
  setCommentText?: (text: string) => void;
  getCommentText?: () => string;
  insertText?: (text: string) => void;
}

export class RedditHandler extends BaseHandler {
  private sandbox: HTMLIFrameElement | null = null;
  private sandboxReady = false;
  private pendingOperations: Array<() => void> = [];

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
      requiresDelay: false,
      customEvents: ["input", "change", "beforeinput"],
      preventDefaultEvents: ["keydown", "paste"],
      hasCustomPaste: true,
    };

    super(redditCapabilities);
    this.initializeSandbox();
  }

  private initializeSandbox() {
    try {
      // Create sandbox iframe with a unique name
      const sandboxId = `loadfast-sandbox-${Date.now()}`;
      this.sandbox = document.createElement("iframe");
      this.sandbox.style.cssText =
        "position:absolute;width:0;height:0;border:0;";
      this.sandbox.name = sandboxId;

      // Set sandbox attributes before setting src
      this.sandbox.setAttribute("sandbox", "allow-scripts allow-same-origin");

      // Get the sandbox URL using chrome.runtime
      const sandboxURL = chrome.runtime.getURL("src/sandbox/sandbox.html");
      this.sandbox.src = sandboxURL;

      // Add sandbox to a shadow DOM to isolate it
      const shadowHost = document.createElement("div");
      shadowHost.style.display = "none";
      const shadowRoot = shadowHost.attachShadow({ mode: "closed" });
      shadowRoot.appendChild(this.sandbox);
      document.documentElement.appendChild(shadowHost);

      // Set up message handling before the iframe loads
      this.setupSecureMessageHandling();

      // Wait for sandbox to be ready
      this.sandbox.onload = () => {
        this.sandboxReady = true;
        this.processPendingOperations();
      };
    } catch (error) {
      console.error("Error initializing sandbox:", error);
    }
  }

  private setupSecureMessageHandling() {
    window.addEventListener("message", (event) => {
      // Verify the origin is from our sandbox
      if (
        !this.sandbox ||
        event.source !== this.sandbox.contentWindow ||
        !event.origin.startsWith("chrome-extension://")
      ) {
        return;
      }

      try {
        this.handleSandboxMessage(event);
      } catch (error) {
        console.error("Error handling sandbox message:", error);
      }
    });
  }

  private handleSandboxMessage(event: MessageEvent) {
    if (!this.sandbox || event.source !== this.sandbox.contentWindow) return;

    const { type, content, error, action } = event.data;
    switch (type) {
      case "OPERATION_SUCCESS":
        console.log(`Sandbox operation successful: ${action}`);
        break;
      case "OPERATION_ERROR":
        console.error("Sandbox operation failed:", error);
        break;
      case "CONTENT_CHANGED":
        this.handleContentChange(content);
        break;
      case "CONTENT_RESPONSE":
        this.handleContentResponse(content);
        break;
    }
  }

  private handleContentChange(content: string) {
    // Update the Reddit editor with the content from sandbox
    const editor = this.getRedditEditor(document.activeElement as HTMLElement);
    if (editor && editor.setCommentText) {
      editor.setCommentText(content);
    }
  }

  private handleContentResponse(content: string) {
    // Handle content response from sandbox
    console.log("Received content from sandbox:", content);
  }

  private async waitForSandbox(): Promise<void> {
    if (this.sandboxReady) return;

    return new Promise((resolve) => {
      this.pendingOperations.push(() => resolve());
    });
  }

  private processPendingOperations() {
    while (this.pendingOperations.length > 0) {
      const operation = this.pendingOperations.shift();
      operation?.();
    }
  }

  async insertText(
    element: HTMLElement,
    text: string
  ): Promise<InsertionResult> {
    try {
      await this.waitForElement(element);

      // Focus the element first
      element.focus();

      // Try direct insertion first for better performance
      const directResult = await this.tryDirectInsertion(element, text);
      if (directResult.success) {
        return directResult;
      }

      // Fall back to sandbox if direct insertion fails
      await this.waitForSandbox();

      if (!this.sandbox) {
        throw new Error("Sandbox not initialized");
      }

      // Create a unique message ID for this operation
      const messageId = `insert-${Date.now()}-${Math.random()}`;

      // Send text to sandbox for processing
      this.sandbox.contentWindow?.postMessage(
        {
          type: "INSERT_TEXT",
          data: text,
          messageId,
        },
        chrome.runtime.getURL("")
      );

      // Wait for confirmation with timeout
      const result = await Promise.race([
        new Promise<InsertionResult>((resolve) => {
          const handler = (event: MessageEvent) => {
            if (!this.isTrustedSandboxMessage(event)) return;

            const { type, action, error, messageId: responseId } = event.data;
            if (responseId !== messageId) return;

            window.removeEventListener("message", handler);
            if (type === "OPERATION_SUCCESS" && action === "insert") {
              resolve({
                success: true,
                method: "reddit-sandbox",
              });
            } else if (type === "OPERATION_ERROR") {
              resolve({
                success: false,
                method: "reddit-sandbox",
                error: new Error(error),
              });
            }
          };

          window.addEventListener("message", handler);
        }),
        new Promise<InsertionResult>((resolve) =>
          setTimeout(
            () =>
              resolve({
                success: false,
                method: "reddit-sandbox",
                error: new Error("Sandbox operation timed out"),
              }),
            5000
          )
        ),
      ]);

      if (result.success) {
        await this.dispatchRedditEvents(element, text);
      }

      return result;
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

  private isTrustedSandboxMessage(event: MessageEvent): boolean {
    return Boolean(
      this.sandbox &&
        event.source === this.sandbox.contentWindow &&
        event.origin.startsWith("chrome-extension://")
    );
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

  private async dispatchRedditEvents(
    element: HTMLElement,
    text: string
  ): Promise<void> {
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
      new Event("change", { bubbles: true }),
    ];

    // Reddit needs a small delay between events
    for (const event of events) {
      await new Promise((resolve) => setTimeout(resolve, 10));
      element.dispatchEvent(event);
    }

    // Force update any nearby submit buttons
    const submitButton = Array.from(RedditHandler.SELECTORS.SUBMIT_BUTTON)
      .map((selector) => element.closest("form")?.querySelector(selector))
      .find((button) => button);

    if (submitButton instanceof HTMLElement) {
      submitButton.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }
}
