import { BaseHandler } from "./baseHandler";
import { EditorCapabilities } from "../detection/capabilities";
import { getSiteConfig, SiteConfig } from "../../config/siteConfig";
import { InsertionResult } from "../formatting/types/FormattingTypes";

export class XHandler extends BaseHandler {
  protected config: SiteConfig;
  protected selectors: {
    editor: string;
    root: string;
    spaContainer: string;
    [key: string]: string;
  };
  private static instance: XHandler | null = null;
  private _isInitialized: boolean = false;
  private triggerBuffer: string = "";
  private handleKeyDown: ((event: KeyboardEvent) => void) | null = null;
  private isProcessing: boolean = false;
  private mutationObserver: MutationObserver | null = null;

  private constructor() {
    const xCapabilities: EditorCapabilities = {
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

    super(xCapabilities);
    this.config = getSiteConfig(window.location.hostname);
    this.selectors = {
      editor: '[contenteditable="true"][data-text="true"]',
      root: '[role="textbox"]',
      spaContainer: "#react-root",
      ...Object.fromEntries(
        Object.entries(this.config.selectors || {}).filter(
          ([_, value]) => typeof value === "string"
        )
      ),
    };
  }

  public static getInstance(): XHandler {
    if (!XHandler.instance) {
      XHandler.instance = new XHandler();
    }
    return XHandler.instance;
  }

  public initialize(): boolean {
    if (this._isInitialized) {
      console.log("[LoadFast] XHandler already initialized");
      return true;
    }

    try {
      console.log("[LoadFast] Initializing XHandler...");
      document.documentElement.setAttribute("data-handler", "x");
      this.setupKeyboardListener();
      this.setupSPAObserver();
      this._isInitialized = true;
      console.log("[LoadFast] XHandler initialized successfully");
      return true;
    } catch (error) {
      console.error("[LoadFast] Failed to initialize XHandler:", error);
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
        console.error("[LoadFast] No editor element found");
        return {
          success: false,
          method: "x",
          error: new Error("No editor element found"),
        };
      }

      console.log("[LoadFast] Attempting to insert text:", text);

      // Focus the editor
      textbox.focus();
      await new Promise((resolve) => setTimeout(resolve, 50));

      try {
        // Set text directly using execCommand
        document.execCommand("insertText", false, text);
        console.log("[LoadFast] Inserted via execCommand");
        return { success: true, method: "x" };
      } catch (e) {
        console.log("[LoadFast] execCommand failed, trying clipboard");

        // Fallback to clipboard
        try {
          await navigator.clipboard.writeText(text);
          document.execCommand("paste");
          console.log("[LoadFast] Inserted via clipboard");
          return { success: true, method: "x" };
        } catch (clipboardError) {
          console.error(
            "[LoadFast] Both insertion methods failed:",
            clipboardError
          );
          return {
            success: false,
            method: "x",
            error: clipboardError as Error,
          };
        }
      }
    } catch (error) {
      console.error("[LoadFast] Insertion failed:", error);
      return { success: false, method: "x", error: error as Error };
    }
  }

  private convertHtmlToPlainText(htmlElement: HTMLElement): string {
    // Preserve basic formatting with spaces and line breaks
    const text = htmlElement.innerText || htmlElement.textContent || "";
    return text.replace(/\n\s*\n/g, "\n\n").trim();
  }

  private async dispatchXEvents(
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
      new CustomEvent("x-change", {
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

      // Handle composition and input events
      if (event.isComposing) return;

      // Don't interfere with special key combinations
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      // Handle backspace/delete normally without preventing default
      if (event.key === "Backspace" || event.key === "Delete") {
        this.triggerBuffer = this.triggerBuffer.slice(0, -1);
        return;
      }

      // Update buffer only for printable characters
      if (event.key.length === 1 || event.key === ".") {
        this.triggerBuffer += event.key;
        console.log("[LoadFast] X buffer updated:", this.triggerBuffer);

        // Prevent default for trigger characters to avoid double insertion
        if (event.key === ".") {
          event.preventDefault();
        }

        await this.checkTriggers(activeElement);
      } else if (
        event.key === " " ||
        event.key === "Enter" ||
        event.key === "Escape"
      ) {
        this.triggerBuffer = "";
      }
    };

    document.addEventListener("keydown", this.handleKeyDown);
    console.log("[LoadFast] Set up X keyboard listener");
  }

  private isValidTarget(element: HTMLElement | null): boolean {
    if (!element) return false;
    return (
      element.matches(this.selectors.editor) ||
      element.matches(this.selectors.root)
    );
  }

  private async checkTriggers(element: HTMLElement): Promise<void> {
    if (this.isProcessing) return;

    try {
      this.isProcessing = true;
      const result = await chrome.storage.sync.get(["snippets"]);
      const snippets = result.snippets || {};

      for (const [trigger, content] of Object.entries(snippets)) {
        if (this.triggerBuffer.endsWith(trigger)) {
          console.log("[LoadFast] Found trigger match:", trigger);

          // Get the active element's text content
          const textContent = element.textContent || "";

          // Create a temporary div to handle the text manipulation
          const tempDiv = document.createElement("div");
          tempDiv.textContent = textContent;

          // Remove the trigger from the end
          const newText = textContent.slice(0, -trigger.length);

          // Set the text content directly
          element.textContent = newText;

          // Insert the snippet
          await this.insertText(element, content as string);

          this.triggerBuffer = "";
          break;
        }
      }
    } catch (error) {
      console.error("[LoadFast] Error in checkTriggers:", error);
    } finally {
      this.isProcessing = false;
    }
  }

  private setupSPAObserver(): void {
    if (this.mutationObserver) {
      this.mutationObserver.disconnect();
    }

    this.mutationObserver = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === "childList" || mutation.type === "subtree") {
          // Re-setup keyboard listener when DOM changes
          this.setupKeyboardListener();
        }
      }
    });

    const spaContainer = document.querySelector(this.selectors.spaContainer);
    if (spaContainer) {
      this.mutationObserver.observe(spaContainer, {
        childList: true,
        subtree: true,
      });
      console.log("[LoadFast] SPA observer setup for Twitter");
    }
  }

  public cleanup(): void {
    if (this.handleKeyDown) {
      document.removeEventListener("keydown", this.handleKeyDown);
    }
    if (this.mutationObserver) {
      this.mutationObserver.disconnect();
    }
    this._isInitialized = false;
  }
}
