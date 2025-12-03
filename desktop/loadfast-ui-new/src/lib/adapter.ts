import { invoke } from "@tauri-apps/api/core";
import type { EspansoVariable } from "../types";

export interface Snippet {
  id: string;
  trigger: string;
  label: string;
  content: string;
  category: string;
  type: "text" | "code" | "template" | "message";
  isFavorite: boolean;
  vars?: EspansoVariable[];
}

export interface PlatformAdapter {
  getSnippets(): Promise<Snippet[]>;
  createSnippet(snippet: Omit<Snippet, "id">): Promise<Snippet>;
  updateSnippet(snippet: Snippet): Promise<Snippet>;
  deleteSnippet(id: string): Promise<void>;
  getAuthToken(): Promise<string | null>;
  setAuthToken(token: string): Promise<void>;
  verifyToken(token: string): Promise<{ userId?: string; email?: string; hasAccess: boolean }>;
  openUrl(url: string): Promise<void>;
  syncSnippets(): Promise<void>;
  // API sync methods
  fetchSnippetsFromServer(token: string): Promise<Snippet[]>;
  createSnippetOnServer(snippet: Snippet, token: string): Promise<Snippet>;
  updateSnippetOnServer(snippet: Snippet, token: string): Promise<Snippet>;
  deleteSnippetOnServer(id: string, token: string): Promise<void>;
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

  async verifyToken(token: string): Promise<{ userId?: string; email?: string; hasAccess: boolean }> {
    return invoke("verify_token", { token });
  }

  async openUrl(url: string): Promise<void> {
    return invoke("open_url", { url });
  }

  async syncSnippets(): Promise<void> {
    return invoke("sync_snippets");
  }

  // API sync methods
  async fetchSnippetsFromServer(token: string): Promise<Snippet[]> {
    return invoke("fetch_snippets_from_server", { token });
  }

  async createSnippetOnServer(snippet: Snippet, token: string): Promise<Snippet> {
    return invoke("create_snippet_on_server", { snippet, token });
  }

  async updateSnippetOnServer(snippet: Snippet, token: string): Promise<Snippet> {
    return invoke("update_snippet_on_server", { snippet, token });
  }

  async deleteSnippetOnServer(id: string, token: string): Promise<void> {
    return invoke("delete_snippet_on_server", { id, token });
  }
}

// Export a singleton instance
export const adapter = new TauriAdapter();
