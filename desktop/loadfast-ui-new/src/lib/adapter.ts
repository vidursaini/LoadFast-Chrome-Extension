import { invoke } from "@tauri-apps/api/core";

export interface Snippet {
  id: string;
  trigger: string;
  label: string;
  content: string;
  category: string;
  type: "text" | "code" | "template" | "message";
  isFavorite: boolean;
}

export interface PlatformAdapter {
  getSnippets(): Promise<Snippet[]>;
  createSnippet(snippet: Omit<Snippet, "id">): Promise<Snippet>;
  updateSnippet(snippet: Snippet): Promise<Snippet>;
  deleteSnippet(id: string): Promise<void>;
  getAuthToken(): Promise<string | null>;
  setAuthToken(token: string): Promise<void>;
  openUrl(url: string): Promise<void>;
  syncSnippets(): Promise<void>;
}

export class TauriAdapter implements PlatformAdapter {
  async getSnippets(): Promise<Snippet[]> {
    return invoke("get_snippets");
  }

  async createSnippet(snippet: Omit<Snippet, "id">): Promise<Snippet> {
    return invoke("create_snippet", { snippet });
  }

  async updateSnippet(snippet: Snippet): Promise<Snippet> {
    return invoke("update_snippet", { snippet });
  }

  async deleteSnippet(id: string): Promise<void> {
    return invoke("delete_snippet", { id });
  }

  async getAuthToken(): Promise<string | null> {
    return invoke("get_auth_token");
  }

  async setAuthToken(token: string): Promise<void> {
    return invoke("set_auth_token", { token });
  }

  async openUrl(url: string): Promise<void> {
    return invoke("open_url", { url });
  }

  async syncSnippets(): Promise<void> {
    return invoke("sync_snippets");
  }
}

// Export a singleton instance
export const adapter = new TauriAdapter();
