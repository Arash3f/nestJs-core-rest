import type { CallHandler, ExecutionContext } from "@nestjs/common"
import { SerializeOptions, StandardSchemaSerializerInterceptor } from "@nestjs/common"
import { Reflector } from "@nestjs/core"
import { ExecutionContextHost } from "@nestjs/core/helpers/execution-context-host.js"
import { lastValueFrom, of } from "rxjs"
import { z } from "zod"

const childSchema = z.object({
  id: z.string(),
})

const parentSchema = z.object({
  name: z.string(),
  child: childSchema,
  children: z.array(childSchema),
  meta: z.record(z.string(), z.unknown()),
  createdDate: z.date(),
})

class Handlers {
  @SerializeOptions({ schema: parentSchema })
  typed() {}

  plain() {}
}

const handlers = new Handlers()

describe("StandardSchemaSerializerInterceptor", () => {
  const interceptor = new StandardSchemaSerializerInterceptor(new Reflector())

  function httpContext(handler: (...args: never[]) => unknown): ExecutionContext {
    const context = new ExecutionContextHost([], Handlers, handler)
    context.setType("http")
    return context
  }

  it("strips undeclared keys when a response schema is set", async () => {
    const createdDate = new Date(0)
    const result = await lastValueFrom(
      interceptor.intercept(httpContext(handlers.typed), {
        handle: () =>
          of({
            name: "n",
            passwordHash: "secret",
            child: { id: "c1", secret: true },
            children: [{ id: "c2", secret: true }],
            meta: { anything: "goes" },
            createdDate,
          }),
      } as CallHandler),
    )

    expect(result).toEqual({
      name: "n",
      child: { id: "c1" },
      children: [{ id: "c2" }],
      meta: { anything: "goes" },
      createdDate,
    })
  })

  it("passes a route without @SerializeOptions through untouched", async () => {
    const payload = { passwordHash: "secret", extra: true }
    const result = await lastValueFrom(
      interceptor.intercept(httpContext(handlers.plain), {
        handle: () => of(payload),
      } as CallHandler),
    )

    expect(result).toBe(payload)
  })
})
