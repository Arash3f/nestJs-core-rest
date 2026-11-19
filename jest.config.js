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
      },
    ],
  },
  moduleNameMapper: {
    "^@src/(.*)$": "<rootDir>/src/$1",
  },
}
