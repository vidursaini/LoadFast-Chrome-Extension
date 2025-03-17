import { BaseHandler } from "./baseHandler";
import { InsertionResult } from "../types/insertionResult";
import { getSiteConfig, SiteConfig } from "../../config/siteConfig";
import { EditorCapabilities } from "../detection/capabilities";
import { InsertOptions } from "../formatting/types/FormattingTypes";
import { UniversalHandler } from "./universalHandler";

export class DiscordHandler extends BaseHandler {
  protected config: SiteConfig = getSiteConfig(window.location.hostname);
  protected selectors: string[] = [
    '[role="textbox"]',
    '[contenteditable="true"]',
    '[class*="slateTextArea"]',
    '[class*="editor"]',
  ];
  private static instance: DiscordHandler | null = null;
  private _isInitialized: boolean = false;
  private triggerBuffer: string = "";
  private isProcessing: boolean = false;
  private handleKeyDown: ((event: KeyboardEvent) => void) | null = null;
  private lastDeletion: number | null = null;
  private readonly deletionTimeout = 100; // ms

  constructor() {
    // Only check for existing handler
    if (document.documentElement.getAttribute("data-handler")) {
      console.log(
        "[LoadFast] Another handler is active, skipping DiscordHandler"
      );
      return;
    }

    const discordCapabilities: EditorCapabilities = {
      supportsClipboard: true,
      supportsDirectInsertion: true,
      supportsKeyboardEvents: true,
      supportsComposition: true,
      requiresFocus: true,
      requiresDelay: false,
      customEvents: ["input", "change", "beforeinput"],
      preventDefaultEvents: [],
      hasCustomPaste: false,
    };

    super(discordCapabilities);

    // Update config and selectors after super() call
    this.config = getSiteConfig(window.location.hostname);
    this.selectors = this.config.selectors || [
      '[role="textbox"]',
      '[contenteditable="true"]',
      '[class*="slateTextArea"]',
      '[class*="editor"]',
    ];

    // Disable UniversalHandler if it's active
    this.disableUniversalHandler();

    // Set data-handler attribute
    document.documentElement.setAttribute("data-handler", "discord");
    console.log("[LoadFast] Set handler to discord");
  }

  private disableUniversalHandler(): void {
    try {
      // Get the UniversalHandler instance
      const universalHandler = UniversalHandler.getInstance();

      // Call cleanup method if it exists
      if (universalHandler && typeof universalHandler.cleanup === "function") {
        universalHandler.cleanup();
        console.log("[LoadFast] Disabled UniversalHandler");
      }

      // Remove the universal handler's event listeners
      if (universalHandler && universalHandler["handleKeyDown"]) {
        document.removeEventListener(
          "keydown",
          universalHandler["handleKeyDown"]
        );
        console.log("[LoadFast] Removed UniversalHandler keyboard listener");
      }
    } catch (error) {
      console.error("[LoadFast] Error disabling UniversalHandler:", error);
    }
  }

