import type { Category, Snippet } from "../types.d";
import {
  UNCATEGORIZED,
  addMissingCategories,
  newId,
  normalizeCategory,
  normalizeSnippet,
} from "./localData";

/**
 * Local backup files.
 *
 * Export writes a JSON file in the "loadfast-backup" format below.
 * Import accepts:
 *   1. a LoadFast backup file made by Export,
 *   2. the Text Blaze style file the LoadFast website made at
 *      /api/snippets/export ({ version, folders: [{ name, snippets: [...] }] }),
 *   3. a plain JSON array of snippets.
 * Import only adds. It never changes or removes what is already stored.
 */

export const BACKUP_FORMAT = "loadfast-backup";
export const BACKUP_VERSION = 1;

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  version: number;
  exportedAt: string;
  snippets: Snippet[];
  categories: Category[];
}

export interface ParsedImport {
  snippets: Snippet[];
  categories: Category[];
  source: "loadfast-backup" | "website-export" | "snippet-list";
}

export interface ImportSummary {
  added: number;
  skippedDuplicates: number;
  skippedTriggerConflicts: number;
  categoriesAdded: number;
}

export function buildBackup(
  snippets: Snippet[],
  categories: Category[],
  now: Date = new Date()
): BackupFile {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    snippets,
    categories,
  };
}

export function backupFileName(now: Date = new Date()): string {
  return `loadfast-backup-${now.toISOString().slice(0, 10)}.json`;
}

function isObject(value: unknown): value is Record<string, any> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function looksLikeHtml(text: string): boolean {
  return /<\/?[a-z][^>]*>/i.test(text);
}

function plainTextToHtml(text: string): string {
  return text
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => `<p>${escapeHtml(block).replace(/\n/g, "<br/>")}</p>`)
    .join("");
}

function validateSnippets(raw: unknown[], where: string): Snippet[] {
  return raw.map((item, index) => {
    if (!isObject(item)) {
      throw new Error(`${where}: item ${index + 1} is not a snippet.`);
    }
    if (typeof item.trigger !== "string" || !item.trigger.trim()) {
      throw new Error(`${where}: item ${index + 1} has no trigger.`);
    }
    if (typeof item.content !== "string") {
      throw new Error(`${where}: item ${index + 1} has no content.`);
    }
    return normalizeSnippet({ ...item, trigger: item.trigger.trim() });
  });
}

// One website export entry: { name, shortcut, type, text, html }.
function fromWebsiteSnippet(
  item: unknown,
  folderName: string,
  index: number
): Snippet {
  if (!isObject(item)) {
    throw new Error(`Folder "${folderName}": item ${index + 1} is not a snippet.`);
  }
  const trigger = typeof item.shortcut === "string" ? item.shortcut.trim() : "";
  if (!trigger) {
    throw new Error(`Folder "${folderName}": item ${index + 1} has no shortcut.`);
  }
  const text = typeof item.text === "string" ? item.text : "";
  const html = typeof item.html === "string" ? item.html : "";
  // LoadFast stored rich text as HTML in "text". Text Blaze files keep plain
  // text in "text" and the formatted version in "html".
  let content: string;
  if (looksLikeHtml(text)) content = text;
  else if (html) content = html;
  else content = plainTextToHtml(text);

  return normalizeSnippet({
    trigger,
    label: typeof item.name === "string" && item.name.trim() ? item.name.trim() : trigger,
    content,
    category: folderName,
    type: "text",
    isFavorite: false,
  });
}

/** Check the shape of an imported file and turn it into snippets. */
export function parseImport(data: unknown): ParsedImport {
  if (Array.isArray(data)) {
    return {
      snippets: validateSnippets(data, "Snippet list"),
      categories: [],
      source: "snippet-list",
    };
  }

  if (!isObject(data)) {
    throw new Error("This file is not a LoadFast backup.");
  }

  if (Array.isArray(data.snippets)) {
    const categories = Array.isArray(data.categories)
      ? data.categories
          .filter((c: unknown) => isObject(c) && typeof c.name === "string" && c.name.trim())
          .map((c: Record<string, any>, i: number) => normalizeCategory(c, i))
      : [];
    return {
      snippets: validateSnippets(data.snippets, "Backup"),
      categories,
      source: "loadfast-backup",
    };
  }

  if (Array.isArray(data.folders)) {
    const snippets: Snippet[] = [];
    data.folders.forEach((folder: unknown, folderIndex: number) => {
      if (!isObject(folder) || !Array.isArray(folder.snippets)) {
        throw new Error(`Folder ${folderIndex + 1} has no snippets list.`);
      }
      const folderName =
        typeof folder.name === "string" && folder.name.trim()
          ? folder.name.trim()
          : UNCATEGORIZED;
      folder.snippets.forEach((item: unknown, index: number) => {
        snippets.push(fromWebsiteSnippet(item, folderName, index));
      });
    });
    return { snippets, categories: [], source: "website-export" };
  }

  throw new Error("This file is not a LoadFast backup.");
}

