import { BaseHandler } from "./baseHandler";
import { InsertionResult } from "../types/insertionResult";
import { getSiteConfig, SiteConfig } from "../../config/siteConfig";
import { EditorCapabilities } from "../detection/capabilities";

export class UniversalHandler extends BaseHandler {
  protected config: SiteConfig = getSiteConfig(window.location.hostname);
  protected selectors: string[] = [];
  private static instance: UniversalHandler | null = null;
  private _isInitialized: boolean = false;
  private triggerBuffer: string = "";
  private isProcessing: boolean = false;
  private handleKeyDown: ((event: KeyboardEvent) => void) | null = null;

  constructor() {
    // Only check for existing handler
    if (document.documentElement.getAttribute("data-handler")) {
      console.log(
        "[LoadFast] Another handler is active, skipping UniversalHandler"
      );
      return;
    }

    const universalCapabilities: EditorCapabilities = {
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

    // Update config and selectors after super() call
    this.config = getSiteConfig(window.location.hostname);
    this.selectors = this.config.selectors;

    // Set data-handler attribute
    document.documentElement.setAttribute("data-handler", "universal");
    console.log("[LoadFast] Set handler to universal");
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

  public cleanup(): void {
    console.log("[LoadFast] Cleaning up UniversalHandler");

    // Remove keyboard event listener
    if (this.handleKeyDown) {
      document.removeEventListener("keydown", this.handleKeyDown);
      this.handleKeyDown = null;
    }

    // Reset state
    this.triggerBuffer = "";
    this.isProcessing = false;
    this._isInitialized = false;

    // Remove data-handler attribute if it's set to universal
    if (document.documentElement.getAttribute("data-handler") === "universal") {
      document.documentElement.removeAttribute("data-handler");
    }

    // Call parent cleanup
    super.cleanup();

    console.log("[LoadFast] UniversalHandler cleaned up");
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

    // Skip AI Assistant websites and Gmail
    const hostname = window.location.hostname;

    const isChatGpt =
      hostname.includes("chat.openai.com") || hostname.includes("chatgpt.com");

    const isGemini =
      hostname.includes("gemini.google.com") ||
      hostname.includes("bard.google.com");

    const isClaude = hostname.includes("claude.ai");

    const isSlack = hostname.includes("slack.com");

    // Skip Gmail completely - let GmailHandler handle all Gmail interactions
    const isGmail = hostname.includes("mail.google.com");

    if (isChatGpt || isGemini || isClaude || isSlack || isGmail) return false;

    // Regular checks for all sites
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
      const snippets = result.snippets || [];
      console.log("[LoadFast] Loaded snippets:", snippets);

      // Loop through snippets array
      for (const snippet of snippets) {
        console.log(
          "[LoadFast] Checking trigger:",
          snippet.trigger,
          "against buffer:",
          this.triggerBuffer
        );

        if (this.triggerBuffer.endsWith(snippet.trigger)) {
          console.log(
            "[LoadFast] Found matching trigger:",
            snippet.trigger,
            "for content:",
            snippet.content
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
            snippet.trigger
          );
          console.log("[LoadFast] Trigger deletion result:", deleteSuccess);

          if (deleteSuccess) {
            // Then insert the snippet
            console.log("[LoadFast] Starting snippet insertion...");
            const insertResult = await this.insertText(
              activeElement,
              snippet.content
            );
            console.log(
              "[LoadFast] Snippet insertion completed:",
              insertResult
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
      // Regular deletion for all sites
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
    text: string,
    options?: { format?: string }
  ): Promise<InsertionResult> {
    try {
      const eventDelay = this.config.insertionDelay || 10;
      const hasHTMLTags = /<[a-z][\s\S]*>/i.test(text);
      const format = options?.format || (hasHTMLTags ? "html" : "plainText");

      // Force focus and clear any existing selection
      element.focus();
      const selection = window.getSelection();
      if (selection && selection.rangeCount > 0) {
        selection.getRangeAt(0).deleteContents();
      }

      if (
        element instanceof HTMLInputElement ||
        element instanceof HTMLTextAreaElement
      ) {
        // Input/textarea elements don't support HTML, fallback to plain text
        const start = element.selectionStart || 0;
        const end = element.selectionEnd || 0;
        const plainText = hasHTMLTags
          ? text
              .replace(/<br\s*\/?>/gi, "\n")
              .replace(/<\/(?:p|div)>/gi, "\n")
              .replace(/<[^>]*>/g, "")
              .replace(/\n{3,}/g, "\n\n")
              .trim()
          : text;
        element.setRangeText(plainText, start, end, "end");
        await this.dispatchUniversalEvents(element, plainText, eventDelay);
        return { success: true, method: "universal-input" };
      }

      if (element.isContentEditable) {
        // Clear any placeholder text
        const currentContent = element.textContent?.trim() || "";
        const placeholderPatterns = [
          /^Ask /i,
          /^What's on your mind/i,
          /^Write/i,
          /^Send/i,
          /^Type/i,
        ];

        if (
          placeholderPatterns.some((pattern) => pattern.test(currentContent))
        ) {
          element.innerHTML = "";
        }

        // Get fresh selection
        const range = selection?.getRangeAt(0);
        if (!range) {
          throw new Error("No selection range found");
        }

        if (format === "html") {
          const hostname = window.location.hostname;
          const isClaudeEditor = false;

          // Clear existing content
          range.deleteContents();

          if (isClaudeEditor) {
            // Split text into paragraphs, preserving original structure
            const paragraphs = text
              .split(/<\/p>\s*<p[^>]*>/)
              .map((p) => p.replace(/<p[^>]*>|<\/p>/g, ""))
              .map((p) => p.replace(/<[^>]*>/g, ""))
              .filter((p) => p.trim());

            console.log(
              "[LoadFast] Processing paragraphs for Claude editor:",
              paragraphs
            );

            // Insert paragraphs with proper spacing
            paragraphs.forEach((paragraph, index) => {
              if (paragraph.trim()) {
                const textNode = document.createTextNode(paragraph);
                range.insertNode(textNode);
                range.collapse(false);

                // Add line breaks between paragraphs
                if (index < paragraphs.length - 1) {
                  const br = document.createElement("br");
                  range.insertNode(br);
                  const br2 = document.createElement("br");
                  range.insertNode(br2);
                  range.collapse(false);
                }
              }
            });
          } else {
            // Improved HTML insertion for general case
            const processedText = text
              .replace(/<p>/gi, "<div>")
              .replace(/<\/p>/gi, "</div>")
              .replace(/(<\/div>)\s*(<div>)/g, "</div><div>")
              .replace(/(<div>)\s*(<\/div>)/g, "<div><br></div>");

            const sanitizedHtml = processedText
              .replace(/\n/g, "") // Remove newlines that might interfere
              .trim();

            // Create temporary container and insert HTML
            const tempDiv = document.createElement("div");
            tempDiv.innerHTML = sanitizedHtml;

            // Insert each node while preserving HTML structure
            const fragment = document.createDocumentFragment();
            while (tempDiv.firstChild) {
              fragment.appendChild(tempDiv.firstChild);
            }

            // Clear any existing content in the range
            range.deleteContents();

            // Insert the fragment with HTML structure
            range.insertNode(fragment);
          }

          // Ensure cursor is at the end
          range.collapse(false);
          selection?.removeAllRanges();
          selection?.addRange(range);

          // Clean up
          element.normalize();
        } else {
          // Plain text insertion with preserved line breaks
          const lines = text.split(/\r?\n/);
          lines.forEach((line, index) => {
            const textNode = document.createTextNode(line);
            range.insertNode(textNode);
            if (index < lines.length - 1) {
              range.insertNode(document.createElement("br"));
              if (index < lines.length - 2) {
                range.insertNode(document.createElement("br"));
              }
            }
            range.collapse(false);
          });
        }

        // Dispatch events with delay
        await new Promise((resolve) => setTimeout(resolve, 10));
        await this.dispatchUniversalEvents(element, text, eventDelay);

        return {
          success: true,
          method:
            format === "html" ? "universal-html" : "universal-contenteditable",
        };
      }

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
    const events = [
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
      }),
      new Event("change", { bubbles: true }),
    ];

    for (const event of events) {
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
