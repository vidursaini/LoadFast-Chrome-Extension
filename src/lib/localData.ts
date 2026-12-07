import type { Category, Snippet } from "../types.d";

/**
 * Everything LoadFast knows lives in chrome.storage.local:
 *   snippets:   Snippet[]
 *   categories: Category[]
 *
 * Older versions also stored sign-in and subscription data there. Those keys
 * are no longer used and get removed on update. Snippets and categories are
 * never wiped: the code below only fills in missing fields.
 */

export const UNCATEGORIZED = "Uncategorized";
export const DEFAULT_CATEGORY_COLOR = "#6B7280";

// Keys written by versions that talked to the LoadFast website.
export const LEGACY_STORAGE_KEYS = [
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
  "categoriesCachedAt",
] as const;

// Same starter categories the website used to create for new accounts.
export const DEFAULT_CATEGORIES: Omit<Category, "id">[] = [
  { name: "AI Prompts", icon: "Bot", color: "#8B5CF6", order: 0 },
  { name: "Templates", icon: "FileText", color: "#10B981", order: 1 },
  { name: "Messages", icon: "MessageSquare", color: "#3B82F6", order: 2 },
  { name: "Code", icon: "Code", color: "#F59E0B", order: 3 },
];

export function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

export function createDefaultSnippets(): Snippet[] {
  return [
    {
      id: newId(),
      trigger: ".hi",
      label: "Greeting",
      content: "Hello!",
      category: "Templates",
      type: "text",
      isFavorite: false,
    },
  ];
}

export function createDefaultCategories(): Category[] {
  return DEFAULT_CATEGORIES.map((category) => ({ ...category, id: newId() }));
}

const SNIPPET_TYPES = ["text", "code", "template", "message"] as const;

function isObject(value: unknown): value is Record<string, any> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function asString(value: unknown, fallback = ""): string {
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  return fallback;
}

/** Fill in any missing snippet fields. Keeps unknown extra fields as they are. */
export function normalizeSnippet(raw: Record<string, any>): Snippet {
  const trigger = asString(raw.trigger);
  const id = asString(raw.id) || asString(raw._id) || newId();
  const category = asString(raw.category).trim() || UNCATEGORIZED;
  const type = SNIPPET_TYPES.includes(raw.type) ? raw.type : "text";
  return {
    ...raw,
    id,
    trigger,
    label: asString(raw.label) || trigger,
    content: asString(raw.content),
    category,
    type,
    isFavorite: raw.isFavorite === true,
  } as Snippet;
}

/** Fill in any missing category fields. Keeps unknown extra fields as they are. */
export function normalizeCategory(
  raw: Record<string, any>,
  index: number
): Category {
  return {
    ...raw,
    id: asString(raw.id) || asString(raw._id) || newId(),
    name: asString(raw.name).trim() || UNCATEGORIZED,
    icon: asString(raw.icon) || "Folder",
    color: asString(raw.color) || DEFAULT_CATEGORY_COLOR,
    order: typeof raw.order === "number" ? raw.order : index,
  } as Category;
}

/**
 * Make sure every category name used by a snippet exists as a category, so
 * the editor's category picker can show it.
 */
export function addMissingCategories(
  snippets: Snippet[],
  categories: Category[]
): Category[] {
  const result = [...categories];
  const known = new Set(result.map((c) => c.name.toLowerCase()));
  let nextOrder =
    result.reduce((max, c) => Math.max(max, c.order ?? 0), -1) + 1;

  for (const snippet of snippets) {
    const name = snippet.category;
    if (!name || known.has(name.toLowerCase())) continue;
    const preset = DEFAULT_CATEGORIES.find(
      (c) => c.name.toLowerCase() === name.toLowerCase()
    );
    result.push({
      id: newId(),
      name,
      icon: preset?.icon || "Folder",
      color: preset?.color || DEFAULT_CATEGORY_COLOR,
      order: nextOrder++,
    });
    known.add(name.toLowerCase());
  }
  return result;
}

export interface NormalizeResult {
  snippets: Snippet[];
  categories: Category[];
  changed: boolean;
}

/**
 * Pure function: turn whatever is in storage into the current shape.
 * Never removes a snippet or a category.
 */
export function normalizeStoredData(raw: {
  snippets?: unknown;
  categories?: unknown;
}): NormalizeResult {
  let rawSnippets: unknown[] = [];
  if (Array.isArray(raw.snippets)) {
    rawSnippets = raw.snippets;
  } else if (isObject(raw.snippets)) {
    // Very old builds could leave an object keyed by id.
    rawSnippets = Object.values(raw.snippets);
  }

  let rawCategories: unknown[] = [];
  if (Array.isArray(raw.categories)) {
    rawCategories = raw.categories;
  } else if (isObject(raw.categories)) {
    rawCategories = Object.values(raw.categories);
  }

  const snippets = rawSnippets.filter(isObject).map(normalizeSnippet);
  let categories = rawCategories
    .filter(isObject)
    .map((c, i) => normalizeCategory(c, i));

  categories = addMissingCategories(snippets, categories);
  if (categories.length === 0) {
    categories = createDefaultCategories();
  }

  const changed =
    JSON.stringify(snippets) !== JSON.stringify(raw.snippets ?? null) ||
    JSON.stringify(categories) !== JSON.stringify(raw.categories ?? null);

  return { snippets, categories, changed };
}

/** Read storage, fix its shape if needed, and return the result. */
export async function ensureLocalData(): Promise<{
  snippets: Snippet[];
  categories: Category[];
}> {
  const raw = await chrome.storage.local.get(["snippets", "categories"]);
  const { snippets, categories, changed } = normalizeStoredData(raw);
  if (changed) {
    await chrome.storage.local.set({ snippets, categories });
  }
  return { snippets, categories };
}

export async function clearLegacyKeys(): Promise<void> {
  try {
    await chrome.storage.local.remove([...LEGACY_STORAGE_KEYS]);
  } catch (error) {
    console.error("[LoadFast] Could not clear old sign-in data:", error);
  }
}

/**
 * Runs from chrome.runtime.onInstalled.
 * - install: seed the starter snippet only if storage has no snippets.
 * - update (and anything else): keep all snippets and categories, only
 *   remove old sign-in keys and fill in missing fields.
 * It never opens a tab.
 */
export async function handleInstalled(reason: string): Promise<void> {
  await clearLegacyKeys();

  if (reason === "install") {
    const { snippets, categories } = await chrome.storage.local.get([
      "snippets",
      "categories",
    ]);
    const isEmpty = (value: unknown) =>
      value === undefined ||
      value === null ||
      (Array.isArray(value) && value.length === 0);
    if (isEmpty(snippets)) {
      const seed: Record<string, unknown> = { snippets: createDefaultSnippets() };
      if (isEmpty(categories)) seed.categories = createDefaultCategories();
      await chrome.storage.local.set(seed);
    }
  }

  await ensureLocalData();
}
