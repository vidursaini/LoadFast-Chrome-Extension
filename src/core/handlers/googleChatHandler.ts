import { BaseHandler } from "./baseHandler";
import { InsertionResult } from "../types/insertionResult";
import { getSiteConfig, SiteConfig } from "../../config/siteConfig";
import { EditorCapabilities } from "../detection/capabilities";
import { InsertOptions } from "../formatting/types/FormattingTypes";

export class GoogleChatHandler extends BaseHandler {
  private static instance: GoogleChatHandler | null = null;
  private inputStream: string[] = [];
  private _isInitialized: boolean = false;
  private boundKeyPressHandler: (event: KeyboardEvent) => void;
  private boundBeforeInputHandler: (event: InputEvent) => void;
  private boundInputHandler: (event: Event) => void;
  private boundCompositionEndHandler: (event: CompositionEvent) => void;
  private currentEditor: HTMLElement | null = null;
  private observer: MutationObserver | null = null;
  private streamTimeout: number | null = null;
  private readonly STREAM_TIMEOUT = 2000; // 2 seconds
  private findEditorInterval: number | null = null;
  private findEditorAttempts: number = 0;
  private readonly MAX_FIND_ATTEMPTS = 10;

  constructor() {
    super({
      supportsKeyboardEvents: true,
      requiresFocus: true,
      supportsClipboard: true,
      supportsDirectInsertion: true,
      supportsComposition: true,
      requiresDelay: false,
      customEvents: ["input", "beforeinput", "compositionend"],
    });
    this.boundKeyPressHandler = this.handleKeyPress.bind(this);
    this.boundBeforeInputHandler = this.handleBeforeInput.bind(this);
    this.boundInputHandler = this.handleInput.bind(this);
    this.boundCompositionEndHandler = this.handleCompositionEnd.bind(this);
  }

  public static getInstance(): GoogleChatHandler {
    if (!GoogleChatHandler.instance) {
      GoogleChatHandler.instance = new GoogleChatHandler();
    }
    return GoogleChatHandler.instance;
  }

  public initialize(): boolean {
    if (this._isInitialized) {
      return true;
    }

    try {
      console.log("[LoadFast] Starting Google Chat handler");

      // Start periodic checking for editor
      this.startEditorDetection();

      // Setup mutation observer as backup
      this.setupMutationObserver();

      this._isInitialized = true;
      console.log("[LoadFast] Handler initialized successfully");
      return true;
    } catch (error) {
      console.error("[LoadFast] Failed to initialize:", error);
      return false;
    }
  }

  private startEditorDetection(): void {
    // Clear any existing interval
    if (this.findEditorInterval !== null) {
      window.clearInterval(this.findEditorInterval);
    }

    // Reset attempts counter
    this.findEditorAttempts = 0;

    // Start periodic checking
    this.findEditorInterval = window.setInterval(() => {
      if (this.findEditorAttempts >= this.MAX_FIND_ATTEMPTS) {
        console.log(
          "[LoadFast] Max find attempts reached, stopping periodic check"
        );
        if (this.findEditorInterval !== null) {
          window.clearInterval(this.findEditorInterval);
          this.findEditorInterval = null;
        }
        return;
      }

      this.findEditorAttempts++;
      console.log(`[LoadFast] Find editor attempt ${this.findEditorAttempts}`);
      this.findAndSetupEditor();
    }, 1000);
  }

