import DOMPurify from "dompurify";
import { createHandler } from "./handlers";
import { EditorType } from "./types/editor";

let inputBuffer = "";
let lastInputTime = 0;

// Platform detection helper
function detectEditorType(element: HTMLElement): EditorType {
  const hostname = window.location.hostname;

  // Check for Twitter/X
  if (hostname.includes("twitter.com") || hostname.includes("x.com")) {
    if (
      element.classList.contains("public-DraftEditor-content") ||
      element.closest('[data-testid="tweetTextarea_0"]')
    ) {
      return EditorType.Twitter;
    }
  }

  // Check for Reddit
  if (hostname.includes("reddit.com")) {
    if (
      element.classList.contains("notranslate") ||
      element.closest(".RichTextEditor-root")
    ) {
      return EditorType.Reddit;
    }
  }

  // Default case
  return EditorType.Default;
}

// Event handlers
document.addEventListener("keydown", handleInput, true);
document.addEventListener("keypress", handleInput, true);
document.addEventListener("input", handleInput, true);
document.addEventListener("paste", handleInput, true);
document.addEventListener("compositionend", handleInput, true);

async function handleInput(e: Event) {
  const target = e.target as HTMLElement;
  if (!isEditableElement(target)) return;

  // Debounce input handling
  const now = Date.now();
  if (now - lastInputTime < 50) return;
  lastInputTime = now;

  try {
    // Handle different types of input events
    let char = "";
    if (e instanceof KeyboardEvent) {
      if (e.key.length === 1) {
        char = e.key;
      }
    } else if (e instanceof InputEvent) {
      char = e.data || "";
    }

    if (char) {
      inputBuffer += char;
      if (inputBuffer.length > 50) {
        inputBuffer = inputBuffer.slice(-50);
      }
    }

    const snippets = await getSnippets();
    for (const snippet of snippets) {
      if (inputBuffer.endsWith(snippet.trigger)) {
        // Get the appropriate handler for the current platform
        const editorType = detectEditorType(target);
        const handler = createHandler(editorType);

        // Don't prevent default on Reddit
        if (editorType !== EditorType.Reddit) {
          e.preventDefault();
          e.stopPropagation();
        }

        // Sanitize and insert the content
        const sanitizedContent = DOMPurify.sanitize(snippet.content);
        const success = await handler.insertText(target, sanitizedContent);

        if (success) {
          // Clear buffer only on successful insertion
          inputBuffer = "";

          // Clean up the trigger text
          const selection = window.getSelection();
          if (selection && selection.rangeCount > 0) {
            const range = selection.getRangeAt(0);
            const textContent = range.startContainer.textContent || "";
            const triggerIndex = textContent.lastIndexOf(snippet.trigger);

            if (triggerIndex >= 0) {
              range.setStart(range.startContainer, triggerIndex);
              range.setEnd(
                range.startContainer,
                triggerIndex + snippet.trigger.length
              );
              range.deleteContents();
            }
          }
        }
        break;
      }
    }
  } catch (error) {
    console.error("TextExpander Error:", error);
  }
}

function isEditableElement(element: HTMLElement): boolean {
  return (
    element instanceof HTMLInputElement ||
    element instanceof HTMLTextAreaElement ||
    element.isContentEditable ||
    element.getAttribute("role") === "textbox" ||
    element.getAttribute("contenteditable") === "true" ||
    element.getAttribute("data-text") === "true" ||
    element.classList.contains("public-DraftEditor-content") ||
    element.classList.contains("notranslate") ||
    element.querySelector('[contenteditable="true"]') !== null
  );
}

async function getSnippets() {
  try {
    const result = await chrome.storage.sync.get(["snippets"]);
    return result.snippets || [];
  } catch (error) {
    console.error("Error loading snippets:", error);
    return [];
  }
}

// Initialize mutation observer for dynamically added elements
const observer = new MutationObserver((mutations) => {
  mutations.forEach((mutation) => {
    if (mutation.type === "childList") {
      mutation.addedNodes.forEach((node) => {
        if (node instanceof HTMLElement && isEditableElement(node)) {
          ["keydown", "keypress", "input", "paste", "compositionend"].forEach(
            (eventType) => node.addEventListener(eventType, handleInput, true)
          );
        }
      });
    }
  });
});

// Start observing
observer.observe(document.body, {
  childList: true,
  subtree: true,
});
