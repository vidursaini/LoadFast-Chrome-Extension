import DOMPurify from "dompurify";

let inputBuffer = "";
let lastInputTime = 0;
let snippetsCache: Record<string, string> = {};
let isExpanding = false;

async function updateSnippetsCache() {
  try {
    const result = await chrome.storage.sync.get(["snippets"]);
    snippetsCache = result.snippets || {};
    console.log("=== Snippets Cache Updated ===", snippetsCache);
  } catch (error) {
    console.error("=== Failed to update snippets cache ===", error);
  }
}

function isGeminiEditor(element: HTMLElement): boolean {
  return (
    window.location.hostname.includes("gemini.google.com") &&
    element.classList.contains("ql-editor") &&
    element.getAttribute("role") === "textbox"
  );
}

function isEditableElement(element: HTMLElement): boolean {
  if (isGeminiEditor(element)) {
    return true;
  }
  return (
    element instanceof HTMLInputElement ||
    element instanceof HTMLTextAreaElement ||
    element.isContentEditable ||
    element.getAttribute("role") === "textbox" ||
    element.getAttribute("contenteditable") === "true"
  );
}

function getGeminiText(element: HTMLElement): string {
  // For Gemini editor, we need to get text from all child nodes
  let text = "";
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, null);

  let node;
  while ((node = walker.nextNode())) {
    text += node.textContent;
  }
  return text;
}

async function handleKeyDown(event: KeyboardEvent) {
  if (isExpanding) {
    console.log("Already expanding, ignoring input");
    return;
  }

  const target = event.target as HTMLElement;
  if (!isEditableElement(target)) {
    console.log("Not an editable element:", target);
    return;
  }

  // Only handle single character inputs
  if (event.key.length !== 1) {
    console.log("Ignoring special key:", event.key);
    return;
  }

  inputBuffer += event.key;
  if (inputBuffer.length > 50) {
    inputBuffer = inputBuffer.slice(-50);
  }
  console.log("Current buffer:", inputBuffer);

  // Check for triggers
  for (const [trigger, content] of Object.entries(snippetsCache)) {
    console.log("Checking trigger:", trigger, "against buffer:", inputBuffer);
    if (inputBuffer.endsWith(trigger)) {
      console.log("Trigger matched:", trigger);
      event.preventDefault();
      event.stopPropagation();

      try {
        isExpanding = true;
        if (isGeminiEditor(target)) {
          await handleGeminiExpansion(target, trigger, content);
        } else {
          await handleRegularExpansion(target, trigger, content);
        }
      } finally {
        isExpanding = false;
        inputBuffer = "";
      }
      return;
    }
  }
}

async function handleGeminiExpansion(
  element: HTMLElement,
  trigger: string,
  content: string
) {
  console.log("Handling Gemini expansion");

  // Clear the editor content first
  element.innerHTML = "";

  // Create and insert a paragraph with the expanded content
  const p = document.createElement("p");
  p.textContent = DOMPurify.sanitize(content, { ALLOWED_TAGS: [] });
  element.appendChild(p);

  // Force update
  const inputEvent = new InputEvent("input", {
    bubbles: true,
    cancelable: true,
  });
  element.dispatchEvent(inputEvent);

  // Move cursor to end
  const selection = window.getSelection();
  const range = document.createRange();
  range.selectNodeContents(element);
  range.collapse(false);
  selection?.removeAllRanges();
  selection?.addRange(range);
}

async function handleRegularExpansion(
  element: HTMLElement,
  trigger: string,
  content: string
) {
  const currentText =
    element instanceof HTMLInputElement ||
    element instanceof HTMLTextAreaElement
      ? element.value
      : element.textContent || "";

  const triggerIndex = currentText.lastIndexOf(trigger);
  if (triggerIndex === -1) return;

  const plainContent = DOMPurify.sanitize(content, { ALLOWED_TAGS: [] });
  const newText = currentText.substring(0, triggerIndex) + plainContent;

  if (
    element instanceof HTMLInputElement ||
    element instanceof HTMLTextAreaElement
  ) {
    element.value = newText;
  } else {
    element.textContent = newText;
  }

  // Dispatch input event
  element.dispatchEvent(new Event("input", { bubbles: true }));
}

async function initialize() {
  console.log("Initializing extension...");
  await updateSnippetsCache();

  // Add keydown listener
  document.addEventListener("keydown", handleKeyDown, true);

  // Add cleanup on blur
  document.addEventListener(
    "blur",
    () => {
      inputBuffer = "";
      isExpanding = false;
    },
    true
  );

  // Watch for dynamic elements
  const observer = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      mutation.addedNodes.forEach((node) => {
        if (node instanceof HTMLElement && isEditableElement(node)) {
          console.log("New editable element found:", node);
        }
      });
    });
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
  });

  console.log("Initialization complete");
}

// Start initialization
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initialize);
} else {
  initialize();
}
