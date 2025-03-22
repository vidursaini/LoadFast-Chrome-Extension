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
  private rateLimiter: RateLimiter = new RateLimiter(5, 1000); // Initialize with reasonable defaults
  private static readonly MIN_INSERT_INTERVAL = 500; // ms
  private triggerBuffer: string = "";
  private lastKeyTime: number = 0;
  private observer: MutationObserver | null = null;
  protected _isInitialized: boolean = false;
  private readonly TRIGGER_TIMEOUT = 1500; // ms
  protected config: SiteConfig;
  protected selectors: string[] = []; // Change to string[] to match BaseHandler
  private lastInsertionTime: number = 0;
  private static readonly INSERTION_COOLDOWN = 500; // 0.5 second cooldown
  private isCheckingTriggers: boolean = false;
  private handleKeyDown: ((event: KeyboardEvent) => void) | null = null;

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
      'textarea[name="title"]',
      "textarea.text-tone-1",
      'textarea[placeholder*="Title"]',
      "faceplate-textarea-input",
      "faceplate-textarea textarea",
      ".faceplate-textarea-container textarea",
      ".faceplate-input-container input",
      ".chat-input textarea",
      ".chat-input input",
      // Add chat-specific selectors
      "textarea.chat-input",
      'div[role="textbox"]',
      "rs-message-composer textarea",
      "rs-message-input textarea",
    ],
    EDITOR_CONTAINER: [
      ".RichTextEditorContainer",
      ".DraftEditor-root",
      ".reddit-editor-container",
      ".faceplate-textarea-container",
      ".chat-input",
      "#resizable", // Chat container
      "rs-thread-view",
      "rs-room-view",
    ],
    SUBMIT_BUTTON: [
      'button[type="submit"]',
      "button.save-button",
      'button[aria-label="Reply"]',
      'button[aria-label="Send"]', // Chat send button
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
      customEvents: ["input", "change", "click"],
      preventDefaultEvents: [],
      hasCustomPaste: true,
    };

    super(redditCapabilities);

    // Initialize config after super() call
    this.config = getSiteConfig(window.location.hostname);
    this.selectors = this.config.selectors || [];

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
    if (this.handleKeyDown) {
      document.removeEventListener("keydown", this.handleKeyDown);
    }
    RedditHandler.instance = null;
  }

  private setupKeyboardListener() {
    console.log("[LoadFast] Setting up Reddit keyboard listener");
    let triggerCheckTimeout: NodeJS.Timeout | null = null;

    this.handleKeyDown = async (event: KeyboardEvent) => {
      // Get the active element - the actual target might be a shadow DOM element
      let activeElement = document.activeElement as HTMLElement;

      // If active element is in shadow DOM, try to find the real input
      if (
        activeElement.shadowRoot ||
        activeElement.closest("#resizable") ||
        activeElement.tagName.toLowerCase().startsWith("rs-")
      ) {
        const shadowInput = this.findInputInShadow(activeElement);
        if (shadowInput) {
          console.log(
            "[LoadFast] Found real input in shadow DOM:",
            shadowInput.tagName
          );
          activeElement = shadowInput;
        }
      }

      // Log all keydown events for debugging
      console.log("[LoadFast] Keydown event received:", {
        key: event.key,
        timeStamp: event.timeStamp,
        activeElement: activeElement?.tagName,
        activeElementType: activeElement
          ? activeElement.nodeType === Node.ELEMENT_NODE
            ? "ELEMENT"
            : "OTHER"
          : "NONE",
        activeElementClass: activeElement?.className,
        activeElementId: activeElement?.id,
        eventTarget: (event.target as HTMLElement)?.tagName,
        currentBuffer: this.triggerBuffer,
        isProcessing: this.isProcessing,
        isCheckingTriggers: this.isCheckingTriggers,
        eventPhase:
          event.eventPhase === Event.CAPTURING_PHASE
            ? "CAPTURING"
            : event.eventPhase === Event.AT_TARGET
            ? "AT_TARGET"
            : event.eventPhase === Event.BUBBLING_PHASE
            ? "BUBBLING"
            : "UNKNOWN",
      });

      // Only process if we're in a Reddit editor
      if (!this.isRedditEditor(activeElement)) {
        console.log("[LoadFast] Not a Reddit editor, ignoring keydown");
        return;
      }

      // Prevent event propagation to stop UniversalHandler from processing
      event.stopPropagation();
      event.stopImmediatePropagation();
      console.log("[LoadFast] Stopped event propagation for Reddit handler");

      const now = Date.now();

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
            await this.checkTriggers(activeElement);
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
        elementClass: element.className,
        elementId: element.id,
        isTextArea: element instanceof HTMLTextAreaElement,
        isInput: element instanceof HTMLInputElement,
        text,
        buffer: this.triggerBuffer,
        isHTML: /<[a-z][\s\S]*>/i.test(text),
      });

      const savedBuffer = this.triggerBuffer;
      const isHTML = /<[a-z][\s\S]*>/i.test(text);

      // Check if this is a chat element
      const isChatElement =
        element.closest("#resizable") ||
        element.closest("[data-testid='reddit-chat-client']") ||
        element.tagName.toLowerCase() === "rs-app" ||
        element.tagName.toLowerCase().startsWith("rs-") ||
        (element instanceof HTMLTextAreaElement && element.name === "message");

      if (isChatElement) {
        console.log("[LoadFast] Handling Reddit chat element");

        // Special handling for rs-message-composer
        if (
          element.tagName.toLowerCase() === "rs-message-composer" ||
          element.tagName.toLowerCase() === "rs-message-input"
        ) {
          // Try to find textarea in the shadow DOM
          if (element.shadowRoot) {
            const textarea = element.shadowRoot.querySelector("textarea");
            if (textarea instanceof HTMLTextAreaElement) {
              console.log(
                "[LoadFast] Found textarea in rs-message-composer shadow DOM"
              );
              return this.tryChatFieldInsertion(textarea, text);
            }
          }
        }

        // For textareas in chat interface
        if (
          element instanceof HTMLTextAreaElement &&
          element.name === "message"
        ) {
          console.log(
            "[LoadFast] Using chat field insertion for message textarea"
          );
          return this.tryChatFieldInsertion(element, text);
        }

        // Try to find the actual input element within the chat UI
        const inputElement = this.findInputInShadow(element);
        if (inputElement) {
          console.log("[LoadFast] Found chat input in shadow DOM:", {
            type: inputElement.tagName,
            id: inputElement.id,
            class: inputElement.className,
          });

          if (
            inputElement.tagName.toLowerCase() === "rs-message-composer" ||
            inputElement.tagName.toLowerCase() === "rs-message-input"
          ) {
            // For custom elements, we need to find a way to set the text
            return this.tryCustomElementInsertion(inputElement, text);
          } else if (inputElement instanceof HTMLTextAreaElement) {
            return this.tryChatFieldInsertion(inputElement, text);
          } else if (inputElement instanceof HTMLInputElement) {
            return this.tryChatFieldInsertion(inputElement, text);
          } else if (inputElement.contentEditable === "true") {
            return this.tryDirectInsertion(inputElement, text);
          }
        }

        // Last resort: use reddit's API to send the message
        try {
          console.log("[LoadFast] Attempting to dispatch custom input event");
          const customEvent = new CustomEvent("rs-message-input", {
            bubbles: true,
            composed: true,
            detail: { text: text, replace: true },
          });
          element.dispatchEvent(customEvent);
          this.triggerBuffer = "";
          return { success: true, method: "reddit-chat-custom-event" };
        } catch (customError) {
          console.error(
            "[LoadFast] Custom event dispatch failed:",
            customError
          );
        }

        // Fallback to direct insertion if no input found
        console.log(
          "[LoadFast] No specific input found, trying direct insertion"
        );
        return this.tryDirectInsertion(element, text);
      }

      // Check for title fields
      const isTitleField =
        element instanceof HTMLTextAreaElement &&
        (element.name === "title" ||
          (element.className?.includes("text-tone-1") &&
            element.name !== "message") ||
          element.placeholder?.includes("Title"));

      // Handle title fields
      if (isTitleField) {
        console.log("[LoadFast] Handling Reddit title field");
        try {
          return await this.tryTitleFieldInsertion(
            element as HTMLTextAreaElement,
            text
          );
        } catch (error) {
          // Restore buffer on error
          this.triggerBuffer = savedBuffer;
          throw error;
        }
      }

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
                // For plain text, split by newlines and process each paragraph
                const paragraphs = text
                  .split(/\n+/)
                  .filter((line) => line.trim().length > 0);

                console.log("[LoadFast] Plain text paragraphs:", {
                  paragraphs,
                  count: paragraphs.length,
                });

                // We cannot use async methods inside lexicalEditor.update
                // So use the direct text insertion method instead
                if (paragraphs.length > 0) {
                  for (let i = 0; i < paragraphs.length; i++) {
                    // Insert the paragraph
                    const textNode = lexicalEditor.createTextNode(
                      paragraphs[i]
                    );
                    selection.insertNodes([textNode]);

                    // Add line breaks after each paragraph except the last
                    if (i < paragraphs.length - 1) {
                      const lineBreak1 = lexicalEditor.createLineBreakNode();
                      const lineBreak2 = lexicalEditor.createLineBreakNode();
                      selection.insertNodes([lineBreak1, lineBreak2]);
                    }
                  }
                }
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
    const savedBuffer = this.triggerBuffer;
    const originalTrigger = this.triggerBuffer; // Save for reference
    try {
      console.log("[LoadFast] Starting tryDirectInsertion", {
        hasBuffer: !!this.triggerBuffer,
        bufferContent: this.triggerBuffer,
        textToInsert: text,
      });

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

        try {
          // Get the text node and positions
          const textNode = range.startContainer;
          const endPos = range.startOffset;
          const startPos = Math.max(0, endPos - this.triggerBuffer.length);

          // Set the selection to cover exactly the trigger text - with safety checks
          if (
            textNode.nodeType === Node.TEXT_NODE &&
            textNode.textContent &&
            startPos >= 0 &&
            endPos <= textNode.textContent.length
          ) {
            selection.setBaseAndExtent(textNode, startPos, textNode, endPos);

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
          } else {
            // Fallback: just delete characters one by one
            console.log("[LoadFast] Using character-by-character deletion");
            for (let i = 0; i < this.triggerBuffer.length; i++) {
              document.execCommand("delete", false);
              await new Promise((resolve) => setTimeout(resolve, 5));
            }
          }
        } catch (selectionError) {
          console.error(
            "[LoadFast] Error during trigger deletion:",
            selectionError
          );
          // Try alternative deletion approach
          try {
            for (let i = 0; i < this.triggerBuffer.length; i++) {
              document.execCommand("delete", false);
            }
          } catch (e) {
            console.error("[LoadFast] Alternative deletion failed:", e);
            // Continue without deleting trigger
          }
        }

        // Clear the trigger buffer after deletion attempt
        this.triggerBuffer = "";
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

    // Extra detailed debug logging to diagnose recognition issues
    console.log("[LoadFast] isRedditEditor check for:", {
      tagName: element.tagName?.toLowerCase(),
      className: element.className,
      id: element.id,
      attributes: Array.from(element.attributes || [])
        .map((attr) => `${attr.name}=${attr.value}`)
        .join(", "),
      parentTagName: element.parentElement?.tagName,
      parentClassName: element.parentElement?.className,
      hasFaceplateAttribute: !!element.closest("[data-faceplate-rendered]"),
      hasTitleField:
        element instanceof HTMLTextAreaElement &&
        (element.name === "title" ||
          (element.className?.includes("text-tone-1") &&
            element.name !== "message") ||
          element.placeholder?.includes("Title")),
      isChatField:
        element instanceof HTMLTextAreaElement &&
        (element.name === "message" ||
          element.closest("rs-message-composer") ||
          element.closest("rs-message-input") ||
          element.closest("#resizable")),
      isTextArea: element instanceof HTMLTextAreaElement,
      isInput: element instanceof HTMLInputElement,
      hasShadowRoot: !!element.shadowRoot,
      isChatRelated:
        element.closest("#resizable") ||
        element.closest("[data-testid='reddit-chat-client']"),
    });

    // Check for chat-specific elements first
    if (
      element.closest("#resizable") || // Chat popup container
      element.closest("[data-testid='reddit-chat-client']") || // Chat client
      element.tagName.toLowerCase() === "rs-app" || // Custom chat component
      element.tagName.toLowerCase().includes("rs-") || // Any Reddit chat custom element
      element.className?.includes("chat-input") || // Chat input class
      (element instanceof HTMLTextAreaElement && element.name === "message") // Chat message textarea
    ) {
      console.log("[LoadFast] Detected Reddit chat element");
      return true;
    }

    // Handle faceplate elements (new Reddit UI components)
    if (
      element.tagName?.toLowerCase() === "faceplate-textarea-input" ||
      element.tagName?.toLowerCase().includes("faceplate") ||
      element.closest("[data-faceplate-rendered]") ||
      element.className?.includes("faceplate") ||
      (element.parentElement &&
        (element.parentElement.tagName.toLowerCase().includes("faceplate") ||
          element.parentElement.className?.includes("faceplate")))
    ) {
      console.log("[LoadFast] Detected Reddit faceplate element");
      return true;
    }

    // Check for title input
    if (element instanceof HTMLTextAreaElement) {
      if (
        element.name === "title" ||
        ((element.className?.includes("text-tone-1") ||
          element.className?.includes("sm:text-14")) &&
          element.name !== "message" &&
          !element.closest("rs-message-composer") &&
          !element.closest("#resizable")) ||
        element.placeholder?.includes("Title") ||
        element.closest("div.Title") ||
        element.closest("div.post-title") ||
        element.id?.includes("title")
      ) {
        console.log("[LoadFast] Detected Reddit title field");
        return true;
      }
    }

    // Check for any contentEditable elements within Reddit environment
    if (
      element.contentEditable === "true" &&
      window.location.hostname.includes("reddit.com")
    ) {
      console.log("[LoadFast] Detected Reddit contentEditable field");
      return true;
    }

    // Look for chat inputs
    if (
      element.closest(".chat-input") ||
      element.closest(".faceplate-textarea-container") ||
      element.closest(".faceplate-input-container")
    ) {
      console.log("[LoadFast] Detected Reddit chat input");
      return true;
    }

    // Check for shadow DOM elements that might be the title field
    const shadowRoot = element.shadowRoot;
    if (shadowRoot) {
      const innerTextArea =
        shadowRoot.querySelector("textarea") ||
        shadowRoot.querySelector("input") ||
        shadowRoot.querySelector("[contenteditable='true']");
      if (innerTextArea) {
        console.log("[LoadFast] Detected input in shadow DOM");
        return true;
      }
    }

    // Use existing selector logic as fallback
    const isMatch = RedditHandler.SELECTORS.COMMENT_TEXTAREA.some(
      (selector) => {
        try {
          return (
            element.matches?.(selector) || element.closest?.(selector) !== null
          );
        } catch (e) {
          // Some selectors might throw errors with custom elements
          return false;
        }
      }
    );

    if (isMatch) {
      console.log("[LoadFast] Detected Reddit editor via selectors");
      return true;
    }

    return false;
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
      const snippets = result.snippets || [];

      console.log(`[LoadFast] [Check ${checkId}] Retrieved snippets:`, {
        snippetCount: snippets.length,
        currentBuffer: this.triggerBuffer,
      });

      if (!this.triggerBuffer || snippets.length === 0) {
        console.log(
          `[LoadFast] [Check ${checkId}] No buffer or snippets, exiting`
        );
        return;
      }

      for (const snippet of snippets) {
        if (this.triggerBuffer.endsWith(snippet.trigger)) {
          console.log(`[LoadFast] [Check ${checkId}] Found matching trigger:`, {
            trigger: snippet.trigger,
            bufferContent: this.triggerBuffer,
          });

          const insertResult = await this.insertText(element, snippet.content);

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
    const savedBuffer = this.triggerBuffer;
    try {
      console.log("[LoadFast] Starting tryRichTextInsertion", {
        hasBuffer: !!this.triggerBuffer,
        bufferContent: this.triggerBuffer,
        htmlContent: html,
        elementType: element.tagName,
        elementClasses: element.className,
      });

      // Try multiple methods to forcefully delete the trigger text
      if (this.triggerBuffer) {
        console.log(
          "[LoadFast] Attempting to delete trigger using multiple methods"
        );
        let deletionSuccessful = false;

        // Method 1: Try direct selection and deletion
        try {
          const selection = window.getSelection();
          if (selection && selection.rangeCount > 0) {
            const range = selection.getRangeAt(0);
            const textNode = range.startContainer;

            if (textNode.nodeType === Node.TEXT_NODE) {
              const endPos = range.startOffset;
              const startPos = Math.max(0, endPos - this.triggerBuffer.length);
              const nodeContent = textNode.textContent || "";

              console.log("[LoadFast] Selection state before deletion:", {
                nodeContent,
                startPos,
                endPos,
                triggerBuffer: this.triggerBuffer,
                rangeOffset: range.startOffset,
              });

              // Verify if the trigger is actually at the selection position
              const textBeforeCursor = nodeContent.substring(0, endPos);
              if (textBeforeCursor.endsWith(this.triggerBuffer)) {
                // Set selection exactly to the trigger text
                selection.setBaseAndExtent(
                  textNode,
                  startPos,
                  textNode,
                  endPos
                );

                // Force small delay to ensure selection is set
                await new Promise((resolve) => setTimeout(resolve, 20));

                // Get selected text for verification
                const selectedText = selection.toString();
                console.log(
                  "[LoadFast] Selected text for deletion:",
                  selectedText
                );

                if (
                  selectedText === this.triggerBuffer ||
                  selectedText.includes(this.triggerBuffer)
                ) {
                  // Delete the selected text using execCommand
                  document.execCommand("delete", false);

                  // Verify deletion worked
                  const newNodeContent = textNode.textContent || "";
                  if (newNodeContent !== nodeContent) {
                    console.log(
                      "[LoadFast] Trigger deleted successfully with selection method"
                    );
                    deletionSuccessful = true;
                  }
                }
              }
            }
          }
        } catch (selectionError) {
          console.error(
            "[LoadFast] Selection-based deletion failed:",
            selectionError
          );
        }

        // Method 2: Try character-by-character deletion if Method 1 failed
        if (!deletionSuccessful) {
          try {
            console.log("[LoadFast] Trying character-by-character deletion");
            for (let i = 0; i < this.triggerBuffer.length; i++) {
              document.execCommand("delete", false);
              await new Promise((resolve) => setTimeout(resolve, 10));
            }
            deletionSuccessful = true;
            console.log(
              "[LoadFast] Trigger deleted with character-by-character method"
            );
          } catch (charError) {
            console.error("[LoadFast] Character deletion failed:", charError);
          }
        }

        // Method 3: Try to directly modify the content if all else fails (first-insertion case)
        if (!deletionSuccessful) {
          try {
            console.log(
              "[LoadFast] Trying direct content modification (first insertion fallback)"
            );
            const selection = window.getSelection();

            if (selection && selection.rangeCount > 0) {
              const range = selection.getRangeAt(0);

              // Find closest editable parent
              let editableElement = element;
              while (
                editableElement &&
                editableElement.contentEditable !== "true" &&
                editableElement !== document.body
              ) {
                editableElement = editableElement.parentElement as HTMLElement;
              }

              if (
                editableElement &&
                editableElement.contentEditable === "true"
              ) {
                // Get current content
                const currentContent = editableElement.innerHTML;

                // Find and remove the trigger
                if (currentContent.includes(this.triggerBuffer)) {
                  // Try a direct replacement of the trigger in HTML
                  const newContent = currentContent.replace(
                    this.triggerBuffer,
                    ""
                  );
                  editableElement.innerHTML = newContent;

                  // Restore cursor at the right position if possible
                  if (selection && range) {
                    selection.collapse(editableElement, 0);
                  }

                  console.log(
                    "[LoadFast] Trigger removed with direct HTML modification"
                  );
                  deletionSuccessful = true;
                }
              }
            }
          } catch (directError) {
            console.error(
              "[LoadFast] Direct content modification failed:",
              directError
            );
          }
        }

        // Clear buffer regardless of deletion success
        console.log(
          "[LoadFast] Trigger deletion attempts completed. Success:",
          deletionSuccessful
        );
        this.triggerBuffer = "";
      }

      // Always use clipboard approach for insertion
      try {
        console.log(
          "[LoadFast] Using clipboard approach for rich text insertion"
        );

        // Store original clipboard content
        const originalClipboardContent = await navigator.clipboard
          .readText()
          .catch(() => "");

        // Create a temporary element to ensure proper HTML formatting
        const tempDiv = document.createElement("div");
        tempDiv.innerHTML = html;

        // Process HTML to ensure proper Reddit formatting
        // Extract paragraphs
        const paragraphs = Array.from(
          tempDiv.querySelectorAll("p, div, h1, h2, h3, h4, h5, h6")
        )
          .map((el) => el.textContent?.trim())
          .filter((text) => text && text.length > 0);

        // Format as proper HTML for clipboard
        let formattedHtml = "";
        let plainText = "";

        if (paragraphs.length > 0) {
          formattedHtml = paragraphs.map((p) => `<p>${p}</p>`).join("");
          plainText = paragraphs.join("\n\n");
        } else {
          // If no paragraphs, use the whole content
          plainText = tempDiv.textContent?.trim() || "";
          formattedHtml = `<p>${plainText}</p>`;
        }

        // Copy HTML to clipboard using clipboard item API if available
        try {
          // Try modern clipboard API first
          const clipboardItem = new ClipboardItem({
            "text/html": new Blob([formattedHtml], {
              type: "text/html",
            }),
            "text/plain": new Blob([plainText], {
              type: "text/plain",
            }),
          });
          await navigator.clipboard.write([clipboardItem]);
        } catch (modernError) {
          // Fallback to plain text API
          await navigator.clipboard.writeText(plainText);
        }

        // Small delay to ensure clipboard is ready
        await new Promise((resolve) => setTimeout(resolve, 50));

        // Paste the content
        document.execCommand("paste", false);

        // Another small delay before restoring clipboard
        await new Promise((resolve) => setTimeout(resolve, 50));

        // Restore original clipboard
        if (originalClipboardContent) {
          await navigator.clipboard.writeText(originalClipboardContent);
        }

        console.log("[LoadFast] Clipboard insertion complete");
        return { success: true, method: "reddit-clipboard" };
      } catch (clipboardError) {
        console.error("[LoadFast] Clipboard insertion failed:", clipboardError);

        // Fallback to using a simpler insertText approach if clipboard fails
        const plainText = this.convertHtmlToPlainText(html);
        document.execCommand("insertText", false, plainText);

        return { success: true, method: "reddit-fallback-insertText" };
      }
    } catch (error) {
      console.error("[LoadFast] Rich text insertion failed:", error);
      this.triggerBuffer = savedBuffer;
      return {
        success: false,
        method: "reddit-insertion-failed",
        error: error as Error,
      };
    }
  }

  private async tryTitleFieldInsertion(
    element: HTMLTextAreaElement,
    text: string
  ): Promise<InsertionResult> {
    const savedTriggerBuffer = this.triggerBuffer;
    try {
      console.log("[LoadFast] Starting tryTitleFieldInsertion", {
        elementType: element.tagName,
        elementName: element.name,
        elementId: element.id,
        elementClass: element.className,
        hasBuffer: !!this.triggerBuffer,
        bufferContent: this.triggerBuffer,
        textToInsert: text,
      });

      // Check if text is HTML and needs conversion
      const isHtml = /<[a-z][\s\S]*>/i.test(text);
      let processedText = text;

      if (isHtml) {
        processedText = this.convertHtmlToPlainText(text);
        console.log(
          "[LoadFast] Converted HTML to plain text for title field:",
          processedText
        );
      }

      // Check if this is multi-line content
      const isMultiLine =
        processedText.includes("\r\n") || processedText.includes("\n");
      console.log("[LoadFast] Title content has multiple lines:", isMultiLine);

      // Focus the element first to ensure it's active
      element.focus();
      await new Promise((resolve) => setTimeout(resolve, 10));

      // Get the current selection start and end
      const selectionStart = element.selectionStart || 0;
      const selectionEnd = element.selectionEnd || 0;

      console.log("[LoadFast] Title field selection:", {
        selectionStart,
        selectionEnd,
        value: element.value,
        valueLength: element.value.length,
      });

      // Calculate the position to delete the trigger from
      let startPos = selectionStart;
      if (this.triggerBuffer) {
        startPos = Math.max(0, selectionStart - this.triggerBuffer.length);
      }

      // Get the current value
      const currentValue = element.value;

      // For multi-line content in title fields, we need to handle newlines appropriately
      // Reddit title fields typically don't support true multi-line, so we replace newlines with spaces
      if (isMultiLine) {
        processedText = processedText.replace(/\r?\n/g, " ");
      }

      // Create the new value by removing the trigger and inserting the new text
      const newValue =
        currentValue.substring(0, startPos) +
        processedText +
        currentValue.substring(selectionEnd);

      console.log("[LoadFast] Updating title field value:", {
        oldValue: currentValue,
        newValue: newValue,
        startPos,
        endPos: selectionEnd,
        triggerLength: this.triggerBuffer.length,
      });

      // Set the new value
      element.value = newValue;

      // Dispatch input event to ensure React state is updated
      element.dispatchEvent(new Event("input", { bubbles: true }));
      element.dispatchEvent(new Event("change", { bubbles: true }));

      // Set the new cursor position after the inserted text
      const newPosition = startPos + processedText.length;
      element.setSelectionRange(newPosition, newPosition);

      // Reset the trigger buffer
      this.triggerBuffer = "";

      // Focus the element again to ensure the cursor is visible
      element.focus();

      console.log("[LoadFast] Title field insertion complete");
      return { success: true, method: "reddit-title-field" };
    } catch (error) {
      console.error("[LoadFast] Title field insertion failed:", error);
      this.triggerBuffer = savedTriggerBuffer;
      return {
        success: false,
        method: "reddit-title-field",
        error: error as Error,
      };
    }
  }

  private async tryInputFieldInsertion(
    element: HTMLInputElement,
    text: string
  ): Promise<InsertionResult> {
    const savedTriggerBuffer = this.triggerBuffer;
    try {
      console.log("[LoadFast] Starting tryInputFieldInsertion", {
        elementType: element.tagName,
        elementName: element.name,
        elementId: element.id,
        elementClass: element.className,
        hasBuffer: !!this.triggerBuffer,
        bufferContent: this.triggerBuffer,
        textToInsert: text,
      });

      // Focus the element first to ensure it's active
      element.focus();
      await new Promise((resolve) => setTimeout(resolve, 10));

      // Get the current selection start and end
      const selectionStart = element.selectionStart || 0;
      const selectionEnd = element.selectionEnd || 0;

      console.log("[LoadFast] Input field selection:", {
        selectionStart,
        selectionEnd,
        value: element.value,
        valueLength: element.value.length,
      });

      // Calculate the position to delete the trigger from
      let startPos = selectionStart;
      if (this.triggerBuffer) {
        startPos = Math.max(0, selectionStart - this.triggerBuffer.length);
      }

      // Get the current value
      const currentValue = element.value;

      // Create the new value by removing the trigger and inserting the new text
      const newValue =
        currentValue.substring(0, startPos) +
        text +
        currentValue.substring(selectionEnd);

      console.log("[LoadFast] Updating input field value:", {
        oldValue: currentValue,
        newValue: newValue,
        startPos,
        endPos: selectionEnd,
        triggerLength: this.triggerBuffer.length,
      });

      // Set the new value
      element.value = newValue;

      // Dispatch input event to ensure React state is updated
      element.dispatchEvent(new Event("input", { bubbles: true }));
      element.dispatchEvent(new Event("change", { bubbles: true }));

      // Remove the execCommand backup as it causes duplicate insertion
      // Set the new cursor position after the inserted text
      const newPosition = startPos + text.length;
      element.setSelectionRange(newPosition, newPosition);

      // Reset the trigger buffer
      this.triggerBuffer = "";

      // Focus the element again to ensure the cursor is visible
      element.focus();

      console.log("[LoadFast] Input field insertion complete");
      return { success: true, method: "reddit-input-field" };
    } catch (error) {
      console.error("[LoadFast] Input field insertion failed:", error);
      this.triggerBuffer = savedTriggerBuffer;
      return {
        success: false,
        method: "reddit-input-field",
        error: error as Error,
      };
    }
  }

  public cleanup(): void {
    // Clean up any observers
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }

    // Remove event listeners
    if (this.handleKeyDown) {
      document.removeEventListener("keydown", this.handleKeyDown, true);
    }
    // document.removeEventListener("input", this.boundHandleInput, true);

    // Remove data-handler attribute
    if (document.documentElement.getAttribute("data-handler") === "reddit") {
      document.documentElement.removeAttribute("data-handler");
    }

    this.triggerBuffer = "";
    this.isProcessing = false;
    this._isInitialized = false;
    RedditHandler.instance = null;
    super.cleanup();
  }

  private findInputInShadow(element: HTMLElement): HTMLElement | null {
    console.log("[LoadFast] Starting shadow DOM traversal from:", {
      element: element.tagName,
      className: element.className,
    });

    // First try to find specific rs-message-composer which is the actual chat input
    const rsApp = element.closest("rs-app");
    if (rsApp) {
      // Look for the specific chat composer components
      // First try direct query in light DOM
      const composer = rsApp.querySelector(
        "rs-message-composer, rs-message-input, rs-thread-view composer"
      );
      if (composer) {
        console.log("[LoadFast] Found rs-message-composer directly:", composer);

        // Check if it has a shadow root
        if (composer.shadowRoot) {
          // Look for textarea inside composer's shadow DOM
          const composerTextarea =
            composer.shadowRoot.querySelector("textarea");
          if (composerTextarea) {
            console.log(
              "[LoadFast] Found textarea inside rs-message-composer:",
              composerTextarea
            );
            return composerTextarea as HTMLElement;
          }
        }

        // If we found the composer but no textarea in shadow root,
        // the composer itself might be the input element we want
        return composer as HTMLElement;
      }

      // If no direct query, look through all shadow roots
      const deepTraverseShadow = (root: HTMLElement): HTMLElement | null => {
        // Check for message composer
        if (
          root.tagName?.toLowerCase() === "rs-message-composer" ||
          root.tagName?.toLowerCase() === "rs-message-input"
        ) {
          // Check if it has a textarea within its shadow DOM
          if (root.shadowRoot) {
            const textarea = root.shadowRoot.querySelector("textarea");
            if (textarea) {
              console.log(
                "[LoadFast] Found textarea inside composer shadow DOM:",
                textarea
              );
              return textarea as HTMLElement;
            }
          }
          // Return the composer itself as fallback
          return root;
        }

        // Look for textarea directly in this element's shadow root
        if (root.shadowRoot) {
          const textarea = root.shadowRoot.querySelector(
            "textarea:not([hidden]):not(.faceplate-internal-input)"
          );
          if (textarea) {
            console.log("[LoadFast] Found textarea in shadow DOM:", textarea);
            return textarea as HTMLElement;
          }

          // If no textarea, look through all shadow root's children
          const children = Array.from(root.shadowRoot.children);
          for (const child of children) {
            if (child instanceof HTMLElement) {
              const result = deepTraverseShadow(child);
              if (result) return result;
            }
          }
        }

        // Look through light DOM children
        const children = Array.from(root.children);
        for (const child of children) {
          if (child instanceof HTMLElement) {
            const result = deepTraverseShadow(child);
            if (result) return result;
          }
        }

        return null;
      };

      const result = deepTraverseShadow(rsApp as HTMLElement);
      if (result) {
        console.log(
          "[LoadFast] Found input element through deep traversal:",
          result
        );
        return result;
      }
    }

    // The original traversal as fallback
    const traverseShadow = (node: Node): HTMLElement | null => {
      if (node instanceof HTMLElement) {
        // Skip hidden inputs and internal elements
        if (
          (node instanceof HTMLInputElement ||
            node instanceof HTMLTextAreaElement) &&
          !node.className?.includes("internal") &&
          !node.hidden &&
          node.style?.display !== "none"
        ) {
          console.log("[LoadFast] Found valid input:", node);
          return node;
        }

        // Check shadow root
        if (node.shadowRoot) {
          // Skip looking for internal inputs
          const shadowInput = node.shadowRoot.querySelector(
            "textarea:not(.faceplate-internal-input):not([hidden]), input:not(.faceplate-internal-input):not([hidden]), [contenteditable='true']"
          );
          if (shadowInput instanceof HTMLElement) {
            console.log("[LoadFast] Found input in shadow root:", shadowInput);
            return shadowInput;
          }

          // Recursively search shadow DOM
          for (const child of Array.from(node.shadowRoot.children)) {
            const found = traverseShadow(child);
            if (found) return found;
          }
        }

        // Check regular children
        for (const child of Array.from(node.children)) {
          const found = traverseShadow(child);
          if (found) return found;
        }
      }
      return null;
    };

    return traverseShadow(element);
  }

  private async tryCustomElementInsertion(
    element: HTMLElement,
    text: string
  ): Promise<InsertionResult> {
    const savedTriggerBuffer = this.triggerBuffer;
    try {
      console.log("[LoadFast] Starting tryCustomElementInsertion:", {
        elementType: element.tagName,
        text: text,
      });

      // First try dispatching a custom event that the Reddit chat component might listen for
      const inputEvent = new CustomEvent("input-text", {
        bubbles: true,
        composed: true, // This allows the event to cross shadow DOM boundaries
        detail: { text: text, replace: true },
      });

      element.dispatchEvent(inputEvent);

      // Check if the element has a public API method to set text
      if (typeof (element as any).setValue === "function") {
        (element as any).setValue(text);
      } else if (typeof (element as any).setText === "function") {
        (element as any).setText(text);
      } else if (typeof (element as any).setInput === "function") {
        (element as any).setInput(text);
      }

      // Try to find textarea in shadow DOM and set value directly
      if (element.shadowRoot) {
        const textarea = element.shadowRoot.querySelector("textarea");
        if (textarea instanceof HTMLTextAreaElement) {
          textarea.value = text;
          textarea.dispatchEvent(new Event("input", { bubbles: true }));
          textarea.dispatchEvent(new Event("change", { bubbles: true }));
        }
      }

      this.triggerBuffer = "";
      console.log("[LoadFast] Custom element insertion complete");
      return { success: true, method: "reddit-chat-custom" };
    } catch (error) {
      console.error("[LoadFast] Custom element insertion failed:", error);
      this.triggerBuffer = savedTriggerBuffer;
      return {
        success: false,
        method: "reddit-chat-custom",
        error: error as Error,
      };
    }
  }

  private async tryChatFieldInsertion(
    element: HTMLTextAreaElement | HTMLInputElement,
    text: string
  ): Promise<InsertionResult> {
    const savedTriggerBuffer = this.triggerBuffer;
    try {
      console.log("[LoadFast] Starting tryChatFieldInsertion", {
        elementType: element.tagName,
        elementId: element.id,
        elementClass: element.className,
        elementName: element.name || "unnamed",
        hasBuffer: !!this.triggerBuffer,
        bufferContent: this.triggerBuffer,
        textToInsert: text,
      });

      // Check if text is HTML and needs conversion
      const isHtml = /<[a-z][\s\S]*>/i.test(text);
      let processedText = text;

      if (isHtml) {
        processedText = this.convertHtmlToPlainText(text);
        console.log(
          "[LoadFast] Converted HTML to plain text for chat field:",
          processedText
        );
      }

      // Check if this is multi-line content
      const isMultiLine =
        processedText.includes("\r\n") || processedText.includes("\n");
      console.log("[LoadFast] Chat content has multiple lines:", isMultiLine);

      // Focus the element first to ensure it's active
      element.focus();
      await new Promise((resolve) => setTimeout(resolve, 10));

      // Get the current selection and value
      const selectionStart = element.selectionStart || 0;
      const currentValue = element.value;

      // Calculate trigger position - we'll only remove the trigger, not the whole content
      let triggerStartPosition = selectionStart;
      if (this.triggerBuffer) {
        triggerStartPosition = Math.max(
          0,
          selectionStart - this.triggerBuffer.length
        );
      }

      // Create a new value by removing just the trigger text and adding new content
      const newValueBeforeTrigger = currentValue.substring(
        0,
        triggerStartPosition
      );
      const newValueAfterTrigger = currentValue.substring(selectionStart);

      if (isMultiLine) {
        // Get lines from the processed text
        const lines = processedText.split(/\r?\n/);
        console.log("[LoadFast] Chat message lines:", lines);

        try {
          // Build the new value with existing content and new lines
          let newValue = newValueBeforeTrigger;

          for (let i = 0; i < lines.length; i++) {
            // Add each line with a newline character
            if (i > 0) {
              newValue += "\n";
            }
            newValue += lines[i];
          }

          // Add content that was after the cursor
          newValue += newValueAfterTrigger;

          // Set the full value with all content
          element.value = newValue;
          element.dispatchEvent(
            new Event("input", { bubbles: true, composed: true })
          );

          console.log("[LoadFast] Chat message final content:", {
            originalValue: currentValue,
            newValue,
            triggerRemoved: this.triggerBuffer,
            triggerStartPosition,
            lines: lines.length,
          });
        } catch (error) {
          console.error(
            "[LoadFast] Error setting multi-line chat value:",
            error
          );
          // Fallback: preserve original content and just append new content
          try {
            // Remove trigger and add new content
            element.value =
              newValueBeforeTrigger + processedText + newValueAfterTrigger;
            element.dispatchEvent(
              new Event("input", { bubbles: true, composed: true })
            );
          } catch (fallbackError) {
            console.error(
              "[LoadFast] Fallback chat insertion failed:",
              fallbackError
            );
            // Last resort: just append to existing text
            element.value = currentValue + processedText;
          }
        }
      } else {
        // For single-line content, just replace the trigger with the new text
        element.value =
          newValueBeforeTrigger + processedText + newValueAfterTrigger;
      }

      // Dispatch input event to ensure React/Lit state is updated
      element.dispatchEvent(
        new Event("input", { bubbles: true, composed: true })
      );
      element.dispatchEvent(
        new Event("change", { bubbles: true, composed: true })
      );

      // Also dispatch custom events that might be used by Reddit
      try {
        element.dispatchEvent(
          new CustomEvent("rs-input", {
            bubbles: true,
            composed: true,
            detail: { text: element.value }, // Use full text now, not just the processed text
          })
        );
      } catch (e) {
        // Ignore custom event errors
      }

      // Set selection to end of inserted text (not end of all text)
      if (element.setSelectionRange) {
        const newCursorPosition = triggerStartPosition + processedText.length;
        element.setSelectionRange(newCursorPosition, newCursorPosition);
      }

      // Reset the trigger buffer
      this.triggerBuffer = "";

      // Focus the element again to ensure the cursor is visible
      element.focus();

      console.log("[LoadFast] Chat field insertion complete");
      return { success: true, method: "reddit-chat-field" };
    } catch (error) {
      console.error("[LoadFast] Chat field insertion failed:", error);
      this.triggerBuffer = savedTriggerBuffer;
      return {
        success: false,
        method: "reddit-chat-field",
        error: error as Error,
      };
    }
  }

  private convertHtmlToPlainText(html: string): string {
    // Create a temporary div to hold the HTML
    const tempDiv = document.createElement("div");
    tempDiv.innerHTML = html;

    // Process the content with proper line breaks
    const processContent = (node: Node): string => {
      if (node.nodeType === Node.TEXT_NODE) {
        return node.textContent || "";
      }

      if (node.nodeType === Node.ELEMENT_NODE) {
        const el = node as Element;
        const tagName = el.tagName.toLowerCase();

        // Handle different tags
        if (tagName === "p") {
          const content = Array.from(el.childNodes)
            .map((child) => processContent(child))
            .join("");
          // Use carriage return + line feed
          return content + "\r\n";
        } else if (tagName === "div") {
          const content = Array.from(el.childNodes)
            .map((child) => processContent(child))
            .join("");
          return content + "\r\n";
        } else if (tagName === "br") {
          return "\r\n";
        } else if (tagName === "li") {
          return (
            "• " +
            Array.from(el.childNodes)
              .map((child) => processContent(child))
              .join("") +
            "\r\n"
          );
        }
        // [...]
      }

      return "";
    };

    // Process the content and clean up
    let result = Array.from(tempDiv.childNodes)
      .map((node) => processContent(node))
      .join("")
      .replace(/\r\n\r\n+/g, "\r\n\r\n") // Replace multiple newlines with double newline
      .trim();

    return result;
  }
}
