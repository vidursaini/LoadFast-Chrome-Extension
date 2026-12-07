import { describe, expect, it } from "vitest";
import { installFakeChrome } from "./fakeChrome";
import {
  buildBackup,
  describeImport,
  exportBackup,
  importBackupText,
  mergeImport,
  parseImport,
} from "../../src/lib/backup";

const existing = {
  snippets: [
    { id: "s1", trigger: ".hi", label: "Greeting", content: "<p>Hello!</p>", category: "Templates", type: "text" as const, isFavorite: false },
  ],
  categories: [
    { id: "c1", name: "Templates", icon: "FileText", color: "#10B981", order: 0 },
  ],
};

// Shape produced by LoadFast-Website lib/snippet-export.js (toTextBlazeExport).
const websiteExport = {
  version: 7,
  folders: [
    {
      name: "Messages",
      info: "Exported from LoadFast",
      app: "TEXT",
      snippets: [
        { name: "Thanks", shortcut: ".ty", type: "text", text: "<p>Thank you!</p>", html: "<p>&lt;p&gt;Thank you!&lt;/p&gt;</p>" },
        { name: "", shortcut: ".plain", type: "text", text: "Line one\nLine two", html: "<p>Line one<br/>Line two</p>" },
      ],
    },
    {
      name: "Templates",
      info: "Exported from LoadFast",
      app: "TEXT",
      snippets: [
        { name: "Greeting", shortcut: ".hi", type: "text", text: "<p>Hello!</p>", html: "" },
      ],
    },
  ],
};

describe("export", () => {
  it("writes every stored snippet and category to the backup", async () => {
    installFakeChrome(existing);
    const backup = await exportBackup();
    expect(backup.format).toBe("loadfast-backup");
    expect(backup.snippets).toEqual(existing.snippets);
    expect(backup.categories).toEqual(existing.categories);
  });

  it("an export can be imported back with nothing duplicated", async () => {
    const store = installFakeChrome(existing);
    const text = JSON.stringify(await exportBackup());
    const summary = await importBackupText(text);
    expect(summary).toMatchObject({ added: 0, skippedDuplicates: 1 });
    expect(store.dump()).toEqual(existing);
  });
});

describe("parseImport", () => {
  it("accepts a LoadFast backup", () => {
    const parsed = parseImport(buildBackup(existing.snippets, existing.categories));
    expect(parsed.source).toBe("loadfast-backup");
    expect(parsed.snippets).toHaveLength(1);
    expect(parsed.categories).toHaveLength(1);
  });

  it("accepts the website's Text Blaze style export", () => {
    const parsed = parseImport(websiteExport);
    expect(parsed.source).toBe("website-export");
    expect(parsed.snippets.map((s) => [s.trigger, s.label, s.category, s.content])).toEqual([
      [".ty", "Thanks", "Messages", "<p>Thank you!</p>"],
      [".plain", ".plain", "Messages", "<p>Line one<br/>Line two</p>"],
      [".hi", "Greeting", "Templates", "<p>Hello!</p>"],
    ]);
  });

  it("accepts a plain array of snippets", () => {
    const parsed = parseImport([{ trigger: ".a", content: "a" }]);
    expect(parsed.snippets[0]).toMatchObject({ trigger: ".a", label: ".a", category: "Uncategorized" });
  });

  it("rejects files with the wrong shape", () => {
    expect(() => parseImport({ hello: "world" })).toThrow("not a LoadFast backup");
    expect(() => parseImport("text")).toThrow("not a LoadFast backup");
    expect(() => parseImport({ snippets: [{ content: "no trigger" }] })).toThrow("has no trigger");
    expect(() => parseImport({ snippets: [{ trigger: ".a" }] })).toThrow("has no content");
    expect(() => parseImport({ folders: [{ name: "x" }] })).toThrow("no snippets list");
  });
});

describe("mergeImport", () => {
  it("adds new snippets, skips exact duplicates and trigger conflicts, keeps existing data", () => {
    const incoming = parseImport({
      snippets: [
        existing.snippets[0], // exact duplicate
        { trigger: ".hi", label: "Other", content: "<p>Different</p>", category: "Templates" }, // trigger conflict
        { id: "s1", trigger: ".new", label: "New", content: "<p>New</p>", category: "Fresh" }, // id collision
      ],
    });
    const { snippets, categories, summary } = mergeImport(existing, incoming);

    expect(summary).toEqual({
      added: 1,
      skippedDuplicates: 1,
      skippedTriggerConflicts: 1,
      categoriesAdded: 1,
    });
    expect(snippets[0]).toEqual(existing.snippets[0]);
    expect(snippets).toHaveLength(2);
    expect(snippets[1].trigger).toBe(".new");
    expect(snippets[1].id).not.toBe("s1");
    expect(categories[0]).toEqual(existing.categories[0]);
    expect(categories.map((c) => c.name)).toEqual(["Templates", "Fresh"]);
    expect(describeImport(summary)).toBe(
      "Added 1 snippet. Skipped 1 already in LoadFast. Skipped 1 because the trigger is already used by another snippet."
    );
  });

  it("dedupes repeated snippets inside the same file", () => {
    const incoming = parseImport([
      { trigger: ".z", content: "z" },
      { trigger: ".z", content: "z" },
    ]);
    const { summary } = mergeImport({ snippets: [], categories: [] }, incoming);
    expect(summary.added).toBe(1);
    expect(summary.skippedDuplicates).toBe(1);
  });
});

describe("importBackupText", () => {
  it("merges a website export into storage", async () => {
    const store = installFakeChrome(existing);
    const summary = await importBackupText(JSON.stringify(websiteExport));
    expect(summary.added).toBe(2);
    expect(summary.skippedDuplicates).toBe(1);
    const dump = store.dump() as any;
    expect(dump.snippets.map((s: any) => s.trigger)).toEqual([".hi", ".ty", ".plain"]);
    expect(dump.categories.map((c: any) => c.name)).toEqual(["Templates", "Messages"]);
  });

  it("rejects invalid JSON without touching storage", async () => {
    const store = installFakeChrome(existing);
    await expect(importBackupText("{not json")).rejects.toThrow("not valid JSON");
    expect(store.dump()).toEqual(existing);
  });
});
