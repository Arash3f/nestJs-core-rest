import { HttpStatus } from "@nestjs/common"
import type { AppErrorDescriptor } from "@src/app.exception.js"
import { ModuleNames } from "@src/common/constants.js"
import { ToTrimmedString } from "@src/common/decorators/to-trimmed-string.decorator.js"
import { PaginationData } from "@src/common/dto/pagination.input.js"
import { assertExclusiveFilters } from "@src/common/utils/assert-exclusive-filters.util.js"
import { runWithConcurrency } from "@src/common/utils/concurrency.util.js"
import { uniqueIds } from "@src/common/utils/unique-ids.util.js"
import { convertPaginationToPrismaFilter } from "@src/modules/prisma/utils/pagination.convert.js"
import { plainToInstance } from "class-transformer"

describe("runWithConcurrency", () => {
  it("returns results in the order the tasks were given", async () => {
    const results = await runWithConcurrency(
      [
        () => Promise.resolve("a"),
        () => new Promise<string>((resolve) => setTimeout(() => resolve("b"), 10)),
        () => Promise.resolve("c"),
      ],
      2,
    )

    expect(results).toEqual(["a", "b", "c"])
  })

  it("never exceeds the limit", async () => {
    let inFlight = 0
    let peak = 0

    await runWithConcurrency(
      Array.from({ length: 10 }, () => async () => {
        inFlight += 1
        peak = Math.max(peak, inFlight)
        await new Promise((resolve) => setTimeout(resolve, 5))
        inFlight -= 1
      }),
      3,
    )

    expect(peak).toBe(3)
  })

  it("treats a limit below 1 as 1", async () => {
    await expect(runWithConcurrency([() => Promise.resolve(1)], 0)).resolves.toEqual([1])
  })

  it("handles an empty task list", async () => {
    await expect(runWithConcurrency([], 4)).resolves.toEqual([])
  })

  it("propagates a rejection", async () => {
    await expect(runWithConcurrency([() => Promise.reject(new Error("boom"))], 2)).rejects.toThrow(
      "boom",
    )
  })
})

describe("uniqueIds", () => {
  it("deduplicates while keeping first-seen order", () => {
    expect(uniqueIds(["b", "a", "b", "c", "a"])).toEqual(["b", "a", "c"])
  })

  it("returns an empty array for a missing or empty list", () => {
    expect(uniqueIds(undefined)).toEqual([])
    expect(uniqueIds(null)).toEqual([])
    expect(uniqueIds([])).toEqual([])
  })
})

describe("assertExclusiveFilters", () => {
  const conflict: AppErrorDescriptor = {
    code: 99,
    statusCode: HttpStatus.BAD_REQUEST,
    module: ModuleNames.UserModule,
    message: "conflicting filters",
    persianTranslation: "فیلترهای متناقض",
  }

  it("throws the given descriptor when both sides of a pair are set", () => {
    expect(() => assertExclusiveFilters([["a", ["a"], conflict]])).toThrow(
      expect.objectContaining(conflict),
    )
  })

  it("passes when at most one side is set (null and undefined count as unset)", () => {
    expect(() =>
      assertExclusiveFilters([
        ["a", undefined, conflict],
        [null, ["a"], conflict],
        [undefined, null, conflict],
      ]),
    ).not.toThrow()
  })

  it("treats falsy but defined values as set", () => {
    expect(() => assertExclusiveFilters([[0, "", conflict]])).toThrow()
  })
})

describe("ToTrimmedString", () => {
  class Payload {
    @ToTrimmedString()
    code: unknown
  }

  it("trims strings and stringifies numbers", () => {
    expect(plainToInstance(Payload, { code: "  A-1  " }).code).toBe("A-1")
    expect(plainToInstance(Payload, { code: 42 }).code).toBe("42")
  })

  it("leaves other types untouched for the validator to reject", () => {
    expect(plainToInstance(Payload, { code: true }).code).toBe(true)
  })
})

describe("convertPaginationToPrismaFilter", () => {
  it("applies the defaults when nothing is given", () => {
    expect(convertPaginationToPrismaFilter(undefined)).toEqual({ take: 10, skip: 0 })
  })

  it("keeps an explicit 0", () => {
    expect(convertPaginationToPrismaFilter({ take: 0, skip: 0 })).toEqual({ take: 0, skip: 0 })
  })

  it("returns an empty fragment when `all` is true", () => {
    expect(convertPaginationToPrismaFilter({ take: 5, skip: 5, all: true })).toEqual({})
  })

  it("is reachable through PaginationData.convertToPrismaFilter", () => {
    const pagination = plainToInstance(PaginationData, { all: true })
    expect(pagination.convertToPrismaFilter()).toEqual({})
  })
})
