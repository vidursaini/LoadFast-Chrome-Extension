import { ExpansionEngine } from "./content/expansionEngine";
import { TextBuffer } from "./content/textBuffer";
import { HandlerManager } from "./core/handlers/handlerManager";
import { BaseHandler } from "./core/handlers/baseHandler";
import { GoogleDocsHandler } from "./core/handlers/googleDocsHandler";
import { UniversalHandler } from "./core/handlers/universalHandler";

// Only export the necessary utilities, remove handler initialization
export class ContentScript {
  private engine: ExpansionEngine;
  private buffer: TextBuffer;
  private isProcessing: boolean;
  private activeElement: HTMLElement | null;
  private handlerManager: HandlerManager;
  private activeHandler: BaseHandler;

  constructor() {
    console.log("[LoadFast] Content script starting...");

    this.engine = new ExpansionEngine();
    this.buffer = new TextBuffer();
    this.isProcessing = false;
    this.activeElement = null;
    this.handlerManager = HandlerManager.getInstance();

    // Initialize handler based on current URL
    this.initializeHandler();

    // Add this line to debug handlers after initialization
    this.handlerManager.debugHandlers();
  }

  private initializeHandler(): void {
    const url = window.location.href;
    const hostname = window.location.hostname;

    console.log("[LoadFast] Initializing handler for:", hostname);

    try {
      this.activeHandler = this.handlerManager.getHandler(url);
      console.log(
        "[LoadFast] Handler initialized:",
        this.activeHandler.constructor.name
      );
    } catch (error) {
      console.error("[LoadFast] Error initializing handler:", error);
    }
  }

  public cleanup(): void {
    if (this.activeHandler && "cleanup" in this.activeHandler) {
      (this.activeHandler as any).cleanup();
    }
  }
}

// Create single instance
const contentScript = new ContentScript();
