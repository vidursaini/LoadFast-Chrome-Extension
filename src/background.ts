import { config } from "./config";
import {
  authenticateExtension,
  checkAuthStatus,
  verifyToken,
} from "./lib/auth";

console.log("[LoadFast] Background script starting...");
console.log("[LoadFast] Debug mode:", config.debug);

// Initialize authentication on startup
authenticateExtension().catch((error) => {
  console.error("[LoadFast] Initial authentication failed:", error);
});

// Check auth status periodically (every 5 minutes)
setInterval(checkAuthStatus, 5 * 60 * 1000);

// Listen for storage changes
chrome.storage.onChanged.addListener((changes, namespace) => {
  if (namespace === "local" && changes.token) {
    console.log("[LoadFast] Auth token changed, checking status...");
    checkAuthStatus();
  }
});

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

      // Perform initial authentication
      await authenticateExtension();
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

  if (message.type === "CHECK_AUTH_STATUS") {
    checkAuthStatus().then((isAuthenticated) => {
      sendResponse({ isAuthenticated });
    });
    return true;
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

    chrome.storage.local.set(
      {
        token: message.token,
        isAuthenticated: true,
        lastRefresh: Date.now(),
      },
      () => {
        if (chrome.runtime.lastError) {
          console.error(
            "[LoadFast] Error storing token:",
            chrome.runtime.lastError
          );
          sendResponse({ success: false, error: chrome.runtime.lastError });
        } else {
          console.log("[LoadFast] Auth token stored successfully");
          // Verify the token immediately after storing
          verifyToken(message.token).then((isValid) => {
            sendResponse({ success: isValid });
          });
        }
      }
    );
    return true;
  }

  if (message.type === "VERIFY_AUTH") {
    checkAuthStatus()
      .then((isAuthenticated) => {
        sendResponse({ isAuthenticated });
      })
      .catch((error) => {
        console.error("[LoadFast] Error verifying auth:", error);
        sendResponse({ isAuthenticated: false });
      });
    return true;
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