  public initialize(): boolean {
    if (this._isInitialized) {
      console.log("[LoadFast] DiscordHandler already initialized");
      return true;
    }

    try {
      console.log("[LoadFast] Initializing DiscordHandler...");
      this.setupKeyboardListener();
      this._isInitialized = true;
      console.log("[LoadFast] DiscordHandler initialized successfully");
      return true;
    } catch (error) {
      console.error("[LoadFast] Error initializing DiscordHandler:", error);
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
        console.log("[LoadFast] Discord buffer updated:", this.triggerBuffer);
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
    console.log("[LoadFast] Set up Discord keyboard listener");
  }

  private isValidTarget(element: HTMLElement | null): boolean {
    if (!element) return false;

    // Discord-specific checks
    return (
      element.matches('[role="textbox"]') ||
      element.matches('[contenteditable="true"]') ||
      element.matches('[class*="slateTextArea"]') ||
      element.matches('[class*="editor"]') ||
      element.closest('[class*="slateContainer"]') !== null ||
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

          // Try the enhanced deletion method first
          const deleteSuccess = await this.enhancedDeleteTriggerWord(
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

  private async enhancedDeleteTriggerWord(
    element: HTMLElement,
    trigger: string
  ): Promise<boolean> {
    console.log("[LoadFast] Using enhanced deletion for trigger:", trigger);

    try {
      // First try to get the current text content
      const currentText = element.textContent || "";
      console.log("[LoadFast] Current text before deletion:", currentText);

      // Use backspace simulation for more reliable deletion
      for (let i = 0; i < trigger.length; i++) {
        // Simulate keydown for backspace
        element.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: "Backspace",
            code: "Backspace",
            bubbles: true,
            cancelable: true,
          })
        );

        // Simulate beforeinput for deletion
        element.dispatchEvent(
          new InputEvent("beforeinput", {
            inputType: "deleteContentBackward",
            bubbles: true,
            cancelable: true,
          })
        );

        // Get the selection and delete one character
        const selection = window.getSelection();
        if (selection && selection.rangeCount > 0) {
          const range = selection.getRangeAt(0);
          const deleteRange = document.createRange();

          // Set the range to delete one character
          deleteRange.setStart(
            range.startContainer,
            Math.max(0, range.startOffset - 1)
          );
          deleteRange.setEnd(range.startContainer, range.startOffset);

          // Delete the content
          deleteRange.deleteContents();

          // Update the selection
          selection.removeAllRanges();
          selection.addRange(range);
        }

        // Simulate input for deletion
        element.dispatchEvent(
          new InputEvent("input", {
            inputType: "deleteContentBackward",
            bubbles: true,
            cancelable: true,
          })
        );

        // Simulate change event
        element.dispatchEvent(new Event("change", { bubbles: true }));

        // Small delay between backspaces
        await new Promise((resolve) => setTimeout(resolve, 10));
      }

      // Verify deletion worked
      const textAfterDeletion = element.textContent || "";
      console.log("[LoadFast] Text after deletion:", textAfterDeletion);

      // Check if the trigger was successfully deleted
      const deletionSuccessful = !textAfterDeletion.endsWith(trigger);
      console.log("[LoadFast] Deletion successful:", deletionSuccessful);

      return true;
    } catch (error) {
      console.error("[LoadFast] Error in enhancedDeleteTriggerWord:", error);

      // Fall back to the original method
      return this.deleteTriggerWord(element, trigger);
    }
  }

  private async deleteTriggerWord(
    element: HTMLElement,
    trigger: string
  ): Promise<boolean> {
    console.log("[LoadFast] Starting deleteTriggerWord for trigger:", trigger);

    try {
      // For Discord's SlateJS editor
      const selection = window.getSelection();
      if (!selection || !selection.rangeCount) {
        console.log("[LoadFast] No selection found in Discord editor");
        return false;
      }

      const range = selection.getRangeAt(0);
      console.log(
        "[LoadFast] Current range - start:",
        range.startOffset,
        "end:",
        range.endOffset
      );

      // Create a new range for deletion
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

      // First, dispatch beforeinput for deletion
      element.dispatchEvent(
        new InputEvent("beforeinput", {
          inputType: "deleteContentBackward",
          bubbles: true,
          cancelable: true,
        })
      );

      // Delete the content
      deleteRange.deleteContents();

      // Dispatch input for deletion
      element.dispatchEvent(
        new InputEvent("input", {
          inputType: "deleteContentBackward",
          bubbles: true,
          cancelable: true,
        })
      );

      // Dispatch additional events for Discord's SlateJS
      element.dispatchEvent(new Event("change", { bubbles: true }));

      // Add a small delay to ensure deletion is processed
      await new Promise((resolve) => setTimeout(resolve, 20));

      // Verify the deletion worked by checking if the trigger is gone
      const currentText = element.textContent || "";
      if (currentText.endsWith(trigger)) {
        console.log(
          "[LoadFast] Deletion verification failed, trigger still present"
        );

        // Try an alternative approach - use backspace simulation
        for (let i = 0; i < trigger.length; i++) {
          element.dispatchEvent(
            new KeyboardEvent("keydown", {
              key: "Backspace",
              code: "Backspace",
              bubbles: true,
              cancelable: true,
            })
          );

          element.dispatchEvent(
            new InputEvent("beforeinput", {
              inputType: "deleteContentBackward",
              bubbles: true,
              cancelable: true,
            })
          );

          element.dispatchEvent(
            new InputEvent("input", {
              inputType: "deleteContentBackward",
              bubbles: true,
              cancelable: true,
            })
          );

          await new Promise((resolve) => setTimeout(resolve, 10));
        }
      }

      return true;
    } catch (error) {
      console.error("[LoadFast] Error in deleteTriggerWord:", error);
      return false;
    }
  }

  async insertText(
    element: HTMLElement,
    text: string,
    options?: InsertOptions
  ): Promise<InsertionResult> {
    try {
      // Focus the element
      element.focus();

      // Get the selection
      const selection = window.getSelection();
      if (!selection || !selection.rangeCount) {
        throw new Error("No selection available");
      }

      const range = selection.getRangeAt(0);

      // Dispatch beforeinput event
      element.dispatchEvent(
        new InputEvent("beforeinput", {
          inputType: "insertText",
          data: text,
          bubbles: true,
          cancelable: true,
        })
      );

      // Insert the text
      const textNode = document.createTextNode(text);
      range.insertNode(textNode);

      // Move the cursor to the end of the inserted text
      range.setStartAfter(textNode);
      range.setEndAfter(textNode);
      selection.removeAllRanges();
      selection.addRange(range);

      // Dispatch input event
      element.dispatchEvent(
        new InputEvent("input", {
          inputType: "insertText",
          data: text,
          bubbles: true,
          cancelable: true,
        })
      );

      // Dispatch change event
      element.dispatchEvent(new Event("change", { bubbles: true }));

      // Log the input stream for debugging
      console.log("[LoadFast] Input stream:", text);

      // Verify the insertion worked
      setTimeout(() => {
        const currentText = element.textContent || "";
        console.log("[LoadFast] Current text after insertion:", currentText);
      }, 50);

      return {
        success: true,
        method: "discord-direct",
      };
    } catch (error) {
      console.error("[LoadFast] Discord insertion failed:", error);

      // Try fallback methods
      try {
        // Try simulating keyboard input character by character
        console.log("[LoadFast] Trying keyboard simulation fallback");

        for (const char of text) {
          // Simulate keydown
          element.dispatchEvent(
            new KeyboardEvent("keydown", {
              key: char,
              code: `Key${char.toUpperCase()}`,
              bubbles: true,
              cancelable: true,
            })
          );

          // Simulate beforeinput
          element.dispatchEvent(
            new InputEvent("beforeinput", {
              inputType: "insertText",
              data: char,
              bubbles: true,
              cancelable: true,
            })
          );

          // Simulate input
          element.dispatchEvent(
            new InputEvent("input", {
              inputType: "insertText",
              data: char,
              bubbles: true,
              cancelable: true,
            })
          );

          // Simulate keyup
          element.dispatchEvent(
            new KeyboardEvent("keyup", {
              key: char,
              code: `Key${char.toUpperCase()}`,
              bubbles: true,
              cancelable: true,
            })
          );

          await new Promise((resolve) => setTimeout(resolve, 5));
        }

        return {
          success: true,
          method: "discord-keyboard-simulation",
        };
      } catch (fallbackError) {
        console.error(
          "[LoadFast] All Discord insertion methods failed:",
          fallbackError
        );
        return {
          success: false,
          method: "discord",
          error: error as Error,
        };
      }
    }
  }

  public cleanup(): void {
    console.log("[LoadFast] Cleaning up DiscordHandler");

    // Remove keyboard event listener
    if (this.handleKeyDown) {
      document.removeEventListener("keydown", this.handleKeyDown);
      this.handleKeyDown = null;
    }

    // Reset state
    this.triggerBuffer = "";
    this.isProcessing = false;
    this._isInitialized = false;

    // Remove data-handler attribute if it's set to discord
    if (document.documentElement.getAttribute("data-handler") === "discord") {
      document.documentElement.removeAttribute("data-handler");
    }

    // Call parent cleanup
    super.cleanup();

    // Reset the instance
    DiscordHandler.instance = null;

    console.log("[LoadFast] DiscordHandler cleaned up");
  }

  public static getInstance(): DiscordHandler {
    if (!DiscordHandler.instance) {
      DiscordHandler.instance = new DiscordHandler();
    }
    return DiscordHandler.instance;
  }
}
