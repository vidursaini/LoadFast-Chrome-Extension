import { beforeEach, describe, expect, it, vi } from "vitest";
import { installFakeChrome } from "./fakeChrome";
import { snippetService } from "../../src/lib/snippetService";
import { categoryService } from "../../src/lib/categoryService";

const base = {
  label: "Thanks",
  content: "<p>Thank you!</p>",
  category: "Messages",
  type: "text" as const,
  isFavorite: false,
};

describe("local snippet CRUD", () => {
  let store: ReturnType<typeof installFakeChrome>;
  const fetchSpy = vi.fn();

  beforeEach(() => {
    store = installFakeChrome({ snippets: [], categories: [] });
    fetchSpy.mockReset();
    (globalThis as any).fetch = fetchSpy;
  });

  it("creates, updates and deletes snippets in chrome.storage.local only", async () => {
    const created = await snippetService.createSnippet({ ...base, trigger: ".ty" });
    expect(created.id).toBeTruthy();
    expect(store.dump().snippets).toEqual([created]);

    const updated = await snippetService.updateSnippet({
      ...created,
      content: "<p>Thanks a lot!</p>",
      isFavorite: true,
    });
    expect(updated.content).toBe("<p>Thanks a lot!</p>");
    expect((store.dump().snippets as any[])[0]).toMatchObject({
      id: created.id,
      content: "<p>Thanks a lot!</p>",
      isFavorite: true,
    });

    await snippetService.deleteSnippet(created.id);
    expect(store.dump().snippets).toEqual([]);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("works with no sign-in data at all", async () => {
    installFakeChrome({});
    const created = await snippetService.createSnippet({ ...base, trigger: ".a" });
    expect(await snippetService.getSnippets()).toEqual([created]);
  });

  it("falls back to the trigger when the label is empty on update", async () => {
    const created = await snippetService.createSnippet({ ...base, trigger: ".x" });
    const updated = await snippetService.updateSnippet({ ...created, label: "" });
    expect(updated.label).toBe(".x");
  });

  it("refuses to update a snippet that does not exist", async () => {
    await expect(
      snippetService.updateSnippet({ ...base, id: "missing", trigger: ".m" })
    ).rejects.toThrow("Snippet not found");
  });
});

describe("local category CRUD", () => {
  let store: ReturnType<typeof installFakeChrome>;

  beforeEach(() => {
    store = installFakeChrome({
      snippets: [
        { id: "s1", trigger: ".a", label: "A", content: "a", category: "Work", type: "text", isFavorite: false },
        { id: "s2", trigger: ".b", label: "B", content: "b", category: "Home", type: "text", isFavorite: false },
      ],
      categories: [
        { id: "c1", name: "Work", icon: "Briefcase", color: "#3B82F6", order: 0 },
        { id: "c2", name: "Home", icon: "Folder", color: "#10B981", order: 1 },
      ],
    });
  });

  it("creates a category and rejects duplicate names", async () => {
    const created = await categoryService.createCategory({ name: "Code" });
    expect(created.order).toBe(2);
    expect((store.dump().categories as any[]).map((c) => c.name)).toEqual([
      "Work",
      "Home",
      "Code",
    ]);
    await expect(categoryService.createCategory({ name: "work" })).rejects.toThrow(
      "already exists"
    );
  });

  it("renaming a category renames it on its snippets", async () => {
    await categoryService.updateCategory("c1", { name: "Job", color: "#EF4444" });
    const dump = store.dump() as any;
    expect(dump.categories[0]).toMatchObject({ id: "c1", name: "Job", color: "#EF4444" });
    expect(dump.snippets.map((s: any) => s.category)).toEqual(["Job", "Home"]);
  });

  it("deleting a category moves its snippets to Uncategorized and keeps them", async () => {
    const result = await categoryService.deleteCategory("c1");
    expect(result.movedSnippets).toBe(1);
    const dump = store.dump() as any;
    expect(dump.snippets).toHaveLength(2);
    expect(dump.snippets[0].category).toBe("Uncategorized");
    expect(dump.categories.map((c: any) => c.name)).toEqual(["Home", "Uncategorized"]);
  });

  it("reorders categories", async () => {
    const next = await categoryService.reorderCategories([
      { id: "c1", order: 1 },
      { id: "c2", order: 0 },
    ]);
    expect(next.map((c) => c.id)).toEqual(["c2", "c1"]);
    expect((store.dump().categories as any[]).map((c) => c.id)).toEqual(["c2", "c1"]);
  });
});
