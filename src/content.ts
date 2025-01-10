/// <reference types="chrome"/>

import { RedditHandler } from "./core/handlers/redditHandler";
import { EditorType } from "./core/detection/editorDetector";
import { sentryService } from "./utils/sentry";

console.log("=== Content Script Loading ===");

// Initialize Reddit handler
const redditHandler = new RedditHandler();

// Function to check if we're on Reddit
function isReddit(): boolean {
  return window.location.hostname.includes("reddit.com");
}

// Function to get Reddit's editor instance
function getRedditEditorInstance(element: HTMLElement) {
  try {
    // Try to get the editor from window.__reddit
    const win = window as any;
    if (win.__reddit?.editor) {
      return win.__reddit.editor;
    }

    // Try to get from element's data
    const editorKey = Object.keys(element).find(
      (key) =>
        key.startsWith("__reactFiber$") ||
        key.startsWith("__reactProps$") ||
        key.startsWith("__reactInternalInstance$")
    );

    if (editorKey) {
      let fiber = (element as any)[editorKey];
      while (fiber) {
        if (fiber.stateNode?.editor) {
          return fiber.stateNode.editor;
        }
        if (fiber.return) {
          fiber = fiber.return;
        } else {
          break;
        }
      }
    }
  } catch (error) {
    console.error("Error getting editor instance:", error);
  }
  return null;
}

// Function to handle snippet expansion
async function handleSnippetExpansion(element: HTMLElement, trigger: string) {
  console.log("=== Attempting Snippet Expansion ===");
  console.log("Element:", element);
  console.log("Trigger:", trigger);

  // Get text content
  const textContent = element.textContent;
  if (!textContent) {
    console.log("No text content found");
    return;
  }

  const text = textContent as string;
  console.log("Current text:", text);

  // Find the last word
  const words = text.split(/\s+/);
  const lastWord = words[words.length - 1];
  console.log("Last word:", lastWord);

  if (lastWord.startsWith(trigger)) {
    const snippetKey = lastWord.slice(1); // Remove trigger character
    console.log("Looking up snippet key:", snippetKey);

    chrome.storage.sync.get(
      ["snippets"],
      async (result: { snippets?: any }) => {
        console.log("Retrieved snippets:", result.snippets);
        const snippets = result.snippets || {};

        if (snippets[snippetKey]) {
          console.log("Found snippet:", snippets[snippetKey]);
          const snippetText = snippets[snippetKey];

          try {
            // Try to get Reddit's editor instance
            const editor = getRedditEditorInstance(element);
            if (editor) {
              console.log("Found Reddit editor instance:", editor);

              // Try using Reddit's internal methods
              if (editor.setCommentText) {
                const currentText = editor.getCommentText?.() || "";
                const newText =
                  currentText.slice(0, -lastWord.length) + snippetText;
                editor.setCommentText(newText);
                console.log("Used setCommentText");
                return;
              }

              if (editor.insertText) {
                editor.insertText(snippetText);
                console.log("Used insertText");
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
                console.log("Used _input directly");
                return;
              }
            }

            // If no editor instance or methods failed, try RedditHandler
            console.log("No editor instance found, using RedditHandler");
            const result = await redditHandler.insertText(element, snippetText);
            console.log("Insertion result:", result);

            if (!result.success) {
              console.error("Failed to insert text:", result.error);
            }
          } catch (error) {
            console.error("Error inserting text:", error);
          }
        }
      }
    );
  }
}

// Function to initialize the extension
async function initialize() {
  try {
    // Initialize Sentry
    await sentryService.initialize();

    // Set basic context
    sentryService.setUser({
      id: chrome.runtime.id,
      username: "extension-user",
    });

    console.log("=== Content Script Initialized ===");
    console.log("Current URL:", window.location.href);
    console.log("Is Reddit:", isReddit());
    console.log("Document readyState:", document.readyState);

    if (isReddit()) {
      // Test storage access
      chrome.storage.sync.get(["snippets"], (result: { snippets?: any }) => {
        console.log("=== Storage Test ===");
        console.log("Snippets:", result.snippets);
      });

      // Add a visible element to the page to confirm script is running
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
      console.log("=== Indicator Added ===");

      // Monitor for Reddit's dynamic editor loading
      const observer = new MutationObserver((mutations) => {
        mutations.forEach((mutation) => {
          if (mutation.type === "childList") {
            mutation.addedNodes.forEach((node) => {
              if (node instanceof HTMLElement) {
                // Find and setup any editors in this node
                const editor = redditHandler.findRedditInput(node);
                if (editor) {
                  setupEditorEvents(editor);
                }

                // Also check for editors in child elements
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

      // Setup events for any existing editors
      RedditHandler.SELECTORS.COMMENT_TEXTAREA.forEach((selector) => {
        document.querySelectorAll(selector).forEach((editor) => {
          if (editor instanceof HTMLElement) {
            setupEditorEvents(editor);
          }
        });
      });

      console.log("=== Editor Observer Added ===");
    }
  } catch (error) {
    console.error("Initialization failed:", error);
    // Even if Sentry fails, we want to continue with the extension
    // ... rest of your initialization code
  }
}

// Function to setup events for an editor
function setupEditorEvents(editor: HTMLElement) {
  if (editor.dataset.eventsSetup) return;

  console.log("=== Setting up editor events ===");
  console.log("Editor:", editor);

  // Track the last few characters typed
  let inputBuffer = "";
  const triggerChars = ["!", "/", "@"];
  const maxBufferLength = 50;

  // Use input event for better compatibility
  const handleInput = (e: Event) => {
    if (!(e instanceof InputEvent) || !e.data) return;

    console.log("=== Input Event ===");
    console.log("Input type:", e.inputType);
    console.log("Data:", e.data);

    inputBuffer += e.data;
    if (inputBuffer.length > maxBufferLength) {
      inputBuffer = inputBuffer.slice(-maxBufferLength);
    }

    if (triggerChars.includes(e.data)) {
      console.log("=== Trigger Detected ===");
      // Wait for React to update
      requestAnimationFrame(() => {
        handleSnippetExpansion(editor, e.data!);
      });
    }
  };

  editor.addEventListener("input", handleInput, true);

  editor.dataset.eventsSetup = "true";
  console.log("=== Editor events setup complete ===");
}

// Try to initialize immediately
console.log("=== Attempting immediate initialization ===");
initialize();

// Also try again after DOM is loaded
if (document.readyState === "loading") {
  console.log(
    "=== Document still loading, adding DOMContentLoaded listener ==="
  );
  document.addEventListener("DOMContentLoaded", () => {
    console.log("=== DOMContentLoaded fired ===");
    initialize();
  });
} else {
  console.log("=== Document already loaded ===");
  initialize();
}

// And try one more time after window is fully loaded
window.addEventListener("load", () => {
  console.log("=== Window load event fired ===");
  initialize();
});

// Keep connection alive
try {
  const port = chrome.runtime.connect({ name: "content-script" });
  port.onDisconnect.addListener(() => {
    console.log("=== Port Disconnected ===");
  });
  console.log("=== Port Connected ===");
} catch (error) {
  console.error("=== Port Connection Error ===", error);
}
