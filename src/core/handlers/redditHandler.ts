import { BaseHandler } from "./baseHandler";
import { EditorCapabilities } from "../detection/capabilities";
import { getSiteConfig } from "../../config/siteConfig";
import { SiteConfig } from "../../config/siteConfig";
import { InsertionResult } from "../formatting/types/FormattingTypes";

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
  public static readonly handlerName = "RedditHandler";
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
  protected config: SiteConfig;
  protected selectors: Record<string, string>;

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
    const redditCapabilities: Partial<EditorCapabilities> = {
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

    // Initialize config after super() call
    this.config = getSiteConfig(window.location.hostname);
    this.selectors = this.config.selectors;

    // Only proceed if we're on Reddit
    if (!window.location.hostname.includes("reddit.com")) {
      console.warn(
        "[LoadFast] Not on Reddit, skipping RedditHandler initialization"
      );
      this._isInitialized = false;
      return;
    }

    // Set instance and initialize
    RedditHandler.instance = this;

    // Initialize synchronously to prevent race conditions
    this.initializeSync();
  }

  private initializeSync(): void {
    if (this._isInitialized) {
      console.log("[LoadFast] RedditHandler already initialized");
      return;
    }

    try {
      console.log("[LoadFast] Initializing RedditHandler...");

      // Verify required conditions
      if (!chrome?.storage?.sync) {
        throw new Error("Chrome storage API not available");
      }

      // Initialize components
      this.rateLimiter = new RateLimiter(5, 5000);
      this.setupKeyboardListener();

      this._isInitialized = true;
      console.log("[LoadFast] RedditHandler initialization complete");
    } catch (error) {
      console.error("[LoadFast] Error initializing RedditHandler:", error);
      this._isInitialized = false;
      RedditHandler.instance = null;
      throw error;
    }
  }

  public initialize(): boolean {
    // This is called by HandlerManager - return the initialization state
    return this._isInitialized;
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

    this.handleKeyDown = async (event: KeyboardEvent) => {
      const now = Date.now();
      const activeElement = document.activeElement;

      // Enhanced debug logging
      console.log("[LoadFast] Keydown event:", {
        key: event.key,
        activeElement: activeElement?.tagName,
        isRedditEditor: this.isRedditEditor(activeElement as HTMLElement),
        currentBuffer: this.triggerBuffer,
      });

      // Only process if we're in a Reddit editor
      if (!this.isRedditEditor(activeElement as HTMLElement)) {
        return;
      }

      // Handle special characters and regular keys
      if (event.key.length === 1 || event.key === ".") {
        this.triggerBuffer += event.key;

        // Add delay to allow for proper trigger checking
        await new Promise((resolve) => setTimeout(resolve, 50));
        await this.checkTriggers(activeElement as HTMLElement);
      }

      // Reset buffer on space, enter, or if buffer gets too long
      if (
        event.key === " " ||
        event.key === "Enter" ||
        this.triggerBuffer.length > 30
      ) {
        console.log("[LoadFast] Resetting buffer:", this.triggerBuffer);
        this.triggerBuffer = "";
      }

      this.lastKeyTime = now;
    };

    // Add debug log to verify listener attachment
    try {
      document.addEventListener("keydown", this.handleKeyDown, true);
      console.log("[LoadFast] Successfully attached keyboard listener");
    } catch (error) {
      console.error("[LoadFast] Failed to attach keyboard listener:", error);
    }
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
    try {
      console.log("[LoadFast] Insert text called:", {
        elementType: element.tagName,
        text,
        buffer: this.triggerBuffer,
      });

      // Get the Lexical editor
      const lexicalEditor = await this.findLexicalEditor(element);

      if (lexicalEditor) {
        return new Promise((resolve) => {
          const oldBuffer = this.triggerBuffer;

          lexicalEditor.update(() => {
            try {
              // Get root and selection
              const root = lexicalEditor.getRootElement();
              const selection = lexicalEditor.getSelection();

              if (!selection) {
                console.warn("[LoadFast] No selection in Lexical editor");
                this.triggerBuffer = oldBuffer;
                resolve({ success: false, method: "reddit-lexical" });
                return;
              }

              // Create DOM parser for HTML content
              const parser = new DOMParser();
              const doc = parser.parseFromString(text, "text/html");

              // Delete trigger text
              if (this.triggerBuffer) {
                const triggerLength = this.triggerBuffer.length;
                selection.anchor.offset = Math.max(
                  0,
                  selection.anchor.offset - triggerLength
                );
                selection.focus.offset = selection.anchor.offset;
                selection.insertText("");
              }

              // Insert the parsed HTML content
              doc.body.childNodes.forEach((node) => {
                if (node.nodeType === Node.ELEMENT_NODE) {
                  const el = node as Element;
                  if (el.tagName === "P") {
                    const textNode = lexicalEditor.createTextNode(
                      el.textContent || ""
                    );
                    selection.insertNodes([textNode]);
                  }
                }
              });

              this.triggerBuffer = "";
              resolve({ success: true, method: "reddit-lexical" });
            } catch (error) {
              console.error("[LoadFast] Lexical insertion error:", error);
              this.triggerBuffer = oldBuffer;
              resolve({
                success: false,
                method: "reddit-lexical",
                error: error as Error,
              });
            }
          });
        });
      }

      // Fallback to direct insertion
      return this.tryDirectInsertion(element, text);
    } catch (error) {
      console.error("[LoadFast] Insertion failed:", error);
      return { success: false, method: "reddit", error: error as Error };
    }
  }

  // Helper method to find Lexical editor
  private async findLexicalEditor(element: HTMLElement): Promise<any> {
    try {
      // Try to get editor directly from element
      if (element.hasAttribute("data-lexical-editor")) {
        return (element as any)._lexicalEditor;
      }

      // Try to get from React fiber
      const fiberKey = Object.keys(element).find(
        (key) =>
          key.startsWith("__reactFiber$") ||
          key.startsWith("__reactInternalInstance$")
      );

      if (fiberKey) {
        let fiber = (element as any)[fiberKey];
        while (fiber) {
          if (fiber.stateNode?._lexicalEditor) {
            return fiber.stateNode._lexicalEditor;
          }
          if (fiber.memoizedProps?.editor?._lexicalEditor) {
            return fiber.memoizedProps.editor._lexicalEditor;
          }
          fiber = fiber.return;
        }
      }

      return null;
    } catch (error) {
      console.error("[LoadFast] Error finding Lexical editor:", error);
      return null;
    }
  }

  private async dispatchEnhancedRedditEvents(
    element: HTMLElement,
    text: string
  ): Promise<void> {
    const eventDelay = this.config.eventDelay || 10; // Use config delay or fallback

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
      await new Promise((resolve) => setTimeout(resolve, eventDelay));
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
      console.log("[LoadFast] Starting tryDirectInsertion", {
        hasBuffer: !!this.triggerBuffer,
        bufferContent: this.triggerBuffer,
        textToInsert: text,
      });

      const oldBuffer = this.triggerBuffer;

      // Get selection
      const selection = window.getSelection();
      if (!selection) {
        console.error("[LoadFast] No selection found");
        throw new Error("No valid selection");
      }

      // Get the current cursor position
      const range = selection.getRangeAt(0);
      if (!range) {
        console.error("[LoadFast] No range found");
        throw new Error("No valid range");
      }

      console.log("[LoadFast] Initial range state", {
        startOffset: range.startOffset,
        endOffset: range.endOffset,
        hasBuffer: !!this.triggerBuffer,
        bufferLength: this.triggerBuffer.length,
      });

      // Delete trigger text if it exists
      if (this.triggerBuffer) {
        console.log("[LoadFast] TRIGGER DELETION BLOCK REACHED");

        // Get the text node and positions
        const textNode = range.startContainer;
        const endPos = range.startOffset;
        const startPos = endPos - this.triggerBuffer.length;
        const endOffset = range.startOffset;
        const startOffset = endOffset - this.triggerBuffer.length;

        // Set the selection to cover exactly the trigger text
        selection.setBaseAndExtent(textNode, startOffset, textNode, endOffset);

        console.log("[LoadFast] Selection before delete", {
          anchorOffset: selection.anchorOffset,
          focusOffset: selection.focusOffset,
          selectedText: selection.toString(),
        });

        // Force a small delay to ensure selection is set
        await new Promise((resolve) => setTimeout(resolve, 10));

        // Delete the selected text
        document.execCommand("delete", false);

        // Force a small delay after deletion
        await new Promise((resolve) => setTimeout(resolve, 10));

        // Collapse selection to insertion point
        selection.collapseToEnd();
      }

      // Insert the new text
      document.execCommand("insertText", false, text);
      this.triggerBuffer = "";

      console.log("[LoadFast] Insertion complete");
      return { success: true, method: "reddit-direct-execCommand" };
    } catch (error) {
      console.error("[LoadFast] Direct insertion failed:", error);
      this.triggerBuffer = oldBuffer;
      return { success: false, method: "reddit-direct", error: error as Error };
    }
  }

  private async getRedditNativeEditor(element: HTMLElement): Promise<any> {
    // Try different ways to get the editor instance
    const win = window as any;

    // Method 1: Check window.__reddit
    if (win.__reddit?.editor) {
      return win.__reddit.editor;
    }

    // Method 2: Check for React fiber
    const fiberKey = Object.keys(element).find(
      (key) =>
        key.startsWith("__reactFiber$") ||
        key.startsWith("__reactInternalInstance$")
    );

    if (fiberKey) {
      let fiber = (element as any)[fiberKey];
      while (fiber) {
        // Check for editor in component props or state
        if (fiber.memoizedProps?.editor) {
          return fiber.memoizedProps.editor;
        }
        if (fiber.stateNode?._lexicalEditor) {
          return fiber.stateNode._lexicalEditor;
        }
        if (fiber.return) {
          fiber = fiber.return;
        } else {
          break;
        }
      }
    }

    // Method 3: Look for editor in parent components
    let current = element;
    while (current && current !== document.body) {
      const editorInstance =
        (current as any)._lexicalEditor ||
        (current as any).editor ||
        (current as any).__lexicalEditor;
      if (editorInstance) {
        return editorInstance;
      }
      current = current.parentElement!;
    }

    // Method 4: Create basic editor interface
    return {
      getContent: () => element.textContent || "",
      setContent: (content: string) => {
        if (element instanceof HTMLTextAreaElement) {
          element.value = content;
        } else {
          element.textContent = content;
        }
      },
    };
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
    // Use configured selectors instead of static SELECTORS
    return Object.values(this.selectors).some(
      (selector) =>
        element.matches(selector) || element.closest(selector) !== null
    );
  }

  public static getInstance(): RedditHandler {
    if (!RedditHandler.instance) {
      RedditHandler.instance = new RedditHandler();
    }
    return RedditHandler.instance;
  }

  private async checkTriggers(element: HTMLElement): Promise<void> {
    if (this.isProcessing) {
      console.log("[LoadFast] Skipping trigger check - already processing");
      return;
    }

    try {
      this.isProcessing = true;
      console.log("[LoadFast] Starting trigger check");

      const result = await chrome.storage.sync.get(["snippets"]);
      const snippets = result.snippets || {};

      if (!this.triggerBuffer || Object.keys(snippets).length === 0) {
        return;
      }

      let matched = false;
      for (const [trigger, content] of Object.entries(snippets)) {
        if (this.triggerBuffer.endsWith(trigger)) {
          console.log("[LoadFast] Found matching trigger:", {
            trigger,
            content,
            currentBuffer: this.triggerBuffer,
          });

          const insertResult = await this.insertText(
            element,
            content as string
          );
          console.log("[LoadFast] Insertion result:", insertResult);

          if (insertResult.success) {
            matched = true;
            this.triggerBuffer = ""; // Clear buffer only on success
            break; // Exit after first successful match
          }
        }
      }

      if (!matched) {
        console.log("[LoadFast] No matching trigger found");
      }
    } catch (error) {
      console.error("[LoadFast] Error in checkTriggers:", error);
    } finally {
      this.isProcessing = false;
    }
  }
}
