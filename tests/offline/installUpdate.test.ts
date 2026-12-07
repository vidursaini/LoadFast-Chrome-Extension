import { describe, expect, it } from "vitest";
import { installFakeChrome } from "./fakeChrome";
import {
  LEGACY_STORAGE_KEYS,
  handleInstalled,
  normalizeStoredData,
} from "../../src/lib/localData";

// Storage as written by 2.2.10 for a signed-in subscriber.
function v2Storage() {
  return {
    snippets: [
      {
        id: "65f0c0ffee0000000000000a",
        trigger: ".sig",
        label: "Signature",
        content: "<p>Best,<br>Vidur</p>",
        category: "Templates",
        type: "text",
        isFavorite: true,
      },
      {
        id: "65f0c0ffee0000000000000b",
        trigger: ".addr",
        label: "Address",
        content: "<p>1 Main St</p>",
        category: "Personal",
        type: "text",
        isFavorite: false,
      },
    ],
    categories: [
      {
        id: "cat-templates",
        _id: "cat-templates",
        name: "Templates",
        icon: "FileText",
        color: "#10B981",
        order: 1,
        createdAt: "2025-01-01T00:00:00.000Z",
        updatedAt: "2025-01-01T00:00:00.000Z",
      },
    ],
    categoriesCachedAt: 1700000000000,
    token: "secret-token",
    isAuthenticated: true,
    hasAccess: true,
    userEmail: "someone@example.com",
    isSubscribed: true,
    planType: "monthly",
    insertionAnalytics: [{ handler: "x" }],
  };
}

describe("onInstalled update path", () => {
  it("keeps existing snippets and categories and clears old auth keys", async () => {
    const before = v2Storage();
    const store = installFakeChrome(before);

    await handleInstalled("update");
    const after = store.dump() as any;

    // Snippets are untouched.
    expect(after.snippets).toEqual(before.snippets);
    // Existing category is untouched; the category used by ".addr" is added.
    expect(after.categories[0]).toEqual(before.categories[0]);
    expect(after.categories.map((c: any) => c.name)).toEqual([
      "Templates",
      "Personal",
    ]);
    // Auth and subscription keys are gone.
    for (const key of LEGACY_STORAGE_KEYS) {
      expect(after).not.toHaveProperty(key);
    }
    // Unrelated local data is left alone.
    expect(after.insertionAnalytics).toEqual(before.insertionAnalytics);
  });

  it("does not seed the starter snippet on update, even if the list is empty", async () => {
    const store = installFakeChrome({ snippets: [], token: "t", hasAccess: false });
    await handleInstalled("update");
    const after = store.dump() as any;
    expect(after.snippets).toEqual([]);
    expect(after).not.toHaveProperty("token");
    expect(after).not.toHaveProperty("hasAccess");
    // Default categories exist so the user can still add snippets.
    expect(after.categories.length).toBeGreaterThan(0);
  });

  it("running the update twice changes nothing the second time", async () => {
    const store = installFakeChrome(v2Storage());
    await handleInstalled("update");
    const first = store.dump();
    await handleInstalled("update");
    expect(store.dump()).toEqual(first);
  });
});

describe("onInstalled install path", () => {
  it("seeds the starter snippet and default categories when storage is empty", async () => {
    const store = installFakeChrome({});
    await handleInstalled("install");
    const after = store.dump() as any;
    expect(after.snippets).toHaveLength(1);
    expect(after.snippets[0]).toMatchObject({ trigger: ".hi", category: "Templates" });
    expect(after.categories.map((c: any) => c.name)).toEqual([
      "AI Prompts",
      "Templates",
      "Messages",
      "Code",
    ]);
  });

  it("does not overwrite snippets that already exist on install", async () => {
    const before = v2Storage();
    const store = installFakeChrome(before);
    await handleInstalled("install");
    expect((store.dump() as any).snippets).toEqual(before.snippets);
  });
});

describe("normalizeStoredData", () => {
  it("fills missing fields without dropping snippets", () => {
    const result = normalizeStoredData({
      snippets: [{ _id: "abc", trigger: ".x", content: "hi" }],
      categories: undefined,
    });
    expect(result.changed).toBe(true);
    expect(result.snippets).toEqual([
      expect.objectContaining({
        id: "abc",
        trigger: ".x",
        label: ".x",
        content: "hi",
        category: "Uncategorized",
        type: "text",
        isFavorite: false,
      }),
    ]);
    expect(result.categories.map((c) => c.name)).toEqual(["Uncategorized"]);
  });

  it("reports no change for data already in the current shape", () => {
    const first = normalizeStoredData(v2Storage());
    const second = normalizeStoredData({
      snippets: first.snippets,
      categories: first.categories,
    });
    expect(second.changed).toBe(false);
  });
});
