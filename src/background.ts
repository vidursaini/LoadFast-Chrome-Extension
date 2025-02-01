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
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === "LOADFAST_INSERT_TEXT") {
    chrome.tabs.sendMessage(sender.tab?.id || 0, {
      type: "LOADFAST_INSERT_TEXT",
      text: request.text,
      triggerLength: request.triggerLength,
    });
  }
});

// Listen for navigation events
chrome.webNavigation.onCommitted.addListener((details) => {
  // Skip if not the main frame
  if (details.frameId !== 0) return;

  // Skip if not a regular navigation
  if (details.transitionType !== "reload" && details.transitionType !== "link")
    return;

  console.log("[LoadFast] Navigation detected:", details.url);

  // Reinject content script
  chrome.scripting
    .executeScript({
      target: { tabId: details.tabId },
      files: ["content.js"],
    })
    .catch((error) => {
      console.error("[LoadFast] Failed to inject content script:", error);
    });
});

// Listen for dynamic frame navigation (like Gmail's SPA navigation)
chrome.webNavigation.onHistoryStateUpdated.addListener((details) => {
  // Skip if not the main frame
  if (details.frameId !== 0) return;

  console.log("[LoadFast] History state updated:", details.url);

  // Reinject content script for SPA navigation
  chrome.scripting
    .executeScript({
      target: { tabId: details.tabId },
      files: ["content.js"],
    })
    .catch((error) => {
      console.error("[LoadFast] Failed to inject content script:", error);
    });
});

// Handle messages from content script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "INIT_CONTENT_SCRIPT") {
    console.log("[LoadFast] Content script initialization requested");
    // Handle any initialization logic here
    sendResponse({ success: true });
  }
});
