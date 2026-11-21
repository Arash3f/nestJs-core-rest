import { resolve } from "node:path"
import swc from "unplugin-swc"
import { defineConfig } from "vitest/config"

const root = import.meta.dirname

/**
 * Vitest + SWC for the Nest ESM app.
 *
 * `fileParallelism: false` keeps e2e suites serial: each boots the real HTTP app on the
 * single configured test port (`SERVER_PORT` in `.env.test`).
 */
export default defineConfig({
  test: {
    globals: true,
    root: "./",
    environment: "node",
    include: ["tests/**/*.spec.ts", "src/**/*.spec.ts"],
    fileParallelism: false,
    pool: "forks",
    setupFiles: ["./vitest.setup.ts"],
    coverage: {
      provider: "v8",
      reportsDirectory: "./coverage",
      reporter: ["html", "lcov", "text-summary"],
      exclude: ["swagger/**", "dist/**", "node_modules/**", "**/*.config.*"],
    },
  },
  plugins: [
    // Nest DI needs SWC decorator metadata; prefer `.swcrc` + ESM module override.
    swc.vite({
      module: { type: "es6" },
      tsconfigFile: "./tsconfig.json",
    }),
  ],
  resolve: {
    alias: [
      {
        find: /^@src\/(.+)\.js$/,
        replacement: resolve(root, "src/$1"),
      },
      {
        find: /^@src\/(.*)$/,
        replacement: resolve(root, "src/$1"),
      },
      {
        find: /^swagger\/(.+)\.js$/,
        replacement: resolve(root, "swagger/$1"),
      },
      {
        find: /^swagger\/(.*)$/,
        replacement: resolve(root, "swagger/$1"),
      },
    ],
  },
})
