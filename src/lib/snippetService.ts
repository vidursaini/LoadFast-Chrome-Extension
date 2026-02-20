import { config } from "../config";
import {
  getAuthState,
  refreshEntitlementSnapshot,
  requireEntitledForWrite,
} from "./auth";
import DOMPurify from "dompurify";
import { EntitlementRequiredError } from "./entitlement";

interface Snippet {
  id: string;
  trigger: string;
  label: string;
  content: string;
  category: string;
  type: "text" | "code" | "template" | "message";
  isFavorite: boolean;
}

// Convert MongoDB snippet to extension format
const convertToExtensionFormat = (snippet: any): Snippet => {
  // Make sure we always have a label, using trigger as fallback
  const label = snippet.label || snippet.trigger || "";

  return {
    id: snippet._id,
    trigger: snippet.trigger,
    label, // Use the processed label
    content: snippet.content,
    category: snippet.category,
    type: snippet.type || "text",
    isFavorite: snippet.isFavorite || false,
  };
};

// Convert extension snippet to MongoDB format
const convertToMongoFormat = (snippet: Snippet) => {
  // Make sure we always have a label, using trigger as fallback
  const label = snippet.label || snippet.trigger;

  return {
    _id: snippet.id,
    trigger: snippet.trigger,
    label, // Use the processed label
    content: snippet.content,
    category: snippet.category,
    type: snippet.type,
    isFavorite: snippet.isFavorite,
  };
};

