import { defineConfig } from "vitest/config";
export default defineConfig({
  resolve: { alias: { "@": new URL("./src", import.meta.url).pathname } },
  test: {
    include: ["tests/**/*.test.ts"],
    fileParallelism: false,
    env: { DATABASE_URL: ":memory:", APP_MODE: "demo" },
  },
});
