import { resolve } from "node:path"
import swc from "unplugin-swc"
import { defineConfig } from "vitest/config"

const root = import.meta.dirname

export default defineConfig({
  test: {
    globals: true,
    root: "./",
    environment: "node",
    include: ["tests/**/*.spec.ts", "src/**/*.spec.ts"],
    maxWorkers: 4,
    hookTimeout: 75_000,
    pool: "forks",
    setupFiles: ["./vitest.setup.ts"],
    coverage: {
      provider: "v8",
      reportsDirectory: "./coverage",
      reporter: ["html", "lcov", "text-summary"],
      include: ["src/**/*.ts"],
      thresholds: { statements: 85, branches: 80, functions: 85, lines: 85 },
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
