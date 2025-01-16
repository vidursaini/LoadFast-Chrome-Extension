declare global {
  interface Window {
    loadFastInitialized?: boolean;
  }
}

import { ExpansionEngine } from "./content/expansionEngine";
import { TextBuffer } from "./content/textBuffer";
import { HandlerManager } from "./core/handlers/handlerManager";

// Only export the necessary utilities, remove handler initialization
export class ContentScript {
  private engine: ExpansionEngine;
  private buffer: TextBuffer;
  private isProcessing: boolean;
  private activeElement: HTMLElement | null;
  private handlerManager: HandlerManager;

  constructor() {
    console.log("[LoadFast] Content script starting...");

    this.engine = new ExpansionEngine();
    this.buffer = new TextBuffer();
    this.isProcessing = false;
    this.activeElement = null;
    this.handlerManager = HandlerManager.getInstance();

    // Get concrete handler class
    const HandlerClass = this.handlerManager.getHandler(window.location.href);
    // Create instance with default capabilities
    new HandlerClass({
      supportsClipboard: true,
      supportsDirectInsertion: true,
      supportsKeyboardEvents: true,
      supportsComposition: true,
      requiresFocus: true,
      requiresDelay: false,
    });
  }

  public cleanup(): void {
    // Cleanup will be handled by individual handlers
  }
}

// Create single instance
const contentScript = new ContentScript();
