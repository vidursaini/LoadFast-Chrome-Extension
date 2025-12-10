import { adapter, Snippet } from "./adapter";

// Cache key for localStorage
const SNIPPETS_CACHE_KEY = "loadfast_snippets_cache";

export const snippetService = {
  // Get cached snippets from localStorage
  getCachedSnippets(): Snippet[] {
    try {
      const cached = localStorage.getItem(SNIPPETS_CACHE_KEY);
      return cached ? JSON.parse(cached) : [];
    } catch (error) {
      console.error("[LoadFast] Error reading snippet cache:", error);
      return [];
    }
  },

  // Save snippets to localStorage cache
  cacheSnippets(snippets: Snippet[]): void {
    try {
      localStorage.setItem(SNIPPETS_CACHE_KEY, JSON.stringify(snippets));
      console.log("[LoadFast] Cached", snippets.length, "snippets to localStorage");
    } catch (error) {
      console.error("[LoadFast] Error caching snippets:", error);
    }
  },

  // Stale-while-revalidate: return cache instantly, always refresh in background
  async getSnippetsWithRefresh(
    onUpdate?: (snippets: Snippet[]) => void
  ): Promise<Snippet[]> {
    // 1. Return cached immediately
    const cached = this.getCachedSnippets();
    console.log("[LoadFast] Returning cached snippets:", cached.length);

    // 2. Fetch fresh in background (don't await)
    this.getSnippets().then((fresh) => {
      // Cache the fresh data
      this.cacheSnippets(fresh);
      // Update UI if different
      if (onUpdate && JSON.stringify(fresh) !== JSON.stringify(cached)) {
        console.log("[LoadFast] Snippets changed, updating UI");
        onUpdate(fresh);
      }
    }).catch((error) => {
      console.error("[LoadFast] Background snippet refresh failed:", error);
    });

    return cached;
  },
  // Fetch all snippets from local storage/YAML
  async fetchSnippets(): Promise<Snippet[]> {
    try {
      return await adapter.getSnippets();
    } catch (error) {
      console.error("[LoadFast] Error fetching snippets:", error);
      return [];
    }
  },

  // Fetch snippets from server and merge with local
  async fetchSnippetsFromServer(): Promise<Snippet[]> {
    try {
      const token = await adapter.getAuthToken();
      if (!token) {
        console.log("[LoadFast] No auth token, falling back to local snippets");
        return await adapter.getSnippets();
      }

      console.log("[LoadFast] Fetching snippets from server...");
      const serverSnippets = await adapter.fetchSnippetsFromServer(token);
      console.log(`[LoadFast] Fetched ${serverSnippets.length} snippets from server`);
      return serverSnippets;
    } catch (error) {
      console.error("[LoadFast] Error fetching from server, falling back to local:", error);
      return await adapter.getSnippets();
    }
  },

  // Create a new snippet (local + server sync)
  async createSnippet(snippetData: Omit<Snippet, "id">): Promise<Snippet> {
    try {
      // First create locally for fast UI response
      const localSnippet = await adapter.createSnippet(snippetData);
      console.log("[LoadFast] Created snippet locally:", localSnippet.id);

      let resultSnippet = localSnippet;

      // Then sync to server in background
      const token = await adapter.getAuthToken();
      if (token) {
        try {
          const serverSnippet = await adapter.createSnippetOnServer(localSnippet, token);
          console.log("[LoadFast] Synced snippet to server:", serverSnippet.id);

          // If server returned a different ID (MongoDB _id), update local
          if (serverSnippet.id !== localSnippet.id) {
            await adapter.updateSnippet(serverSnippet);
            resultSnippet = serverSnippet;
          } else {
            resultSnippet = serverSnippet;
          }
        } catch (syncError) {
          console.error("[LoadFast] Failed to sync to server:", syncError);
          // Return local snippet even if sync fails - data is still saved locally
        }
      } else {
        console.warn("[LoadFast] No auth token, snippet saved locally only");
      }

      // Update localStorage cache with all snippets
      const allSnippets = await adapter.getSnippets();
      this.cacheSnippets(allSnippets);

      return resultSnippet;
    } catch (error) {
      console.error("[LoadFast] Error creating snippet:", error);
      throw error;
    }
  },

  // Update an existing snippet (local + server sync)
  async updateSnippet(snippet: Snippet): Promise<Snippet> {
    try {
      // First update locally for fast UI response
      const localSnippet = await adapter.updateSnippet(snippet);
      console.log("[LoadFast] Updated snippet locally:", localSnippet.id);

      // Then sync to server in background
      const token = await adapter.getAuthToken();
      if (token) {
        try {
          await adapter.updateSnippetOnServer(snippet, token);
          console.log("[LoadFast] Synced update to server:", snippet.id);
        } catch (syncError) {
          console.error("[LoadFast] Failed to sync update to server:", syncError);
          // Continue even if sync fails - data is still saved locally
        }
      } else {
        console.warn("[LoadFast] No auth token, update saved locally only");
      }

      // Update localStorage cache with all snippets
      const allSnippets = await adapter.getSnippets();
      this.cacheSnippets(allSnippets);

      return localSnippet;
    } catch (error) {
      console.error("[LoadFast] Error updating snippet:", error);
      throw error;
    }
  },

  // Delete a snippet (local + server sync)
  async deleteSnippet(id: string): Promise<void> {
    try {
      // First delete locally for fast UI response
      await adapter.deleteSnippet(id);
      console.log("[LoadFast] Deleted snippet locally:", id);

      // Then sync to server in background
      const token = await adapter.getAuthToken();
      if (token) {
        try {
          await adapter.deleteSnippetOnServer(id, token);
          console.log("[LoadFast] Synced deletion to server:", id);
        } catch (syncError) {
          console.error("[LoadFast] Failed to sync deletion to server:", syncError);
          // Continue even if sync fails - data is still deleted locally
        }
      } else {
        console.warn("[LoadFast] No auth token, deletion saved locally only");
      }

      // Update localStorage cache with remaining snippets
      const allSnippets = await adapter.getSnippets();
      this.cacheSnippets(allSnippets);
    } catch (error) {
      console.error("[LoadFast] Error deleting snippet:", error);
      throw error;
    }
  },

  // Sync snippets - fetch from server and update local
  async syncSnippets(): Promise<Snippet[]> {
    try {
      const token = await adapter.getAuthToken();
      if (!token) {
        console.log("[LoadFast] No auth token, cannot sync");
        return await adapter.getSnippets();
      }

      console.log("[LoadFast] Syncing snippets from server...");
      const serverSnippets = await adapter.fetchSnippetsFromServer(token);
      console.log(`[LoadFast] Synced ${serverSnippets.length} snippets from server`);

      return serverSnippets;
    } catch (error) {
      console.error("[LoadFast] Error syncing snippets:", error);
      return await adapter.getSnippets();
    }
  },

  // Get snippets - prefer server, fallback to local
  async getSnippets(): Promise<Snippet[]> {
    try {
      const token = await adapter.getAuthToken();
      if (token) {
        // Try to get from server first
        try {
          const serverSnippets = await adapter.fetchSnippetsFromServer(token);
          console.log(`[LoadFast] Got ${serverSnippets.length} snippets from server`);
          // Cache the fresh server data
          this.cacheSnippets(serverSnippets);
          return serverSnippets;
        } catch (serverError) {
          console.warn("[LoadFast] Server fetch failed, using local:", serverError);
        }
      }
      // Fallback to local
      const localSnippets = await adapter.getSnippets();
      // Cache local snippets too
      this.cacheSnippets(localSnippets);
      return localSnippets;
    } catch (error) {
      console.error("[LoadFast] Error getting snippets:", error);
      return [];
    }
  },
};
