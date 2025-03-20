import { BaseHandler } from "./baseHandler";
import { EditorCapabilities } from "../detection/capabilities";
import { getSiteConfig } from "../../config/siteConfig";
import { SiteConfig } from "../../config/siteConfig";
import { InsertionResult } from "../formatting/types/FormattingTypes";

export class LexicalHandler extends BaseHandler {
  protected config: SiteConfig;
  protected selectors: string[];
  private static instance: LexicalHandler | null = null;
  private _isInitialized: boolean = false;
  private triggerBuffer: string = "";
  private isProcessing: boolean = false;
  private handleKeyDown: ((event: KeyboardEvent) => void) | null = null;
  private handleInput: ((event: Event) => void) | null = null;
  private lastDeletion: number | null = null;
  private readonly deletionTimeout = 100; // ms
  private platform: "facebook" | "messenger" | "whatsapp" | "unknown" =
    "unknown";

  public static readonly SELECTORS = {
    EDITOR: [
      'div[contenteditable="true"][role="textbox"]',
      'div[data-lexical-editor="true"]',
      'div[contenteditable="true"].notranslate',
      'div[contenteditable="true"].xdj266r',
      'div[contenteditable="true"].x1lliihq',
      // Facebook-specific selectors
      'div[role="textbox"][contenteditable="true"]',
      'div[aria-label="What\'s on your mind?"]',
      'div[aria-label="Write a comment"]',
      // WhatsApp Web selectors
      'div.selectable-text[contenteditable="true"]',
      'div.copyable-text[contenteditable="true"]',
      'div[data-tab="1"][role="textbox"]',
      'div[data-tab="10"][role="textbox"]',
      'div.selectable-text.copyable-text[spellcheck="true"]',
      'div[contenteditable="true"][data-lexical-editor="true"]',
      'div[role="textbox"].focused',
    ],
  };

  private constructor() {
    const lexicalCapabilities: EditorCapabilities = {
      supportsClipboard: true,
      supportsDirectInsertion: true,
      supportsKeyboardEvents: true,
      supportsComposition: true,
      requiresFocus: true,
      requiresDelay: false,
      customEvents: ["input", "change"],
      preventDefaultEvents: ["keydown"],
      hasCustomPaste: true,
    };

    super(lexicalCapabilities);
    this.config = getSiteConfig(window.location.hostname);
    this.selectors = LexicalHandler.SELECTORS.EDITOR;
  }

  public static getInstance(): LexicalHandler {
    if (!LexicalHandler.instance) {
      LexicalHandler.instance = new LexicalHandler();
    }
    return LexicalHandler.instance;
  }

  public initialize(): boolean {
    if (this._isInitialized) {
      console.log("[LoadFast] LexicalHandler already initialized");
      return true;
    }

    try {
      const hostname = window.location.hostname.toLowerCase();
      if (
        !hostname.includes("facebook.com") &&
        !hostname.includes("messenger.com") &&
        !hostname.includes("web.whatsapp.com")
      ) {
        console.log(
          "[LoadFast] Not on a supported site, skipping LexicalHandler"
        );
        return false;
      }

      // Determine platform
      if (hostname.includes("facebook.com")) {
        this.platform = "facebook";
      } else if (hostname.includes("messenger.com")) {
        this.platform = "messenger";
      } else if (hostname.includes("web.whatsapp.com")) {
        this.platform = "whatsapp";
      }

      console.log(
        "[LoadFast] Initializing LexicalHandler for " + this.platform
      );

      // Setup keyboard listener first
      this.setupKeyboardListener();

      // Initial check first
      const editors = document.querySelectorAll(this.selectors.join(", "));
      if (editors.length > 0) {
        console.log("[LoadFast] Found Lexical editors:", editors.length);
        this._isInitialized = true;
        return true;
      }

      // Only set up observer if no editors found initially
      const observer = new MutationObserver((mutations, obs) => {
        const editors = document.querySelectorAll(this.selectors.join(", "));
        if (editors.length > 0) {
          console.log("[LoadFast] Found Lexical editors:", editors.length);
          this._isInitialized = true;
          obs.disconnect();
        }
      });

      observer.observe(document.body, {
        childList: true,
        subtree: true,
      });

      return this._isInitialized;
    } catch (error) {
      console.error("[LoadFast] Error initializing LexicalHandler:", error);
      this._isInitialized = false;
      return false;
    }
  }

