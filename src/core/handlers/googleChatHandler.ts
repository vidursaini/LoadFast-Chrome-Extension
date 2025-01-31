import { BaseHandler } from "./baseHandler";
import { InsertionResult } from "../types/insertionResult";
import { getSiteConfig, SiteConfig } from "../../config/siteConfig";
import { EditorCapabilities } from "../detection/capabilities";
import { InsertOptions } from "../formatting/types/FormattingTypes";

export class GoogleChatHandler extends BaseHandler {
  private static instance: GoogleChatHandler | null = null;
  private triggerBuffer: string = "";
  private _isInitialized: boolean = false;
  private boundKeyPressHandler: (event: KeyboardEvent) => void;
  private observer: MutationObserver | null = null;
  private currentEditor: HTMLElement | null = null;
  private boundInputHandler: (event: Event) => void;
  private findEditorAttempts: number = 0;
  private readonly MAX_FIND_ATTEMPTS = 10;
  private findEditorInterval: number | null = null;

  constructor() {
    super({
      supportsKeyboardEvents: true,
      requiresFocus: true,
      supportsClipboard: true,
      supportsDirectInsertion: true,
      supportsComposition: true,
      requiresDelay: true,
      customEvents: ["input", "beforeinput"],
    });
    this.boundKeyPressHandler = this.handleKeyPress.bind(this);
    this.boundInputHandler = this.handleInput.bind(this);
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

    // First try direct selectors
    const directSelectors = [
      '[jsname="yrriRe"]',
      '[g_editable="true"]',
      '[role="textbox"]',
      ".editable",
      ".KRoqRc",
      ".hj99tb",
      'div[contenteditable="true"]',
      'div[aria-label="Message"]',
    ];

    for (const selector of directSelectors) {
      const elements = document.querySelectorAll(selector);
      for (const element of elements) {
        if (element instanceof HTMLElement) {
          console.log(
            "[LoadFast] Found potential editor with selector:",
            selector
          );
          if (this.isValidEditorElement(element)) {
            this.setupEditor(element);
            return;
          }
        }
      }
    }

    // Then try shadow DOM
    this.findEditorInShadowDOM(document.documentElement);
  }

  private isValidEditorElement(element: HTMLElement): boolean {
    const style = window.getComputedStyle(element);
    return (
      style.display !== "none" &&
      style.visibility !== "hidden" &&
      (element.isContentEditable ||
        element.getAttribute("g_editable") === "true")
    );
  }

  private findEditorInShadowDOM(root: Element | ShadowRoot): void {
    // Check all elements that might contain a shadow root
    const elements = root.querySelectorAll("*");
    elements.forEach((element) => {
      if (element.shadowRoot) {
        console.log("[LoadFast] Checking shadow root:", element.tagName);

        // Try to find editor in this shadow root
        const selectors = [
          '[jsname="yrriRe"]',
          '[g_editable="true"]',
          '[role="textbox"]',
          ".editable",
          ".KRoqRc",
          ".hj99tb",
          'div[contenteditable="true"]',
          'div[aria-label="Message"]',
        ];

        for (const selector of selectors) {
          const shadowElements = element.shadowRoot.querySelectorAll(selector);
          shadowElements.forEach((shadowEl) => {
            if (
              shadowEl instanceof HTMLElement &&
              this.isValidEditorElement(shadowEl)
            ) {
              console.log(
                "[LoadFast] Found editor in shadow DOM with selector:",
                selector
              );
              this.setupEditor(shadowEl);
              return;
            }
          });
        }

        // Recursively search in nested shadow roots
        this.findEditorInShadowDOM(element.shadowRoot);
      }
    });
  }

