import { BaseHandler } from "./baseHandler";
import { EditorCapabilities } from "../detection/capabilities";
import { getSiteConfig } from "../../config/siteConfig";
import { SiteConfig } from "../../config/siteConfig";
import { InsertionResult } from "../formatting/types/FormattingTypes";

export class WhatsAppHandler extends BaseHandler {
  protected config: SiteConfig;
  protected selectors: string[];
  private static instance: WhatsAppHandler | null = null;
  private _isInitialized: boolean = false;
  private triggerBuffer: string = "";
  private isProcessing: boolean = false;
  private handleKeyDown: ((event: KeyboardEvent) => void) | null = null;
  private handleInput: ((event: Event) => void) | null = null;
  private lastActionTime: number = 0;
  private readonly debounceTime = 200; // ms

  // Selectors based on new DOM structure inspection
  public static readonly SELECTORS = {
    EDITOR: [
      // Main contenteditable element
      'div[role="textbox"][data-lexical-editor="true"]',
      // Fallbacks
      "div.x1hx0egp.x6ikm8r.x1odjw0f.x1k6rcq7.x6prxxf",
      'div[contenteditable="true"][aria-label="Type a message"]',
      "div.selectable-text.copyable-text",
    ],
    PARAGRAPH: ["p.selectable-text.copyable-text"],
    CONTAINER: ["div.lexical-rich-text-input", "div.copyable-area"],
  };

