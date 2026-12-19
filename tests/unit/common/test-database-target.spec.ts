import { parseTestDatabaseUrl } from "../../e2e/helpers/test-database.js"

describe("E2E database target", () => {
  it("accepts an explicitly configured maintenance database", () => {
    const url = parseTestDatabaseUrl("postgresql://localhost:5432/nest_core_test", "test")
    expect(url.pathname).toBe("/nest_core_test")
  })

  it.each([
    [undefined, "test"],
    ["postgresql://localhost:5432/nest_core_test", "production"],
    ["postgresql://localhost:5432/nest_core", "test"],
    ["postgresql://localhost:5432/nest_core_test?dbname=other", "test"],
  ])("rejects a target outside the test setup (%s, %s)", (url, nodeEnv) => {
    expect(() => parseTestDatabaseUrl(url, nodeEnv)).toThrow()
  })
})