  // clean up method
  public cleanup(): void {
    if (this.handleKeyDown) {
      document.removeEventListener("keydown", this.handleKeyDown, true);
      this.handleKeyDown = null;
    }

    // Remove input event listener for WhatsApp if present
    if (this.platform === "whatsapp" && this.handleInput) {
      document.removeEventListener("input", this.handleInput, true);
      this.handleInput = null;
    }

    this._isInitialized = false;
    this.triggerBuffer = "";
    this.isProcessing = false;
    this.lastDeletion = null;
    this.platform = "unknown";

    console.log("[LoadFast] LexicalHandler cleaned up");
  }

  private setupKeyboardListener() {
    // Remove any existing listener first
    this.cleanup();

    this.handleKeyDown = async (event: KeyboardEvent) => {
      const activeElement = document.activeElement;
      if (!this.isLexicalEditor(activeElement as HTMLElement)) return;

      // For WhatsApp, log additional details
      if (this.platform === "whatsapp") {
        console.log(
          "[LoadFast] WhatsApp keydown event:",
          event.key,
          "Current buffer:",
          this.triggerBuffer
        );
      }

      if (event.key.length === 1 || event.key === ".") {
        this.triggerBuffer += event.key;
        console.log("[LoadFast] Buffer updated:", this.triggerBuffer);
        await this.checkTriggers(activeElement as HTMLElement);
      } else if (event.key === "Backspace" || event.key === "Delete") {
        // Remove last character from buffer on deletion
        this.triggerBuffer = this.triggerBuffer.slice(0, -1);
        console.log(
          "[LoadFast] Buffer updated after deletion:",
          this.triggerBuffer
        );
      } else if (
        event.key === " " ||
        event.key === "Enter" ||
        this.triggerBuffer.length > 30
      ) {
        this.triggerBuffer = "";
        console.log("[LoadFast] Buffer cleared");
      }
    };

    document.addEventListener("keydown", this.handleKeyDown, true);

    // WhatsApp also needs input event handling
    if (this.platform === "whatsapp") {
      document.addEventListener(
        "input",
        (event) => {
          const element = event.target as HTMLElement;
          if (this.isLexicalEditor(element)) {
            // Keep last 30 chars of content in buffer
            this.triggerBuffer = (element.textContent || "").slice(-30);
            console.log(
              "[LoadFast] Buffer updated from input:",
              this.triggerBuffer
            );
            this.checkTriggers(element);
          }
        },
        true
      );
    }

    console.log(
      "[LoadFast] Set up Lexical keyboard listener for",
      this.platform
    );
  }

  private isLexicalEditor(element: HTMLElement | null): boolean {
    if (!element) return false;
    const isMatch = element.matches(this.selectors.join(","));

    if (isMatch) {
      console.log("[LoadFast] Found Lexical editor (direct match):", {
        element: element.tagName,
        class: element.className,
        role: element.getAttribute("role"),
        platform: this.platform,
      });
    }
    return isMatch;
  }

  private async checkTriggers(element: HTMLElement): Promise<void> {
    if (this.isProcessing) return;

    try {
      this.isProcessing = true;
      const result = await chrome.storage.sync.get(["snippets"]);
      const snippets = result.snippets || [];

      console.log("[LoadFast] Checking triggers on platform:", this.platform);

      for (const snippet of snippets) {
        if (this.triggerBuffer.endsWith(snippet.trigger)) {
          console.log("[LoadFast] Trigger matched:", snippet.trigger);

          try {
            let deletionSuccess = false;

            // WhatsApp requires special handling
            if (this.platform === "whatsapp") {
              // For WhatsApp, we need more aggressive deletion
              deletionSuccess = await this.safeDelete(element, snippet.trigger);
            } else {
              // For Facebook/Messenger, use backspace simulation
              // First, simulate backspace events to delete the trigger
              for (let i = 0; i < snippet.trigger.length; i++) {
                const backspaceEvent = new KeyboardEvent("keydown", {
                  key: "Backspace",
                  code: "Backspace",
                  keyCode: 8,
                  which: 8,
                  bubbles: true,
                  cancelable: true,
                });
                element.dispatchEvent(backspaceEvent);
                // Small delay between backspaces
                await new Promise((resolve) => setTimeout(resolve, 5));
              }
              deletionSuccess = true;
            }

            // Wait a bit after deletion
            await new Promise((resolve) => setTimeout(resolve, 20));

            if (!deletionSuccess) {
              console.log("[LoadFast] Deletion failed, skipping insertion");
              continue;
            }

            // Check if content looks like HTML
            const hasHTMLTags = /<[a-z][\s\S]*>/i.test(snippet.content);

            // Use insertText with appropriate format
            const insertResult = await this.insertText(
              element,
              snippet.content,
              {
                format: hasHTMLTags ? "html" : "plainText",
              }
            );

            if (!insertResult.success) {
              throw new Error(
                "Failed to insert text: " + insertResult.error?.message
              );
            }

            console.log("[LoadFast] Text insertion completed");
            this.triggerBuffer = ""; // Clear buffer after successful insertion
            return;
          } catch (error) {
            console.error("[LoadFast] Error during text manipulation:", error);
            // Don't clear buffer if we failed
            continue;
          }
        }
      }
    } catch (error) {
      console.error("[LoadFast] Error in checkTriggers:", error);
    } finally {
      this.isProcessing = false;
    }
  }

