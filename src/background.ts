// Listen for text input across all tabs
chrome.runtime.onInstalled.addListener(() => {
  console.log("Text Expander installed");
});

// Store for snippets
interface Snippet {
  trigger: string;
  content: string;
  category: string;
  type: "text" | "code" | "template" | "message";
  isFavorite: boolean;
}

// Listen for messages from content script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === "CHECK_TRIGGER") {
    // Get snippets from storage
    chrome.storage.sync.get(["snippets"], (result) => {
      const snippets: Snippet[] = result.snippets || [];
      const match = snippets.find((s) => s.trigger === request.text);

      if (match) {
        // Send the expansion back to content script
        chrome.tabs.sendMessage(sender.tab!.id!, {
          type: "EXPAND_TEXT",
          trigger: request.text,
          content: match.content,
        });
      }
    });
  }
  return true;
});
