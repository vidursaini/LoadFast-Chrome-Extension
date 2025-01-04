export interface Snippet {
  id: string;
  trigger: string;
  content: string;
  category: string;
  type: "text" | "code" | "template" | "message";
  isFavorite: boolean;
}
