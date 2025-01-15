declare global {
  interface Window {
    loadFastInitialized?: boolean;
  }
}

import { ExpansionEngine } from "./content/expansionEngine";
import { TextBuffer } from "./content/textBuffer";

// Only export the necessary utilities, remove handler initialization
export class ContentScript {
  private engine: ExpansionEngine;
  private buffer: TextBuffer;

  constructor() {
    if (window.loadFastInitialized) return;
    window.loadFastInitialized = true;

    this.engine = new ExpansionEngine();
    this.buffer = new TextBuffer();
  }
}

// Initialize basic utilities
console.log("[LoadFast] Content script starting...");
new ContentScript();
