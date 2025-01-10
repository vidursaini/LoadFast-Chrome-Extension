console.log("Background script starting...");

// Initialize storage with default snippets on installation
chrome.runtime.onInstalled.addListener(async (details) => {
  console.log("Extension installed/updated:", details.reason);

  if (details.reason === "install") {
    console.log("Initializing extension storage...");
    try {
      await chrome.storage.sync.set({
        snippets: [
          {
            trigger: "!test",
            content: "This is a test snippet",
          },
          {
            trigger: "/hello",
            content: "Hello, world!",
          },
          {
            trigger: "@thanks",
            content: "Thank you for your help!",
          },
        ],
        settings: {
          enabled: true,
          preserveFormatting: true,
          preserveLineBreaks: true,
          sanitize: true,
        },
      });
      console.log("Storage initialized successfully");

      // Verify storage was set correctly
      const result = await chrome.storage.sync.get(["snippets", "settings"]);
      console.log("Storage verification:", result);
    } catch (error) {
      console.error("Error initializing storage:", error);
    }
  }
});

// Handle messages from content script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log("Background received message:", message);
  console.log("Message sender:", sender);

  if (message.type === "GET_SNIPPETS") {
    console.log("Handling GET_SNIPPETS request");
    chrome.storage.sync.get(["snippets"], (result) => {
      console.log("Retrieved snippets:", result.snippets);
      sendResponse({ snippets: result.snippets || [] });
    });
    return true; // Keep the message channel open for async response
  }

  if (message.type === "SAVE_SNIPPET") {
    console.log("Handling SAVE_SNIPPET request");
    chrome.storage.sync.get(["snippets"], (result) => {
      const snippets = result.snippets || [];
      snippets.push(message.snippet);
      chrome.storage.sync.set({ snippets }, () => {
        console.log("Snippet saved successfully");
        sendResponse({ success: true });
      });
    });
    return true;
  }
});

// Keep service worker alive
chrome.runtime.onConnect.addListener(function (port) {
  console.log("New port connected:", port.name);

  port.onMessage.addListener((msg) => {
    console.log("Port message received:", msg);
  });

  port.onDisconnect.addListener(function () {
    console.log("Port disconnected:", port.name);
  });
});
