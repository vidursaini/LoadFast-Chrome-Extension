import DOMPurify from "dompurify";

let inputBuffer = "";
let lastInputTime = 0;

// Listen to all possible input events with capture phase
document.addEventListener("keydown", handleInput, true);
document.addEventListener("keypress", handleInput, true);
document.addEventListener("input", handleInput, true);
document.addEventListener("paste", handleInput, true);
document.addEventListener("compositionend", handleInput, true);

async function handleInput(e: Event) {
  const target = e.target as HTMLElement;

  // Debug log to see what elements we're dealing with
  console.log(
    "Target element:",
    target,
    "isEditable:",
    isEditableElement(target)
  );

  if (!isEditableElement(target)) return;

  // Debounce input handling
  const now = Date.now();
  if (now - lastInputTime < 50) return;
  lastInputTime = now;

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
    // Keep buffer size manageable
    if (inputBuffer.length > 50) {
      inputBuffer = inputBuffer.slice(-50);
    }
    console.log("Current input buffer:", inputBuffer); // Debug log
  }

  try {
    const snippets = await getSnippets();
    for (const snippet of snippets) {
      if (inputBuffer.endsWith(snippet.trigger)) {
        console.log("Trigger matched:", snippet.trigger); // Debug log

        // Stop event propagation
        e.preventDefault();
        e.stopPropagation();

        // Handle different types of editable elements
        if (
          target instanceof HTMLInputElement ||
          target instanceof HTMLTextAreaElement
        ) {
          console.log("Handling plain text input");
          handlePlainTextInput(target, snippet);
        } else {
          console.log("Handling rich text input");
          const selection = window.getSelection();
          const range = selection?.getRangeAt(0);
          handleRichTextInput(target, snippet, range);
        }

        inputBuffer = "";
        simulateInputEvent(target);
        break;
      }
    }
  } catch (error) {
    console.error("TextExpander Error:", error);
  }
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

function isEditableElement(element: HTMLElement): boolean {
  // Enhanced check for editable elements
  return (
    element instanceof HTMLInputElement ||
    element instanceof HTMLTextAreaElement ||
    element.isContentEditable ||
    element.getAttribute("role") === "textbox" ||
    element.getAttribute("contenteditable") === "true" ||
    // Additional checks for social media sites
    element.getAttribute("data-text") === "true" ||
    element.classList.contains("public-DraftEditor-content") ||
    element.classList.contains("notranslate") ||
    // Check for nested editable elements
    element.querySelector('[contenteditable="true"]') !== null
  );
}

function simulateInputEvent(target: HTMLElement) {
  try {
    ["input", "change"].forEach((eventType) => {
      const event = new Event(eventType, { bubbles: true, cancelable: true });
      target.dispatchEvent(event);
    });
  } catch (error) {
    console.error("Error simulating input event:", error);
  }
}

function handlePlainTextInput(
  target: HTMLInputElement | HTMLTextAreaElement,
  snippet: { trigger: string; content: string }
) {
  try {
    const currentValue = target.value;
    const triggerIndex = currentValue.lastIndexOf(snippet.trigger);

    if (triggerIndex === -1) return;

    // Convert HTML content to plain text
    const temp = document.createElement("div");
    temp.innerHTML = DOMPurify.sanitize(snippet.content);
    const plainContent = temp.textContent || temp.innerText || "";

    // Replace trigger with content
    const newValue =
      currentValue.substring(0, triggerIndex) +
      plainContent +
      currentValue.substring(triggerIndex + snippet.trigger.length);

    // Update the input value
    target.value = newValue;
    target.selectionStart = target.selectionEnd =
      triggerIndex + plainContent.length;
  } catch (error) {
    console.error("Error in handlePlainTextInput:", error);
  }
}

function handleRichTextInput(
  target: HTMLElement,
  snippet: { trigger: string; content: string },
  range: Range | undefined
) {
  try {
    if (!range) return;

    // Get text content up to cursor
    const textContent = range.startContainer.textContent || "";
    const triggerIndex = textContent.lastIndexOf(snippet.trigger);

    if (triggerIndex === -1) return;

    // Remove trigger text
    range.setStart(range.startContainer, triggerIndex);
    range.deleteContents();

    // Create and sanitize content
    const temp = document.createElement("div");
    temp.innerHTML = DOMPurify.sanitize(snippet.content);

    // Handle different types of editors
    if (
      target.getAttribute("role") === "textbox" ||
      !target.isContentEditable
    ) {
      // For plain text editors
      const textContent = temp.textContent || temp.innerText || "";
      const textNode = document.createTextNode(textContent);
      range.insertNode(textNode);
    } else {
      // For rich text editors
      const fragment = document.createDocumentFragment();
      while (temp.firstChild) {
        fragment.appendChild(temp.firstChild);
      }
      range.insertNode(fragment);
    }

    // Collapse range to end
    range.collapse(false);
  } catch (error) {
    console.error("Error in handleRichTextInput:", error);
  }
}

// Initialize mutation observer to handle dynamically added elements
const observer = new MutationObserver((mutations) => {
  mutations.forEach((mutation) => {
    if (mutation.type === "childList") {
      mutation.addedNodes.forEach((node) => {
        if (node instanceof HTMLElement) {
          if (isEditableElement(node)) {
            // Add event listeners to new editable elements
            ["keydown", "keypress", "input", "paste", "compositionend"].forEach(
              (eventType) => node.addEventListener(eventType, handleInput, true)
            );
          }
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