  private setupEditor(element: HTMLElement): void {
    if (this.currentEditor === element) {
      return;
    }

    console.log("[LoadFast] Setting up editor:", element);
    this.currentEditor = element;

    // Stop the periodic check since we found the editor
    if (this.findEditorInterval !== null) {
      window.clearInterval(this.findEditorInterval);
      this.findEditorInterval = null;
    }

    // Remove existing listeners if any
    this.cleanup();

    // Add listeners to the editor itself
    element.addEventListener(
      "keydown",
      (e: Event) => {
        console.log("[LoadFast] Keydown event captured");
        this.boundKeyPressHandler(e as KeyboardEvent);
      },
      true
    );

    element.addEventListener(
      "input",
      (e: Event) => {
        console.log("[LoadFast] Input event captured");
        this.boundInputHandler(e);
      },
      true
    );

    // Add listeners to all parent shadow roots
    let node: Node | null = element;
    while (node) {
      const root = (node as Element).getRootNode();
      if (root instanceof ShadowRoot) {
        console.log("[LoadFast] Adding listeners to shadow root");
        root.addEventListener(
          "keydown",
          (e: Event) => {
            console.log("[LoadFast] Shadow root keydown captured");
            this.boundKeyPressHandler(e as KeyboardEvent);
          },
          true
        );
        root.addEventListener(
          "input",
          (e: Event) => {
            console.log("[LoadFast] Shadow root input captured");
            this.boundInputHandler(e);
          },
          true
        );
      }
      node = (root as ShadowRoot).host || null;
    }

    // Add global listeners as fallback
    document.addEventListener(
      "keydown",
      (e: Event) => {
        console.log("[LoadFast] Document keydown captured");
        this.boundKeyPressHandler(e as KeyboardEvent);
      },
      true
    );
    document.addEventListener(
      "input",
      (e: Event) => {
        console.log("[LoadFast] Document input captured");
        this.boundInputHandler(e);
      },
      true
    );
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

  private handleKeyPress(event: KeyboardEvent): void {
    const target = event.target as HTMLElement;
    console.log("[LoadFast] Key pressed:", {
      key: event.key,
      target: target.tagName,
      contentEditable: target.contentEditable,
      isEditor: this.isValidEditor(target),
    });

    if (this.isValidEditor(target)) {
      if (event.key.length === 1 || event.key === ".") {
        this.triggerBuffer += event.key;
        console.log("[LoadFast] Current buffer:", this.triggerBuffer);

        if (this.triggerBuffer.endsWith(".test")) {
          console.log("[LoadFast] Trigger matched!");
          this.insertText(target, "Hello World!");
          this.triggerBuffer = "";
        }
      } else if (event.key === "Backspace") {
        this.triggerBuffer = this.triggerBuffer.slice(0, -1);
      } else if (event.key === "Enter" || event.key === " ") {
        this.triggerBuffer = "";
      }
    }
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

      // Try to get selection and range
      const selection = window.getSelection();
      if (!selection) {
        throw new Error("No selection available");
      }

      // Create and dispatch beforeinput event
      editor.dispatchEvent(
        new InputEvent("beforeinput", {
          inputType: "insertText",
          data: text,
          bubbles: true,
          cancelable: true,
        })
      );

      // Try different insertion methods
      let success = false;

      // Method 1: execCommand
      try {
        success = document.execCommand("insertText", false, text);
        console.log("[LoadFast] execCommand result:", success);
      } catch (e) {
        console.log("[LoadFast] execCommand failed:", e);
      }

      // Method 2: Direct DOM manipulation
      if (!success) {
        const range = selection.getRangeAt(0);
        const textNode = document.createTextNode(text);
        range.deleteContents();
        range.insertNode(textNode);
        range.collapse(false);
        success = true;
        console.log("[LoadFast] Direct DOM insertion completed");
      }

      // Dispatch input event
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
        method: "shadow-dom-insertion",
      };
    } catch (error) {
      console.error("[LoadFast] Error inserting text:", error);
      return {
        success: false,
        method: "shadow-dom-insertion",
        error:
          error instanceof Error ? error : new Error("Unknown error occurred"),
      };
    }
  }

  cleanup(): void {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }

    if (this.findEditorInterval !== null) {
      window.clearInterval(this.findEditorInterval);
      this.findEditorInterval = null;
    }

    if (this.currentEditor) {
      this.currentEditor.removeEventListener(
        "keydown",
        this.boundKeyPressHandler,
        true
      );
      this.currentEditor.removeEventListener(
        "input",
        this.boundInputHandler,
        true
      );
      this.currentEditor = null;
    }

    document.removeEventListener("keydown", this.boundKeyPressHandler, true);
    document.removeEventListener("input", this.boundInputHandler, true);

    this._isInitialized = false;
    this.triggerBuffer = "";
    console.log("[LoadFast] Handler cleaned up");
  }
}
