export interface Snippet {
  id: string;
  trigger: string;
  label: string;
  content: string;
  category: string;
  type: "text" | "code" | "template" | "message";
  isFavorite: boolean;
}

export interface Category {
  id: string;
  _id?: string;
  userId?: string;
  name: string;
  icon: string;
  color: string;
  order: number;
  createdAt?: string;
  updatedAt?: string;
}

// Available icons for categories (Lucide icon names)
export const AVAILABLE_ICONS: string[];

// Available colors for categories
export const AVAILABLE_COLORS: { name: string; value: string }[];
