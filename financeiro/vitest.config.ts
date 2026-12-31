import { fileURLToPath } from "node:url";
import { config as carregarEnv } from "dotenv";
import { defineConfig } from "vitest/config";

const env = carregarEnv({ path: ".env.test", override: true }).parsed ?? {};

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    env,
    globalSetup: ["./tests/global-setup.ts"],
    fileParallelism: false,
    testTimeout: 20000,
    hookTimeout: 60000,
    include: ["tests/**/*.test.{ts,tsx}"],
  },
});
