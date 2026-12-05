import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts", "src/**/*.test.ts"],
    env: { NODE_ENV: "test" },
    // Each test file starts its own MongoDB (tests/setup-db.ts). With one file per CPU at once, a
    // busy computer left MongoDB too slow to answer and whole files timed out; 4 at a time is no
    // slower overall.
    maxWorkers: 4,
  },
});