function duplicateKey(s: Snippet): string {
  return JSON.stringify([s.trigger, s.label, s.content, s.category]);
}

/**
 * Pure merge. Existing snippets and categories are kept exactly as they are.
 * - A snippet with the same trigger, label, content and category as one
 *   already stored is an exact duplicate and is skipped.
 * - A snippet whose trigger is already used by a different snippet is also
 *   skipped, so nothing stored gets overwritten and triggers stay unique.
 */
export function mergeImport(
  existing: { snippets: Snippet[]; categories: Category[] },
  incoming: ParsedImport
): { snippets: Snippet[]; categories: Category[]; summary: ImportSummary } {
  const snippets = [...existing.snippets];
  const seenExact = new Set(snippets.map(duplicateKey));
  const usedTriggers = new Set(snippets.map((s) => s.trigger));
  const usedIds = new Set(snippets.map((s) => s.id));
  const summary: ImportSummary = {
    added: 0,
    skippedDuplicates: 0,
    skippedTriggerConflicts: 0,
    categoriesAdded: 0,
  };

  for (const snippet of incoming.snippets) {
    if (seenExact.has(duplicateKey(snippet))) {
      summary.skippedDuplicates++;
      continue;
    }
    if (usedTriggers.has(snippet.trigger)) {
      summary.skippedTriggerConflicts++;
      continue;
    }
    const id = usedIds.has(snippet.id) ? newId() : snippet.id;
    const added = { ...snippet, id };
    snippets.push(added);
    seenExact.add(duplicateKey(added));
    usedTriggers.add(added.trigger);
    usedIds.add(id);
    summary.added++;
  }

  // Add categories from the file whose names are new, then any category a
  // snippet needs that still does not exist.
  let categories = [...existing.categories];
  const knownNames = new Set(categories.map((c) => c.name.toLowerCase()));
  const knownIds = new Set(categories.map((c) => c.id));
  let order = categories.reduce((max, c) => Math.max(max, c.order ?? 0), -1) + 1;
  for (const category of incoming.categories) {
    if (knownNames.has(category.name.toLowerCase())) continue;
    const id = knownIds.has(category.id) ? newId() : category.id;
    categories.push({ ...category, id, order: order++ });
    knownNames.add(category.name.toLowerCase());
    knownIds.add(id);
  }
  categories = addMissingCategories(snippets, categories);
  summary.categoriesAdded = categories.length - existing.categories.length;

  return { snippets, categories, summary };
}

/** Read the current data from chrome.storage.local and build a backup. */
export async function exportBackup(): Promise<BackupFile> {
  const { snippets, categories } = await chrome.storage.local.get([
    "snippets",
    "categories",
  ]);
  return buildBackup(
    Array.isArray(snippets) ? snippets : [],
    Array.isArray(categories) ? categories : []
  );
}

/** Parse JSON text from a file and merge it into chrome.storage.local. */
export async function importBackupText(text: string): Promise<ImportSummary> {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("This file is not valid JSON.");
  }
  const parsed = parseImport(data);

  const stored = await chrome.storage.local.get(["snippets", "categories"]);
  const { snippets, categories, summary } = mergeImport(
    {
      snippets: Array.isArray(stored.snippets) ? stored.snippets : [],
      categories: Array.isArray(stored.categories) ? stored.categories : [],
    },
    parsed
  );

  if (summary.added > 0 || summary.categoriesAdded > 0) {
    await chrome.storage.local.set({ snippets, categories });
  }
  return summary;
}

/** Plain sentence describing an import result. */
export function describeImport(summary: ImportSummary): string {
  const parts = [
    `Added ${summary.added} snippet${summary.added === 1 ? "" : "s"}.`,
  ];
  if (summary.skippedDuplicates > 0) {
    parts.push(
      `Skipped ${summary.skippedDuplicates} already in LoadFast.`
    );
  }
  if (summary.skippedTriggerConflicts > 0) {
    parts.push(
      `Skipped ${summary.skippedTriggerConflicts} because the trigger is already used by another snippet.`
    );
  }
  return parts.join(" ");
}
