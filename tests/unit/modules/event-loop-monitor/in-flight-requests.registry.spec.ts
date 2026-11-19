import { SLOW_REQUEST_THRESHOLD_MS } from "@src/modules/event-loop-monitor/constants/event-loop-monitor.js"
import { InFlightRequestsRegistry } from "@src/modules/event-loop-monitor/in-flight-requests.registry.js"

describe("InFlightRequestsRegistry", () => {
  let now: number

  beforeEach(() => {
    now = 1_000_000
    jest.spyOn(Date, "now").mockImplementation(() => now)
  })

  afterEach(() => jest.restoreAllMocks())

  it("lists running requests, oldest first", () => {
    const registry = new InFlightRequestsRegistry()
    registry.start({ method: "GET", url: "/a" })
    now += 10
    registry.start({ method: "GET", url: "/b" })

    expect(registry.snapshot(0).running.map((request) => request.url)).toEqual(["/a", "/b"])
  })

  it("drops fast requests once finished", () => {
    const registry = new InFlightRequestsRegistry()
    const id = registry.start({ method: "GET", url: "/fast" })
    now += 1
    registry.finish(id)

    expect(registry.snapshot(0)).toEqual({ running: [], finished: [] })
  })

  it("keeps slow finished requests that overlap the blocked window", () => {
    const registry = new InFlightRequestsRegistry()
    const id = registry.start({ method: "POST", url: "/slow", userId: "u1" })
    now += SLOW_REQUEST_THRESHOLD_MS + 1
    registry.finish(id)

    expect(registry.snapshot(now - 1).finished).toEqual([
      expect.objectContaining({ url: "/slow", userId: "u1", finishedAt: now }),
    ])
    expect(registry.snapshot(now + 1).finished).toEqual([])
  })

  it("ignores an unknown handle", () => {
    expect(() => new InFlightRequestsRegistry().finish(42)).not.toThrow()
  })
})
