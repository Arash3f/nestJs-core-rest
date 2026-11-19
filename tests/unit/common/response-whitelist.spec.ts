import type { CallHandler, ExecutionContext } from "@nestjs/common"
import { Reflector } from "@nestjs/core"
import { ApiProperty, ApiResponse, ApiResponseProperty } from "@nestjs/swagger"
import { RawResponse } from "@src/common/decorators/raw-response.decorator.js"
import { ResponseWhitelistInterceptor } from "@src/common/interceptors/response-whitelist.interceptor.js"
import {
  buildResponseSchema,
  pruneToResponseSchema,
  resolveHandlerResponseSchema,
} from "@src/common/utils/response-schema.util.js"
import { lastValueFrom, of } from "rxjs"

class ChildModel {
  @ApiResponseProperty({ type: String })
  id: string
}

class ParentModel {
  @ApiResponseProperty({ type: String })
  name: string

  @ApiResponseProperty({ type: () => ChildModel })
  child: ChildModel

  @ApiResponseProperty({ type: [ChildModel] })
  children: ChildModel[]

  @ApiProperty({ type: Object })
  meta: Record<string, unknown>

  @ApiResponseProperty({ type: Date })
  createdDate: Date
}

class TreeModel {
  @ApiResponseProperty({ type: String })
  id: string

  @ApiResponseProperty({ type: () => [TreeModel] })
  nodes: TreeModel[]
}

class Handlers {
  @ApiResponse({ status: 200, type: ParentModel })
  @ApiResponse({ status: 404, description: "missing" })
  typed() {}

  @ApiResponse({ status: 200, schema: { type: "object" } })
  inline() {}

  @RawResponse()
  @ApiResponse({ status: 200, type: ParentModel })
  raw() {}
}

const handlers = new Handlers()

describe("response-schema.util", () => {
  it("prunes undeclared keys at every depth, element-wise in arrays", () => {
    const createdDate = new Date(0)
    const pruned = pruneToResponseSchema(
      {
        name: "n",
        passwordHash: "secret",
        child: { id: "c1", secret: true },
        children: [{ id: "c2", secret: true }],
        meta: { anything: "goes" },
        createdDate,
      },
      buildResponseSchema(ParentModel),
    )

    expect(pruned).toEqual({
      name: "n",
      child: { id: "c1" },
      children: [{ id: "c2" }],
      meta: { anything: "goes" },
      createdDate,
    })
  })

  it("keeps keys the payload omits absent instead of undefined", () => {
    expect(pruneToResponseSchema({ name: "n" }, buildResponseSchema(ParentModel))).toEqual({
      name: "n",
    })
  })

  it("terminates on a self-referential DTO", () => {
    const pruned = pruneToResponseSchema(
      { id: "1", x: 1, nodes: [{ id: "2", x: 2, nodes: [] }] },
      buildResponseSchema(TreeModel),
    )
    expect(pruned).toEqual({ id: "1", nodes: [{ id: "2", nodes: [] }] })
  })

  it("resolves the lowest 2xx response of a handler and ignores error responses", () => {
    expect(resolveHandlerResponseSchema(handlers.typed)).toEqual(buildResponseSchema(ParentModel))
  })

  it("returns undefined for a handler documented with an inline schema", () => {
    expect(resolveHandlerResponseSchema(handlers.inline)).toBeUndefined()
  })
})

describe("ResponseWhitelistInterceptor", () => {
  const interceptor = new ResponseWhitelistInterceptor(new Reflector())

  const contextFor = (handler: () => void, type = "http") =>
    ({
      getType: () => type,
      getHandler: () => handler,
      getClass: () => Handlers,
    }) as unknown as ExecutionContext

  const run = (context: ExecutionContext, payload: unknown) =>
    lastValueFrom(interceptor.intercept(context, { handle: () => of(payload) } as CallHandler))

  it("strips fields the response DTO does not declare", async () => {
    await expect(
      run(contextFor(handlers.typed), { name: "n", passwordHash: "x" }),
    ).resolves.toEqual({ name: "n" })
  })

  it("passes a @RawResponse() route through untouched", async () => {
    const payload = { name: "n", passwordHash: "x" }
    await expect(run(contextFor(handlers.raw), payload)).resolves.toBe(payload)
  })

  it("passes a route without a class-backed response through and warns once", async () => {
    const warn = jest
      .spyOn((interceptor as unknown as { logger: { warn: () => void } }).logger, "warn")
      .mockImplementation(() => undefined)
    const payload = { anything: true }

    await expect(run(contextFor(handlers.inline), payload)).resolves.toBe(payload)
    await run(contextFor(handlers.inline), payload)

    expect(warn).toHaveBeenCalledTimes(1)
  })

  it("leaves non-HTTP contexts alone", async () => {
    const payload = { name: "n", passwordHash: "x" }
    await expect(run(contextFor(handlers.typed, "rpc"), payload)).resolves.toBe(payload)
  })
})
