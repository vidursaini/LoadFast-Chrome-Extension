import { ExpansionEngine } from "./content/expansionEngine";
import { TextBuffer } from "./content/textBuffer";
import { UniversalHandler } from "./core/handlers/universalHandler";
import { GoogleDocsHandler } from "./core/handlers/googleDocsHandler";
import { RedditHandler } from "./core/handlers/redditHandler";

class ContentScript {
  private engine: ExpansionEngine;
  private buffer: TextBuffer;
  private isProcessing: boolean;
  private activeElement: HTMLElement | null;
  private isGoogleDocs: boolean;
  private isReddit: boolean;

  constructor() {
    this.engine = new ExpansionEngine();
    this.buffer = new TextBuffer();
    this.isProcessing = false;
    this.activeElement = null;
    this.isGoogleDocs = window.location.hostname.includes("docs.google.com");
    this.isReddit = window.location.hostname.includes("reddit.com");

    // Initialize appropriate handler
    if (this.isReddit) {
      console.log("[LoadFast] Initializing Reddit handler");
      new RedditHandler();
    } else if (this.isGoogleDocs) {
      console.log("[LoadFast] Initializing Google Docs handler");
      GoogleDocsHandler.getInstance();
    } else {
      console.log("[LoadFast] Initializing Universal handler");
      this.setupDefaultHandlers();
    }
  }

  private setupDefaultHandlers(): void {
    // Regular site event handling...
    new UniversalHandler();
  }
}

// Create a single instance of ContentScript to handle initialization
console.log("[LoadFast] Content script starting...");
new ContentScript();
