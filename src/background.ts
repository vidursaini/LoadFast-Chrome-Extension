console.log("Background script starting...");

// Default snippets
const DEFAULT_SNIPPETS = {
  ".hi": "test",
  hello: "Hello world",
  "@thanks": "Thank you for your help!",
};

// Initialize storage with default snippets on installation
chrome.runtime.onInstalled.addListener(async (details) => {
  console.log("Extension installed/updated:", details.reason);

  try {
    // Check existing snippets
    const result = await chrome.storage.sync.get(["snippets"]);

    if (details.reason === "install" || !result.snippets) {
      console.log("Initializing extension storage...");
      await chrome.storage.sync.set({
        snippets: DEFAULT_SNIPPETS,
      });
      console.log("Storage initialized successfully");
    } else {
      // On update, merge with existing snippets
      const updatedSnippets = {
        ...DEFAULT_SNIPPETS,
        ...result.snippets,
      };
      await chrome.storage.sync.set({ snippets: updatedSnippets });
      console.log("Storage updated successfully");
    }
  } catch (error) {
    console.error("Error managing storage:", error);
  }
});

// Handle messages from content script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "GET_SNIPPETS") {
    chrome.storage.sync.get(["snippets"], (result) => {
      if (chrome.runtime.lastError) {
        console.error("Error fetching snippets:", chrome.runtime.lastError);
        sendResponse({ error: chrome.runtime.lastError });
      } else {
        sendResponse({ snippets: result.snippets || {} });
      }
    });
    return true; // Keep message channel open for async response
  }

  if (message.type === "STORE_AUTH_TOKEN") {
    chrome.storage.sync.set({ authToken: message.token }, () => {
      if (chrome.runtime.lastError) {
        console.error("Error storing auth token:", chrome.runtime.lastError);
        sendResponse({ success: false, error: chrome.runtime.lastError });
      } else {
        console.log("Auth token stored successfully");
        sendResponse({ success: true });
      }
    });
    return true;
  }
});

// Handle text insertion messages
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === "LOADFAST_INSERT_TEXT") {
    chrome.tabs.sendMessage(sender.tab?.id || 0, {
      type: "LOADFAST_INSERT_TEXT",
      text: request.text,
      triggerLength: request.triggerLength,
    });
  }
});

// Handle initialization messages
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "INIT_CONTENT_SCRIPT") {
    console.log("[LoadFast] Content script initialization requested");
    sendResponse({ success: true });
  }
});
