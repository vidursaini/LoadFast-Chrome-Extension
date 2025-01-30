import { BaseHandler } from "./baseHandler";
import { InsertionResult } from "../types/insertionResult";
import { getSiteConfig, SiteConfig } from "../../config/siteConfig";
import { EditorCapabilities } from "../detection/capabilities";

export class GoogleChatHandler extends BaseHandler {
  private static instance: GoogleChatHandler | null = null;
  private _isInitialized: boolean = false;
  private triggerBuffer: string = "";
  private isProcessing: boolean = false;
  private handleKeyDown: ((event: KeyboardEvent) => void) | null = null;

  constructor() {
    const chatCapabilities: Partial<EditorCapabilities> = {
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

    super(chatCapabilities);
    this.config = getSiteConfig(window.location.hostname);
  }

  public static getInstance(): GoogleChatHandler {
    if (!GoogleChatHandler.instance) {
      GoogleChatHandler.instance = new GoogleChatHandler();
    }
    return GoogleChatHandler.instance;
  }

  public initialize(): boolean {
    try {
      if (this._isInitialized) {
        return true;
      }

      this.setupKeyboardListener();
      this._isInitialized = true;
      console.log("[LoadFast] GoogleChatHandler initialized successfully");
      return true;
    } catch (error) {
      console.error("[LoadFast] Error initializing GoogleChatHandler:", error);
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
      if (!this.isValidEditor(activeElement)) return;

      if (event.key.length === 1 || event.key === ".") {
        this.triggerBuffer += event.key;
        console.log("[LoadFast] Buffer updated:", this.triggerBuffer);
        void this.checkTriggers(activeElement);
      } else if (event.key === "Backspace") {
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
  }

  private isValidEditor(element: HTMLElement | null): boolean {
    if (!element) return false;

    const isChat = window.location.href.match(
      /mail\.google\.com\/(mail|chat)\/u\/\d+\/#chat/
    );
    if (!isChat) return false;

    return (
      element.matches('[role="textbox"]') ||
      element.matches('[contenteditable="true"]') ||
      element.isContentEditable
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
          console.log("[LoadFast] Trigger matched:", trigger);
          const success = await this.deleteTriggerWord(element, trigger);
          if (success) {
            await this.insertText(element, content as string);
            this.triggerBuffer = "";
            break;
          }
        }
      }
    } catch (error) {
      console.error("[LoadFast] Error in checkTriggers:", error);
    } finally {
      this.isProcessing = false;
    }
  }

  private async deleteTriggerWord(
    element: HTMLElement,
    trigger: string
  ): Promise<boolean> {
    try {
      const selection = window.getSelection();
      if (!selection) return false;

      for (let i = 0; i < trigger.length; i++) {
        document.execCommand("delete", false);
        await new Promise((resolve) => setTimeout(resolve, 10));
      }

      return true;
    } catch (error) {
      console.error("[LoadFast] Error in deleteTriggerWord:", error);
      return false;
    }
  }

  cleanup(): void {
    if (this.handleKeyDown) {
      document.removeEventListener("keydown", this.handleKeyDown);
      this.handleKeyDown = null;
    }
    this._isInitialized = false;
    this.triggerBuffer = "";
    this.isProcessing = false;
  }
}
