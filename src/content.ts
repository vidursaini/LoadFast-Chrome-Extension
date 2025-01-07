import DOMPurify from "dompurify";

let inputBuffer = "";

console.log("TextExpander: Content script loaded");

document.addEventListener("input", async (e) => {
  const target = e.target as HTMLElement;

  if (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target.isContentEditable
  ) {
    const char = (e as InputEvent).data;
    if (!char) return;

    // Add character to buffer
    inputBuffer += char;

    try {
      const snippets = await getSnippets();
      for (const snippet of snippets) {
        if (inputBuffer.endsWith(snippet.trigger)) {
          console.log(`Match found: ${snippet.trigger} -> ${snippet.content}`);

          // For regular input fields
          if (
            target instanceof HTMLInputElement ||
            target instanceof HTMLTextAreaElement
          ) {
            const currentValue = target.value;
            const triggerIndex = currentValue.lastIndexOf(snippet.trigger);

            if (triggerIndex !== -1) {
              // Convert HTML to plain text for regular inputs
              const div = document.createElement("div");
              div.innerHTML = DOMPurify.sanitize(snippet.content);
              const plainText = div.textContent || "";

              target.value =
                currentValue.substring(0, triggerIndex) + plainText;
              target.setSelectionRange(
                triggerIndex + plainText.length,
                triggerIndex + plainText.length
              );
            }
          }
          // For contentEditable elements
          else if (target.isContentEditable) {
            const selection = window.getSelection();
            if (selection && selection.rangeCount > 0) {
              const range = selection.getRangeAt(0);
              const content = range.startContainer.textContent || "";
              const triggerIndex = content.lastIndexOf(snippet.trigger);

              if (triggerIndex !== -1) {
                // Sanitize and preserve HTML for rich text editors
                const sanitizedHtml = DOMPurify.sanitize(snippet.content, {
                  ALLOWED_TAGS: ["p", "strong", "em", "u", "ul", "ol", "li"],
                  ALLOWED_ATTR: [],
                });

                const tempDiv = document.createElement("div");
                tempDiv.innerHTML = sanitizedHtml;

                range.setStart(range.startContainer, triggerIndex);
                range.setEnd(
                  range.startContainer,
                  triggerIndex + snippet.trigger.length
                );
                range.deleteContents();

                const fragment = document.createDocumentFragment();
                while (tempDiv.firstChild) {
                  fragment.appendChild(tempDiv.firstChild);
                }

                range.insertNode(fragment);
                range.collapse(false);
              }
            }
          }

          inputBuffer = "";
          break;
        }
      }
    } catch (error) {
      console.error("TextExpander Error:", error);
    }

    // Prevent buffer from getting too long
    if (inputBuffer.length > 20) {
      inputBuffer = inputBuffer.slice(-20);
    }

    console.log("Current buffer:", inputBuffer);
  }
});

// Clear buffer when focus changes
document.addEventListener(
  "blur",
  () => {
    inputBuffer = "";
  },
  true
);