  private setupMutationObserver(): void {
    if (this.observer) {
      this.observer.disconnect();
    }

    this.observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === "childList" && !this.currentEditor) {
          const addedNodes = Array.from(mutation.addedNodes);
          for (const node of addedNodes) {
            if (node instanceof HTMLElement) {
              if (
                node.matches('[jsname="yrriRe"]') ||
                node.querySelector('[jsname="yrriRe"]')
              ) {
                console.log(
                  "[LoadFast] Found potential editor container in mutation"
                );
                this.findAndSetupEditor();
                break;
              }
            }
          }
        }
      }
    });

    this.observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["contenteditable", "g_editable", "role", "jsname"],
    });

    console.log("[LoadFast] MutationObserver set up");
  }

  private findAndSetupEditor(): void {
    console.log("[LoadFast] Attempting to find editor");
    const editor = this.findEditorElement();

    if (editor && this.isValidEditorElement(editor)) {
      console.log("[LoadFast] Found editor:", {
        tag: editor.tagName,
        id: editor.id,
        classes: editor.className,
      });
      this.setupEditor(editor);
    }
  }

  private findEditorElement(): HTMLElement | null {
    // Try direct selectors first
    const directSelectors = [
      '[jsname="yrriRe"]',
      '[contenteditable="true"][role="textbox"]',
      ".KRoqRc.editable",
      '[aria-label="Message"][contenteditable="true"]',
    ];

    for (const selector of directSelectors) {
      const element = document.querySelector(selector);
      if (
        element instanceof HTMLElement &&
        this.isValidEditorElement(element)
      ) {
        return element;
      }
    }

    // Try shadow DOM if direct selectors fail
    return this.findInShadowRoots(document.documentElement);
  }

  private findInShadowRoots(root: Element | ShadowRoot): HTMLElement | null {
    const elements = root.querySelectorAll("*");

    for (const element of elements) {
      // Check if the element itself matches
      if (element instanceof HTMLElement) {
        if (
          (element.matches('[jsname="yrriRe"]') ||
            element.matches('[contenteditable="true"][role="textbox"]') ||
            element.matches(".KRoqRc.editable")) &&
          this.isValidEditorElement(element)
        ) {
          return element;
        }
      }

      // Check shadow root if it exists
      if (element.shadowRoot) {
        const shadowResult = this.findInShadowRoots(element.shadowRoot);
        if (shadowResult) return shadowResult;
      }
    }

    return null;
  }

  private isValidEditorElement(element: HTMLElement): boolean {
    // Check if element is actually visible and interactive
    const style = window.getComputedStyle(element);
    const rect = element.getBoundingClientRect();

    const isVisible =
      style.display !== "none" &&
      style.visibility !== "hidden" &&
      rect.width > 0 &&
      rect.height > 0;

    const isEditable =
      element.isContentEditable ||
      element.getAttribute("g_editable") === "true" ||
      element.getAttribute("role") === "textbox";

    const isNotDisabled =
      element.getAttribute("aria-disabled") !== "true" &&
      !element.hasAttribute("disabled");

    const isInViewport =
      rect.top >= 0 &&
      rect.left >= 0 &&
      rect.bottom <=
        (window.innerHeight || document.documentElement.clientHeight) &&
      rect.right <= (window.innerWidth || document.documentElement.clientWidth);

    if (isVisible && isEditable && isNotDisabled) {
      console.log("[LoadFast] Found valid editor element:", {
        tag: element.tagName,
        id: element.id,
        classes: element.className,
        rect: rect,
      });
      return true;
    }

    return false;
  }

  private setupEditor(element: HTMLElement): void {
    if (this.currentEditor === element) return;

    console.log("[LoadFast] Setting up editor");
    this.currentEditor = element;

    // Remove existing listeners
    this.cleanup();

    // Add event listeners in bubbling phase (not capture)
    element.addEventListener("keydown", this.boundKeyPressHandler);
    element.addEventListener("beforeinput", this.boundBeforeInputHandler);
    element.addEventListener("input", this.boundInputHandler);
    element.addEventListener("compositionend", this.boundCompositionEndHandler);

    // Add mutation observer for content changes
    this.setupMutationObserver();

    console.log("[LoadFast] Editor setup complete");
  }

  private resetStreamTimeout(): void {
    if (this.streamTimeout !== null) {
      window.clearTimeout(this.streamTimeout);
    }
    this.streamTimeout = window.setTimeout(() => {
      this.clearStream("timeout");
    }, this.STREAM_TIMEOUT);
  }

  private clearStream(reason: string): void {
    console.log("[LoadFast] Clearing stream, reason:", reason);
    this.inputStream = [];
    if (this.streamTimeout !== null) {
      window.clearTimeout(this.streamTimeout);
      this.streamTimeout = null;
    }
  }

  private addToStream(char: string, isWhitespace: boolean = false): void {
    if (!this.currentEditor || !this.isValidEditor(this.currentEditor)) {
      return;
    }

    this.resetStreamTimeout();

    if (isWhitespace) {
      const charCodes = [...char].map((c) => c.charCodeAt(0));
      console.log("[LoadFast] Input whitespace:", charCodes);
      this.clearStream("whitespace");
      return;
    }

    this.inputStream.push(char);
    const currentText = this.inputStream.join("");
    console.log("[LoadFast] Current stream:", currentText);

    // Check for triggers
    this.checkTriggers(currentText);
  }

  private async checkTriggers(text: string): Promise<void> {
    try {
      const result = await chrome.storage.sync.get(["snippets"]);
      const snippets = result.snippets || [];

      for (const snippet of snippets) {
        if (text.endsWith(snippet.trigger)) {
          console.log("[LoadFast] Trigger matched:", snippet.trigger);

          // Remove the trigger from the stream
          this.inputStream = this.inputStream.slice(0, -snippet.trigger.length);

          // Delete the trigger text
          await this.deleteText(snippet.trigger.length);

          // Insert the snippet
          if (this.currentEditor) {
            await this.insertText(this.currentEditor, snippet.content);
          }

          this.clearStream("trigger matched");
          break;
        }
      }
    } catch (error) {
      console.error("[LoadFast] Error checking triggers:", error);
    }
  }

  private handleBeforeInput(event: InputEvent): void {
    if (!this.isValidEditor(event.target as HTMLElement)) return;

    console.log("[LoadFast] BeforeInput event:", {
      inputType: event.inputType,
      data: event.data,
      isComposing: event.isComposing,
    });
  }

  private handleKeyPress(event: KeyboardEvent): void {
    const target = event.target as HTMLElement;
    if (!this.isValidEditor(target)) return;

    console.log("[LoadFast] Key pressed:", {
      key: event.key,
      code: event.code,
      isComposing: event.isComposing,
    });

    if (event.isComposing) return; // Skip composition events

    if (event.key.length === 1) {
      const isWhitespace = /\s/.test(event.key);
      this.addToStream(event.key, isWhitespace);
    } else if (event.key === "Backspace") {
      if (this.inputStream.length > 0) {
        this.inputStream.pop();
        console.log(
          "[LoadFast] Stream after backspace:",
          this.inputStream.join("")
        );
      }
    } else if (event.key === "Enter" || event.key === "Escape") {
      this.clearStream(event.key);
    }
  }

  private handleInput(event: Event): void {
    const target = event.target as HTMLElement;
    console.log("[LoadFast] Input event:", {
      target: target.tagName,
      contentEditable: target.contentEditable,
      isEditor: this.isValidEditor(target),
    });

    if (this.isValidEditor(target)) {
      this.currentEditor = target;
    }
  }

  private handleCompositionEnd(event: CompositionEvent): void {
    if (!this.isValidEditor(event.target as HTMLElement)) return;
    console.log("[LoadFast] Composition ended:", event.data);
  }

  private isValidEditor(element: HTMLElement): boolean {
    // Direct match
    if (
      element.matches('div[aria-label="Message"]') ||
      element.matches('div[contenteditable="true"]') ||
      element.matches('[jsname="yrriRe"]') ||
      element.matches('[g_editable="true"]') ||
      element.matches('[role="textbox"]') ||
      element.matches(".editable") ||
      element.matches(".KRoqRc") ||
      element.matches(".hj99tb")
    ) {
      return this.isValidEditorElement(element);
    }

    // Check if element is the current editor
    if (this.currentEditor && element === this.currentEditor) {
      return true;
    }

    // Check parent elements
    const parent = element.closest(
      'div[aria-label="Message"], div[contenteditable="true"], [jsname="yrriRe"], [g_editable="true"], [role="textbox"], .editable, .KRoqRc, .hj99tb'
    );
    if (parent instanceof HTMLElement) {
      return this.isValidEditorElement(parent);
    }

    return false;
  }

  public async insertText(
    element: HTMLElement,
    text: string,
    options?: InsertOptions
  ): Promise<InsertionResult> {
    try {
      console.log("[LoadFast] Attempting to insert text:", text);

      const editor = this.currentEditor || element;
      if (!editor) {
        throw new Error("No editor found");
      }

      // Focus the editor
      editor.focus();
      await new Promise((resolve) => setTimeout(resolve, 50));

      // Try multiple insertion strategies
      let success = false;

      // Strategy 1: execCommand
      try {
        success = document.execCommand("insertText", false, text);
        if (success) {
          console.log("[LoadFast] Inserted text using execCommand");
        }
      } catch (e) {
        console.log("[LoadFast] execCommand failed:", e);
      }

      // Strategy 2: Selection API
      if (!success) {
        try {
          const selection = window.getSelection();
          if (selection && selection.rangeCount > 0) {
            const range = selection.getRangeAt(0);
            range.deleteContents();
            range.insertNode(document.createTextNode(text));
            range.collapse(false);
            success = true;
            console.log("[LoadFast] Inserted text using Selection API");
          }
        } catch (e) {
          console.log("[LoadFast] Selection API failed:", e);
        }
      }

      // Strategy 3: Direct textContent manipulation
      if (!success) {
        try {
          const originalContent = editor.textContent || "";
          const selection = window.getSelection();
          const position = selection?.rangeCount
            ? selection.getRangeAt(0).startOffset
            : originalContent.length;

          editor.textContent =
            originalContent.slice(0, position) +
            text +
            originalContent.slice(position);
          success = true;
          console.log("[LoadFast] Inserted text using direct manipulation");
        } catch (e) {
          console.log("[LoadFast] Direct manipulation failed:", e);
        }
      }

      if (success) {
        // Fire simulated events
        editor.dispatchEvent(
          new InputEvent("beforeinput", {
            inputType: "insertText",
            data: text,
            bubbles: true,
            cancelable: true,
          })
        );

        editor.dispatchEvent(
          new InputEvent("input", {
            inputType: "insertText",
            data: text,
            bubbles: true,
            cancelable: true,
          })
        );

        return {
          success: true,
          method: "multi-strategy-insertion",
        };
      }

      throw new Error("All insertion strategies failed");
    } catch (error) {
      console.error("[LoadFast] Error inserting text:", error);
      return {
        success: false,
        method: "multi-strategy-insertion",
        error:
          error instanceof Error ? error : new Error("Unknown error occurred"),
      };
    }
  }

  private async deleteText(length: number): Promise<boolean> {
    if (!this.currentEditor) return false;

    try {
      const selection = window.getSelection();
      if (!selection || !selection.rangeCount) return false;

      const range = selection.getRangeAt(0);
      const start = range.startOffset - length;

      // Create a new range for deletion
      const deleteRange = document.createRange();
      deleteRange.setStart(range.startContainer, Math.max(0, start));
      deleteRange.setEnd(range.startContainer, range.startOffset);

      // Delete the content
      deleteRange.deleteContents();

      // Fire input events
      this.currentEditor.dispatchEvent(
        new InputEvent("beforeinput", {
          inputType: "deleteContentBackward",
          bubbles: true,
          cancelable: true,
        })
      );

      this.currentEditor.dispatchEvent(
        new InputEvent("input", {
          inputType: "deleteContentBackward",
          bubbles: true,
          cancelable: true,
        })
      );

      return true;
    } catch (error) {
      console.error("[LoadFast] Error deleting text:", error);
      return false;
    }
  }

  cleanup(): void {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }

    if (this.streamTimeout !== null) {
      window.clearTimeout(this.streamTimeout);
      this.streamTimeout = null;
    }

    if (this.currentEditor) {
      this.currentEditor.removeEventListener(
        "keydown",
        this.boundKeyPressHandler
      );
      this.currentEditor.removeEventListener(
        "beforeinput",
        this.boundBeforeInputHandler
      );
      this.currentEditor.removeEventListener("input", this.boundInputHandler);
      this.currentEditor.removeEventListener(
        "compositionend",
        this.boundCompositionEndHandler
      );
      this.currentEditor = null;
    }

    this._isInitialized = false;
    this.inputStream = [];
    console.log("[LoadFast] Handler cleaned up");
  }
}