  private isRecentlyDeleted(): boolean {
    if (!this.lastDeletion) return false;
    return Date.now() - this.lastDeletion < this.deletionTimeout;
  }

  private async safeDelete(
    element: HTMLElement,
    triggerWord: string
  ): Promise<boolean> {
    if (this.isRecentlyDeleted()) return false;

    console.log(
      "[LoadFast] Safe delete called for platform:",
      this.platform,
      "trigger:",
      triggerWord
    );

    // Special WhatsApp handling
    if (this.platform === "whatsapp") {
      try {
        // Get current content
        const content = element.textContent || "";

        // Check if the trigger is actually at the end
        if (!content.endsWith(triggerWord)) {
          console.log("[LoadFast] WhatsApp: Trigger not at end of content");
          return false;
        }

        // New content without the trigger
        const newContent = content.substring(
          0,
          content.length - triggerWord.length
        );
        console.log(
          "[LoadFast] WhatsApp: Content before:",
          content,
          "After:",
          newContent
        );

        // Clear and set new content directly
        element.innerHTML = "";
        const textNode = document.createTextNode(newContent);
        element.appendChild(textNode);

        // Dispatch events to ensure WhatsApp picks up the change
        element.dispatchEvent(new InputEvent("input", { bubbles: true }));
        element.dispatchEvent(new Event("change", { bubbles: true }));

        // Set cursor to end
        const selection = window.getSelection();
        if (selection) {
          const range = document.createRange();
          range.selectNodeContents(element);
          range.collapse(false); // to end
          selection.removeAllRanges();
          selection.addRange(range);
        }

        this.lastDeletion = Date.now();
        return true;
      } catch (error) {
        console.error("[LoadFast] WhatsApp deletion failed:", error);
        return false;
      }
    }

    // Standard handling for other platforms
    const selection = window.getSelection();
    if (!selection || !selection.rangeCount) return false;

    const range = selection.getRangeAt(0);
    const content = element.textContent || "";
    const cursorPosition = range.startOffset;

    // Verify trigger word exists before deletion
    const textBeforeCursor = content.substring(0, cursorPosition);
    if (!textBeforeCursor.endsWith(triggerWord)) return false;

    try {
      // Create deletion range
      const deleteRange = document.createRange();
      deleteRange.setStart(
        range.startContainer,
        cursorPosition - triggerWord.length
      );
      deleteRange.setEnd(range.startContainer, cursorPosition);

      // Store original content for recovery
      const originalContent = element.textContent;

      // Perform deletion
      deleteRange.deleteContents();

      // Small delay to let Facebook's editor update
      await new Promise((resolve) => setTimeout(resolve, 10));

      // Verify deletion was successful
      const newContent = element.textContent;
      if (
        newContent &&
        originalContent &&
        newContent.length !== originalContent.length - triggerWord.length
      ) {
        // Deletion verification failed
        element.textContent = originalContent;
        return false;
      }

      this.lastDeletion = Date.now();
      return true;
    } catch (error) {
      console.error("[LoadFast] Deletion failed:", error);
      return false;
    }
  }

  private dispatchLexicalEvents(
    element: HTMLElement,
    text: string,
    delay: number
  ): Promise<void> {
    return new Promise(async (resolve) => {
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
          cancelable: true,
        }),
        new Event("change", { bubbles: true }),
        new CustomEvent("lexical-update", {
          bubbles: true,
          detail: { type: "insertText", text, source: "user" },
        }),
      ];

