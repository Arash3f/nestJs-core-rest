import type { CallHandler, ExecutionContext } from "@nestjs/common"
import { LoggingInterceptor } from "@src/common/interceptors/logging.interceptor.js"
import type { FileConsoleLogger } from "@src/common/logger/file-console.logger.js"
import { lastValueFrom, of } from "rxjs"

const httpContext = (req: Record<string, unknown>, res: { statusCode: number }): ExecutionContext =>
  ({
    getType: () => "http",
    switchToHttp: () => ({
      getRequest: () => req,
      getResponse: () => res,
    }),
  }) as ExecutionContext

const rpcContext = (): ExecutionContext =>
  ({
    getType: () => "rpc",
  }) as ExecutionContext

describe("LoggingInterceptor", () => {
  const logToFile = vi.fn()
  const fileLogger = { logToFile } as unknown as FileConsoleLogger
  const interceptor = new LoggingInterceptor(fileLogger)

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("passes non-HTTP contexts through without logging", async () => {
    const payload = { ok: true }
    const result = await lastValueFrom(
      interceptor.intercept(rpcContext(), { handle: () => of(payload) } as CallHandler),
    )

    expect(result).toBe(payload)
    expect(logToFile).not.toHaveBeenCalled()
  })

  it("logs a sanitized request body before the handler runs", async () => {
    const req = {
      method: "POST",
      originalUrl: "/auth/logIn",
      url: "/auth/logIn?x=1",
      user: { id: "user-1" },
      body: { username: "admin", password: "secret" },
    }
    const res = { statusCode: 201 }

    await lastValueFrom(
      interceptor.intercept(httpContext(req, res), {
        handle: () => of({ accessToken: "tok" }),
      } as CallHandler),
    )

    expect(logToFile).toHaveBeenNthCalledWith(
      1,
      "HTTP",
      {
        phase: "request",
        method: "POST",
        url: "/auth/logIn",
        userId: "user-1",
        body: { username: "admin", password: "[REDACTED]" },
      },
      LoggingInterceptor.name,
    )
  })

  it("logs a sanitized response body with status and duration after success", async () => {
    const req = {
      method: "GET",
      url: "/user/me",
      body: undefined,
    }
    const res = { statusCode: 200 }
    const responseBody = { id: "user-1", refreshToken: "rt" }

    const result = await lastValueFrom(
      interceptor.intercept(httpContext(req, res), {
        handle: () => of(responseBody),
      } as CallHandler),
    )

    expect(result).toEqual(responseBody)
    expect(logToFile).toHaveBeenCalledTimes(2)

    const [, responseCall] = logToFile.mock.calls
    expect(responseCall[0]).toBe("HTTP")
    expect(responseCall[1]).toMatchObject({
      phase: "response",
      method: "GET",
      url: "/user/me",
      statusCode: 200,
      body: { id: "user-1", refreshToken: "[REDACTED]" },
    })
    expect(typeof responseCall[1].durationMs).toBe("number")
    expect(responseCall[1].durationMs).toBeGreaterThanOrEqual(0)
    expect(responseCall[2]).toBe(LoggingInterceptor.name)
  })

  it("falls back to req.url when originalUrl is missing", async () => {
    const req = {
      method: "GET",
      url: "/health",
      body: null,
    }
    const res = { statusCode: 200 }

    await lastValueFrom(
      interceptor.intercept(httpContext(req, res), {
        handle: () => of({ status: "ok" }),
      } as CallHandler),
    )

    expect(logToFile.mock.calls[0][1].url).toBe("/health")
    expect(logToFile.mock.calls[1][1].url).toBe("/health")
  })
})
