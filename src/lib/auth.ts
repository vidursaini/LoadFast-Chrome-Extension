import { config } from "../config";
import { EntitlementRequiredError } from "./entitlement";

const AUTH_STORAGE_KEYS = [
  "isAuthenticated",
  "token",
  "userEmail",
  "hasAccess",
  "planType",
  "isSubscribed",
  "subscriptionStatus",
  "subscriptionPeriodEnd",
  "isTrialing",
  "trialEndsAt",
  "billingStartsAt",
  "entitlementReason",
  "lastEntitlementCheckAt",
] as const;

export interface AuthState {
  isAuthenticated: boolean;
  token: string | null;
  userEmail?: string;
  hasAccess: boolean;
  planType?: string | null;
  isSubscribed?: boolean;
  subscriptionStatus?: string | null;
  subscriptionPeriodEnd?: string | null;
  isTrialing?: boolean;
  trialEndsAt?: string | null;
  billingStartsAt?: string | null;
  entitlementReason?: string | null;
  lastEntitlementCheckAt?: number | null;
}

function coerceBoolean(value: unknown): boolean {
  return value === true;
}

function buildStorageState(token: string, data: any) {
  return {
    isAuthenticated: true,
    token,
    userEmail: data.email || "User",
    hasAccess: coerceBoolean(data.hasAccess),
    planType: data.planType ?? null,
    isSubscribed: coerceBoolean(data.isSubscribed),
    subscriptionStatus: data.subscriptionStatus ?? null,
    subscriptionPeriodEnd: data.subscriptionPeriodEnd ?? null,
    isTrialing: coerceBoolean(data.isTrialing),
    trialEndsAt: data.trialEndsAt ?? null,
    billingStartsAt: data.billingStartsAt ?? null,
    entitlementReason: data.entitlementReason ?? null,
    lastEntitlementCheckAt: Date.now(),
  };
}

export async function verifyToken(token: string): Promise<boolean> {
  const MAX_RETRIES = 3;
  const RETRY_DELAY = 1000;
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
          "Cache-Control": "no-cache, no-store",
        },
        credentials: "include",
        cache: "no-store",
        mode: "cors",
      });

      const data = await response.json();
      console.log("[LoadFast] Token verification response:", data);

      if (!response.ok) {
        console.error("[LoadFast] Token verification failed:", data);
        return false;
      }

      const isAuthenticated = !!data.userId;
      if (!isAuthenticated) {
        return false;
      }

      const nextState = buildStorageState(token, data);
      await chrome.storage.local.set(nextState);

      chrome.runtime.sendMessage({
        type: "UPDATE_AUTH_STATUS",
        isAuthenticated: true,
        hasAccess: nextState.hasAccess,
      });

      return true;
    } catch (error) {
      retries++;
      console.error(
        `[LoadFast] Token verification error (attempt ${retries}/${MAX_RETRIES}):`,
        error
      );

      if (retries >= MAX_RETRIES) {
        console.error("[LoadFast] Maximum retry attempts reached");
        return false;
      }

      await new Promise((resolve) =>
        setTimeout(resolve, RETRY_DELAY * Math.pow(2, retries - 1))
      );
    }
  }

  return false;
}

export async function refreshEntitlementSnapshot(
  tokenOverride?: string
): Promise<AuthState | null> {
  const current = await getAuthState();
  const token = tokenOverride || current.token;
  if (!token) return null;

  const ok = await verifyToken(token);
  if (!ok) return null;
  return getAuthState();
}

export async function requireEntitledForWrite(): Promise<AuthState> {
  const state = await getAuthState();
  if (!state.token) {
    throw new Error("No auth token available");
  }

  if (!state.hasAccess) {
    throw new EntitlementRequiredError(
      state.entitlementReason || "NOT_ENTITLED"
    );
  }

  return state;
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

    if (!isValid) {
      await clearAuthState();
      return false;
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

    if (state.token) {
      console.log("[LoadFast] Found stored token, verifying...");
      const isValid = await verifyToken(state.token);
      if (isValid) {
        return true;
      }
    }

    if (shouldOpenSettings) {
      console.log("[LoadFast] No valid token, redirecting to settings page");
      const settingsUrl = `${config.baseUrl}/settings`;
      await chrome.tabs.create({ url: settingsUrl });
    } else {
      console.log("[LoadFast] No valid token, but skipping redirect");
    }

    await clearAuthState();
    return false;
  } catch (error) {
    console.error("[LoadFast] Authentication error:", error);
    return false;
  }
}

export async function getAuthState(): Promise<AuthState> {
  try {
    const state = await chrome.storage.local.get([...AUTH_STORAGE_KEYS]);

    return {
      isAuthenticated: !!state.token,
      token: state.token || null,
      userEmail: state.userEmail,
      hasAccess: coerceBoolean(state.hasAccess),
      planType: state.planType ?? null,
      isSubscribed: coerceBoolean(state.isSubscribed),
      subscriptionStatus: state.subscriptionStatus ?? null,
      subscriptionPeriodEnd: state.subscriptionPeriodEnd ?? null,
      isTrialing: coerceBoolean(state.isTrialing),
      trialEndsAt: state.trialEndsAt ?? null,
      billingStartsAt: state.billingStartsAt ?? null,
      entitlementReason: state.entitlementReason ?? null,
      lastEntitlementCheckAt: state.lastEntitlementCheckAt ?? null,
    };
  } catch (error) {
    console.error("[LoadFast] Error getting auth state:", error);
    return {
      isAuthenticated: false,
      token: null,
      hasAccess: false,
      planType: null,
      isSubscribed: false,
      subscriptionStatus: null,
      subscriptionPeriodEnd: null,
      isTrialing: false,
      trialEndsAt: null,
      billingStartsAt: null,
      entitlementReason: null,
      lastEntitlementCheckAt: null,
    };
  }
}

export async function clearAuthState(): Promise<void> {
  try {
    await chrome.storage.local.remove([...AUTH_STORAGE_KEYS]);
    chrome.runtime.sendMessage({
      type: "UPDATE_AUTH_STATUS",
      isAuthenticated: false,
      hasAccess: false,
    });
  } catch (error) {
    console.error("[LoadFast] Error clearing auth state:", error);
  }
}

export async function setAuthToken(token: string): Promise<void> {
  await verifyToken(token);
}
