import { config } from "./config";

console.log("[LoadFast] Background script starting...");
console.log("[LoadFast] Debug mode:", config.debug);

// Default snippets
const DEFAULT_SNIPPETS = {
  ".hi": "test",
  hello: "Hello world",
  "@thanks": "Thank you for your help!",
};

// Initialize storage with default snippets on installation
chrome.runtime.onInstalled.addListener(async (details) => {
  console.log("[LoadFast] Extension installed/updated:", details.reason);

  try {
    // Check existing snippets
    const result = await chrome.storage.sync.get(["snippets"]);

    if (details.reason === "install" || !result.snippets) {
      console.log("[LoadFast] Initializing extension storage...");
      await chrome.storage.sync.set({
        snippets: DEFAULT_SNIPPETS,
      });
      console.log("[LoadFast] Storage initialized successfully");
    } else {
      // On update, merge with existing snippets
      const updatedSnippets = {
        ...DEFAULT_SNIPPETS,
        ...result.snippets,
      };
      await chrome.storage.sync.set({ snippets: updatedSnippets });
      console.log("[LoadFast] Storage updated successfully");
    }
  } catch (error) {
    console.error("[LoadFast] Error managing storage:", error);
  }
});

// Track initialized tabs
const initializedTabs = new Set();

// Handle messages from content script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (config.debug) {
    console.log("[LoadFast Debug] Message received:", {
      message,
      sender,
      tab: sender.tab?.id,
      url: sender.tab?.url,
    });
  }

  if (message.type === "GET_SNIPPETS") {
    chrome.storage.sync.get(["snippets"], (result) => {
      if (chrome.runtime.lastError) {
        console.error(
          "[LoadFast] Error fetching snippets:",
          chrome.runtime.lastError
        );
        sendResponse({ error: chrome.runtime.lastError });
      } else {
        console.log("[LoadFast] Sending snippets to content script");
        sendResponse({ snippets: result.snippets || {} });
      }
    });
    return true;
  }

  if (message.type === "STORE_AUTH_TOKEN") {
    console.log("[LoadFast] Storing auth token...");
    if (config.debug) {
      console.log("[LoadFast Debug] Token length:", message.token?.length);
    }

    chrome.storage.sync.set({ authToken: message.token }, () => {
      if (chrome.runtime.lastError) {
        console.error(
          "[LoadFast] Error storing token:",
          chrome.runtime.lastError
        );
        sendResponse({ success: false, error: chrome.runtime.lastError });
      } else {
        console.log("[LoadFast] Auth token stored successfully");
        sendResponse({ success: true });
      }
    });
    return true; // Keep message channel open for async response
  }

  if (message.type === "VERIFY_AUTH") {
    chrome.storage.sync.get(["authToken"], (result) => {
      if (config.debug) {
        console.log("[LoadFast Debug] Verify auth result:", {
          hasToken: !!result.authToken,
          tokenLength: result.authToken?.length,
        });
      }
      sendResponse({
        isAuthenticated: !!result.authToken,
        token: result.authToken,
      });
    });
    return true; // Keep message channel open for async response
  }

  if (message.type === "INIT_CONTENT_SCRIPT") {
    const tabId = sender.tab?.id;
    if (tabId && !initializedTabs.has(tabId)) {
      initializedTabs.add(tabId);
      console.log(`[LoadFast] Tab ${tabId} initialized for the first time`);
      sendResponse({ success: true });
    } else if (tabId) {
      console.log(`[LoadFast] Tab ${tabId} already initialized`);
      sendResponse({ success: true, alreadyInitialized: true });
    }
    return true;
  }

  if (message.type === "RELOAD_POPUP") {
    // Notify all extension pages to reload
    chrome.runtime.sendMessage({ type: "EXTENSION_UPDATED" });
    return true;
  }
});

// Clean up initialized tabs when they're closed
chrome.tabs.onRemoved.addListener((tabId) => {
  initializedTabs.delete(tabId);
  console.log(`[LoadFast] Cleaned up tab ${tabId}`);
});
