import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger"
import axios from "axios"

import { createE2eApp, type E2eContext } from "./helpers/e2e-app.js"

describe("Operational HTTP endpoints", () => {
  let ctx: E2eContext

  beforeAll(async () => {
    ctx = await createE2eApp({ throttleLimit: 2 })
  })

  afterAll(async () => {
    await ctx?.close()
  })

  it("reports database readiness and sends Helmet headers", async () => {
    const { data, headers, status } = await axios.get(`${ctx.baseUrl}/health`)

    expect(status).toBe(200)
    expect(data).toMatchObject({ status: "ok", database: "ok", timestamp: expect.any(String) })
    expect(Object.keys(data).sort()).toEqual(["database", "status", "timestamp"])
    expect(headers["x-content-type-options"]).toBe("nosniff")
    expect(headers["x-powered-by"]).toBeUndefined()
  })

  it("returns 503 for readiness while the process stays live during a database outage", async () => {
    const readinessUrl = `${ctx.baseUrl}/health`
    await ctx.withDatabaseUnavailable(async () => {
      await expect(axios.get(readinessUrl)).rejects.toMatchObject({
        response: { status: 503, data: { statusCode: 503 } },
      })
      const { data, status } = await axios.get(`${ctx.baseUrl}/health/live`)
      expect(status).toBe(200)
      expect(data).toEqual({ status: "ok" })
    })
    await expect(axios.get(readinessUrl)).resolves.toMatchObject({ status: 200 })
  })

  it("returns 429 at the configured authentication rate limit", async () => {
    const login = () =>
      axios.post(`${ctx.baseUrl}/auth/logIn`, { username: "missing", password: "example" })
    for (let count = 0; count < 2; count++) {
      await expect(login()).rejects.toMatchObject({ response: { status: 400 } })
    }

    await expect(login()).rejects.toMatchObject({
      response: {
        status: 429,
        headers: { "retry-after": expect.stringMatching(/^\d+$/) },
        data: { statusCode: 429 },
      },
    })
  })

  it("documents bearer access, throttling, and user update responses", () => {
    const config = new DocumentBuilder().addBearerAuth().build()
    const { paths } = SwaggerModule.createDocument(ctx.app, config)

    for (const route of ["/auth/logIn", "/auth/register", "/auth/refreshToken"]) {
      expect(paths[route]?.post?.responses[429]).toMatchObject({
        headers: { "Retry-After": { schema: { type: "integer" } } },
        content: {
          "application/json": { schema: { $ref: "#/components/schemas/AppExceptionResponseDto" } },
        },
      })
      expect(paths[route]?.post?.security ?? []).toEqual([])
    }

    expect(paths["/auth/logout"]?.post?.security).toEqual([{ bearer: [] }])
    expect(paths["/user"]?.get?.security).toEqual([{ bearer: [] }])
    expect(paths["/user"]?.get?.responses[403]).toBeDefined()
    for (const route of ["/user/updateMe", "/user/updateUser"]) {
      expect(paths[route]?.post?.responses[201]).toBeDefined()
      expect(paths[route]?.post?.responses[200]).toBeUndefined()
    }
  })
})
