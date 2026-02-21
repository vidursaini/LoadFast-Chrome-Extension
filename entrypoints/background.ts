import { config } from "../src/config";
import {
  authenticateExtension,
  checkAuthStatus,
  verifyToken,
  getAuthState,
} from "../src/lib/auth";
import { snippetService } from "../src/lib/snippetService";
// Import but don't use the logger integration
import { integrateLogger } from "../src/lib/loggerIntegration";

export default defineBackground(() => {
  // This is now a no-op function
  integrateLogger();

  console.log("[LoadFast] Background script starting...");
  console.log("[LoadFast] Debug mode:", config.debug);

  // Add a function to retry authentication with exponential backoff
  const authenticateWithRetry = async (
    shouldOpenSettings: boolean = false
  ): Promise<boolean> => {
    const MAX_RETRIES = 3;
    const BASE_DELAY = 2000; // 2 seconds
    let retries = 0;

    while (retries < MAX_RETRIES) {
      try {
        console.log(
          `[LoadFast] Authenticating (attempt ${retries + 1}/${MAX_RETRIES})...`
        );
        const isAuthenticated = await authenticateExtension(shouldOpenSettings);
        return isAuthenticated;
      } catch (error) {
        retries++;
        const delay = BASE_DELAY * Math.pow(2, retries - 1); // Exponential backoff
        console.error(
          `[LoadFast] Authentication attempt ${retries} failed:`,
          error
        );

        if (retries >= MAX_RETRIES) {
          console.error("[LoadFast] All authentication attempts failed");
          return false;
        }

        console.log(`[LoadFast] Retrying in ${delay}ms...`);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }

    return false;
  };

  // Initialize authentication on startup - don't open settings page
  authenticateWithRetry(false)
    .then(async (isAuthenticated) => {
      if (isAuthenticated) {
        // After successful authentication, sync snippets
        try {
          await snippetService.syncSnippets();
        } catch (error) {
          console.error("[LoadFast] Initial sync failed:", error);
        }
      } else {
        // If authentication failed, we'll still use local snippets
        console.log(
          "[LoadFast] Authentication unsuccessful, using local snippets only"
        );
      }
    })
    .catch((error) => {
      console.error("[LoadFast] Initial authentication process failed:", error);
    });

  const ENTITLEMENT_ALARM = "loadfast-entitlement-heartbeat";

  const runEntitlementHeartbeat = async () => {
    const authState = await getAuthState();
    if (!authState.token) return;

    try {
      await verifyToken(authState.token);
    } catch (error) {
      console.error("[LoadFast] Periodic entitlement verification failed:", error);
    }
  };

  const ensureEntitlementAlarm = () => {
    chrome.alarms.create(ENTITLEMENT_ALARM, { periodInMinutes: 1 });
  };

  // MV3 service workers can sleep, so use alarms for reliable entitlement sync.
  ensureEntitlementAlarm();
  runEntitlementHeartbeat();

  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name !== ENTITLEMENT_ALARM) return;
    runEntitlementHeartbeat();
  });

  // Keep snippet sync on a slower cadence.
  setInterval(async () => {
    const authState = await getAuthState();
    if (authState.isAuthenticated) {
      try {
        await snippetService.syncSnippets();
      } catch (error) {
        console.error("[LoadFast] Periodic sync failed:", error);
      }
    }
  }, 5 * 60 * 1000);

  // Listen for storage changes
  browser.storage.onChanged.addListener((changes, namespace) => {
    if (namespace === "local" && changes.token) {
      console.log("[LoadFast] Auth token changed, syncing snippets...");
      getAuthState().then(async (authState) => {
        if (authState.isAuthenticated) {
          try {
            await snippetService.syncSnippets();
          } catch (error) {
            console.error("[LoadFast] Sync after token change failed:", error);
          }
        }
      });
    }
  });

  // Default snippets for new installations
  const DEFAULT_SNIPPETS = [
    {
      id: crypto.randomUUID(),
      trigger: ".hi",
      label: "Greeting",
      content: "test",
      category: "Templates",
      type: "text" as const,
      isFavorite: false,
    },
  ];

  // Initialize storage with default snippets on installation
  browser.runtime.onInstalled.addListener(async (details) => {
    console.log("[LoadFast] Extension installed/updated:", details.reason);
    ensureEntitlementAlarm();
    runEntitlementHeartbeat();

    try {
      if (details.reason === "install") {
        console.log("[LoadFast] Initializing extension storage...");
        await browser.storage.local.set({ snippets: DEFAULT_SNIPPETS });
        console.log("[LoadFast] Storage initialized successfully");

        // Only open settings page on fresh install
        const isAuthenticated = await authenticateExtension(true);

        // If authenticated, sync the default snippets to backend
        if (isAuthenticated) {
          try {
            for (const snippet of DEFAULT_SNIPPETS) {
              await snippetService.createSnippet(snippet);
            }
            console.log("[LoadFast] Default snippets synced to backend");
          } catch (error) {
            console.error("[LoadFast] Error syncing default snippets:", error);
          }
        }
      } else {
        // For updates or other cases, just check auth without opening settings
        await authenticateExtension(false);
      }
    } catch (error) {
      console.error("[LoadFast] Error managing storage:", error);
    }

    try {
      // Check if default snippets already exist
      browser.storage.local.get(["snippets"], (result) => {
        if (!result.snippets || result.snippets.length === 0) {
          console.log("[LoadFast] Initializing default snippets...");
          browser.storage.local.set({ snippets: DEFAULT_SNIPPETS });
        }
      });
    } catch (error) {
      console.error("[LoadFast] Error initializing default snippets:", error);
    }
  });

  browser.runtime.onStartup.addListener(() => {
    ensureEntitlementAlarm();
    runEntitlementHeartbeat();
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

    if (message.type === "CHECK_AUTH_STATUS") {
      checkAuthStatus().then(async (isAuthenticated) => {
        const authState = await getAuthState();
        sendResponse({ isAuthenticated, hasAccess: !!authState.hasAccess });
      });
      return true;
    }

    if (message.type === "GET_SNIPPETS") {
      console.log("[LoadFast] Received GET_SNIPPETS request");
      browser.storage.local.get(["snippets"], (result) => {
        if (browser.runtime.lastError) {
          console.error(
            "[LoadFast] Error fetching snippets:",
            browser.runtime.lastError
          );
          sendResponse({ error: browser.runtime.lastError });
          return;
        }

        // Ensure snippets are always returned as an array
        let snippets = Array.isArray(result.snippets) ? result.snippets : [];

        // Log the actual snippets for debugging
        console.log("[LoadFast] Raw snippets from storage:", result.snippets);
        console.log("[LoadFast] Processed snippets array:", snippets);

        // If no snippets found, initialize with default snippets
        if (snippets.length === 0) {
          snippets = DEFAULT_SNIPPETS;
          // Store default snippets
          browser.storage.local.set({ snippets: DEFAULT_SNIPPETS });
          console.log(
            "[LoadFast] No snippets found, using defaults:",
            DEFAULT_SNIPPETS
          );
        }

        console.log("[LoadFast] Sending snippets to content script:", snippets);
        sendResponse({ snippets: snippets });
      });
      return true;
    }

    if (message.type === "STORE_AUTH_TOKEN") {
      (async () => {
        console.log("[LoadFast] Storing permanent auth token...");
        if (!message.token?.trim()) {
          console.error("[LoadFast] No token provided");
          sendResponse({ success: false, error: "No token provided" });
          return;
        }

        try {
          const isValid = await verifyToken(message.token);
          if (isValid) {
            console.log("[LoadFast] Token verified successfully");
            // Token verification already stored the token and updated auth state
            try {
              await snippetService.syncSnippets();
              sendResponse({ success: true });
            } catch (error) {
              console.error(
                "[LoadFast] Error syncing after token store:",
                error
              );
              sendResponse({ success: true }); // Still return success as auth worked
            }
          } else {
            console.error("[LoadFast] Token verification failed");
            await browser.storage.local.remove([
              "token",
              "isAuthenticated",
              "hasAccess",
              "isSubscribed",
              "planType",
              "subscriptionStatus",
              "subscriptionPeriodEnd",
              "isTrialing",
              "trialEndsAt",
              "billingStartsAt",
              "entitlementReason",
              "lastEntitlementCheckAt",
              "userEmail",
            ]);
            sendResponse({ success: false, error: "Invalid token" });
          }
        } catch (error) {
          console.error("[LoadFast] Token verification error:", error);
          sendResponse({ success: false, error: "Token verification error" });
        }
      })();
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
      browser.runtime.sendMessage({ type: "EXTENSION_UPDATED" });
      return true;
    }
  });

  // Clean up initialized tabs when they're closed
  browser.tabs.onRemoved.addListener((tabId) => {
    initializedTabs.delete(tabId);
    console.log(`[LoadFast] Cleaned up tab ${tabId}`);
  });
});
