/// <reference types="chrome"/>

import { RedditHandler } from "./core/handlers/redditHandler";
import { EditorType } from "./core/detection/editorDetector";
import { sentryService } from "./utils/sentry";

// Global initialization flag
let isInitialized = false;
let port: chrome.runtime.Port | null = null;

console.log("=== Content Script Loading ===");

// Initialize Reddit handler
const redditHandler = new RedditHandler();

// Single initialization function
async function initialize() {
  if (isInitialized) {
    console.log("=== Already initialized, skipping ===");
    return;
  }

  try {
    console.log("=== Starting initialization ===");
    isInitialized = true;

    // Initialize Sentry first
    await sentryService.initialize();

    // Set basic context
    sentryService.setUser({
      id: chrome.runtime.id,
      username: "extension-user",
    });

    if (!isReddit()) {
      console.log("=== Not on Reddit, initialization complete ===");
      return;
    }

    // Test storage access
    const snippets = await new Promise<any>((resolve) => {
      chrome.storage.sync.get(["snippets"], (result) =>
        resolve(result.snippets)
      );
    });
    console.log("=== Storage Test ===", { snippets });

    // Add indicator
    const indicator = document.createElement("div");
    indicator.style.cssText = `
      position: fixed;
      top: 10px;
      right: 10px;
      padding: 5px;
      background: green;
      color: white;
      z-index: 9999;
      font-family: Arial, sans-serif;
      font-size: 12px;
      border-radius: 3px;
      box-shadow: 0 2px 4px rgba(0,0,0,0.2);
    `;
    indicator.textContent = "Text Expander Active";
    document.body.appendChild(indicator);

    // Setup editor observer
    setupEditorObserver();
    console.log("=== Editor Observer Added ===");

    // Setup port connection
    setupPort();

    console.log("=== Initialization Complete ===");
  } catch (error) {
    console.error("=== Initialization Failed ===", error);
    isInitialized = false;
    sentryService.captureException(error);
  }
}

function setupPort() {
  if (port) {
    console.log("=== Port already exists, skipping ===");
    return;
  }

  try {
    port = chrome.runtime.connect({ name: "content-script" });

    port.onDisconnect.addListener(() => {
      const error = chrome.runtime.lastError;
      if (error) {
        console.log("=== Port Disconnected (expected) ===", error.message);
      } else {
        console.log("=== Port Disconnected (unexpected) ===");
        port = null;
        setTimeout(setupPort, 1000);
      }
    });

    console.log("=== Port Connected ===");
  } catch (error) {
    console.error("=== Port Connection Error ===", error);
    sentryService.captureException(error);
    port = null;
  }
}

// Start initialization
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initialize, { once: true });
} else {
  initialize();
}

function setupEditorObserver() {
  const observer = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      if (mutation.type === "childList") {
        mutation.addedNodes.forEach((node) => {
          if (node instanceof HTMLElement) {
            const editor = redditHandler.findRedditInput(node);
            if (editor) {
              setupEditorEvents(editor);
            }

            RedditHandler.SELECTORS.COMMENT_TEXTAREA.forEach((selector) => {
              node.querySelectorAll(selector).forEach((editor) => {
                if (editor instanceof HTMLElement) {
                  setupEditorEvents(editor);
                }
              });
            });
          }
        });
      }
    });
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
  });

  // Setup existing editors
  RedditHandler.SELECTORS.COMMENT_TEXTAREA.forEach((selector) => {
    document.querySelectorAll(selector).forEach((editor) => {
      if (editor instanceof HTMLElement) {
        setupEditorEvents(editor);
      }
    });
  });
}

function isReddit(): boolean {
  return window.location.hostname.includes("reddit.com");
}

function getRedditEditorInstance(element: HTMLElement) {
  try {
    const win = window as any;
    if (win.__reddit?.editor) {
      console.log("Found editor in window.__reddit:", {
        editor: win.__reddit.editor,
        methods: Object.keys(win.__reddit.editor),
        hasSetCommentText: !!win.__reddit.editor.setCommentText,
        hasInsertText: !!win.__reddit.editor.insertText,
        type: win.__reddit.editor.constructor?.name,
      });
      return win.__reddit.editor;
    }

    const reactProps = Object.keys(element).filter(
      (key) =>
        key.startsWith("__react") ||
        key.startsWith("$R") ||
        key.includes("react")
    );
    console.log("React-related properties:", reactProps);

    const editorKey = Object.keys(element).find(
      (key) =>
        key.startsWith("__reactFiber$") ||
        key.startsWith("__reactProps$") ||
        key.startsWith("__reactInternalInstance$")
    );

    if (editorKey) {
      let fiber = (element as any)[editorKey];
      let depth = 0;
      while (fiber && depth < 20) {
        if (fiber.stateNode?.editor) {
          return fiber.stateNode.editor;
        }
        fiber = fiber.return;
        depth++;
      }
    }
  } catch (error) {
    console.error("Error getting editor instance:", error);
    sentryService.captureException(error);
  }
  return null;
}

