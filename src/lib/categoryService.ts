import type { Category, Snippet } from "../types.d";
import {
  DEFAULT_CATEGORY_COLOR,
  UNCATEGORIZED,
  newId,
} from "./localData";

// Available icons for categories (Lucide icon names)
export const AVAILABLE_ICONS = [
  "Bot", "FileText", "MessageSquare", "Code", "Folder",
  "Star", "Heart", "Bookmark", "Tag", "Hash",
  "Mail", "Calendar", "Clock", "Link", "Globe",
  "User", "Users", "Building", "Briefcase", "GraduationCap",
  "Lightbulb", "Zap", "Flame", "Rocket", "Target",
];

// Available colors for categories
export const AVAILABLE_COLORS = [
  { name: "Blue", value: "#3B82F6" },
  { name: "Green", value: "#10B981" },
  { name: "Amber", value: "#F59E0B" },
  { name: "Red", value: "#EF4444" },
  { name: "Purple", value: "#8B5CF6" },
  { name: "Pink", value: "#EC4899" },
  { name: "Cyan", value: "#06B6D4" },
  { name: "Orange", value: "#F97316" },
  { name: "Indigo", value: "#6366F1" },
  { name: "Lime", value: "#84CC16" },
];

async function readAll(): Promise<{
  categories: Category[];
  snippets: Snippet[];
}> {
  const { categories, snippets } = await chrome.storage.local.get([
    "categories",
    "snippets",
  ]);
  return {
    categories: Array.isArray(categories) ? categories : [],
    snippets: Array.isArray(snippets) ? snippets : [],
  };
}

function nameTaken(categories: Category[], name: string, exceptId?: string) {
  return categories.some(
    (c) => c.id !== exceptId && c.name.toLowerCase() === name.toLowerCase()
  );
}

function nextOrder(categories: Category[]): number {
  return categories.reduce((max, c) => Math.max(max, c.order ?? 0), -1) + 1;
}

/**
 * Category storage. Everything is read from and written to
 * chrome.storage.local. There is no server.
 */
export const categoryService = {
  async getLocalCategories(): Promise<Category[]> {
    try {
      return (await readAll()).categories;
    } catch (error) {
      console.error("[LoadFast] Error reading categories:", error);
      return [];
    }
  },

  async createCategory(categoryData: {
    name: string;
    icon?: string;
    color?: string;
  }): Promise<Category> {
    const name = categoryData.name.trim();
    if (!name) throw new Error("Category name is required");

    const { categories } = await readAll();
    if (nameTaken(categories, name)) {
      throw new Error("A category with this name already exists");
    }

    const now = new Date().toISOString();
    const category: Category = {
      id: newId(),
      name,
      icon: categoryData.icon || "Folder",
      color: categoryData.color || DEFAULT_CATEGORY_COLOR,
      order: nextOrder(categories),
      createdAt: now,
      updatedAt: now,
    };
    await chrome.storage.local.set({ categories: [...categories, category] });
    return category;
  },

  // Renaming a category also renames it on every snippet that uses it.
  async updateCategory(
    id: string,
    categoryData: { name?: string; icon?: string; color?: string; order?: number }
  ): Promise<Category> {
    const { categories, snippets } = await readAll();
    const existing = categories.find((c) => c.id === id);
    if (!existing) throw new Error("Category not found");

    const newName =
      categoryData.name !== undefined ? categoryData.name.trim() : existing.name;
    if (!newName) throw new Error("Category name is required");
    if (nameTaken(categories, newName, id)) {
      throw new Error("A category with this name already exists");
    }

    const updated: Category = {
      ...existing,
      ...categoryData,
      name: newName,
      updatedAt: new Date().toISOString(),
    };

    const nextCategories = categories.map((c) => (c.id === id ? updated : c));
    const changes: Record<string, unknown> = { categories: nextCategories };

    if (newName !== existing.name) {
      changes.snippets = snippets.map((s) =>
        s.category === existing.name ? { ...s, category: newName } : s
      );
    }

    await chrome.storage.local.set(changes);
    return updated;
  },

  // Deleting a category moves its snippets to "Uncategorized". Snippets are
  // never deleted here.
  async deleteCategory(
    id: string
  ): Promise<{ movedSnippets: number; message: string }> {
    const { categories, snippets } = await readAll();
    const target = categories.find((c) => c.id === id);
    if (!target) throw new Error("Category not found");

    let nextCategories = categories.filter((c) => c.id !== id);
    const moved = snippets.filter((s) => s.category === target.name).length;
    const changes: Record<string, unknown> = {};

    if (moved > 0) {
      changes.snippets = snippets.map((s) =>
        s.category === target.name ? { ...s, category: UNCATEGORIZED } : s
      );
      if (!nameTaken(nextCategories, UNCATEGORIZED)) {
        nextCategories = [
          ...nextCategories,
          {
            id: newId(),
            name: UNCATEGORIZED,
            icon: "Folder",
            color: DEFAULT_CATEGORY_COLOR,
            order: nextOrder(nextCategories),
          },
        ];
      }
    }

    changes.categories = nextCategories;
    await chrome.storage.local.set(changes);

    return {
      movedSnippets: moved,
      message:
        moved > 0
          ? `Category deleted. ${moved} snippet${moved === 1 ? "" : "s"} moved to Uncategorized.`
          : "Category deleted.",
    };
  },

  async reorderCategories(
    categoryOrders: { id: string; order: number }[]
  ): Promise<Category[]> {
    const { categories } = await readAll();
    const orderById = new Map(categoryOrders.map((c) => [c.id, c.order]));
    const next = categories
      .map((c) =>
        orderById.has(c.id) ? { ...c, order: orderById.get(c.id)! } : c
      )
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    await chrome.storage.local.set({ categories: next });
    return next;
  },

  // Get icon component helper (to be used with dynamic import in React)
  getIconName(category: Category | string): string {
    if (typeof category === "string") {
      // Legacy hardcoded category name lookup
      const iconMap: Record<string, string> = {
        "ai prompts": "Bot",
        templates: "FileText",
        messages: "MessageSquare",
        code: "Code",
      };
      return iconMap[category.toLowerCase()] || "Folder";
    }
    return category.icon || "Folder";
  },

  // Get color for a category
  getColor(category: Category | string, categories: Category[]): string {
    if (typeof category === "string") {
      const found = categories.find(
        (c) => c.name.toLowerCase() === category.toLowerCase()
      );
      return found?.color || DEFAULT_CATEGORY_COLOR;
    }
    return category.color || DEFAULT_CATEGORY_COLOR;
  },
};
