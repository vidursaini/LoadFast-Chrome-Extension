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
  private lastDeletion: number | null = null;
  private readonly deletionTimeout = 100; // ms
  private platform:
    | "facebook"
    | "messenger"
    | "instagram"
    | "threads"
    | "unknown" = "unknown";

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
      'div[contenteditable="true"][data-lexical-editor="true"]',
      'div[role="textbox"].focused',
      // Instagram-specific selectors
      'div[aria-label="Write a caption..."]',
      'div[aria-label="Add a comment…"]',
      'div[aria-label="Reply to comment"]',
      'div[contenteditable="true"].x5yr21d',
      'div[contenteditable="true"][role="textbox"][spellcheck="true"]',
      // Threads-specific selectors
      'div[aria-label="Write a reply"]',
      'div[aria-label="Start a thread..."]',
      'div[data-lexical-editor="true"][spellcheck="true"]',
    ],
    PARAGRAPH: ["p.xdj266r", "p.xat24cr", "p.x5yr21d"], // Paragraph selectors for Facebook/Instagram/Threads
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
        !hostname.includes("instagram.com") &&
        !hostname.includes("threads.net")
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
      } else if (hostname.includes("instagram.com")) {
        this.platform = "instagram";
      } else if (hostname.includes("threads.net")) {
        this.platform = "threads";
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
        hostname: window.location.hostname,
      });
    }
    return isMatch;
  }

  private async checkTriggers(element: HTMLElement): Promise<void> {
    if (this.isProcessing) return;

    try {
      this.isProcessing = true;
      console.log(
        "[LoadFast] Checking triggers with buffer:",
        this.triggerBuffer
      );

      const snippets = await this.getSnippets();
      console.log("[LoadFast] Retrieved snippets:", snippets);

      for (const snippet of snippets) {
        if (this.triggerBuffer.endsWith(snippet.trigger)) {
          console.log("[LoadFast] Trigger matched:", snippet.trigger);

          // Clear buffer before processing to prevent duplicates
          this.triggerBuffer = "";

          try {
            let deletionSuccess = false;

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

            // Wait a bit after deletion
            await new Promise((resolve) => setTimeout(resolve, 20));

            if (!deletionSuccess) {
              console.log("[LoadFast] Deletion failed, skipping insertion");
              continue;
            }

            // Ensure cursor is at the current position
            this.ensureCursorAtCurrentPosition(element);

            // Check if content looks like HTML
            const hasHTMLTags = /<[a-z][\s\S]*>/i.test(snippet.content);

            // First check if there's a cursor marker
            const hasCursorMarker = snippet.content.includes("{cursor}");

            // Process content for cursor marker without any HTML conversion yet
            const { processedText, cursorPosition } =
              this.processCursorInContent(element, snippet.content, {
                format: hasHTMLTags ? "html" : "plainText",
              });

            // For HTML content, convert to properly formatted plain text with \r\n line breaks
            let contentToInsert = processedText;
            let cursorPosInFinalText = cursorPosition;

            if (hasHTMLTags) {
              // If we have a cursor marker and HTML, we need special handling
              if (hasCursorMarker) {
                // Create a version with the cursor marker still in it for position tracking
                const originalWithMarker = snippet.content;

                // Use Lexical-specific conversion for marker position calculation
                const lexicalTextWithMarker =
                  this.convertHtmlToLexicalText(originalWithMarker);
                const markerPosInLexical =
                  lexicalTextWithMarker.indexOf("{cursor}");

                // Now get the real content without marker for insertion (use standard conversion)
                contentToInsert = this.convertHtmlToPlainText(processedText);

                if (markerPosInLexical !== -1) {
                  // We found the marker in the Lexical text - use this position
                  cursorPosInFinalText = markerPosInLexical;
                  console.log(
                    "[LoadFast] Found cursor marker in Lexical-specific text at position:",
                    markerPosInLexical
                  );
                }
              } else {
                contentToInsert = this.convertHtmlToPlainText(processedText);
              }

              console.log(
                "[LoadFast] Converted HTML to plain text:",
                contentToInsert,
                "Cursor position:",
                cursorPosInFinalText
              );
            }

            // Check if this is multi-line content
            const isMultiLine =
              contentToInsert.includes("\r\n") ||
              contentToInsert.includes("\n");
            console.log("[LoadFast] Content has multiple lines:", isMultiLine);

            // Focus on element
            element.focus();

            // Try clipboard insertion for better handling of rich text
            try {
              // Store original clipboard content to restore later
              const originalClipboard = await navigator.clipboard
                .readText()
                .catch(() => "");

              // Set clipboard to our content
              await navigator.clipboard.writeText(contentToInsert);

              // Ensure we're still focused
              element.focus();
              this.ensureCursorAtCurrentPosition(element);

              // Use paste command
              document.execCommand("paste");

              // Give time to process the paste operation
              await new Promise((resolve) => setTimeout(resolve, 50));

              // Restore original clipboard
              await navigator.clipboard.writeText(originalClipboard);

              console.log("[LoadFast] Inserted content with paste command");
            } catch (clipboardError) {
              console.error(
                "[LoadFast] Clipboard insertion failed:",
                clipboardError
              );

              // Fallback to insertText with proper handling of line breaks
              if (isMultiLine) {
                // For multi-line content, insert line by line with proper line breaks
                const lines = contentToInsert.split(/\r?\n/);
                for (let i = 0; i < lines.length; i++) {
                  document.execCommand("insertText", false, lines[i]);
                  if (i < lines.length - 1) {
                    // Create new line between lines but not after the last line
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
                  }
                }
              } else {
                // For single-line content, use standard insertion
                document.execCommand("insertText", false, contentToInsert);
              }
            }

            // Position cursor at marker if needed
            if (hasCursorMarker) {
              // Wait for the content to be fully processed
              await new Promise((resolve) => setTimeout(resolve, 50));

              // Use the calculated cursor position in the final inserted text
              this.positionCursorAfterInsertion(
                element,
                cursorPosInFinalText,
                true
              );

              // Add extra confirmation for cursor positioning with improved adaptive positioning
              setTimeout(() => {
                this.confirmCursorPosition(element, cursorPosInFinalText);
              }, 100);

              console.log(
                "[LoadFast] Positioned cursor at marker location",
                cursorPosInFinalText
              );
            }
            // Otherwise handle standard cursor positioning for multi-line content
            else if (isMultiLine) {
              // Give time for DOM to update with new paragraphs
              await new Promise((resolve) => setTimeout(resolve, 100));

              // Find all paragraphs after insertion
              const allParagraphs = element.querySelectorAll(
                LexicalHandler.SELECTORS.PARAGRAPH.join(", ") + ", p"
              );

              if (allParagraphs && allParagraphs.length > 0) {
                // Focus on the last paragraph
                console.log(
                  "[LoadFast] Focusing on last paragraph of",
                  allParagraphs.length
                );
                const lastParagraph = allParagraphs[
                  allParagraphs.length - 1
                ] as HTMLElement;
                lastParagraph.focus();

                // Create selection at the end of the last paragraph
                const selection = window.getSelection();
                if (selection) {
                  selection.removeAllRanges();
                  const range = document.createRange();

                  if (
                    lastParagraph.firstChild &&
                    lastParagraph.firstChild.nodeType === Node.TEXT_NODE
                  ) {
                    const textNode = lastParagraph.firstChild;
                    range.setStart(textNode, textNode.textContent?.length || 0);
                    range.setEnd(textNode, textNode.textContent?.length || 0);
                  } else {
                    range.selectNodeContents(lastParagraph);
                    range.collapse(false);
                  }

                  selection.addRange(range);
                }

                // Additional focus events to ensure platform registers our selection
                lastParagraph.click();
                lastParagraph.focus();
                document.execCommand("insertText", false, "");
              } else {
                // Fall back to regular cursor positioning
                this.setCursorToEnd(element);
              }
            } else {
              // For single-line content, use standard cursor positioning
              this.setCursorToEnd(element);
            }

            // Dispatch a final input event
            element.dispatchEvent(new Event("input", { bubbles: true }));

            console.log("[LoadFast] Text insertion completed successfully");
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

  /**
   * Ensure cursor is at the current position rather than the beginning of the content
   */
  private ensureCursorAtCurrentPosition(element: HTMLElement): void {
    const selection = window.getSelection();
    if (!selection) return;

    try {
      // If there's no selection range, move cursor to the end
      if (selection.rangeCount === 0) {
        this.setCursorToEnd(element);
        return;
      }

      // If selection exists but is not in this element, move cursor to the end
      const range = selection.getRangeAt(0);
      let isInElement = false;

      // Check if the selection is within the element or its children
      if (element.contains(range.startContainer)) {
        isInElement = true;
      }

      if (!isInElement) {
        this.setCursorToEnd(element);
      }

      // Force the editor to update its internal cursor state
      const savedRange = range.cloneRange();
      selection.removeAllRanges();
      selection.addRange(savedRange);
    } catch (error) {
      console.error("[LoadFast] Error ensuring cursor position:", error);
      // Fallback to setting cursor at the end
      this.setCursorToEnd(element);
    }
  }

  private setCursorToEnd(element: HTMLElement): void {
    const selection = window.getSelection();
    if (!selection) return;

    try {
      // First clear any existing selection
      selection.removeAllRanges();

      // Create a new range
      const range = document.createRange();

      // For Lexical's multi-paragraph structure, we need special handling
      // First check if there are paragraphs (which happens with rich text)
      const paragraphs = element.querySelectorAll(
        LexicalHandler.SELECTORS.PARAGRAPH.join(", ") + ", p"
      );

      if (paragraphs && paragraphs.length > 0) {
        // Get the last paragraph - this is where we want the cursor
        const lastParagraph = paragraphs[paragraphs.length - 1] as HTMLElement;
        console.log(
          "[LoadFast] Positioning cursor at last paragraph:",
          lastParagraph.textContent
        );

        if (
          lastParagraph.firstChild &&
          lastParagraph.firstChild.nodeType === Node.TEXT_NODE
        ) {
          // Set cursor at the end of this text node
          const textNode = lastParagraph.firstChild;
          range.setStart(textNode, textNode.textContent?.length || 0);
          range.setEnd(textNode, textNode.textContent?.length || 0);
        } else if (lastParagraph.childNodes.length > 0) {
          // If it has other node types, find the last text node
          const textNodes: Node[] = [];
          const findTextNodes = (node: Node) => {
            if (node.nodeType === Node.TEXT_NODE) {
              textNodes.push(node);
            } else if (node.nodeType === Node.ELEMENT_NODE) {
              for (let i = 0; i < node.childNodes.length; i++) {
                findTextNodes(node.childNodes[i]);
              }
            }
          };

          findTextNodes(lastParagraph);

          if (textNodes.length > 0) {
            const lastTextNode = textNodes[textNodes.length - 1];
            range.setStart(lastTextNode, lastTextNode.textContent?.length || 0);
            range.setEnd(lastTextNode, lastTextNode.textContent?.length || 0);
          } else {
            // Fallback - select the end of the paragraph
            range.selectNodeContents(lastParagraph);
            range.collapse(false);
          }
        } else {
          // Empty paragraph - just select it
          range.selectNodeContents(lastParagraph);
          range.collapse(false);
        }
      } else {
        // No paragraphs found, fall back to finding text nodes
        const textNodes: Node[] = [];
        const findTextNodes = (node: Node) => {
          if (
            node.nodeType === Node.TEXT_NODE &&
            node.textContent &&
            node.textContent.trim() !== ""
          ) {
            textNodes.push(node);
          } else if (node.nodeType === Node.ELEMENT_NODE) {
            for (let i = 0; i < node.childNodes.length; i++) {
              findTextNodes(node.childNodes[i]);
            }
          }
        };
        findTextNodes(element);

        if (textNodes.length > 0) {
          // Use the last text node
          const lastTextNode = textNodes[textNodes.length - 1];
          range.setStart(lastTextNode, lastTextNode.textContent?.length || 0);
          range.setEnd(lastTextNode, lastTextNode.textContent?.length || 0);
        } else {
          // Last resort - just select the end of the element
          range.selectNodeContents(element);
          range.collapse(false);
        }
      }

      // Apply the selection
      selection.addRange(range);

      // Force editor to update the cursor
      element.focus();

      // Extra step: make sure the editor registers our cursor position
      // by making a minimal "null" edit that doesn't change content
      setTimeout(() => {
        try {
          const savedSelection = this.saveSelection();
          document.execCommand("insertText", false, "");
          if (savedSelection) this.restoreSelection(savedSelection);
        } catch (err) {
          console.error("[LoadFast] Error in cursor stabilization:", err);
        }
      }, 10);
    } catch (error) {
      console.error("[LoadFast] Error setting cursor position:", error);
    }
  }

  // Helper functions for saving and restoring selection
  private saveSelection() {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return null;
    return selection.getRangeAt(0).cloneRange();
  }

  private restoreSelection(range: Range) {
    const selection = window.getSelection();
    if (!selection) return;
    selection.removeAllRanges();
    selection.addRange(range);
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
        const el = node as HTMLElement;
        const tag = el.tagName.toLowerCase();

        // Handle different tags
        if (tag === "p") {
          const content = Array.from(el.childNodes)
            .map((child) => processContent(child))
            .join("");
          // Use carriage return + line feed for Meta platforms
          return content + "\r\n";
        } else if (tag === "div") {
          const content = Array.from(el.childNodes)
            .map((child) => processContent(child))
            .join("");
          return content + "\r\n";
        } else if (tag === "br") {
          return "\r\n";
        } else if (tag === "li") {
          return (
            "• " +
            Array.from(el.childNodes)
              .map((child) => processContent(child))
              .join("") +
            "\r\n"
          );
        } else if (tag === "b" || tag === "strong") {
          return Array.from(el.childNodes)
            .map((child) => processContent(child))
            .join("");
        } else if (tag === "i" || tag === "em") {
          return Array.from(el.childNodes)
            .map((child) => processContent(child))
            .join("");
        }

        // For other tags, just get their text content
        return Array.from(el.childNodes)
          .map((child) => processContent(child))
          .join("");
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

    // Standard handling for Facebook/Messenger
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

      // First check if there's a cursor marker
      const hasCursorMarker = text.includes("{cursor}");

      // Process content for cursor marker without any HTML conversion yet
      const { processedText, cursorPosition } = this.processCursorInContent(
        element,
        text,
        {
          format:
            options?.format === "html" || /<[a-z][\s\S]*>/i.test(text)
              ? "html"
              : "plainText",
        }
      );

      const isHtmlContent =
        options?.format === "html" || /<[a-z][\s\S]*>/i.test(processedText);
      let cursorPosInFinalText = cursorPosition;

      // Get the final text and adjust cursor position if needed
      let finalTextContent = processedText;

      if (isHtmlContent && hasCursorMarker) {
        // Create a version with the cursor marker still in it for position tracking
        const originalWithMarker = text;

        // Use Lexical-specific conversion for cursor position calculation
        const lexicalTextWithMarker =
          this.convertHtmlToLexicalText(originalWithMarker);
        const markerPosInLexical = lexicalTextWithMarker.indexOf("{cursor}");

        // Convert our actual content without marker using standard conversion
        const plainTextContent = this.convertHtmlToPlainText(processedText);
        finalTextContent = plainTextContent;

        if (markerPosInLexical !== -1) {
          // We found the marker in the Lexical text - use this position
          cursorPosInFinalText = markerPosInLexical;
          console.log(
            "[LoadFast] Found cursor marker in Lexical-specific text at position:",
            markerPosInLexical,
            "Original position:",
            cursorPosition
          );
        }
      }

      // Check if this is multi-line content
      const isMultiLine =
        finalTextContent.includes("\r\n") || finalTextContent.includes("\n");
      console.log("[LoadFast] Content has multiple lines:", isMultiLine);

      // Ensure cursor is at the correct position
      this.ensureCursorAtCurrentPosition(element);

      if (
        options?.format === "html" ||
        /<[a-z][\s\S]*>/i.test(finalTextContent)
      ) {
        // Try clipboard insertion first for better handling
        try {
          // Store original clipboard content
          const originalClipboard = await navigator.clipboard
            .readText()
            .catch(() => "");

          // Set clipboard to our processed text
          await navigator.clipboard.writeText(finalTextContent);

          // Ensure cursor position and focus
          element.focus();
          this.ensureCursorAtCurrentPosition(element);

          // Use paste command
          document.execCommand("paste");

          // Give time to process paste
          await new Promise((resolve) => setTimeout(resolve, 50));

          // Restore original clipboard
          await navigator.clipboard.writeText(originalClipboard);

          console.log("[LoadFast] Inserted HTML content via clipboard");
        } catch (clipboardError) {
          console.error(
            "[LoadFast] Clipboard insertion failed:",
            clipboardError
          );

          // Fallback to line-by-line insertion with proper line breaks
          const lines = finalTextContent.split(/\r?\n/);
          for (let i = 0; i < lines.length; i++) {
            document.execCommand("insertText", false, lines[i]);
            if (i < lines.length - 1) {
              // Create new line between lines but not after the last line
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
            }
          }
        }

        // Position cursor at marker if needed
        if (hasCursorMarker) {
          // Wait for the content to be fully processed
          await new Promise((resolve) => setTimeout(resolve, 50));

          // Use the calculated cursor position in the final inserted text
          this.positionCursorAfterInsertion(
            element,
            cursorPosInFinalText,
            true
          );

          // Add extra confirmation for cursor positioning with improved adaptive positioning
          setTimeout(() => {
            this.confirmCursorPosition(element, cursorPosInFinalText);
          }, 100);

          console.log(
            "[LoadFast] Positioned cursor at marker location",
            cursorPosInFinalText
          );
        }
        // Handle cursor positioning after multi-line insertion if no marker
        else if (isMultiLine) {
          // Wait for DOM to update
          await new Promise((resolve) => setTimeout(resolve, 100));

          // Set cursor to end of content
          this.setCursorToEnd(element);
        }
      } else {
        // Plain text insertion
        if (isMultiLine) {
          // For multi-line plain text, split by line breaks
          const lines = finalTextContent.split(/\r?\n/);
          for (let i = 0; i < lines.length; i++) {
            document.execCommand("insertText", false, lines[i]);
            if (i < lines.length - 1) {
              // Insert line break between lines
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
            }
          }

          // Position cursor at marker position if needed
          if (hasCursorMarker) {
            await new Promise((resolve) => setTimeout(resolve, 50));
            this.positionCursorAfterInsertion(
              element,
              cursorPosInFinalText,
              true
            );
            console.log(
              "[LoadFast] Positioned cursor at marker location after multi-line insertion"
            );
          } else {
            // Set cursor to end after insertion
            await new Promise((resolve) => setTimeout(resolve, 50));
            this.setCursorToEnd(element);
          }
        } else {
          // Standard single-line insertion
          document.execCommand("insertText", false, finalTextContent);

          // Position cursor at marker position if needed
          if (hasCursorMarker) {
            await new Promise((resolve) => setTimeout(resolve, 30));
            this.positionCursorAfterInsertion(
              element,
              cursorPosInFinalText,
              true
            );
            console.log(
              "[LoadFast] Positioned cursor at marker location after single-line insertion"
            );
          }
        }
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

  // Add this new method after convertHtmlToPlainText method
  /**
   * Converts HTML to plain text specifically matching how Lexical renders content.
   * This is critical for accurate cursor positioning.
   *
   * @param html HTML content to convert
   * @returns Plain text as it would appear in Lexical editor
   */
  private convertHtmlToLexicalText(html: string): string {
    // Create a temporary div to parse the HTML
    const tempDiv = document.createElement("div");
    tempDiv.innerHTML = html;

    // Get the text content while preserving spaces but removing newlines
    let text = tempDiv.textContent || "";

    // Replace all newlines with empty strings - Lexical removes them completely
    text = text.replace(/\r?\n/g, "");

    // Preserve spaces but ensure they match Lexical's rendering
    // Look for patterns that might indicate paragraph boundaries and ensure proper spacing
    text = text.replace(/\s{3,}/g, "  "); // Max two spaces for any sequence of multiple spaces

    // Log the conversion for debugging
    console.log("[LoadFast] Lexical text conversion:", {
      original: html,
      converted: text,
      convertedLength: text.length,
    });

    return text;
  }

  // Update the confirmCursorPosition method with improved text node analysis
  private confirmCursorPosition(element: HTMLElement, targetPos: number): void {
    try {
      const selection = window.getSelection();
      if (!selection || selection.rangeCount === 0) return;

      // Get current position
      const range = selection.getRangeAt(0);
      const currentContent = element.textContent || "";

      console.log("[LoadFast] Confirming cursor position:", {
        targetPos,
        currentTextContent: currentContent,
        contentLength: currentContent.length,
      });

      // If targetPos is out of bounds, clamp it to valid range
      let adjustedTargetPos = targetPos;
      if (adjustedTargetPos > currentContent.length) {
        console.log(
          "[LoadFast] Cursor position out of bounds, clamping to end"
        );
        adjustedTargetPos = currentContent.length;
      }

      // Try to collect text nodes and find absolute position
      const textNodes: Node[] = [];

      // Find all text nodes
      const walker = document.createTreeWalker(
        element,
        NodeFilter.SHOW_TEXT,
        null
      );

      let node: Node | null;
      while ((node = walker.nextNode())) {
        textNodes.push(node);
      }

      // If we have text nodes and a valid position
      if (
        textNodes.length > 0 &&
        adjustedTargetPos >= 0 &&
        adjustedTargetPos <= currentContent.length
      ) {
        // Find the specific text node containing our position
        let currentLength = 0;
        let targetNode: Node | null = null;
        let targetOffset = 0;

        for (const textNode of textNodes) {
          const nodeLength = textNode.textContent?.length || 0;

          if (
            currentLength <= adjustedTargetPos &&
            adjustedTargetPos <= currentLength + nodeLength
          ) {
            targetNode = textNode;
            targetOffset = adjustedTargetPos - currentLength;
            break;
          }

          currentLength += nodeLength;
        }

        // If we found the proper node, set selection there
        if (targetNode) {
          const newRange = document.createRange();
          newRange.setStart(targetNode, targetOffset);
          newRange.setEnd(targetNode, targetOffset);

          selection.removeAllRanges();
          selection.addRange(newRange);
          element.focus();

          // Force update of visible position with more aggressive keyboard events
          setTimeout(() => {
            try {
              // Click at cursor position to ensure it's activated
              element.dispatchEvent(
                new MouseEvent("mouseup", { bubbles: true })
              );

              // Touch the selection to ensure visibility
              element.dispatchEvent(
                new KeyboardEvent("keydown", {
                  bubbles: true,
                  cancelable: true,
                  key: "ArrowRight",
                  keyCode: 39,
                  which: 39,
                })
              );

              setTimeout(() => {
                element.dispatchEvent(
                  new KeyboardEvent("keydown", {
                    bubbles: true,
                    cancelable: true,
                    key: "ArrowLeft",
                    keyCode: 37,
                    which: 37,
                  })
                );
              }, 5);
            } catch (err) {
              console.error(
                "[LoadFast] Error during cursor visibility adjustment:",
                err
              );
            }
          }, 5);

          console.log(
            "[LoadFast] Cursor position confirmed and adjusted to",
            targetOffset,
            "in node",
            targetNode.textContent
          );
        }
      }
    } catch (error) {
      console.error("[LoadFast] Error confirming cursor position:", error);
    }
  }
}
