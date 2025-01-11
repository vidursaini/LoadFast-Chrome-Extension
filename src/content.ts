import { ExpansionEngine } from "./content/expansionEngine";
import { TextBuffer } from "./content/textBuffer";
import { UniversalHandler } from "./core/handlers/universalHandler";
import { GoogleDocsHandler } from "./core/handlers/googleDocsHandler";

class ContentScript {
  private engine: ExpansionEngine;
  private buffer: TextBuffer;
  private isProcessing: boolean;
  private activeElement: HTMLElement | null;
  private isGoogleDocs: boolean;

  constructor() {
    this.engine = new ExpansionEngine();
    this.buffer = new TextBuffer();
    this.isProcessing = false;
    this.activeElement = null;
    this.isGoogleDocs = window.location.hostname.includes("docs.google.com");

    // Only setup handlers for non-Google Docs sites
    if (!this.isGoogleDocs) {
      this.setupDefaultHandlers();
    }
  }

  private setupDefaultHandlers(): void {
    // Regular site event handling...
  }
}

// Initialize appropriate handler based on site
console.log("[LoadFast] Content script starting...");
if (window.location.hostname.includes("docs.google.com")) {
  console.log("[LoadFast] Initializing Google Docs handler");
  GoogleDocsHandler.getInstance();
} else {
  console.log("[LoadFast] Initializing universal handler");
  new ContentScript();
}