export const snippetService = {
  async handleWriteError(response: Response, token: string): Promise<never> {
    let payload: any = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (response.status === 402 || payload?.code === "ENTITLEMENT_REQUIRED") {
      await refreshEntitlementSnapshot(token);
      throw new EntitlementRequiredError(payload?.reason || "NOT_ENTITLED");
    }

    throw new Error(
      payload?.error || `Request failed: ${response.status} ${response.statusText}`
    );
  },

  // Fetch all snippets from the backend
  async fetchSnippets(): Promise<Snippet[]> {
    const MAX_RETRIES = 3;
    const RETRY_DELAY = 1000; // 1 second
    let retries = 0;

    while (retries < MAX_RETRIES) {
      try {
        const authState = await getAuthState();
        if (!authState.token) {
          throw new Error("No auth token available");
        }

        console.log(
          `[LoadFast] Fetching snippets from server (attempt ${
            retries + 1
          }/${MAX_RETRIES})...`
        );
        const response = await fetch(`${config.baseUrl}/api/snippets`, {
          headers: {
            Authorization: `Bearer ${authState.token}`,
            "Cache-Control": "no-cache, no-store",
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          credentials: "include",
          cache: "no-store",
          mode: "cors",
        });

        if (!response.ok) {
          throw new Error(`Failed to fetch snippets: ${response.statusText}`);
        }

        const snippets = await response.json();
        const extensionSnippets = snippets.map(convertToExtensionFormat);

        // Update chrome.storage.local with the latest snippets
        await chrome.storage.local.set({ snippets: extensionSnippets });
        console.log(
          "[LoadFast] Snippets fetched and stored successfully:",
          extensionSnippets.length
        );

        return extensionSnippets;
      } catch (error) {
        retries++;
        console.error(
          `[LoadFast] Error fetching snippets (attempt ${retries}/${MAX_RETRIES}):`,
          error
        );

        // Log detailed network error information
        if (error instanceof TypeError && error.message === "Failed to fetch") {
          console.log(
            "[LoadFast] Network error when fetching snippets - this could be due to:"
          );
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

        // If we've reached max retries, use local snippets
        if (retries >= MAX_RETRIES) {
          console.error(
            "[LoadFast] Maximum retry attempts reached for fetching snippets"
          );

          // Return any local snippets as fallback
          try {
            const { snippets = [] } = await chrome.storage.local.get(
              "snippets"
            );
            console.log(
              "[LoadFast] Using local snippets as fallback:",
              snippets.length
            );
            return snippets;
          } catch (storageError) {
            console.error(
              "[LoadFast] Failed to get local snippets:",
              storageError
            );
            return [];
          }
        }

        // Wait before retrying with exponential backoff
        await new Promise((resolve) =>
          setTimeout(resolve, RETRY_DELAY * Math.pow(2, retries - 1))
        );
      }
    }

    // This should never be reached but TypeScript needs a return
    return [];
  },

  // Create a new snippet
  async createSnippet(snippetData: Omit<Snippet, "id">): Promise<Snippet> {
    const MAX_RETRIES = 3;
    const RETRY_DELAY = 1000;
    let retries = 0;

    while (retries < MAX_RETRIES) {
      try {
        const authState = await requireEntitledForWrite();

        console.log(
          `[LoadFast] Creating snippet (attempt ${
            retries + 1
          }/${MAX_RETRIES})...`
        );

        // Create snippet in the backend
        const response = await fetch(`${config.baseUrl}/api/snippets`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${authState.token}`,
            "Cache-Control": "no-cache, no-store",
          },
          credentials: "include",
          cache: "no-store",
          mode: "cors",
          body: JSON.stringify({
            ...snippetData,
            content: DOMPurify.sanitize(snippetData.content),
          }),
        });

        if (!response.ok) {
          await this.handleWriteError(response, authState.token!);
        }

        const createdSnippet = await response.json();
        const extensionSnippet = convertToExtensionFormat(createdSnippet);

        // Update chrome.storage.local with the new snippet
        const { snippets = [] } = await chrome.storage.local.get("snippets");
        await chrome.storage.local.set({
          snippets: [...snippets, extensionSnippet],
        });

        return extensionSnippet;
      } catch (error) {
        console.error(
          `[LoadFast] Error creating snippet (attempt ${
            retries + 1
          }/${MAX_RETRIES}):`,
          error
        );

        if (retries < MAX_RETRIES - 1) {
          await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY));
          retries++;
        } else {
          throw error;
        }
      }
    }

    // This line should never be reached due to the throw in the catch block
    throw new Error("Failed to create snippet after maximum retries");
  },

  // Update an existing snippet
  async updateSnippet(snippet: Snippet): Promise<Snippet> {
    const MAX_RETRIES = 3;
    const RETRY_DELAY = 1000;
    let retries = 0;

    while (retries < MAX_RETRIES) {
      try {
        const authState = await requireEntitledForWrite();

        console.log(
          `[LoadFast] Updating snippet (attempt ${
            retries + 1
          }/${MAX_RETRIES})...`
        );

        // Create a fresh object to avoid any reference issues
        const mongoSnippet = {
          _id: snippet.id,
          trigger: snippet.trigger,
          label: snippet.label, // Ensure label is included
          content: DOMPurify.sanitize(snippet.content),
          category: snippet.category,
          type: snippet.type,
          isFavorite: snippet.isFavorite,
        };

        // Actual update request
        const response = await fetch(`${config.baseUrl}/api/snippets`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            Authorization: `Bearer ${authState.token}`,
            "Cache-Control": "no-cache, no-store",
          },
          credentials: "include",
          cache: "no-store",
          mode: "cors",
          body: JSON.stringify(mongoSnippet),
        });

        if (!response.ok) {
          await this.handleWriteError(response, authState.token!);
        }

        const updatedSnippet = await response.json();

        // Force label to be present in the extension format
        const extensionSnippet = {
          ...convertToExtensionFormat(updatedSnippet),
          label: updatedSnippet.label || updatedSnippet.trigger, // Ensure label is never empty
        };

        // Update chrome.storage.local with the updated snippet
        const { snippets = [] } = await chrome.storage.local.get("snippets");

        // Create a completely new array for the updated snippets to avoid reference issues
        const updatedSnippets = snippets.map((s: Snippet) => {
          if (s.id === extensionSnippet.id) {
            return { ...extensionSnippet }; // Create a new object to avoid reference issues
          }
          return { ...s }; // Create new object for all items to avoid reference issues
        });

        await chrome.storage.local.set({ snippets: updatedSnippets });

        return extensionSnippet;
      } catch (error) {
        console.error(
          `[LoadFast] Error updating snippet (attempt ${
            retries + 1
          }/${MAX_RETRIES}):`,
          error
        );

        if (retries < MAX_RETRIES - 1) {
          await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY));
          retries++;
        } else {
          throw error;
        }
      }
    }

    // This line should never be reached due to the throw in the catch block
    throw new Error("Failed to update snippet after maximum retries");
  },

  // Delete a snippet
  async deleteSnippet(id: string): Promise<void> {
    const MAX_RETRIES = 3;
    const RETRY_DELAY = 1000;
    let retries = 0;

    while (retries < MAX_RETRIES) {
      try {
        const authState = await requireEntitledForWrite();

        console.log(
          `[LoadFast] Deleting snippet (attempt ${
            retries + 1
          }/${MAX_RETRIES}): ${id}`
        );

        // Use the same endpoint pattern as updateSnippet
        const deleteUrl = `${config.baseUrl}/api/snippets`;
        console.log(`[LoadFast] Delete URL: ${deleteUrl}`);

        // Send the id in the body in the format expected by the backend
        const response = await fetch(deleteUrl, {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            Authorization: `Bearer ${authState.token}`,
            "Cache-Control": "no-cache, no-store",
          },
          credentials: "include",
          cache: "no-store",
          mode: "cors",
          body: JSON.stringify({ id: id }), // Use { id: id } format expected by the backend
        });

        console.log(`[LoadFast] Delete response status: ${response.status}`);

        if (!response.ok) {
          await this.handleWriteError(response, authState.token!);
        }

        // Update chrome.storage.local by removing the deleted snippet
        const { snippets = [] } = await chrome.storage.local.get("snippets");
        console.log(
          `[LoadFast] Updating local storage after deletion. Before: ${snippets.length} snippets`
        );

        const updatedSnippets = snippets.filter(
          (snippet: Snippet) => snippet.id !== id
        );

        console.log(
          `[LoadFast] After filtering: ${updatedSnippets.length} snippets`
        );
        await chrome.storage.local.set({ snippets: updatedSnippets });
        console.log(`[LoadFast] Local storage updated after deletion`);

        return;
      } catch (error) {
        console.error(
          `[LoadFast] Error deleting snippet (attempt ${
            retries + 1
          }/${MAX_RETRIES}):`,
          error
        );

        if (retries < MAX_RETRIES - 1) {
          await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY));
          retries++;
        } else {
          throw error;
        }
      }
    }

    // This line should never be reached due to the throw in the catch block
    throw new Error("Failed to delete snippet after maximum retries");
  },

  // Sync snippets between backend and local storage
  async syncSnippets(): Promise<Snippet[]> {
    try {
      // Fetch snippets from backend
      const backendSnippets = await this.fetchSnippets();

      // Get local snippets from chrome.storage.local
      const { snippets: localSnippets = [] } = await chrome.storage.local.get(
        "snippets"
      );

      // Update chrome.storage.local with the latest snippets
      await chrome.storage.local.set({ snippets: backendSnippets });

      return backendSnippets;
    } catch (error) {
      console.error("[LoadFast] Error syncing snippets:", error);
      return [];
    }
  },

  // Get snippets for extension
  async getSnippets(): Promise<Snippet[]> {
    try {
      const { snippets = [] } = await chrome.storage.local.get("snippets");
      return snippets;
    } catch (error) {
      console.error("[LoadFast] Error getting snippets:", error);
      return [];
    }
  },

  // Merge snippets from backend and extension
  async mergeSnippets(): Promise<void> {
    try {
      // Get backend snippets
      const backendSnippets = await this.fetchSnippets();

      // Get extension snippets
      const { snippets: extensionSnippets = [] } =
        await chrome.storage.local.get("snippets");

      // Update chrome.storage.local with the merged snippets
      await chrome.storage.local.set({ snippets: backendSnippets });
    } catch (error) {
      console.error("[LoadFast] Error merging snippets:", error);
    }
  },
};
