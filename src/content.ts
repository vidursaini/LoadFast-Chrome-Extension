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

    // Only process if space is pressed and buffer isn't empty
    if (char === " " && inputBuffer) {
      try {
        const result = await chrome.storage.sync.get(["snippets"]);
        const snippets = result.snippets || [];

        for (const snippet of snippets) {
          if (inputBuffer.trim().endsWith(snippet.trigger)) {
            console.log(
              `Match found: ${snippet.trigger} -> ${snippet.content}`
            );

            // For regular input fields
            if (
              target instanceof HTMLInputElement ||
              target instanceof HTMLTextAreaElement
            ) {
              const currentValue = target.value;
              const triggerIndex = currentValue.lastIndexOf(snippet.trigger);

              if (triggerIndex !== -1) {
                // Replace the trigger with the content (no extra space)
                const newValue =
                  currentValue.substring(0, triggerIndex) + snippet.content;

                target.value = newValue;

                // Move cursor after the inserted content
                const newPosition = triggerIndex + snippet.content.length;
                target.setSelectionRange(newPosition, newPosition);

                console.log("Replacement done:", newValue);
              }
            }
            // For contentEditable elements
            else {
              const selection = window.getSelection();
              if (selection && selection.rangeCount > 0) {
                const range = selection.getRangeAt(0);
                const content = range.startContainer.textContent || "";
                const triggerIndex = content.lastIndexOf(snippet.trigger);

                if (triggerIndex !== -1) {
                  range.setStart(range.startContainer, triggerIndex);
                  range.setEnd(
                    range.startContainer,
                    triggerIndex + snippet.trigger.length
                  );
                  range.deleteContents();
                  range.insertNode(document.createTextNode(snippet.content));

                  // Move cursor to the end
                  range.collapse(false);
                  selection.removeAllRanges();
                  selection.addRange(range);
                }
              }
            }

            // Clear buffer after successful replacement
            inputBuffer = "";
            break;
          }
        }
      } catch (error) {
        console.error("TextExpander Error:", error);
      }
    } else {
      // Add character to buffer if it's not a space
      inputBuffer += char;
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
