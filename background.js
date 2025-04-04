// ===================================================
// This section will be automatically updated by the build script
// In development: DEBUG = true
// In production: DEBUG = false
// The build system will specifically look for this pattern
// ===================================================
const DEBUG = true;
// ===================================================

// Create empty function for no-op operations
const noop = function () {};

// Completely override all console methods if in production
if (!DEBUG) {
  // Store originals in case we need them
  const originalConsole = {
    log: console.log,
    error: console.error,
    warn: console.warn,
    info: console.info,
    debug: console.debug,
  };

  // Replace with no-ops
  console.log = noop;
  console.error = noop;
  console.warn = noop;
  console.info = noop;
  console.debug = noop;
}

// Helper functions that respect the DEBUG flag
function debugLog(...args) {
  if (DEBUG) {
    console.log(...args);
  }
}

function debugError(...args) {
  if (DEBUG) {
    console.error(...args);
  }
}

debugLog("Background script starting...");

// Initialize storage with default snippets on installation
chrome.runtime.onInstalled.addListener(async (details) => {
  debugLog("Extension installed/updated:", details.reason);

  if (details.reason === "install") {
    debugLog("Initializing extension storage...");
    try {
      await chrome.storage.local.set({
        snippets: [
          {
            trigger: "!test",
            content: "This is a test snippet",
          },
        ],
        settings: {
          enabled: true,
          preserveFormatting: true,
          preserveLineBreaks: true,
          sanitize: true,
        },
      });
      debugLog("Storage initialized successfully");

      // Verify storage was set correctly
      const result = await chrome.storage.local.get(["snippets", "settings"]);
      debugLog("Storage verification:", result);
    } catch (error) {
      debugError("Error initializing storage:", error);
    }
  }
});

// Handle messages from content script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  debugLog("Background received message:", message);
  debugLog("Message sender:", sender);

  if (message.type === "GET_SNIPPETS") {
    debugLog("Handling GET_SNIPPETS request");
    chrome.storage.local.get(["snippets"], (result) => {
      debugLog("Retrieved snippets:", result.snippets);
      sendResponse({ snippets: result.snippets || [] });
    });
    return true; // Keep the message channel open for async response
  }

  if (message.type === "SAVE_SNIPPET") {
    debugLog("Handling SAVE_SNIPPET request");
    chrome.storage.local.get(["snippets"], (result) => {
      const snippets = result.snippets || [];
      snippets.push(message.snippet);
      chrome.storage.local.set({ snippets }, () => {
        debugLog("Snippet saved successfully");
        sendResponse({ success: true });
      });
    });
    return true;
  }
});

// Keep service worker alive
chrome.runtime.onConnect.addListener(function (port) {
  debugLog("New port connected:", port.name);

  port.onMessage.addListener((msg) => {
    debugLog("Port message received:", msg);
  });

  port.onDisconnect.addListener(function () {
    debugLog("Port disconnected:", port.name);
  });
});
