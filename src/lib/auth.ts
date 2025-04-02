import { config } from "../config";

// Get the base URL based on environment
const getBaseUrl = () => {
  // In development, use localhost
  if (process.env.NODE_ENV === "development") {
    return "http://localhost:3000";
  }
  // In production, use your actual domain
  return "https://loadfast.store";
};

export interface AuthState {
  isAuthenticated: boolean;
  token: string | null;
  userEmail?: string;
  hasAccess: boolean;
}

export async function verifyToken(token: string): Promise<boolean> {
  const MAX_RETRIES = 3;
  const RETRY_DELAY = 1000; // 1 second

  let retries = 0;

  while (retries < MAX_RETRIES) {
    try {
      console.log(
        `[LoadFast] Verifying token with server... (attempt ${
          retries + 1
        }/${MAX_RETRIES})`
      );
      const response = await fetch(`${config.baseUrl}/api/token`, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "x-api-token": token,
          // Add cache control header
          "Cache-Control": "no-cache, no-store",
        },
        // Add credentials to ensure cookies are sent
        credentials: "include",
        // Disable cache
        cache: "no-store",
        // Add mode to handle CORS
        mode: "cors",
      });

      const data = await response.json();
      console.log("[LoadFast] Token verification response:", data);

      if (!response.ok) {
        console.error("[LoadFast] Token verification failed:", data);
        return false;
      }

      // Check for valid response according to server implementation
      const isValid = !!(data.userId && data.hasAccess);

      if (isValid) {
        console.log("[LoadFast] Token verified successfully");
        await chrome.storage.local.set({
          isAuthenticated: true,
          token,
          userEmail: data.email || "User",
          hasAccess: true,
        });

        // Notify UI of successful authentication
        chrome.runtime.sendMessage({
          type: "UPDATE_AUTH_STATUS",
          isAuthenticated: true,
        });

        return true;
      }

      console.log(
        "[LoadFast] Token invalid or user does not have access:",
        data
      );
      return false;
    } catch (error) {
      retries++;
      console.error(
        `[LoadFast] Token verification error (attempt ${retries}/${MAX_RETRIES}):`,
        error
      );

      // Log detailed network error information
      if (error instanceof TypeError && error.message === "Failed to fetch") {
        console.log("[LoadFast] Network error - this could be due to:");
        console.log(
          "- CORS issues: The server may not allow requests from the extension"
        );
        console.log(
          "- Cloudflare blocking: Security rules may be blocking the request"
        );
        console.log(
          "- Server unreachable: The server might be down or DNS issues"
        );
      }

      if (retries >= MAX_RETRIES) {
        console.error("[LoadFast] Maximum retry attempts reached");
        return false;
      }

      // Wait before retrying
      await new Promise((resolve) =>
        setTimeout(resolve, RETRY_DELAY * Math.pow(2, retries - 1))
      );
    }
  }

  return false;
}

export async function checkAuthStatus(): Promise<boolean> {
  try {
    console.log("[LoadFast] Checking auth status...");
    const state = await getAuthState();

    if (!state.token) {
      console.log("[LoadFast] No auth token found");
      return false;
    }

    if (!state.isAuthenticated) {
      const isValid = await verifyToken(state.token);
      console.log("[LoadFast] Auth status:", { isValid });

      chrome.runtime.sendMessage({
        type: "UPDATE_AUTH_STATUS",
        isAuthenticated: isValid,
      });

      if (!isValid) {
        await clearAuthState();
      }

      return isValid;
    }

    return true;
  } catch (error) {
    console.error("[LoadFast] Auth status check error:", error);
    await clearAuthState();
    return false;
  }
}

export async function authenticateExtension(
  shouldOpenSettings: boolean = false
): Promise<boolean> {
  try {
    console.log("[LoadFast] Authenticating extension...");
    const state = await getAuthState();

    // If we have a token, verify it
    if (state.token) {
      console.log("[LoadFast] Found stored token, verifying...");
      const isValid = await verifyToken(state.token);
      if (isValid) {
        return true;
      }
    }

    // Only open settings page if explicitly requested
    if (shouldOpenSettings) {
      console.log("[LoadFast] No valid token, redirecting to settings page");
      const settingsUrl = `${config.baseUrl}/settings`;
      await chrome.tabs.create({ url: settingsUrl });
    } else {
      console.log("[LoadFast] No valid token, but skipping redirect");
    }

    // Clear auth state since we don't have a valid token
    await clearAuthState();
    return false;
  } catch (error) {
    console.error("[LoadFast] Authentication error:", error);
    return false;
  }
}

export async function getAuthState(): Promise<AuthState> {
  try {
    const state = await chrome.storage.local.get([
      "isAuthenticated",
      "token",
      "userEmail",
      "hasAccess",
    ]);

    return {
      isAuthenticated: !!state.token,
      token: state.token || null,
      userEmail: state.userEmail,
      hasAccess: !!state.hasAccess,
    };
  } catch (error) {
    console.error("[LoadFast] Error getting auth state:", error);
    return {
      isAuthenticated: false,
      token: null,
      hasAccess: false,
    };
  }
}

export async function clearAuthState(): Promise<void> {
  try {
    await chrome.storage.local.remove([
      "isAuthenticated",
      "token",
      "userEmail",
      "hasAccess",
    ]);
    chrome.runtime.sendMessage({
      type: "UPDATE_AUTH_STATUS",
      isAuthenticated: false,
    });
  } catch (error) {
    console.error("[LoadFast] Error clearing auth state:", error);
  }
}

export async function setAuthToken(token: string): Promise<void> {
  // Keeping this for backward compatibility, but using verifyToken instead
  await verifyToken(token);
}
