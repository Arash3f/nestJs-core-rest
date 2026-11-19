module.exports = {
  rootDir: ".",
  // e2e specs each boot the app on the single configured port, so suites must
  // run serially rather than in parallel workers.
  maxWorkers: 1,
  moduleFileExtensions: ["js", "json", "ts"],
  // Keep test code as CommonJS. Nest 12 packages are ESM-only; on Node >= 24.9
  // Jest loads them through require(esm) when started with --experimental-vm-modules.
  // Do not set extensionsToTreatAsEsm for .ts or ts-jest emits CJS into an ESM
  // context and every suite fails with "exports is not defined".
  modulePaths: ["<rootDir>"],
  testRegex: ".spec.ts$",
  coverageDirectory: "./coverage",
  coverageReporters: ["html", "lcov", "text-summary"],
  testEnvironment: "node",
  coveragePathIgnorePatterns: ["<rootDir>/swagger"],
  transform: {
    "^.+\\.(t|j)s$": [
      "ts-jest",
      {
        tsconfig: "<rootDir>/tsconfig.jest.json",
        // Package is ESM (`"type": "module"`); keep test emit as CJS for require(esm).
        useESM: false,
      },
    ],
  },
  moduleNameMapper: {
    "^@src/(.*)\\.js$": "<rootDir>/src/$1",
    "^@src/(.*)$": "<rootDir>/src/$1",
    "^swagger/(.*)\\.js$": "<rootDir>/swagger/$1",
    "^swagger/(.*)$": "<rootDir>/swagger/$1",
  },
}
