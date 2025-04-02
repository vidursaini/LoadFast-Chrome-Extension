import { config } from "../config";
import { getAuthState } from "./auth";

interface Snippet {
  id: string;
  trigger: string;
  content: string;
  category: string;
  type: "text" | "code" | "template" | "message";
  isFavorite: boolean;
}

// Convert MongoDB snippet to extension format
const convertToExtensionFormat = (snippet: any): Snippet => ({
  id: snippet._id,
  trigger: snippet.trigger,
  content: snippet.content,
  category: snippet.category,
  type: snippet.type || "text",
  isFavorite: snippet.isFavorite || false,
});

// Convert extension snippet to MongoDB format
const convertToMongoFormat = (snippet: Snippet) => ({
  _id: snippet.id,
  trigger: snippet.trigger,
  content: snippet.content,
  category: snippet.category,
  type: snippet.type,
  isFavorite: snippet.isFavorite,
});

export const snippetService = {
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

        // Update chrome.storage.sync with the latest snippets
        await chrome.storage.sync.set({ snippets: extensionSnippets });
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
            const { snippets = [] } = await chrome.storage.sync.get("snippets");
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
  async createSnippet(snippet: Omit<Snippet, "id">): Promise<Snippet> {
    const MAX_RETRIES = 3;
    const RETRY_DELAY = 1000;
    let retries = 0;

    while (retries < MAX_RETRIES) {
      try {
        const authState = await getAuthState();
        if (!authState.token) {
          throw new Error("No auth token available");
        }

        console.log(
          `[LoadFast] Creating snippet (attempt ${
            retries + 1
          }/${MAX_RETRIES})...`
        );
        const response = await fetch(`${config.baseUrl}/api/snippets`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            Authorization: `Bearer ${authState.token}`,
            "Cache-Control": "no-cache, no-store",
          },
          credentials: "include",
          cache: "no-store",
          mode: "cors",
          body: JSON.stringify(snippet),
        });

        if (!response.ok) {
          throw new Error(`Failed to create snippet: ${response.statusText}`);
        }

        const createdSnippet = await response.json();
        const extensionSnippet = convertToExtensionFormat(createdSnippet);

        // Update chrome.storage.sync with the new snippet
        const { snippets = [] } = await chrome.storage.sync.get("snippets");
        await chrome.storage.sync.set({
          snippets: [...snippets, extensionSnippet],
        });

        return extensionSnippet;
      } catch (error) {
        retries++;
        console.error(
          `[LoadFast] Error creating snippet (attempt ${retries}/${MAX_RETRIES}):`,
          error
        );

        if (error instanceof TypeError && error.message === "Failed to fetch") {
          console.log(
            "[LoadFast] Network error when creating snippet - likely CORS or Cloudflare issue"
          );
        }

        if (retries >= MAX_RETRIES) {
          console.error(
            "[LoadFast] Maximum retry attempts reached for creating snippet"
          );
          throw error;
        }

        await new Promise((resolve) =>
          setTimeout(resolve, RETRY_DELAY * Math.pow(2, retries - 1))
        );
      }
    }

    throw new Error("Failed to create snippet after maximum retries");
  },

  // Update an existing snippet
  async updateSnippet(snippet: Snippet): Promise<Snippet> {
    const MAX_RETRIES = 3;
    const RETRY_DELAY = 1000;
    let retries = 0;

    while (retries < MAX_RETRIES) {
      try {
        const authState = await getAuthState();
        if (!authState.token) {
          throw new Error("No auth token available");
        }

        console.log(
          `[LoadFast] Updating snippet (attempt ${
            retries + 1
          }/${MAX_RETRIES})...`
        );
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
          body: JSON.stringify(convertToMongoFormat(snippet)),
        });

        if (!response.ok) {
          throw new Error(`Failed to update snippet: ${response.statusText}`);
        }

        const updatedSnippet = await response.json();
        const extensionSnippet = convertToExtensionFormat(updatedSnippet);

        // Update chrome.storage.sync with the updated snippet
        const { snippets = [] } = await chrome.storage.sync.get("snippets");
        const updatedSnippets = snippets.map((s: Snippet) =>
          s.id === extensionSnippet.id ? extensionSnippet : s
        );
        await chrome.storage.sync.set({ snippets: updatedSnippets });

        return extensionSnippet;
      } catch (error) {
        retries++;
        console.error(
          `[LoadFast] Error updating snippet (attempt ${retries}/${MAX_RETRIES}):`,
          error
        );

        if (error instanceof TypeError && error.message === "Failed to fetch") {
          console.log(
            "[LoadFast] Network error when updating snippet - likely CORS or Cloudflare issue"
          );
        }

        if (retries >= MAX_RETRIES) {
          console.error(
            "[LoadFast] Maximum retry attempts reached for updating snippet"
          );
          throw error;
        }

        await new Promise((resolve) =>
          setTimeout(resolve, RETRY_DELAY * Math.pow(2, retries - 1))
        );
      }
    }

    throw new Error("Failed to update snippet after maximum retries");
  },

  // Delete a snippet
  async deleteSnippet(snippetId: string): Promise<void> {
    const MAX_RETRIES = 3;
    const RETRY_DELAY = 1000;
    let retries = 0;

    while (retries < MAX_RETRIES) {
      try {
        const authState = await getAuthState();
        if (!authState.token) {
          throw new Error("No auth token available");
        }

        console.log(
          `[LoadFast] Deleting snippet (attempt ${
            retries + 1
          }/${MAX_RETRIES})...`
        );
        const response = await fetch(`${config.baseUrl}/api/snippets`, {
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
          body: JSON.stringify({ id: snippetId }),
        });

        if (!response.ok) {
          throw new Error(`Failed to delete snippet: ${response.statusText}`);
        }

        // Update chrome.storage.sync by removing the deleted snippet
        const { snippets = [] } = await chrome.storage.sync.get("snippets");
        const updatedSnippets = snippets.filter(
          (s: Snippet) => s.id !== snippetId
        );
        await chrome.storage.sync.set({ snippets: updatedSnippets });

        return;
      } catch (error) {
        retries++;
        console.error(
          `[LoadFast] Error deleting snippet (attempt ${retries}/${MAX_RETRIES}):`,
          error
        );

        if (error instanceof TypeError && error.message === "Failed to fetch") {
          console.log(
            "[LoadFast] Network error when deleting snippet - likely CORS or Cloudflare issue"
          );
        }

        if (retries >= MAX_RETRIES) {
          console.error(
            "[LoadFast] Maximum retry attempts reached for deleting snippet"
          );
          throw error;
        }

        await new Promise((resolve) =>
          setTimeout(resolve, RETRY_DELAY * Math.pow(2, retries - 1))
        );
      }
    }

    throw new Error("Failed to delete snippet after maximum retries");
  },

  // Sync snippets between extension and backend
  async syncSnippets(): Promise<void> {
    try {
      const authState = await getAuthState();
      if (!authState.token) {
        console.log("[LoadFast] No auth token, skipping sync");
        return;
      }

      // Fetch snippets from backend
      const backendSnippets = await this.fetchSnippets();

      // Get current extension snippets
      const { snippets: extensionSnippets = [] } =
        await chrome.storage.sync.get("snippets");

      // Update chrome.storage.sync with the merged snippets
      await chrome.storage.sync.set({ snippets: backendSnippets });

      console.log("[LoadFast] Snippets synced successfully");
    } catch (error) {
      console.error("[LoadFast] Error syncing snippets:", error);
      throw error;
    }
  },
};
