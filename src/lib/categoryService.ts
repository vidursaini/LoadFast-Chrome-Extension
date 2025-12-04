import { config } from "../config";
import { getAuthState } from "./auth";
import type { Category } from "../types.d";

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

// Convert MongoDB category to extension format
const convertToExtensionFormat = (category: any): Category => {
  return {
    id: category._id,
    _id: category._id,
    name: category.name,
    icon: category.icon || "Folder",
    color: category.color || "#6B7280",
    order: category.order || 0,
    createdAt: category.createdAt,
    updatedAt: category.updatedAt,
  };
};

export const categoryService = {
  // Fetch all categories from the backend
  async fetchCategories(): Promise<Category[]> {
    try {
      const authState = await getAuthState();
      if (!authState.token) {
        console.log("[LoadFast] No auth token for fetching categories");
        return this.getLocalCategories();
      }

      console.log("[LoadFast] Fetching categories from server...");
      const response = await fetch(`${config.baseUrl}/api/categories`, {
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
        throw new Error(`Failed to fetch categories: ${response.statusText}`);
      }

      const data = await response.json();
      const categories = (data.categories || []).map(convertToExtensionFormat);

      // Update chrome.storage.local with the latest categories
      await chrome.storage.local.set({ categories });
      console.log("[LoadFast] Categories fetched and stored:", categories.length);

      return categories;
    } catch (error) {
      console.error("[LoadFast] Error fetching categories:", error);
      return this.getLocalCategories();
    }
  },

  // Get categories from local storage
  async getLocalCategories(): Promise<Category[]> {
    try {
      const { categories = [] } = await chrome.storage.local.get("categories");
      return categories;
    } catch (error) {
      console.error("[LoadFast] Error getting local categories:", error);
      return [];
    }
  },

  // Create a new category
  async createCategory(categoryData: {
    name: string;
    icon?: string;
    color?: string;
  }): Promise<Category> {
    const authState = await getAuthState();
    if (!authState.token) {
      throw new Error("No auth token available");
    }

    console.log("[LoadFast] Creating category...");
    const response = await fetch(`${config.baseUrl}/api/categories`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authState.token}`,
        "Cache-Control": "no-cache, no-store",
      },
      credentials: "include",
      cache: "no-store",
      mode: "cors",
      body: JSON.stringify(categoryData),
    });

    if (!response.ok) {
      const data = await response.json();
      throw new Error(data.error || `Failed to create category: ${response.statusText}`);
    }

    const data = await response.json();
    const newCategory = convertToExtensionFormat(data.category);

    // Update local storage
    const { categories = [] } = await chrome.storage.local.get("categories");
    await chrome.storage.local.set({ categories: [...categories, newCategory] });

    return newCategory;
  },

  // Update an existing category
  async updateCategory(
    id: string,
    categoryData: { name?: string; icon?: string; color?: string; order?: number }
  ): Promise<Category> {
    const authState = await getAuthState();
    if (!authState.token) {
      throw new Error("No auth token available");
    }

    console.log("[LoadFast] Updating category:", id);
    const response = await fetch(`${config.baseUrl}/api/categories`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authState.token}`,
        "Cache-Control": "no-cache, no-store",
      },
      credentials: "include",
      cache: "no-store",
      mode: "cors",
      body: JSON.stringify({ id, ...categoryData }),
    });

    if (!response.ok) {
      const data = await response.json();
      throw new Error(data.error || `Failed to update category: ${response.statusText}`);
    }

    const data = await response.json();
    const updatedCategory = convertToExtensionFormat(data.category);

    // Update local storage
    const { categories = [] } = await chrome.storage.local.get("categories");
    const updatedCategories = categories.map((cat: Category) =>
      cat.id === id ? updatedCategory : cat
    );
    await chrome.storage.local.set({ categories: updatedCategories });

    return updatedCategory;
  },

  // Delete a category
  async deleteCategory(id: string): Promise<{ movedSnippets: number; message: string }> {
    const authState = await getAuthState();
    if (!authState.token) {
      throw new Error("No auth token available");
    }

    console.log("[LoadFast] Deleting category:", id);
    const response = await fetch(`${config.baseUrl}/api/categories`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authState.token}`,
        "Cache-Control": "no-cache, no-store",
      },
      credentials: "include",
      cache: "no-store",
      mode: "cors",
      body: JSON.stringify({ id }),
    });

    if (!response.ok) {
      const data = await response.json();
      throw new Error(data.error || `Failed to delete category: ${response.statusText}`);
    }

    const data = await response.json();

    // Update local storage
    const { categories = [] } = await chrome.storage.local.get("categories");
    const updatedCategories = categories.filter((cat: Category) => cat.id !== id);
    await chrome.storage.local.set({ categories: updatedCategories });

    // If snippets were moved, refresh categories to get "Uncategorized"
    if (data.movedSnippets > 0) {
      await this.fetchCategories();
    }

    return {
      movedSnippets: data.movedSnippets || 0,
      message: data.message || "Category deleted",
    };
  },

  // Reorder categories
  async reorderCategories(
    categoryOrders: { id: string; order: number }[]
  ): Promise<Category[]> {
    const authState = await getAuthState();
    if (!authState.token) {
      throw new Error("No auth token available");
    }

    console.log("[LoadFast] Reordering categories...");
    const response = await fetch(`${config.baseUrl}/api/categories`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authState.token}`,
        "Cache-Control": "no-cache, no-store",
      },
      credentials: "include",
      cache: "no-store",
      mode: "cors",
      body: JSON.stringify({ categories: categoryOrders }),
    });

    if (!response.ok) {
      throw new Error(`Failed to reorder categories: ${response.statusText}`);
    }

    const data = await response.json();
    const categories = (data.categories || []).map(convertToExtensionFormat);

    // Update local storage
    await chrome.storage.local.set({ categories });

    return categories;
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
      // Find category by name
      const found = categories.find(
        (c) => c.name.toLowerCase() === category.toLowerCase()
      );
      return found?.color || "#6B7280";
    }
    return category.color || "#6B7280";
  },
};