  private constructor() {
    const whatsAppCapabilities: EditorCapabilities = {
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

    super(whatsAppCapabilities);
    this.config = getSiteConfig(window.location.hostname);
    this.selectors = WhatsAppHandler.SELECTORS.EDITOR;
  }

  public static getInstance(): WhatsAppHandler {
    if (!WhatsAppHandler.instance) {
      WhatsAppHandler.instance = new WhatsAppHandler();
    }
    return WhatsAppHandler.instance;
  }

  public initialize(): boolean {
    if (this._isInitialized) {
      console.log("[LoadFast] WhatsAppHandler already initialized");
      return true;
    }

    try {
      const hostname = window.location.hostname.toLowerCase();
      if (!hostname.includes("web.whatsapp.com")) {
        console.log("[LoadFast] Not on WhatsApp Web, skipping WhatsAppHandler");
        return false;
      }

      console.log("[LoadFast] Initializing WhatsAppHandler");

      // Setup keyboard listener first
      this.setupKeyboardListener();

      // Initial check first
      const editors = document.querySelectorAll(this.selectors.join(", "));
      if (editors.length > 0) {
        console.log("[LoadFast] Found WhatsApp editors:", editors.length);
        this._isInitialized = true;
        return true;
      }

      // Only set up observer if no editors found initially
      const observer = new MutationObserver((mutations, obs) => {
        const editors = document.querySelectorAll(this.selectors.join(", "));
        if (editors.length > 0) {
          console.log("[LoadFast] Found WhatsApp editors:", editors.length);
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
      console.error("[LoadFast] Error initializing WhatsAppHandler:", error);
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

    // Remove input event listener for WhatsApp
    if (this.handleInput) {
      document.removeEventListener("input", this.handleInput, true);
      this.handleInput = null;
    }

    this._isInitialized = false;
    this.triggerBuffer = "";
    this.isProcessing = false;
    this.lastActionTime = 0;

    console.log("[LoadFast] WhatsAppHandler cleaned up");
  }

  private setupKeyboardListener() {
    // Remove any existing listener first
    this.cleanup();

    this.handleKeyDown = async (event: KeyboardEvent) => {
      const activeElement = document.activeElement;

      // Only proceed if we're in a WhatsApp editor
      if (!this.isWhatsAppEditor(activeElement as HTMLElement)) return;

      console.log(
        "[LoadFast] WhatsApp keydown event:",
        event.key,
        "Current buffer:",
        this.triggerBuffer
      );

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

    // WhatsApp also needs input event handling for paste operations
    this.handleInput = (event: Event) => {
      const element = event.target as HTMLElement;
      if (this.isWhatsAppEditor(element)) {
        // Skip processing if we're in the middle of snippet insertion
        if (this.isProcessing) {
          return;
        }

        const lastValue = this.triggerBuffer;

        // Get text from the element - try different methods to get content
        let editorText = "";

        // First try to get paragraph text
        const paragraphs = element.querySelectorAll(
          WhatsAppHandler.SELECTORS.PARAGRAPH.join(", ")
        );
        if (paragraphs.length > 0) {
          for (const p of paragraphs) {
            editorText += p.textContent || "";
          }
        } else {
          // Use the element's own text
          editorText = element.textContent || "";
        }

        // Keep last 30 chars of content in buffer, trimming leading/trailing whitespace
        // but preserving internal spaces
        this.triggerBuffer = editorText.trim().slice(-30);

        // Only process if buffer changed and not empty
        if (this.triggerBuffer !== lastValue && this.triggerBuffer !== "") {
          console.log(
            "[LoadFast] Buffer updated from input:",
            this.triggerBuffer
          );
          console.log("[LoadFast] Input stream:", editorText);

          // Only check triggers if not debounced
          if (!this.isDebounced()) {
            this.checkTriggers(element);
          }
        }
      }
    };

    document.addEventListener("input", this.handleInput, true);

    console.log("[LoadFast] Set up WhatsApp keyboard listener");
  }

  private isWhatsAppEditor(element: HTMLElement | null): boolean {
    if (!element) return false;

    // Check direct match
    const isMatch = element.matches(this.selectors.join(","));

    if (isMatch) {
      console.log("[LoadFast] Found WhatsApp editor (direct match):", {
        element: element.tagName,
        class: element.className,
        role: element.getAttribute("role"),
      });
      return true;
    }

    // Also check for the paragraph element inside editor
    const isParagraph = element.matches(
      WhatsAppHandler.SELECTORS.PARAGRAPH.join(",")
    );
    if (isParagraph) {
      console.log("[LoadFast] Found WhatsApp editor (paragraph):", {
        element: element.tagName,
        class: element.className,
      });
      return true;
    }

    // Check if element is inside editor container
    const container = element.closest(
      WhatsAppHandler.SELECTORS.CONTAINER.join(",")
    );
    if (container) {
      console.log("[LoadFast] Found WhatsApp editor (container):", {
        element: element.tagName,
        container: container.className,
      });
      return true;
    }

    return false;
  }

  /**
   * Find the actual editable element in WhatsApp's complex DOM structure
   */
  private findEditableElement(element: HTMLElement): HTMLElement | null {
    // If the element is already the editable div, return it
    if (element.matches(this.selectors.join(","))) {
      return element;
    }

    // If it's a paragraph, get its parent editor
    if (element.matches(WhatsAppHandler.SELECTORS.PARAGRAPH.join(","))) {
      const parent = element.closest(this.selectors.join(","));
      if (parent) return parent as HTMLElement;
    }

    // If we're in a container, find the editable inside it
    if (element.matches(WhatsAppHandler.SELECTORS.CONTAINER.join(","))) {
      const editable = element.querySelector(this.selectors.join(","));
      if (editable) return editable as HTMLElement;
    }

    // Try to find by looking upward for container, then down for editable
    const container = element.closest(
      WhatsAppHandler.SELECTORS.CONTAINER.join(",")
    );
    if (container) {
      const editable = container.querySelector(this.selectors.join(","));
      if (editable) return editable as HTMLElement;
    }

    // Last resort: search the entire document
    const editors = document.querySelectorAll(this.selectors.join(","));
    if (editors.length > 0) {
      return editors[0] as HTMLElement;
    }

    return null;
  }

  private isDebounced(): boolean {
    const now = Date.now();
    if (now - this.lastActionTime < this.debounceTime) {
      return true;
    }
    this.lastActionTime = now;
    return false;
  }

  private async checkTriggers(element: HTMLElement): Promise<void> {
    if (this.isProcessing) return;

    try {
      this.isProcessing = true;
      const result = await chrome.storage.sync.get(["snippets"]);
      const snippets = result.snippets || [];

      console.log("[LoadFast] Checking triggers on WhatsApp");

      for (const snippet of snippets) {
        if (this.triggerBuffer.endsWith(snippet.trigger)) {
          console.log("[LoadFast] Trigger matched:", snippet.trigger);

          // Clear the buffer BEFORE insertion to prevent duplicate processing
          // This is a critical fix for the issue with consecutive insertions
          this.triggerBuffer = "";

          // Find the actual editable element
          const editableElement = this.findEditableElement(element);
          if (!editableElement) {
            console.error("[LoadFast] Could not find editable element");
            this.isProcessing = false;
            return;
          }

          try {
            // Delete trigger using LexicalHandler's approach first
            console.log(
              "[LoadFast] Deleting trigger using backspace simulation"
            );
            for (let i = 0; i < snippet.trigger.length; i++) {
              const backspaceEvent = new KeyboardEvent("keydown", {
                key: "Backspace",
                code: "Backspace",
                keyCode: 8,
                which: 8,
                bubbles: true,
                cancelable: true,
              });
              editableElement.dispatchEvent(backspaceEvent);

              // Also use execCommand for more reliable deletion
              document.execCommand("delete", false);

              // Small delay between backspaces
              await new Promise((resolve) => setTimeout(resolve, 5));
            }

            // Wait a bit after deletion
            await new Promise((resolve) => setTimeout(resolve, 30));

            // 1. Prepare the content - handle HTML
            let contentToInsert = snippet.content;
            if (/<[a-z][\s\S]*>/i.test(contentToInsert)) {
              contentToInsert = this.convertHtmlToPlainText(contentToInsert);
              console.log(
                "[LoadFast] Converted HTML to plain text:",
                contentToInsert
              );
            }

            // Check if this is multi-line content
            const isMultiLine =
              contentToInsert.includes("\r\n") ||
              contentToInsert.includes("\n");
            console.log("[LoadFast] Content has multiple lines:", isMultiLine);

            // Find the paragraph inside the editor
            const paragraph = editableElement.querySelector(
              "p.selectable-text"
            ) as HTMLElement;
            const targetElement = paragraph || editableElement;

            // Focus the element first
            editableElement.focus();
            targetElement.focus();

            // CRITICAL: Make sure cursor is at the proper position BEFORE inserting
            // This ensures text is inserted at the cursor position not at the beginning
            this.ensureCursorAtCurrentPosition(targetElement);

            // Give WhatsApp a moment to update the cursor position
            await new Promise((resolve) => setTimeout(resolve, 10));

            // Try a different approach for WhatsApp using execCommand("insertHTML")
            // This preserves line breaks better than insertText in some editors
            try {
              // Create temporary element with the content
              const tempEl = document.createElement("div");
              // Replace \r\n or \n with <br> tags for proper line breaks
              tempEl.innerHTML = contentToInsert.replace(/\r?\n/g, "<br>");

              // In WhatsApp, sometimes clipboard paste works better than direct insertion
              try {
                // Store original clipboard content to restore later
                const originalClipboard = await navigator.clipboard
                  .readText()
                  .catch(() => "");

                // Set clipboard to our formatted content
                await navigator.clipboard.writeText(contentToInsert);

                // Ensure we're still focused at the correct position
                targetElement.focus();
                this.ensureCursorAtCurrentPosition(targetElement);

                // Use paste command
                document.execCommand("paste");

                // Give WhatsApp time to process the paste operation
                await new Promise((resolve) => setTimeout(resolve, 50));

                // Restore original clipboard
                await navigator.clipboard.writeText(originalClipboard);

                console.log("[LoadFast] Inserted content with paste command");
              } catch (clipboardError) {
                console.error(
                  "[LoadFast] Clipboard insertion failed:",
                  clipboardError
                );

                // Fallback to insertHTML
                document.execCommand("insertHTML", false, tempEl.innerHTML);
                console.log("[LoadFast] Inserted content with insertHTML");
              }
            } catch (error) {
              console.error(
                "[LoadFast] Error with HTML insertion, falling back to insertText:",
                error
              );
              // Fallback to the original method
              document.execCommand("insertText", false, contentToInsert);
            }

            // Notify WhatsApp of the change
            targetElement.dispatchEvent(
              new InputEvent("input", { bubbles: true })
            );

            // For multi-line content, we need special handling for cursor positioning
            if (isMultiLine) {
              // Give WhatsApp time to update the DOM with the new paragraphs
              await new Promise((resolve) => setTimeout(resolve, 100));

              // Find all paragraphs after insertion
              const allParagraphs = editableElement.querySelectorAll(
                "p.selectable-text, p"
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

                // Additional focus events
                lastParagraph.click();
                lastParagraph.focus();
                document.execCommand("insertText", false, "");
              } else {
                // Fall back to regular cursor positioning
                this.setCursorToEnd(targetElement);
              }
            } else {
              // For single-line content, use standard cursor positioning
              this.setCursorToEnd(targetElement);
            }

            // Extra input event to ensure WhatsApp updates properly
            targetElement.dispatchEvent(
              new InputEvent("input", { bubbles: true })
            );

            console.log("[LoadFast] Text replacement completed successfully");
            return;
          } catch (error) {
            console.error("[LoadFast] Error during text replacement:", error);
          }
        }
      }
    } catch (error) {
      console.error("[LoadFast] Error in checkTriggers:", error);
    } finally {
      this.isProcessing = false;
    }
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

      // Force WhatsApp to update its internal cursor state
      const savedRange = range.cloneRange();
      selection.removeAllRanges();
      selection.addRange(savedRange);
    } catch (error) {
      console.error("[LoadFast] Error ensuring cursor position:", error);
      // Fallback to setting cursor at the end
      this.setCursorToEnd(element);
    }
  }

  /**
   * Insert snippet content using the original successful approach
   * Note: This method has been merged into checkTriggers for simplicity
   */
  private async insertSnippetContent(
    element: HTMLElement,
    snippet: any
  ): Promise<void> {
    // This method has been merged into checkTriggers
    throw new Error(
      "Method deprecated - using direct approach in checkTriggers instead"
    );
  }

  private setCursorToEnd(element: HTMLElement): void {
    const selection = window.getSelection();
    if (!selection) return;

    try {
      // First clear any existing selection
      selection.removeAllRanges();

      // Create a new range
      const range = document.createRange();

      // For WhatsApp's multi-paragraph structure, we need special handling
      // First check if there are multiple paragraphs (which happens with rich text)
      const paragraphs = element.querySelectorAll("p.selectable-text, p");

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

      // Extra step: make sure WhatsApp registers our cursor position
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
          // Use alternative line break for WhatsApp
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

  public async insertText(
    element: HTMLElement,
    text: string,
    options?: { format?: string }
  ): Promise<InsertionResult> {
    try {
      // Find the actual editable element
      const editableElement = this.findEditableElement(element);
      if (!editableElement) {
        throw new Error("Could not find editable element");
      }

      // Focus the editor first
      editableElement.focus();

      console.log(
        "[LoadFast] Inserting text on WhatsApp, format:",
        options?.format
      );

      // Handle HTML content if needed
      let contentToInsert = text;
      if (options?.format === "html" || /<[a-z][\s\S]*>/i.test(text)) {
        contentToInsert = this.convertHtmlToPlainText(text);
        console.log("[LoadFast] Converted HTML content:", contentToInsert);
      }

      // Insert content with execCommand
      document.execCommand("insertText", false, contentToInsert);

      // Dispatch events to sync WhatsApp's state
      editableElement.dispatchEvent(new InputEvent("input", { bubbles: true }));

      // Set cursor to end
      this.setCursorToEnd(editableElement);

      return { success: true, method: "execCommand" };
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
