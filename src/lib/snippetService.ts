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
    try {
      const authState = await getAuthState();
      if (!authState.token) {
        throw new Error("No auth token available");
      }

      const response = await fetch(`${config.baseUrl}/api/snippets`, {
        headers: {
          Authorization: `Bearer ${authState.token}`,
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch snippets: ${response.statusText}`);
      }

      const snippets = await response.json();
      const extensionSnippets = snippets.map(convertToExtensionFormat);

      // Update chrome.storage.sync with the latest snippets
      await chrome.storage.sync.set({ snippets: extensionSnippets });

      return extensionSnippets;
    } catch (error) {
      console.error("[LoadFast] Error fetching snippets:", error);
      throw error;
    }
  },

  // Create a new snippet
  async createSnippet(snippet: Omit<Snippet, "id">): Promise<Snippet> {
    try {
      const authState = await getAuthState();
      if (!authState.token) {
        throw new Error("No auth token available");
      }

      const response = await fetch(`${config.baseUrl}/api/snippets`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authState.token}`,
        },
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
      console.error("[LoadFast] Error creating snippet:", error);
      throw error;
    }
  },

  // Update an existing snippet
  async updateSnippet(snippet: Snippet): Promise<Snippet> {
    try {
      const authState = await getAuthState();
      if (!authState.token) {
        throw new Error("No auth token available");
      }

      const response = await fetch(`${config.baseUrl}/api/snippets`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authState.token}`,
        },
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
      console.error("[LoadFast] Error updating snippet:", error);
      throw error;
    }
  },

  // Delete a snippet
  async deleteSnippet(snippetId: string): Promise<void> {
    try {
      const authState = await getAuthState();
      if (!authState.token) {
        throw new Error("No auth token available");
      }

      const response = await fetch(`${config.baseUrl}/api/snippets`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authState.token}`,
        },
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
    } catch (error) {
      console.error("[LoadFast] Error deleting snippet:", error);
      throw error;
    }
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