      for (const event of events) {
        element.dispatchEvent(event);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
      resolve();
    });
  }

  public async insertText(
    element: HTMLElement,
    text: string,
    options?: { format?: string }
  ): Promise<InsertionResult> {
    try {
      if (!element || !element.isContentEditable) {
        throw new Error("Invalid editor element");
      }

      // Focus the editor first
      element.focus();

      console.log(
        "[LoadFast] Inserting text on platform:",
        this.platform,
        "format:",
        options?.format
      );

      // WhatsApp-specific handling
      if (this.platform === "whatsapp") {
        try {
          // Try first with execCommand
          const beforeContent = element.textContent || "";

          document.execCommand("insertText", false, text);

          // Verify text was inserted
          const afterContent = element.textContent || "";
          const expectedContent = beforeContent + text;

          if (afterContent === expectedContent) {
            console.log(
              "[LoadFast] WhatsApp insertion succeeded with execCommand"
            );
            return { success: true, method: "execCommand" };
          }

          console.log(
            "[LoadFast] WhatsApp execCommand failed, trying direct insertion"
          );

          // Try direct content manipulation
          element.innerHTML = "";
          const textNode = document.createTextNode(expectedContent);
          element.appendChild(textNode);

          // Dispatch events
          element.dispatchEvent(new InputEvent("input", { bubbles: true }));
          element.dispatchEvent(new Event("change", { bubbles: true }));

          // Set cursor to end
          const selection = window.getSelection();
          if (selection) {
            const range = document.createRange();
            range.selectNodeContents(element);
            range.collapse(false); // to end
            selection.removeAllRanges();
            selection.addRange(range);
          }

          console.log("[LoadFast] WhatsApp direct insertion completed");
          return { success: true, method: "direct" };
        } catch (error) {
          console.error("[LoadFast] WhatsApp insertion failed:", error);
          throw error;
        }
      }

      if (options?.format === "html") {
        // Convert HTML to plain text with line breaks
        const tempDiv = document.createElement("div");
        tempDiv.innerHTML = text;

        // Process the content with proper line breaks
        const processContent = (node: Node): string => {
          if (node.nodeType === Node.TEXT_NODE) {
            return node.textContent || "";
          }

          if (node.nodeType === Node.ELEMENT_NODE) {
            const el = node as HTMLElement;
            const tag = el.tagName.toLowerCase();

            // Handle different tags
            if (tag === "p") {
              const content = Array.from(el.childNodes)
                .map((child) => processContent(child))
                .join("");
              return "\n" + content + "\n";
            } else if (tag === "br") {
              return "\n";
            } else if (tag === "div") {
              const content = Array.from(el.childNodes)
                .map((child) => processContent(child))
                .join("");
              return content + "\n";
            }

            // For other tags, just get their text content
            return Array.from(el.childNodes)
              .map((child) => processContent(child))
              .join("");
          }

          return "";
        };

        // Process the content
        let processedText = Array.from(tempDiv.childNodes)
          .map((node) => processContent(node))
          .join("")
          .replace(/\n\n+/g, "\n\n") // Replace multiple newlines with double newline
          .trim();

        // Insert the processed text using keyboard events
        for (const char of processedText) {
          if (char === "\n") {
            // Simulate Enter key press for line breaks
            const enterEvent = new KeyboardEvent("keydown", {
              key: "Enter",
              code: "Enter",
              keyCode: 13,
              which: 13,
              bubbles: true,
              cancelable: true,
            });
            element.dispatchEvent(enterEvent);
            await new Promise((resolve) => setTimeout(resolve, 10));
          } else {
            // Insert regular characters
            const inputEvent = new InputEvent("beforeinput", {
              inputType: "insertText",
              data: char,
              bubbles: true,
              cancelable: true,
            });
            element.dispatchEvent(inputEvent);
            document.execCommand("insertText", false, char);
            await new Promise((resolve) => setTimeout(resolve, 5));
          }
        }
      } else {
        // Plain text insertion
        document.execCommand("insertText", false, text);
      }

      // Dispatch a final update event
      element.dispatchEvent(new Event("input", { bubbles: true }));

      return {
        success: true,
        method: options?.format === "html" ? "html" : "contenteditable",
      };
    } catch (error) {
      console.error("[LoadFast] Error inserting text:", error);
      return {
        success: false,
        method: "contenteditable",
        error: error instanceof Error ? error : new Error("Unknown error"),
      };
    }
  }
}
