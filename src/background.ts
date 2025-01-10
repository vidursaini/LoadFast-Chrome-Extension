// Keep track of content script ports
const ports = new Set<chrome.runtime.Port>();

// Handle port connections
chrome.runtime.onConnect.addListener((port) => {
  if (port.name === "content-script") {
    console.log("Background: New content script connected");
    ports.add(port);

    // Clean up when port disconnects
    port.onDisconnect.addListener(() => {
      console.log("Background: Content script disconnected");
      ports.delete(port);
    });

    // Handle messages from content script
    port.onMessage.addListener((message) => {
      console.log("Background: Received message", message);
      // Handle any messages here
    });
  }
});

// Listen for extension install/update
chrome.runtime.onInstalled.addListener((details) => {
  console.log("Background: Extension installed/updated", details.reason);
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
