import { defineConfig } from "vitest/config";

// Unit tests for the offline storage, migration and backup code.
// The older tests under tests/compatibility and tests/content were written
// for a Jest + jsdom setup that this repo never had, so they are not run here.
export default defineConfig({
  test: {
    include: ["tests/offline/**/*.test.ts"],
    environment: "node",
  },
});
