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
  protected _isInitialized: boolean = false;
  private readonly TRIGGER_TIMEOUT = 1500; // ms
  protected config: SiteConfig;
  protected selectors: Record<string, string>;
  private lastInsertionTime: number = 0;
  private static readonly INSERTION_COOLDOWN = 500; // 0.5 second cooldown
  private isCheckingTriggers: boolean = false;

  public override get isInitialized(): boolean {
    return (
      this._isInitialized && window.location.hostname.includes("reddit.com")
    );
  }

  public override set isInitialized(value: boolean) {
    this._isInitialized = value;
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
    const redditCapabilities: EditorCapabilities = {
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

    super(redditCapabilities as EditorCapabilities);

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

    // Set data-handler attribute only if we're on Reddit
    if (window.location.hostname.includes("reddit.com")) {
      // Remove any existing handler attribute first
      const existingHandler =
        document.documentElement.getAttribute("data-handler");
      if (existingHandler && existingHandler !== "reddit") {
        console.log("[LoadFast] Removing existing handler:", existingHandler);
        document.documentElement.removeAttribute("data-handler");
      }
      // Set Reddit handler
      document.documentElement.setAttribute("data-handler", "reddit");
      console.log("[LoadFast] Set handler to reddit");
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
      // Remove data-handler attribute if initialization fails
      document.documentElement.removeAttribute("data-handler");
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
    let triggerCheckTimeout: NodeJS.Timeout | null = null;

    this.handleKeyDown = async (event: KeyboardEvent) => {
      // Prevent event propagation to stop UniversalHandler from processing
      event.stopPropagation();

      const now = Date.now();
      const activeElement = document.activeElement;

      console.log("[LoadFast] Keydown event received:", {
        key: event.key,
        timeStamp: event.timeStamp,
        activeElement: activeElement?.tagName,
        currentBuffer: this.triggerBuffer,
        isProcessing: this.isProcessing,
        isCheckingTriggers: this.isCheckingTriggers,
      });

      // Only process if we're in a Reddit editor
      if (!this.isRedditEditor(activeElement as HTMLElement)) {
        console.log("[LoadFast] Not a Reddit editor, ignoring keydown");
        return;
      }

      // Handle special characters and regular keys
      if (event.key.length === 1 || event.key === ".") {
        // Don't update buffer if we're in cooldown
        if (now - this.lastInsertionTime < RedditHandler.INSERTION_COOLDOWN) {
          console.log("[LoadFast] In cooldown, ignoring key");
          return;
        }

        this.triggerBuffer += event.key;
        console.log("[LoadFast] Buffer updated:", {
          newBuffer: this.triggerBuffer,
          keyPressed: event.key,
        });

        // Clear any existing timeout
        if (triggerCheckTimeout) {
          console.log("[LoadFast] Clearing existing trigger check timeout");
          clearTimeout(triggerCheckTimeout);
        }

        // Set new timeout for trigger check
        triggerCheckTimeout = setTimeout(async () => {
          if (!this.isProcessing && !this.isCheckingTriggers) {
            console.log("[LoadFast] Trigger check timeout fired");
            await this.checkTriggers(activeElement as HTMLElement);
          } else {
            console.log(
              "[LoadFast] Skipping trigger check - already processing"
            );
          }
        }, 150); // Slightly increased to ensure proper typing flow
      }

      // Reset buffer on space, enter, or if buffer gets too long
      if (
        event.key === " " ||
        event.key === "Enter" ||
        event.key === "Escape" ||
        this.triggerBuffer.length > 30
      ) {
        console.log("[LoadFast] Resetting buffer due to:", {
          key: event.key,
          bufferLength: this.triggerBuffer.length,
        });
        this.triggerBuffer = "";
        if (triggerCheckTimeout) {
          clearTimeout(triggerCheckTimeout);
        }
      }

      this.lastKeyTime = now;
    };

    try {
      // Use capture phase to handle event before UniversalHandler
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
        isHTML: /<[a-z][\s\S]*>/i.test(text),
      });

      const savedBuffer = this.triggerBuffer;
      const isHTML = /<[a-z][\s\S]*>/i.test(text);

      // Get the Lexical editor for rich text handling
      const lexicalEditor = await this.findLexicalEditor(element);

      if (lexicalEditor) {
        return new Promise((resolve) => {
          lexicalEditor.update(() => {
            try {
              // Get selection
              const selection = lexicalEditor.getSelection();

              if (!selection) {
                console.warn("[LoadFast] No selection in Lexical editor");
                this.triggerBuffer = savedBuffer;
                resolve({ success: false, method: "reddit-lexical" });
                return;
              }

              // Delete trigger text if it exists
              if (this.triggerBuffer) {
                const triggerLength = this.triggerBuffer.length;
                selection.anchor.offset = Math.max(
                  0,
                  selection.anchor.offset - triggerLength
                );
                selection.focus.offset = selection.anchor.offset;
                selection.insertText("");
              }

              if (isHTML) {
                // Handle HTML content
                const parser = new DOMParser();
                const doc = parser.parseFromString(text, "text/html");

                // First, convert HTML to lines of text
                const lines: string[] = [];
                const processNodeToLines = (node: Node) => {
                  if (node.nodeType === Node.ELEMENT_NODE) {
                    const el = node as Element;

                    if (el.tagName.toLowerCase() === "p") {
                      // Add paragraph text as a new line
                      if (el.textContent) {
                        lines.push(el.textContent.trim());
                      }
                    } else if (el.tagName.toLowerCase() === "br") {
                      // Add empty line for explicit line breaks
                      lines.push("");
                    } else {
                      // Process other elements' children
                      el.childNodes.forEach((child) =>
                        processNodeToLines(child)
                      );
                    }
                  } else if (
                    node.nodeType === Node.TEXT_NODE &&
                    node.textContent?.trim()
                  ) {
                    // Add non-empty text nodes as lines
                    lines.push(node.textContent.trim());
                  }
                };

                // Process all nodes to get lines
                doc.body.childNodes.forEach((node) => processNodeToLines(node));

                // Insert each line with proper spacing
                lines.forEach((line, index) => {
                  if (line) {
                    const textNode = lexicalEditor.createTextNode(line);
                    selection.insertNodes([textNode]);
                  }

                  // Add double line break after each line except the last
                  if (index < lines.length - 1) {
                    const lineBreak1 = lexicalEditor.createLineBreakNode();
                    const lineBreak2 = lexicalEditor.createLineBreakNode();
                    selection.insertNodes([lineBreak1, lineBreak2]);
                  }
                });
              } else {
                // Handle plain text, preserving any \n as double line breaks
                const lines = text.split("\n");
                lines.forEach((line, index) => {
                  if (line) {
                    const textNode = lexicalEditor.createTextNode(line);
                    selection.insertNodes([textNode]);
                  }

                  // Add double line break after each line except the last
                  if (index < lines.length - 1) {
                    const lineBreak1 = lexicalEditor.createLineBreakNode();
                    const lineBreak2 = lexicalEditor.createLineBreakNode();
                    selection.insertNodes([lineBreak1, lineBreak2]);
                  }
                });
              }

              this.triggerBuffer = "";
              resolve({ success: true, method: "reddit-lexical" });
            } catch (error) {
              console.error("[LoadFast] Lexical insertion error:", error);
              this.triggerBuffer = savedBuffer;
              resolve({
                success: false,
                method: "reddit-lexical",
                error: error as Error,
              });
            }
          });
        });
      }

      // If no Lexical editor, try direct insertion
      return isHTML
        ? this.tryRichTextInsertion(element, text)
        : this.tryDirectInsertion(element, text);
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
    const DEFAULT_EVENT_DELAY = 10;
    const eventDelay = DEFAULT_EVENT_DELAY;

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

      const savedBuffer = this.triggerBuffer;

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
      this.triggerBuffer = savedBuffer;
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
    const checkId = Date.now(); // Unique ID for this check
    console.log(`[LoadFast] [Check ${checkId}] Starting trigger check`, {
      isCheckingTriggers: this.isCheckingTriggers,
      isProcessing: this.isProcessing,
      currentBuffer: this.triggerBuffer,
      timeSinceLastInsertion: Date.now() - this.lastInsertionTime,
    });

    // Guard clauses with detailed logging
    if (this.isCheckingTriggers || this.isProcessing) {
      console.log(
        `[LoadFast] [Check ${checkId}] Skipping - already processing`,
        {
          isCheckingTriggers: this.isCheckingTriggers,
          isProcessing: this.isProcessing,
        }
      );
      return;
    }

    const now = Date.now();
    if (now - this.lastInsertionTime < RedditHandler.INSERTION_COOLDOWN) {
      console.log(
        `[LoadFast] [Check ${checkId}] Skipping - in cooldown period`,
        {
          cooldownRemaining:
            RedditHandler.INSERTION_COOLDOWN - (now - this.lastInsertionTime),
        }
      );
      return;
    }

    try {
      this.isCheckingTriggers = true;
      this.isProcessing = true;

      const result = await chrome.storage.sync.get(["snippets"]);
      const snippets = result.snippets || {};

      console.log(`[LoadFast] [Check ${checkId}] Retrieved snippets:`, {
        snippetCount: Object.keys(snippets).length,
        currentBuffer: this.triggerBuffer,
      });

      if (!this.triggerBuffer || Object.keys(snippets).length === 0) {
        console.log(
          `[LoadFast] [Check ${checkId}] No buffer or snippets, exiting`
        );
        return;
      }

      for (const [trigger, content] of Object.entries(snippets)) {
        if (this.triggerBuffer.endsWith(trigger)) {
          console.log(`[LoadFast] [Check ${checkId}] Found matching trigger:`, {
            trigger,
            bufferContent: this.triggerBuffer,
          });

          const insertResult = await this.insertText(
            element,
            content as string
          );

          console.log(`[LoadFast] [Check ${checkId}] Insertion result:`, {
            success: insertResult.success,
            method: insertResult.method,
            error: insertResult.error,
          });

          if (insertResult.success) {
            this.triggerBuffer = "";
            this.lastInsertionTime = now;
            console.log(
              `[LoadFast] [Check ${checkId}] Successful insertion, exiting`
            );
            return;
          }
        }
      }

      console.log(`[LoadFast] [Check ${checkId}] No matching triggers found`);
    } catch (error) {
      console.error(`[LoadFast] [Check ${checkId}] Error:`, error);
    } finally {
      this.isCheckingTriggers = false;
      this.isProcessing = false;
      console.log(`[LoadFast] [Check ${checkId}] Check completed`, {
        finalBuffer: this.triggerBuffer,
      });
    }
  }

  private async tryRichTextInsertion(
    element: HTMLElement,
    html: string
  ): Promise<InsertionResult> {
    try {
      console.log("[LoadFast] Starting tryRichTextInsertion", {
        hasBuffer: !!this.triggerBuffer,
        bufferContent: this.triggerBuffer,
        htmlContent: html,
        elementType: element.tagName,
        elementClasses: element.className,
      });

      const savedBuffer = this.triggerBuffer;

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

      // Delete trigger text if it exists
      if (this.triggerBuffer) {
        const textNode = range.startContainer;
        const endPos = range.startOffset;
        const startPos = endPos - this.triggerBuffer.length;

        // Set the selection to cover exactly the trigger text
        selection.setBaseAndExtent(textNode, startPos, textNode, endPos);
        await new Promise((resolve) => setTimeout(resolve, 10));
        document.execCommand("delete", false);
        await new Promise((resolve) => setTimeout(resolve, 10));
        selection.collapseToEnd();
      }

      // Create temporary container and parse HTML
      const tempDiv = document.createElement("div");
      tempDiv.innerHTML = html;

      // Convert HTML to text with proper line breaks
      const convertHtmlToText = (node: Node): string[] => {
        if (node.nodeType === Node.TEXT_NODE) {
          // Return text content as a single line
          return [node.textContent?.trim() || ""];
        }

        if (node.nodeType === Node.ELEMENT_NODE) {
          const el = node as Element;
          const tagName = el.tagName.toLowerCase();

          // Collect text from all child nodes
          const childLines: string[] = [];
          el.childNodes.forEach((child) => {
            childLines.push(...convertHtmlToText(child));
          });

          // Handle specific tags
          if (tagName === "p") {
            // Return paragraph content as a single line
            return [childLines.join(" ")];
          } else if (tagName === "br") {
            // Return empty line for br tags
            return [""];
          } else if (tagName === "div") {
            // Return div content as a single line
            return [childLines.join(" ")];
          }

          // For other elements, return their content as is
          return childLines;
        }

        return [];
      };

      // Get all lines of text
      const lines = convertHtmlToText(tempDiv)
        .map((line) => line.trim())
        .filter((line) => line.length > 0);

      console.log("[LoadFast] Extracted lines:", {
        lines,
        count: lines.length,
      });

      // Insert each line with proper spacing
      for (let i = 0; i < lines.length; i++) {
        // Insert the line
        document.execCommand("insertText", false, lines[i]);

        // Add line breaks between paragraphs
        if (i < lines.length - 1) {
          // Press Enter twice for paragraph break
          document.execCommand("insertParagraph", false);
          document.execCommand("insertParagraph", false);
        }
      }

      this.triggerBuffer = "";
      console.log("[LoadFast] Rich text insertion complete");
      return { success: true, method: "reddit-rich-text" };
    } catch (error) {
      console.error("[LoadFast] Rich text insertion failed:", error);
      this.triggerBuffer = savedBuffer;
      return {
        success: false,
        method: "reddit-rich-text",
        error: error as Error,
      };
    }
  }

  public cleanup(): void {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }

    // Remove event listeners
    document.removeEventListener("keydown", this.boundHandleKeydown, true);
    document.removeEventListener("input", this.boundHandleInput, true);

    // Remove data-handler attribute
    if (document.documentElement.getAttribute("data-handler") === "reddit") {
      document.documentElement.removeAttribute("data-handler");
    }

    this.buffer = "";
    this.isProcessing = false;
    this._isInitialized = false;
    RedditHandler.instance = null;
    super.cleanup();
  }
}
