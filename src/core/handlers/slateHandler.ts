import { BaseHandler } from "./baseHandler";
import { EditorCapabilities } from "../detection/capabilities";
import { getSiteConfig, SiteConfig } from "../../config/siteConfig";
import { InsertionResult } from "../formatting/types/FormattingTypes";
import { UniversalHandler } from "./universalHandler";

export class SlateHandler extends BaseHandler {
  protected config: SiteConfig;
  protected selectors: Record<string, string>;
  private static instance: SlateHandler | null = null;
  private _isInitialized: boolean = false;
  private triggerBuffer: string = "";
  private handleKeyDown: ((event: KeyboardEvent) => void) | null = null;

  private constructor() {
    const slateCapabilities: EditorCapabilities = {
      supportsClipboard: false,
      supportsDirectInsertion: true,
      supportsKeyboardEvents: true,
      supportsComposition: true,
      requiresFocus: true,
      requiresDelay: true,
      customEvents: ["input", "change"],
      preventDefaultEvents: ["keydown", "paste"],
      hasCustomPaste: false,
    };

    super(slateCapabilities);
    this.config = getSiteConfig(window.location.hostname);
    this.selectors = {
      ...this.config.selectors,
      editor: '[contenteditable="true"][data-text="true"]',
      root: '[role="textbox"]',
    };
  }

  public static getInstance(): SlateHandler {
    if (!SlateHandler.instance) {
      SlateHandler.instance = new SlateHandler();
    }
    return SlateHandler.instance;
  }

  public initialize(): boolean {
    if (this._isInitialized) {
      console.log("[LoadFast] SlateHandler already initialized");
      return true;
    }

    try {
      console.log("[LoadFast] Initializing SlateHandler...");
      document.documentElement.setAttribute("data-handler", "slate");
      this.setupKeyboardListener();
      this._isInitialized = true;
      console.log("[LoadFast] SlateHandler initialized successfully");
      return true;
    } catch (error) {
      console.error("[LoadFast] Failed to initialize SlateHandler:", error);
      this._isInitialized = false;
      return false;
    }
  }

  async insertText(
    element: HTMLElement,
    text: string
  ): Promise<InsertionResult> {
    try {
      const editorRoot = element.closest(this.selectors.root);
      const textbox =
        editorRoot?.querySelector(this.selectors.editor) || element;

      if (!textbox) {
        return {
          success: false,
          method: "slate",
          error: new Error("No editor element found"),
        };
      }

      // Focus and clear default text if present
      textbox.focus();
      if (textbox.textContent?.trim() === "What is happening?!") {
        textbox.textContent = "";
      }

      // Check if content is HTML
      const isHTML = /<[a-z][\s\S]*>/i.test(text);

      // Create and dispatch beforeinput event
      const inputEvent = new InputEvent("beforeinput", {
        inputType: "insertText",
        data: text,
        bubbles: true,
        cancelable: true,
      });
      textbox.dispatchEvent(inputEvent);

      if (isHTML) {
        // For HTML content
        const tempDiv = document.createElement("div");
        tempDiv.innerHTML = text;

        // Clear existing content first
        textbox.innerHTML = "";

        // Insert content and update Slate's state
        tempDiv.childNodes.forEach((node) => {
          const clone = node.cloneNode(true);
          textbox.appendChild(clone);
        });

        // Create a new selection at the end
        const selection = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(textbox);
        range.collapse(false);
        selection?.removeAllRanges();
        selection?.addRange(range);
      } else {
        // For plain text
        document.execCommand("insertText", false, text);
      }

      // Dispatch necessary events to sync Slate's state
      const events = [
        new Event("input", { bubbles: true }),
        new Event("change", { bubbles: true }),
        // Add Slate-specific event
        new CustomEvent("slate-change", {
          bubbles: true,
          detail: { type: "insert-text", text },
        }),
      ];

      for (const event of events) {
        textbox.dispatchEvent(event);
        await new Promise((resolve) => setTimeout(resolve, 10));
      }

      return { success: true, method: "slate" };
    } catch (error) {
      console.error("[LoadFast] Slate insertion failed:", error);
      return { success: false, method: "slate", error: error as Error };
    }
  }

  private async dispatchSlateEvents(
    element: HTMLElement,
    text: string,
    delay: number
  ) {
    const events = [
      new InputEvent("beforeinput", {
        inputType: "insertText",
        data: text,
        bubbles: true,
        cancelable: true,
      }),
      new Event("input", { bubbles: true }),
      new CustomEvent("slate-change", {
        bubbles: true,
        detail: { type: "insert-text", text },
      }),
    ];

    for (const event of events) {
      element.dispatchEvent(event);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  private setupKeyboardListener(): void {
    if (this.handleKeyDown) {
      document.removeEventListener("keydown", this.handleKeyDown);
    }

    this.handleKeyDown = async (event: KeyboardEvent) => {
      const activeElement = document.activeElement as HTMLElement;
      if (!this.isValidTarget(activeElement)) return;

      if (event.key.length === 1 || event.key === ".") {
        this.triggerBuffer += event.key;
        console.log("[LoadFast] Slate buffer updated:", this.triggerBuffer);
        await this.checkTriggers(activeElement);
      } else if (event.key === "Backspace" || event.key === "Delete") {
        this.triggerBuffer = this.triggerBuffer.slice(0, -1);
      } else if (
        event.key === " " ||
        event.key === "Enter" ||
        this.triggerBuffer.length > 30
      ) {
        this.triggerBuffer = "";
      }
    };

    document.addEventListener("keydown", this.handleKeyDown);
    console.log("[LoadFast] Set up Slate keyboard listener");
  }

  private isValidTarget(element: HTMLElement | null): boolean {
    if (!element) return false;
    return (
      element.matches(this.selectors.editor) ||
      element.matches(this.selectors.root)
    );
  }

  private async checkTriggers(element: HTMLElement): Promise<void> {
    console.log("[LoadFast] Checking triggers for Slate...");
    const result = await chrome.storage.sync.get(["snippets"]);
    const snippets = result.snippets || {};

    for (const [trigger, content] of Object.entries(snippets)) {
      if (this.triggerBuffer.endsWith(trigger)) {
        console.log("[LoadFast] Found trigger match:", trigger);

        const selection = window.getSelection();
        const range = selection?.getRangeAt(0);

        if (range) {
          // Delete the trigger text
          const start = Math.max(0, range.startOffset - trigger.length);
          range.setStart(range.startContainer, start);
          document.execCommand("delete", false);

          // Insert the content
          await this.insertText(element, content as string);
        }

        this.triggerBuffer = "";
        break;
      }
    }
  }
}
