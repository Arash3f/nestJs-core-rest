import { NulCharacterPipe } from "@src/common/pipes/nul-character.pipe.js"
import { containsNulCharacter } from "@src/common/utils/nul-character.util.js"
import { PrismaErrors } from "@src/modules/prisma/constants/errors.js"

describe("containsNulCharacter", () => {
  it("finds a NUL character in a bare string", () => {
    expect(containsNulCharacter("mem\u0000ber")).toBe(true)
  })

  it("finds a NUL character in a nested object value", () => {
    expect(containsNulCharacter({ filter: { title: "a\u0000" } })).toBe(true)
  })

  it("finds a NUL character in an array element", () => {
    expect(containsNulCharacter({ ids: ["1", ["2", "\u0000"]] })).toBe(true)
  })

  it("finds a NUL character in an object key", () => {
    expect(containsNulCharacter({ meta: { "ke\u0000y": 1 } })).toBe(true)
  })

  it("finds a NUL character in an object without a prototype", () => {
    const query = Object.assign(Object.create(null) as Record<string, unknown>, {
      search: "\u0000",
    })

    expect(containsNulCharacter(query)).toBe(true)
  })

  it("accepts a payload with no NUL character", () => {
    const payload = { title: "عنوان", count: 0, tags: ["a", ""], nested: { flag: false, x: null } }

    expect(containsNulCharacter(payload)).toBe(false)
  })

  it("accepts non-string scalars and empty values", () => {
    for (const value of [undefined, null, 0, false, "", [], {}]) {
      expect(containsNulCharacter(value)).toBe(false)
    }
  })

  it("skips binary data and class instances", () => {
    expect(containsNulCharacter({ file: Buffer.from([0, 0]), at: new Date(0) })).toBe(false)
  })

  it("walks a deeply nested payload without overflowing the stack", () => {
    let payload: unknown = "leaf"
    for (let depth = 0; depth < 100_000; depth++) payload = [payload]

    expect(containsNulCharacter(payload)).toBe(false)
  })
})

describe("NulCharacterPipe", () => {
  const pipe = new NulCharacterPipe()

  it("throws PrismaErrors.NulCharacterNotAllowed for a body carrying a NUL character", () => {
    expect(() => pipe.transform({ username: "a\u0000" }, { type: "body" })).toThrow(
      expect.objectContaining(PrismaErrors.NulCharacterNotAllowed),
    )
  })

  it("checks query and path parameters too", () => {
    expect(() => pipe.transform({ q: "\u0000" }, { type: "query" })).toThrow()
    expect(() => pipe.transform("\u0000", { type: "param" })).toThrow()
  })

  it("returns a clean value unchanged", () => {
    const body = { username: "member" }
    expect(pipe.transform(body, { type: "body" })).toBe(body)
  })

  it("ignores custom (decorator-supplied) arguments", () => {
    expect(pipe.transform("\u0000", { type: "custom" })).toBe("\u0000")
  })
})
