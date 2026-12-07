import DOMPurify from "dompurify";
import type { Snippet } from "../types.d";
import { newId, normalizeSnippet } from "./localData";

/**
 * Snippet storage. Everything is read from and written to
 * chrome.storage.local. There is no server.
 */

function sanitize(content: string): string {
  // DOMPurify needs a DOM. The popup has one; plain test runs may not.
  if (typeof window === "undefined" || !DOMPurify.isSupported) return content;
  return DOMPurify.sanitize(content);
}

async function readSnippets(): Promise<Snippet[]> {
  const { snippets } = await chrome.storage.local.get("snippets");
  return Array.isArray(snippets) ? snippets : [];
}

async function writeSnippets(snippets: Snippet[]): Promise<void> {
  await chrome.storage.local.set({ snippets });
}

export const snippetService = {
  async getSnippets(): Promise<Snippet[]> {
    try {
      return await readSnippets();
    } catch (error) {
      console.error("[LoadFast] Error getting snippets:", error);
      return [];
    }
  },

  async createSnippet(snippetData: Omit<Snippet, "id">): Promise<Snippet> {
    const snippets = await readSnippets();
    const snippet = normalizeSnippet({
      ...snippetData,
      id: newId(),
      content: sanitize(snippetData.content),
    });
    await writeSnippets([...snippets, snippet]);
    return snippet;
  },

  async updateSnippet(snippet: Snippet): Promise<Snippet> {
    const snippets = await readSnippets();
    const index = snippets.findIndex((s) => s.id === snippet.id);
    if (index === -1) {
      throw new Error("Snippet not found");
    }
    const updated = normalizeSnippet({
      ...snippets[index],
      ...snippet,
      label: snippet.label || snippet.trigger,
      content: sanitize(snippet.content),
    });
    const next = [...snippets];
    next[index] = updated;
    await writeSnippets(next);
    return updated;
  },

  async deleteSnippet(id: string): Promise<void> {
    const snippets = await readSnippets();
    await writeSnippets(snippets.filter((s) => s.id !== id));
  },
};
