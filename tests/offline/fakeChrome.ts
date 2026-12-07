// Minimal in-memory stand-in for chrome.storage.local (promise style).
export function installFakeChrome(initial: Record<string, unknown> = {}) {
  let data: Record<string, unknown> = structuredClone(initial);

  const local = {
    async get(keys?: string | string[] | null) {
      if (keys === undefined || keys === null) return structuredClone(data);
      const list = Array.isArray(keys) ? keys : [keys];
      const out: Record<string, unknown> = {};
      for (const key of list) {
        if (key in data) out[key] = structuredClone(data[key]);
      }
      return out;
    },
    async set(items: Record<string, unknown>) {
      data = { ...data, ...structuredClone(items) };
    },
    async remove(keys: string | string[]) {
      for (const key of Array.isArray(keys) ? keys : [keys]) delete data[key];
    },
  };

  (globalThis as any).chrome = { storage: { local } };

  return {
    dump: () => structuredClone(data),
  };
}
