import { config } from "../src/config";
import { clearLegacyKeys, handleInstalled } from "../src/lib/localData";
// Import but don't use the logger integration
import { integrateLogger } from "../src/lib/loggerIntegration";

// LoadFast runs fully offline. This background script never makes a network
// request and never opens a website. Snippets live in chrome.storage.local.
export default defineBackground(() => {
  // This is now a no-op function
  integrateLogger();

  console.log("[LoadFast] Background script starting...");
  console.log("[LoadFast] Debug mode:", config.debug);

  // Install: seed the starter snippet if storage is empty.
  // Update: keep every snippet and category, drop old sign-in keys.
  browser.runtime.onInstalled.addListener(async (details) => {
    console.log("[LoadFast] Extension installed/updated:", details.reason);
    try {
      await handleInstalled(details.reason);
    } catch (error) {
      console.error("[LoadFast] Error preparing local storage:", error);
    }
  });

  browser.runtime.onStartup.addListener(() => {
    clearLegacyKeys();
  });

  // Track initialized tabs
  const initializedTabs = new Set();

  // Handle messages from content script
  browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (config.debug) {
      console.log("[LoadFast Debug] Message received:", {
        message,
        sender,
        tab: sender.tab?.id,
        url: sender.tab?.url,
      });
    }

    if (message.type === "GET_SNIPPETS") {
      browser.storage.local.get(["snippets"], (result) => {
        if (browser.runtime.lastError) {
          console.error(
            "[LoadFast] Error fetching snippets:",
            browser.runtime.lastError
          );
          sendResponse({ error: browser.runtime.lastError });
          return;
        }

        // Always return an array. An empty list stays empty: deleting every
        // snippet must not bring the starter snippet back.
        const snippets = Array.isArray(result.snippets) ? result.snippets : [];
        sendResponse({ snippets });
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
  });

  // Clean up initialized tabs when they're closed
  browser.tabs.onRemoved.addListener((tabId) => {
    initializedTabs.delete(tabId);
    console.log(`[LoadFast] Cleaned up tab ${tabId}`);
  });
});