// Enhanced handleSnippetExpansion with better error handling
async function handleSnippetExpansion(element: HTMLElement, trigger: string) {
  console.log("=== Starting Snippet Expansion ===");

  try {
    if (!element || !element.textContent) {
      throw new Error("Invalid element or missing text content");
    }

    const text = element.textContent;
    const words = text.split(/\s+/);
    const lastWord = words[words.length - 1];

    if (!lastWord.startsWith(trigger)) {
      return;
    }

    const snippetKey = lastWord.slice(1);
    console.log("Looking up snippet key:", snippetKey);

    // Get snippets from storage
    const result = await new Promise<{ snippets?: Record<string, string> }>(
      (resolve) => {
        chrome.storage.sync.get(["snippets"], resolve);
      }
    );

    const snippets = result.snippets || {};

    if (!snippets[snippetKey]) {
      console.log(`No snippet found for key: ${snippetKey}`);
      return;
    }

    const snippetText = snippets[snippetKey];

    // Try different insertion methods
    try {
      const editor = getRedditEditorInstance(element);

      if (editor) {
        if (editor.setCommentText) {
          const currentText = editor.getCommentText?.() || "";
          const newText = currentText.slice(0, -lastWord.length) + snippetText;
          editor.setCommentText(newText);
          return;
        }

        if (editor.insertText) {
          editor.insertText(snippetText);
          return;
        }

        if (editor._input) {
          const start = editor._input.selectionStart || 0;
          const end = editor._input.selectionEnd || 0;
          const currentText = editor._input.value;
          editor._input.value =
            currentText.slice(0, start - lastWord.length) +
            snippetText +
            currentText.slice(end);
          editor._input.selectionStart = editor._input.selectionEnd =
            start - lastWord.length + snippetText.length;
          return;
        }
      }

      // Fallback to RedditHandler
      const insertResult = await redditHandler.insertText(element, snippetText);

      if (!insertResult.success) {
        throw new Error(insertResult.error || "Failed to insert text");
      }
    } catch (insertError) {
      console.error("Text insertion failed:", insertError);
      sentryService.captureException(insertError);
      throw new Error(`Failed to insert snippet: ${insertError.message}`);
    }
  } catch (error) {
    console.error("Error in handleSnippetExpansion:", error);
    sentryService.captureException(error);

    // Update indicator to show error
    const indicator = document.querySelector(".text-expander-indicator");
    if (indicator instanceof HTMLElement) {
      indicator.style.background = "red";
      indicator.textContent = "Expansion Failed";
      setTimeout(() => {
        indicator.style.background = "green";
        indicator.textContent = "Text Expander Active";
      }, 3000);
    }
  }
}

function setupEditorEvents(editor: HTMLElement) {
  if (editor.dataset.eventsSetup) return;

  console.log("=== Setting up editor events ===");

  let inputBuffer = "";
  const triggerChars = ["!", "/", "@"];
  const maxBufferLength = 50;

  const handleInput = (e: Event) => {
    if (!(e instanceof InputEvent) || !e.data) return;

    console.log("=== Input Event ===", {
      type: e.inputType,
      data: e.data,
    });

    inputBuffer += e.data;
    if (inputBuffer.length > maxBufferLength) {
      inputBuffer = inputBuffer.slice(-maxBufferLength);
    }

    if (triggerChars.includes(e.data)) {
      requestAnimationFrame(() => {
        handleSnippetExpansion(editor, e.data!).catch((error) => {
          console.error("Error handling snippet expansion:", error);
          sentryService.captureException(error);
        });
      });
    }
  };

  editor.addEventListener("input", handleInput, true);
  editor.dataset.eventsSetup = "true";
  console.log("=== Editor events setup complete ===");
}

function detectEditorType(element: HTMLElement): EditorType {
  // Check for Lexical editor (used by Gemini, Reddit, etc)
  if (
    element.matches('[contenteditable="true"][role="textbox"]') ||
    element.closest('[contenteditable="true"][role="textbox"]')
  ) {
    return EditorType.Lexical;
  }

  // Other editor checks...
  return EditorType.Default;
}

export { initialize, setupEditorEvents, handleSnippetExpansion };
