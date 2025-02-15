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
}

export async function getAuthState(): Promise<AuthState> {
  try {
    const { authToken } = await chrome.storage.sync.get("authToken");
    return {
      isAuthenticated: !!authToken,
      token: authToken || null,
    };
  } catch (error) {
    console.error("Error getting auth state:", error);
    return {
      isAuthenticated: false,
      token: null,
    };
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
