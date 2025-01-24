import { BaseHandler } from "./baseHandler";
import { EditorCapabilities } from "../detection/capabilities";
import { InsertionResult } from "../types/insertionResult";

export class GmailHandler extends BaseHandler {
  private static instance: GmailHandler | null = null;
  private iframeObserver: MutationObserver | null = null;
  private activeEditor: HTMLElement | null = null;

  constructor() {
    const gmailCapabilities: Partial<EditorCapabilities> = {
      supportsClipboard: true,
      supportsDirectInsertion: true,
      supportsKeyboardEvents: true,
      supportsComposition: false,
      requiresFocus: true,
      requiresDelay: true, // Gmail needs event delays
      customEvents: ["input", "change", "compositionend"],
      preventDefaultEvents: [],
      hasCustomPaste: true,
    };
    super(gmailCapabilities as EditorCapabilities);
  }

  public static getInstance(): GmailHandler {
    if (!GmailHandler.instance) {
      GmailHandler.instance = new GmailHandler();
    }
    return GmailHandler.instance;
  }

  public initialize(): boolean {
    try {
      console.log("[LoadFast] Initializing GmailHandler...");
      this.setupIframeObserver();
      this.isInitialized = true;
      return true;
    } catch (error) {
      console.error("[LoadFast] Error initializing GmailHandler:", error);
      return false;
    }
  }

  private setupIframeObserver(): void {
    // Watch for new composer iframes
    this.iframeObserver = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node instanceof HTMLElement) {
            const iframe = node.querySelector('iframe[role="presentation"]');
            if (iframe) {
              this.attachEditorListeners(iframe);
            }
          }
        }
      }
    });

    this.iframeObserver.observe(document.body, {
      childList: true,
      subtree: true,
    });
  }

  private attachEditorListeners(iframe: HTMLIFrameElement): void {
    // Wait for iframe to load
    iframe.addEventListener("load", () => {
      const editor = iframe.contentDocument?.querySelector('[role="textbox"]');
      if (editor && editor instanceof HTMLElement) {
        this.activeEditor = editor;

        // Attach keydown listener directly to the editor
        editor.addEventListener("keydown", this.handleKeyDown.bind(this));

        console.log("[LoadFast] Attached listeners to Gmail editor");
      }
    });
  }

  private handleKeyDown(event: KeyboardEvent): void {
    // Your trigger buffer logic here, similar to UniversalHandler
    // but operating directly on the iframe's editor
  }

  public async insertText(
    element: HTMLElement,
    text: string,
    options?: InsertOptions
  ): Promise<InsertionResult> {
    try {
      // Gmail-specific insertion logic
      const selection = element.ownerDocument?.getSelection();
      if (!selection?.rangeCount) {
        return {
          success: false,
          method: "gmail",
          error: new Error("No selection range found"),
          details: {
            stage: "selection-check",
            timestamp: Date.now(),
          },
        };
      }

      // Use execCommand for more reliable insertion in Gmail
      element.ownerDocument?.execCommand("insertText", false, text);

      // Dispatch Gmail-specific events
      const events = [
        new InputEvent("beforeinput", {
          inputType: "insertText",
          data: text,
          bubbles: true,
        }),
        new Event("input", { bubbles: true }),
        new Event("change", { bubbles: true }),
      ];

      for (const event of events) {
        element.dispatchEvent(event);
        await new Promise((resolve) => setTimeout(resolve, 10));
      }

      return {
        success: true,
        method: "gmail",
        details: {
          stage: "complete",
          timestamp: Date.now(),
        },
      };
    } catch (error) {
      return {
        success: false,
        method: "gmail",
        error: error instanceof Error ? error : new Error("Unknown error"),
        details: {
          stage: "insertion-attempt",
          timestamp: Date.now(),
        },
      };
    }
  }

  protected async deleteTriggerWord(
    element: HTMLElement,
    trigger: string
  ): Promise<boolean> {
    try {
      const selection = element.ownerDocument?.getSelection();
      if (!selection?.rangeCount) return false;

      const range = selection.getRangeAt(0);
      const deleteRange = range.cloneRange();
      deleteRange.setStart(
        range.startContainer,
        Math.max(0, range.startOffset - trigger.length)
      );
      deleteRange.setEnd(range.startContainer, range.startOffset);

      // Use execCommand for more reliable deletion in Gmail
      deleteRange.deleteContents();
      element.ownerDocument?.execCommand("delete", false);

      return true;
    } catch (error) {
      console.error("[LoadFast] Gmail deletion error:", error);
      return false;
    }
  }

  public cleanup(): void {
    if (this.iframeObserver) {
      this.iframeObserver.disconnect();
      this.iframeObserver = null;
    }
    this.activeEditor = null;
    super.cleanup();
  }
}
