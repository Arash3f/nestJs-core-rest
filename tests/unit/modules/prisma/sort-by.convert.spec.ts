import { Prisma } from "@prisma/client"
import { AppException } from "@src/app.exception.js"
import type { SortByData } from "@src/common/dto/sort-by.input.js"
import { PrismaErrors } from "@src/modules/prisma/constants/errors.js"
import {
  convertExplicitSortByToPrismaFilter,
  convertSortByToPrismaFilter,
} from "@src/modules/prisma/utils/sort-by.convert.js"

const sortBy = (data: Partial<SortByData>): SortByData => data as SortByData

describe("convertSortByToPrismaFilter", () => {
  it("returns an empty object when no field and no model are provided", () => {
    expect(convertSortByToPrismaFilter(undefined)).toEqual({})
    expect(convertSortByToPrismaFilter(sortBy({ descending: true }))).toEqual({})
  })

  it("builds a descending orderBy by default", () => {
    expect(convertSortByToPrismaFilter(sortBy({ field: "name", descending: true }))).toEqual({
      orderBy: { name: "desc" },
    })
  })

  it("builds an ascending orderBy when descending is false", () => {
    expect(convertSortByToPrismaFilter(sortBy({ field: "name", descending: false }))).toEqual({
      orderBy: { name: "asc" },
    })
  })

  it("skips field validation when no model is provided", () => {
    expect(
      convertSortByToPrismaFilter(sortBy({ field: "notARealField", descending: true })),
    ).toEqual({
      orderBy: { notARealField: "desc" },
    })
  })

  it("accepts a real scalar field on the given model", () => {
    expect(
      convertSortByToPrismaFilter(
        sortBy({ field: "username", descending: false }),
        Prisma.ModelName.Users,
      ),
    ).toEqual({ orderBy: [{ username: "asc" }, { id: "asc" }] })
  })

  it("uses only the requested direction when sorting by id", () => {
    expect(
      convertSortByToPrismaFilter({ field: "id", descending: true }, Prisma.ModelName.Users),
    ).toEqual({ orderBy: { id: "desc" } })
  })

  it("throws PrismaErrors.InvalidSortField for an unknown field on the given model", () => {
    expect(() =>
      convertSortByToPrismaFilter(
        sortBy({ field: "notARealField", descending: true }),
        Prisma.ModelName.Users,
      ),
    ).toThrow(expect.objectContaining(PrismaErrors.InvalidSortField))
  })

  it("throws an AppException instance for an unknown field", () => {
    expect(() =>
      convertSortByToPrismaFilter(
        sortBy({ field: "notARealField", descending: true }),
        Prisma.ModelName.Users,
      ),
    ).toThrow(AppException)
  })

  it("caches the sortable fields for a model across calls", () => {
    convertSortByToPrismaFilter(
      sortBy({ field: "username", descending: true }),
      Prisma.ModelName.Users,
    )
    expect(
      convertSortByToPrismaFilter(
        sortBy({ field: "role", descending: true }),
        Prisma.ModelName.Users,
      ),
    ).toEqual({ orderBy: [{ role: "desc" }, { id: "asc" }] })
  })

  it("falls back to the creation column then id when no field is provided for a model", () => {
    expect(convertSortByToPrismaFilter(undefined, Prisma.ModelName.Users)).toEqual({
      orderBy: [{ createdDate: "asc" }, { id: "asc" }],
    })
  })

  it("returns a fresh default orderBy on every call", () => {
    const first = convertSortByToPrismaFilter(undefined, Prisma.ModelName.Users)
    const second = convertSortByToPrismaFilter(undefined, Prisma.ModelName.Users)
    expect(first.orderBy).not.toBe(second.orderBy)
  })
})

describe("convertExplicitSortByToPrismaFilter", () => {
  it("returns an empty object when no field is provided, even for a model", () => {
    expect(convertExplicitSortByToPrismaFilter(undefined, Prisma.ModelName.Users)).toEqual({})
  })

  it("builds the requested orderBy", () => {
    expect(
      convertExplicitSortByToPrismaFilter(
        sortBy({ field: "username", descending: true }),
        Prisma.ModelName.Users,
      ),
    ).toEqual({ orderBy: { username: "desc" } })
  })

  it("throws PrismaErrors.InvalidSortField with a developer message for an unknown field", () => {
    expect(() =>
      convertExplicitSortByToPrismaFilter(
        sortBy({ field: "nope", descending: true }),
        Prisma.ModelName.Users,
      ),
    ).toThrow(
      expect.objectContaining({
        ...PrismaErrors.InvalidSortField,
        developerMessage: '"nope" is not a sortable field on Users',
      }),
    )
  })
})
