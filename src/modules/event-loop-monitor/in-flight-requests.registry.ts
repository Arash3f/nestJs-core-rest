import { Injectable } from "@nestjs/common"
import {
  RECENT_SLOW_REQUESTS_LIMIT,
  SLOW_REQUEST_THRESHOLD_MS,
} from "@src/modules/event-loop-monitor/constants/event-loop-monitor.js"

/** One HTTP request as the monitor reports it. */
export type TrackedRequest = {
  method: string
  url: string
  userId?: string
  startedAt: number
  finishedAt?: number
}

/**
 * HTTP requests currently running, plus the slow ones that finished most recently — what the
 * event-loop monitor names when the loop was blocked. A handler that blocks the loop usually
 * finishes before the monitor's next tick, so recently finished slow requests are kept too.
 */
@Injectable()
export class InFlightRequestsRegistry {
  private nextId = 0
  private readonly running = new Map<number, TrackedRequest>()
  private readonly recentSlow: TrackedRequest[] = []

  /**
   * Records a request as started.
   *
   * @param request - Method, URL and caller of the request
   *
   * @returns Handle to pass to {@link finish}
   */
  start(request: Omit<TrackedRequest, "startedAt" | "finishedAt">): number {
    this.nextId += 1
    this.running.set(this.nextId, { ...request, startedAt: Date.now() })
    return this.nextId
  }

  /**
   * Records a request as finished; keeps it among the recent slow ones when it took long.
   *
   * @param id - Handle returned by {@link start}
   *
   * @returns void
   */
  finish(id: number): void {
    const request = this.running.get(id)
    if (!request) return
    this.running.delete(id)
    const finishedAt = Date.now()
    if (finishedAt - request.startedAt < SLOW_REQUEST_THRESHOLD_MS) return
    this.recentSlow.push({ ...request, finishedAt })
    if (this.recentSlow.length > RECENT_SLOW_REQUESTS_LIMIT) this.recentSlow.shift()
  }

  /**
   * Requests worth naming for a block that started at `since`: everything still running, and the
   * slow requests that finished after `since`.
   *
   * @param since - Epoch ms the blocked window started at
   *
   * @returns Requests overlapping the window
   * - `running` - Still running, longest first
   * - `finished` - Slow requests that finished inside the window
   */
  snapshot(since: number): { running: TrackedRequest[]; finished: TrackedRequest[] } {
    return {
      running: [...this.running.values()].sort((a, b) => a.startedAt - b.startedAt),
      finished: this.recentSlow.filter((request) => (request.finishedAt ?? 0) >= since),
    }
  }
}
