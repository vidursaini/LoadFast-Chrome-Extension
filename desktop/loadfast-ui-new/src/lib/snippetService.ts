import { adapter, Snippet } from "./adapter";

export const snippetService = {
  // Fetch all snippets (from local storage/YAML via adapter)
  async fetchSnippets(): Promise<Snippet[]> {
    try {
      return await adapter.getSnippets();
    } catch (error) {
      console.error("[LoadFast] Error fetching snippets:", error);
      return [];
    }
  },

  // Create a new snippet
  async createSnippet(snippetData: Omit<Snippet, "id">): Promise<Snippet> {
    try {
      return await adapter.createSnippet(snippetData);
    } catch (error) {
      console.error("[LoadFast] Error creating snippet:", error);
      throw error;
    }
  },

  // Update an existing snippet
  async updateSnippet(snippet: Snippet): Promise<Snippet> {
    try {
      return await adapter.updateSnippet(snippet);
    } catch (error) {
      console.error("[LoadFast] Error updating snippet:", error);
      throw error;
    }
  },

  // Delete a snippet
  async deleteSnippet(id: string): Promise<void> {
    try {
      await adapter.deleteSnippet(id);
    } catch (error) {
      console.error("[LoadFast] Error deleting snippet:", error);
      throw error;
    }
  },

  // Sync snippets (trigger background sync)
  async syncSnippets(): Promise<void> {
    try {
      await adapter.syncSnippets();
    } catch (error) {
      console.error("[LoadFast] Error syncing snippets:", error);
    }
  },

  // Get snippets (alias for fetchSnippets)
  async getSnippets(): Promise<Snippet[]> {
    return this.fetchSnippets();
  },
};
