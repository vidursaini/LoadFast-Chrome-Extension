import { InsertionResult } from "../../handlers/baseHandler";
import { FallbackStrategy } from "./chain";

interface FallbackUIOptions {
  timeout?: number;
  position?: "top" | "bottom";
  theme?: "light" | "dark";
}

export class UIFallback implements FallbackStrategy {
  private container: HTMLElement | null = null;
  private options: Required<FallbackUIOptions>;

  constructor(options: FallbackUIOptions = {}) {
    this.options = {
      timeout: 10000,
      position: "top",
      theme: "light",
      ...options,
    };
  }

  async execute(element: HTMLElement, text: string): Promise<InsertionResult> {
    try {
      // Create and show UI
      this.createUI(element, text);

      // Wait for user action or timeout
      const result = await Promise.race([
        this.waitForUserAction(),
        this.timeout(this.options.timeout),
      ]);

      return result;
    } catch (error) {
      return {
        success: false,
        method: "ui-fallback",
        error: error instanceof Error ? error : new Error("Unknown error"),
      };
    } finally {
      this.cleanup();
    }
  }

  private createUI(element: HTMLElement, text: string): void {
    // Create container
    this.container = document.createElement("div");
    this.container.style.cssText = `
      position: fixed;
      ${this.options.position}: 20px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 999999;
      padding: 16px;
      border-radius: 8px;
      background: ${this.options.theme === "light" ? "#ffffff" : "#1a1a1a"};
      color: ${this.options.theme === "light" ? "#000000" : "#ffffff"};
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      font-family: system-ui, -apple-system, sans-serif;
      max-width: 400px;
      width: 90%;
    `;

    // Create content
    const content = document.createElement("div");
    content.innerHTML = `
      <div style="margin-bottom: 12px;">
        Unable to insert text automatically. Please choose an action:
      </div>
      <div style="display: flex; gap: 8px; justify-content: flex-end;">
        <button class="ui-fallback-copy" style="
          padding: 8px 16px;
          border-radius: 4px;
          border: none;
          background: ${this.options.theme === "light" ? "#f0f0f0" : "#333333"};
          color: inherit;
          cursor: pointer;
        ">Copy to Clipboard</button>
        <button class="ui-fallback-insert" style="
          padding: 8px 16px;
          border-radius: 4px;
          border: none;
          background: #0066cc;
          color: white;
          cursor: pointer;
        ">Try Insert Again</button>
      </div>
    `;

    this.container.appendChild(content);
    document.body.appendChild(this.container);

    // Add event listeners
    const copyButton = this.container.querySelector(".ui-fallback-copy");
    const insertButton = this.container.querySelector(".ui-fallback-insert");

    copyButton?.addEventListener("click", () => this.handleCopy(text));
    insertButton?.addEventListener("click", () =>
      this.handleInsert(element, text)
    );
  }

  private async handleCopy(text: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      this.showMessage("Copied to clipboard!");
    } catch (error) {
      this.showMessage("Failed to copy to clipboard");
    }
  }

  private async handleInsert(
    element: HTMLElement,
    text: string
  ): Promise<void> {
    try {
      element.focus();
      document.execCommand("paste");
      this.cleanup();
    } catch (error) {
      this.showMessage("Failed to insert text");
    }
  }

  private showMessage(message: string): void {
    if (this.container) {
      const messageElement = document.createElement("div");
      messageElement.style.cssText = `
        position: absolute;
        bottom: -30px;
        left: 50%;
        transform: translateX(-50%);
        background: rgba(0, 0, 0, 0.8);
        color: white;
        padding: 4px 8px;
        border-radius: 4px;
        font-size: 12px;
      `;
      messageElement.textContent = message;
      this.container.appendChild(messageElement);
      setTimeout(() => messageElement.remove(), 2000);
    }
  }

  private waitForUserAction(): Promise<InsertionResult> {
    return new Promise((resolve) => {
      const handleSuccess = () => {
        resolve({
          success: true,
          method: "ui-fallback",
        });
      };

      const handleFailure = () => {
        resolve({
          success: false,
          method: "ui-fallback",
          error: new Error("User cancelled or action failed"),
        });
      };

      if (this.container) {
        const copyButton = this.container.querySelector(".ui-fallback-copy");
        const insertButton = this.container.querySelector(
          ".ui-fallback-insert"
        );

        copyButton?.addEventListener("click", handleSuccess);
        insertButton?.addEventListener("click", handleSuccess);
      }
    });
  }

  private timeout(ms: number): Promise<InsertionResult> {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          success: false,
          method: "ui-fallback",
          error: new Error("UI fallback timed out"),
        });
      }, ms);
    });
  }

  cleanup(): void {
    if (this.container && this.container.parentNode) {
      this.container.parentNode.removeChild(this.container);
    }
    this.container = null;
  }
}
