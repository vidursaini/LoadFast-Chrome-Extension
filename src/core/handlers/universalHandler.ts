import { BaseHandler } from "./baseHandler";
import { InsertionResult } from "../types/insertionResult";
import { getSiteConfig, SiteConfig } from "../../config/siteConfig";
import { EditorCapabilities } from "../detection/capabilities";

export class UniversalHandler extends BaseHandler {
  protected config: SiteConfig;
  protected selectors: Record<string, string>;
  private static instance: UniversalHandler | null = null;
  private _isInitialized: boolean = false;
  private triggerBuffer: string = "";
  private isProcessing: boolean = false;
  private handleKeyDown: ((event: KeyboardEvent) => void) | null = null;

  constructor() {
    const universalCapabilities: Partial<EditorCapabilities> = {
      supportsClipboard: true,
      supportsDirectInsertion: true,
      supportsKeyboardEvents: true,
      supportsComposition: false,
      requiresFocus: true,
      requiresDelay: false,
      customEvents: ["input", "change"],
      preventDefaultEvents: [],
      hasCustomPaste: false,
    };

    super(universalCapabilities);
    this.config = getSiteConfig(window.location.hostname);
    this.selectors = this.config.selectors;
  }

  public initialize(): boolean {
    if (this._isInitialized) {
      console.log("[LoadFast] UniversalHandler already initialized");
      return true;
    }

    try {
      console.log("[LoadFast] Initializing UniversalHandler...");
      this.setupKeyboardListener();
      this._isInitialized = true;
      console.log("[LoadFast] UniversalHandler initialized successfully");
      return true;
    } catch (error) {
      console.error("[LoadFast] Error initializing UniversalHandler:", error);
      this._isInitialized = false;
      return false;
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
        console.log("[LoadFast] Universal buffer updated:", this.triggerBuffer);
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
    console.log("[LoadFast] Set up Universal keyboard listener");
  }

  private isValidTarget(element: HTMLElement | null): boolean {
    if (!element) return false;

    // Special handling for Gmail
    if (window.location.hostname.includes("mail.google.com")) {
      const isGmailEditor =
        element.getAttribute("role") === "textbox" ||
        element.classList.contains("editable") ||
        element.closest('[role="textbox"]') !== null;
      console.log("[LoadFast] Gmail editor check:", isGmailEditor);
      return isGmailEditor;
    }

    // Regular checks for other sites
    return (
      element instanceof HTMLInputElement ||
      element instanceof HTMLTextAreaElement ||
      element.isContentEditable
    );
  }

  private async checkTriggers(element: HTMLElement): Promise<void> {
    if (this.isProcessing) {
      console.log("[LoadFast] Already processing a trigger, skipping");
      return;
    }

    try {
      this.isProcessing = true;
      console.log(
        "[LoadFast] Starting trigger check with buffer:",
        this.triggerBuffer
      );

      const result = await chrome.storage.sync.get(["snippets"]);
      const snippets = result.snippets || {};
      console.log("[LoadFast] Loaded snippets:", snippets);

      for (const [trigger, content] of Object.entries(snippets)) {
        if (this.triggerBuffer.endsWith(trigger)) {
          console.log(
            "[LoadFast] Found matching trigger:",
            trigger,
            "for content:",
            content
          );

          // Get the active element again to ensure it's current
          const activeElement = document.activeElement as HTMLElement;
          if (!this.isValidTarget(activeElement)) {
            console.log("[LoadFast] Target element is no longer valid");
            return;
          }

          // First delete the trigger
          console.log("[LoadFast] Starting trigger deletion...");
          const deleteSuccess = await this.deleteTriggerWord(
            activeElement,
            trigger
          );
          console.log("[LoadFast] Trigger deletion result:", deleteSuccess);

          if (deleteSuccess) {
            // Then insert the snippet
            console.log("[LoadFast] Starting snippet insertion...");
            const insertResult = await this.insertText(
              activeElement,
              content as string
            );
            console.log(
              "[LoadFast] Snippet insertion completed:",
              insertResult
            );
          } else {
            console.log(
              "[LoadFast] Skipping insertion due to deletion failure"
            );
          }

          this.triggerBuffer = "";
          break;
        }
      }
    } catch (error) {
      console.error("[LoadFast] Error in checkTriggers:", error);
    } finally {
      this.isProcessing = false;
      console.log("[LoadFast] Trigger check completed");
    }
  }

  private async deleteTriggerWord(
    element: HTMLElement,
    trigger: string
  ): Promise<boolean> {
    console.log("[LoadFast] Starting deleteTriggerWord for trigger:", trigger);

    try {
      // Special handling for Gmail
      if (window.location.hostname.includes("mail.google.com")) {
        const editor = element.closest('[role="textbox"]') || element;
        const selection = window.getSelection();
        if (!selection || !selection.rangeCount) return false;

        const range = selection.getRangeAt(0);
        const deleteRange = document.createRange();
        deleteRange.setStart(
          range.startContainer,
          Math.max(0, range.startOffset - trigger.length)
        );
        deleteRange.setEnd(range.startContainer, range.startOffset);

        // Use execCommand for deletion in Gmail
        deleteRange.deleteContents();
        document.execCommand("delete", false);

        return true;
      }

      // Regular deletion for other sites
      if (
        element instanceof HTMLInputElement ||
        element instanceof HTMLTextAreaElement
      ) {
        const start = element.selectionStart || 0;
        const deleteStart = Math.max(0, start - trigger.length);
        console.log(
          "[LoadFast] Deleting from input/textarea. Start:",
          start,
          "deleteStart:",
          deleteStart
        );

        element.setSelectionRange(deleteStart, start);
        element.setRangeText("", deleteStart, start, "end");

        await this.dispatchUniversalEvents(element, "", 10);
        console.log("[LoadFast] Input/textarea deletion completed");
        return true;
      }

      if (element.isContentEditable) {
        const selection = window.getSelection();
        if (!selection || !selection.rangeCount) {
          console.log("[LoadFast] No selection found in contenteditable");
          return false;
        }

        const range = selection.getRangeAt(0);
        console.log(
          "[LoadFast] Current range - start:",
          range.startOffset,
          "end:",
          range.endOffset
        );

        const deleteRange = document.createRange();
        deleteRange.setStart(
          range.startContainer,
          Math.max(0, range.startOffset - trigger.length)
        );
        deleteRange.setEnd(range.startContainer, range.startOffset);

        console.log(
          "[LoadFast] Delete range - start:",
          deleteRange.startOffset,
          "end:",
          deleteRange.endOffset
        );

        // Dispatch beforeinput for deletion
        element.dispatchEvent(
          new InputEvent("beforeinput", {
            inputType: "deleteContentBackward",
            bubbles: true,
            cancelable: true,
          })
        );

        deleteRange.deleteContents();

        // Dispatch input for deletion
        element.dispatchEvent(
          new InputEvent("input", {
            inputType: "deleteContentBackward",
            bubbles: true,
            cancelable: true,
          })
        );

        console.log("[LoadFast] Contenteditable deletion completed");
        return true;
      }

      console.log("[LoadFast] Unsupported element type for deletion");
      return false;
    } catch (error) {
      console.error("[LoadFast] Error in deleteTriggerWord:", error);
      return false;
    }
  }

  async insertText(
    element: HTMLElement,
    text: string
  ): Promise<InsertionResult> {
    console.log("[LoadFast] Starting text insertion:", text);
    console.log(
      "[LoadFast] Element type:",
      element.tagName,
      "isContentEditable:",
      element.isContentEditable
    );

    try {
      const eventDelay = this.config.eventDelay || 10;

      // Special handling for Gmail
      if (window.location.hostname.includes("mail.google.com")) {
        const editor = element.closest('[role="textbox"]') || element;
        console.log("[LoadFast] Gmail editor found:", editor.tagName);

        // Use execCommand for Gmail
        document.execCommand("insertText", false, text);

        // Dispatch Gmail-specific events
        const events = [
          new InputEvent("beforeinput", {
            inputType: "insertText",
            data: text,
            bubbles: true,
            cancelable: true,
          }),
          new Event("input", { bubbles: true }),
          new Event("change", { bubbles: true }),
        ];

        for (const event of events) {
          editor.dispatchEvent(event);
          await new Promise((resolve) => setTimeout(resolve, eventDelay));
        }

        return { success: true, method: "universal-gmail" };
      }

      // Regular handling for other sites
      if (
        element instanceof HTMLInputElement ||
        element instanceof HTMLTextAreaElement
      ) {
        const start = element.selectionStart || 0;
        const end = element.selectionEnd || 0;
        console.log(
          "[LoadFast] Inserting into input/textarea at position:",
          start
        );

        element.setRangeText(text, start, end, "end");
        await this.dispatchUniversalEvents(element, text, eventDelay);

        console.log("[LoadFast] Input/textarea insertion completed");
        return { success: true, method: "universal-input" };
      }

      if (element.isContentEditable) {
        const selection = window.getSelection();
        const range = selection?.getRangeAt(0);

        if (range) {
          console.log(
            "[LoadFast] Inserting into contenteditable at offset:",
            range.startOffset
          );

          const textNode = document.createTextNode(text);
          range.deleteContents();
          range.insertNode(textNode);
          range.setStartAfter(textNode);
          range.setEndAfter(textNode);
          selection?.removeAllRanges();
          selection?.addRange(range);

          await this.dispatchUniversalEvents(element, text, eventDelay);
          console.log("[LoadFast] Contenteditable insertion completed");
          return { success: true, method: "universal-contenteditable" };
        }
      }

      console.log("[LoadFast] No valid insertion method found");
      return {
        success: false,
        method: "universal",
        error: new Error("Unsupported element type"),
      };
    } catch (error) {
      console.error("[LoadFast] Insertion failed:", error);
      return { success: false, method: "universal", error: error as Error };
    }
  }

  private async dispatchUniversalEvents(
    element: HTMLElement,
    text: string,
    delay: number
  ) {
    console.log(
      "[LoadFast] Dispatching events for:",
      text ? "insertion" : "deletion"
    );

    const events = [
      new InputEvent("beforeinput", {
        inputType: text ? "insertText" : "deleteContentBackward",
        data: text,
        bubbles: true,
        cancelable: true,
      }),
      new Event("input", { bubbles: true }),
      new Event("change", { bubbles: true }),
    ];

    for (const event of events) {
      console.log("[LoadFast] Dispatching event:", event.type);
      element.dispatchEvent(event);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  public static getInstance(): UniversalHandler {
    if (!UniversalHandler.instance) {
      UniversalHandler.instance = new UniversalHandler();
    }
    return UniversalHandler.instance;
  }
}
