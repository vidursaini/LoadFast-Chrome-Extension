import { config } from "../config";

// Get the base URL based on environment
const getBaseUrl = () => {
  // In development, use localhost
  if (process.env.NODE_ENV === "development") {
    return "http://localhost:3000";
  }
  // In production, use your actual domain
  return "https://your-domain.com";
};

export interface AuthState {
  isAuthenticated: boolean;
  token: string | null;
  userEmail?: string;
  hasAccess?: boolean;
  isSubscribed?: boolean;
  lastRefresh?: number;
}

export async function verifyToken(token: string): Promise<boolean> {
  try {
    console.log("[LoadFast] Verifying token with server...");
    const response = await fetch(
      `${config.baseUrl}${config.auth.extensionEndpoint}`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ token }),
      }
    );

    const data = await response.json();
    console.log("[LoadFast] Token verification response:", data);

    if (!response.ok) {
      console.error("[LoadFast] Token verification failed:", data);
      return false;
    }

    if (data.valid && data.user.hasAccess && data.user.isSubscribed) {
      console.log("[LoadFast] Token verified successfully");
      // Update storage with latest user data
      await chrome.storage.local.set({
        isAuthenticated: true,
        token,
        userEmail: data.user.email,
        hasAccess: data.user.hasAccess,
        isSubscribed: data.user.isSubscribed,
        lastRefresh: Date.now(),
      });
      return true;
    }

    console.log("[LoadFast] Token invalid or user does not have access:", data);
    return false;
  } catch (error) {
    console.error("[LoadFast] Token verification error:", error);
    return false;
  }
}

export async function checkAuthStatus(): Promise<boolean> {
  try {
    console.log("[LoadFast] Checking auth status...");
    const state = await getAuthState();

    if (!state.token) {
      console.log("[LoadFast] No auth token found");
      return false;
    }

    const isValid = await verifyToken(state.token);
    console.log("[LoadFast] Auth status:", { isValid });

    // Update extension UI based on auth status
    chrome.runtime.sendMessage({
      type: "UPDATE_AUTH_STATUS",
      isAuthenticated: isValid,
    });

    if (!isValid) {
      await clearAuthState();
    }

    return isValid;
  } catch (error) {
    console.error("[LoadFast] Auth status check error:", error);
    await clearAuthState();
    return false;
  }
}

export async function authenticateExtension(): Promise<boolean> {
  try {
    console.log("[LoadFast] Authenticating extension...");
    const response = await fetch(
      `${config.baseUrl}${config.auth.extensionEndpoint}`,
      {
        method: "GET",
        credentials: "include",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error("[LoadFast] Authentication failed:", {
        status: response.status,
        statusText: response.statusText,
        error: errorText,
      });
      throw new Error(
        `Authentication failed: ${response.status} - ${errorText}`
      );
    }

    const data = await response.json();
    console.log("[LoadFast] Auth response:", data);

    if (data.token) {
      const authState: AuthState = {
        isAuthenticated: true,
        token: data.token,
        userEmail: data.user?.email,
        hasAccess: data.user?.hasAccess,
        isSubscribed: data.user?.isSubscribed,
        lastRefresh: Date.now(),
      };

      await chrome.storage.local.set(authState);
      console.log("[LoadFast] Extension authenticated successfully", authState);

      // Notify UI of authentication status
      chrome.runtime.sendMessage({
        type: "UPDATE_AUTH_STATUS",
        isAuthenticated: true,
      });

      return true;
    } else {
      console.log("[LoadFast] No token received from server");
      await clearAuthState();
      chrome.runtime.sendMessage({
        type: "UPDATE_AUTH_STATUS",
        isAuthenticated: false,
      });
      return false;
    }
  } catch (error) {
    console.error("[LoadFast] Authentication error:", error);
    await clearAuthState();
    chrome.runtime.sendMessage({
      type: "UPDATE_AUTH_STATUS",
      isAuthenticated: false,
    });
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
      "isSubscribed",
      "lastRefresh",
    ]);

    return {
      isAuthenticated: !!state.token,
      token: state.token || null,
      userEmail: state.userEmail,
      hasAccess: state.hasAccess,
      isSubscribed: state.isSubscribed,
      lastRefresh: state.lastRefresh,
    };
  } catch (error) {
    console.error("[LoadFast] Error getting auth state:", error);
    return {
      isAuthenticated: false,
      token: null,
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
      "isSubscribed",
      "lastRefresh",
    ]);
    // Notify UI of authentication status change
    chrome.runtime.sendMessage({
      type: "UPDATE_AUTH_STATUS",
      isAuthenticated: false,
    });
  } catch (error) {
    console.error("[LoadFast] Error clearing auth state:", error);
  }
}

export async function setAuthToken(token: string): Promise<void> {
  try {
    await chrome.storage.sync.set({ authToken: token });
  } catch (error) {
    console.error("Error setting auth token:", error);
    throw error;
  }
}

export async function clearAuthToken(): Promise<void> {
  try {
    await chrome.storage.sync.remove("authToken");
  } catch (error) {
    console.error("Error clearing auth token:", error);
    throw error;
  }
}

export async function verifyAuthToken(): Promise<boolean> {
  try {
    const { authToken } = await chrome.storage.sync.get("authToken");
    if (!authToken) return false;

    const response = await fetch(`${config.baseUrl}/api/auth/extension`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ token: authToken }),
    });

    if (!response.ok) {
      await clearAuthToken();
      return false;
    }

    const { valid } = await response.json();
    if (!valid) {
      await clearAuthToken();
    }
    return valid;
  } catch (error) {
    console.error("Error verifying auth token:", error);
    return false;
  }
}
