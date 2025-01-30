import { BaseHandler } from "./baseHandler";
import { InsertionResult } from "../types/insertionResult";
import { getSiteConfig, SiteConfig } from "../../config/siteConfig";
import { EditorCapabilities } from "../detection/capabilities";

export class GoogleChatHandler extends BaseHandler {
  private static instance: GoogleChatHandler | null = null;
  private triggerBuffer: string = "";
  private _isInitialized: boolean = false;
  private boundKeyPressHandler: (event: KeyboardEvent) => void;

  constructor() {
    super({
      supportsKeyboardEvents: true,
      requiresFocus: true,
      supportsClipboard: true,
      supportsDirectInsertion: true,
      supportsComposition: true,
      requiresDelay: true,
      customEvents: [],
    });
    // Bind the handler once in constructor to maintain reference for cleanup
    this.boundKeyPressHandler = this.handleKeyPress.bind(this);
  }

  public static getInstance(): GoogleChatHandler {
    if (!GoogleChatHandler.instance) {
      GoogleChatHandler.instance = new GoogleChatHandler();
    }
    return GoogleChatHandler.instance;
  }

  public initialize(): boolean {
    if (this._isInitialized) {
      return true;
    }

    try {
      console.log("[LoadFast] Starting minimal Google Chat handler");

      // Single event listener
      document.addEventListener("keydown", this.boundKeyPressHandler);

      this._isInitialized = true;
      console.log("[LoadFast] Handler initialized successfully");
      return true;
    } catch (error) {
      console.error("[LoadFast] Failed to initialize:", error);
      return false;
    }
  }

  private handleKeyPress(event: KeyboardEvent): void {
    // Log every keypress for debugging
    console.log("[LoadFast] Key pressed:", event.key);

    const target = event.target as HTMLElement;

    // Log target details for debugging
    console.log("[LoadFast] Target element:", {
      tagName: target.tagName,
      className: target.className,
      contentEditable: target.isContentEditable,
      role: target.getAttribute("role"),
      gEditable: target.getAttribute("g_editable"),
    });

    // Check if we're in a valid editor
    if (
      target.matches('[g_editable="true"]') ||
      target.closest('[g_editable="true"]')
    ) {
      // Simple trigger test
      if (event.key.length === 1 || event.key === ".") {
        this.triggerBuffer += event.key;
        console.log("[LoadFast] Current buffer:", this.triggerBuffer);

        // Test trigger
        if (this.triggerBuffer.endsWith(".test")) {
          console.log("[LoadFast] Trigger matched!");
          document.execCommand("insertText", false, "Hello World!");
          this.triggerBuffer = "";
        }
      } else if (event.key === "Backspace") {
        this.triggerBuffer = this.triggerBuffer.slice(0, -1);
      } else if (event.key === "Enter" || event.key === " ") {
        this.triggerBuffer = "";
      }
    }
  }

  cleanup(): void {
    document.removeEventListener("keydown", this.boundKeyPressHandler);
    this._isInitialized = false;
    this.triggerBuffer = "";
    console.log("[LoadFast] Handler cleaned up");
  }
}
