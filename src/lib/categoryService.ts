import { config } from "../config";
import {
  getAuthState,
  refreshEntitlementSnapshot,
  requireEntitledForWrite,
} from "./auth";
import type { Category } from "../types.d";
import { EntitlementRequiredError } from "./entitlement";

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
  async handleWriteError(response: Response, token: string): Promise<never> {
    let payload: any = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (response.status === 402 || payload?.code === "ENTITLEMENT_REQUIRED") {
      await refreshEntitlementSnapshot(token);
      throw new EntitlementRequiredError(payload?.reason || "NOT_ENTITLED");
    }

    throw new Error(
      payload?.error || `Request failed: ${response.status} ${response.statusText}`
    );
  },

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

      // Update chrome.storage.local with categories and timestamp
      const timestamp = Date.now();
      await chrome.storage.local.set({
        categories,
        categoriesCachedAt: timestamp
      });
      // Verify it was saved
      const saved = await chrome.storage.local.get(["categories", "categoriesCachedAt"]);
      console.log("[LoadFast] Saved to storage - categories:", saved.categories?.length, "timestamp:", saved.categoriesCachedAt);

      return categories;
    } catch (error) {
      console.error("[LoadFast] Error fetching categories:", error);
      return this.getLocalCategories();
    }
  },

  // Get categories from chrome.storage.local (persists across popup opens)
  async getLocalCategories(): Promise<Category[]> {
    try {
      const { categories = [] } = await chrome.storage.local.get("categories");
      return categories;
    } catch (error) {
      console.error("[LoadFast] Error reading categories from chrome.storage:", error);
      return [];
    }
  },

  // Check if cache is fresh (less than 5 minutes old)
  async isCacheFresh(): Promise<boolean> {
    try {
      const { categoriesCachedAt, categories } = await chrome.storage.local.get(["categoriesCachedAt", "categories"]);
      console.log("[LoadFast] Cache check - timestamp:", categoriesCachedAt, "categories:", categories?.length);
      if (!categoriesCachedAt) {
        console.log("[LoadFast] No cache timestamp found");
        return false;
      }
      const fiveMinutes = 5 * 60 * 1000;
      const age = Date.now() - categoriesCachedAt;
      const isFresh = age < fiveMinutes;
      console.log("[LoadFast] Cache age:", Math.round(age / 1000), "seconds, fresh:", isFresh);
      return isFresh;
    } catch (error) {
      console.error("[LoadFast] Error checking cache:", error);
      return false;
    }
  },

  // Fetch only if cache is stale (smart refresh)
  async fetchCategoriesIfStale(): Promise<Category[]> {
    const fresh = await this.isCacheFresh();
    if (fresh) {
      console.log("[LoadFast] Using cached categories (fresh)");
      return this.getLocalCategories();
    }
    console.log("[LoadFast] Cache stale, fetching from server...");
    return this.fetchCategories();
  },

  // Stale-while-revalidate: return cache instantly, always refresh in background
  async fetchCategoriesWithRefresh(
    onUpdate?: (categories: Category[]) => void
  ): Promise<Category[]> {
    // 1. Get cached categories immediately
    const cached = await this.getLocalCategories();
    console.log("[LoadFast] Returning cached categories:", cached.length);

    // 2. Always fetch fresh data in background (don't await)
    this.fetchCategories().then((fresh) => {
      // 3. If different from what we returned, call onUpdate
      if (onUpdate && JSON.stringify(fresh) !== JSON.stringify(cached)) {
        console.log("[LoadFast] Categories changed on server, updating UI");
        onUpdate(fresh);
      }
    }).catch((error) => {
      console.error("[LoadFast] Background refresh failed:", error);
    });

    // 4. Return cached immediately (UI shows instantly)
    return cached;
  },

  // Create a new category
  async createCategory(categoryData: {
    name: string;
    icon?: string;
    color?: string;
  }): Promise<Category> {
    const authState = await requireEntitledForWrite();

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
      await this.handleWriteError(response, authState.token!);
    }

    const data = await response.json();
    const newCategory = convertToExtensionFormat(data.category);

    // Update chrome.storage.local with timestamp
    const categories = await this.getLocalCategories();
    const updatedCategories = [...categories, newCategory];
    await chrome.storage.local.set({
      categories: updatedCategories,
      categoriesCachedAt: Date.now()
    });

    return newCategory;
  },

  // Update an existing category
  async updateCategory(
    id: string,
    categoryData: { name?: string; icon?: string; color?: string; order?: number }
  ): Promise<Category> {
    const authState = await requireEntitledForWrite();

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
      await this.handleWriteError(response, authState.token!);
    }

    const data = await response.json();
    const updatedCategory = convertToExtensionFormat(data.category);

    // Update chrome.storage.local with timestamp
    const categories = await this.getLocalCategories();
    const updatedCategories = categories.map((cat: Category) =>
      cat.id === id ? updatedCategory : cat
    );
    await chrome.storage.local.set({
      categories: updatedCategories,
      categoriesCachedAt: Date.now()
    });

    return updatedCategory;
  },

  // Delete a category
  async deleteCategory(id: string): Promise<{ movedSnippets: number; message: string }> {
    const authState = await requireEntitledForWrite();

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
      await this.handleWriteError(response, authState.token!);
    }

    const data = await response.json();

    // Update chrome.storage.local with timestamp
    const categories = await this.getLocalCategories();
    const updatedCategories = categories.filter((cat: Category) => cat.id !== id);
    await chrome.storage.local.set({
      categories: updatedCategories,
      categoriesCachedAt: Date.now()
    });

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
    const authState = await requireEntitledForWrite();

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
      await this.handleWriteError(response, authState.token!);
    }

    const data = await response.json();
    const categories = (data.categories || []).map(convertToExtensionFormat);

    // Update chrome.storage.local with timestamp
    await chrome.storage.local.set({
      categories,
      categoriesCachedAt: Date.now()
    });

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
