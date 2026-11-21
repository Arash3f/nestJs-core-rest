import type { OnApplicationBootstrap, OnModuleDestroy } from "@nestjs/common"
import { Injectable, Logger } from "@nestjs/common"
import { EnvConfigService } from "@src/modules/config/env-config.service.js"
import { EnvType } from "@src/modules/config/types/config.type.js"
import {
  EVENT_LOOP_BLOCK_THRESHOLD_MS,
  EVENT_LOOP_CHECK_INTERVAL_MS,
  REPORTED_REQUESTS_LIMIT,
} from "@src/modules/event-loop-monitor/constants/event-loop-monitor.js"
import {
  InFlightRequestsRegistry,
  type TrackedRequest,
} from "@src/modules/event-loop-monitor/in-flight-requests.registry.js"

/**
 * Detects a blocked event loop — the "whole site hangs" symptom of a request doing heavy
 * synchronous work on the main thread — and logs it as an error naming the requests that overlapped
 * it, so it lands in `*.unnatural-errors.log` with the culprit endpoint.
 *
 * A timer ticks every {@link EVENT_LOOP_CHECK_INTERVAL_MS}; a tick that arrives more than
 * {@link EVENT_LOOP_BLOCK_THRESHOLD_MS} late means nothing else could run for that long.
 */
@Injectable()
export class EventLoopMonitorService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(EventLoopMonitorService.name)
  private timer?: NodeJS.Timeout

  constructor(
    private readonly registry: InFlightRequestsRegistry,
    private readonly env: EnvConfigService,
  ) {}

  /**
   * Starts the watchdog timer (not under tests).
   *
   * Independent of Prisma / Init seeding: only needs the in-memory request registry.
   * Nest 12 may reorder hooks within a phase by hierarchy; this service has no
   * cross-provider ordering requirement inside `onApplicationBootstrap`.
   *
   * @returns void
   */
  onApplicationBootstrap(): void {
    if (this.env.nodeEnv === EnvType.Test) return
    let expectedAt = Date.now() + EVENT_LOOP_CHECK_INTERVAL_MS
    this.timer = setInterval(() => {
      const now = Date.now()
      const lagMs = now - expectedAt
      expectedAt = now + EVENT_LOOP_CHECK_INTERVAL_MS
      if (lagMs > EVENT_LOOP_BLOCK_THRESHOLD_MS) this.report(lagMs, now)
    }, EVENT_LOOP_CHECK_INTERVAL_MS)
    this.timer.unref()
  }

  /**
   * Stops the watchdog timer.
   *
   * @returns void
   */
  onModuleDestroy(): void {
    clearInterval(this.timer)
  }

  /**
   * Logs one blocked-loop incident with the requests that overlapped it.
   *
   * @param lagMs - How late the tick arrived
   * @param now - When the tick finally ran
   *
   * @returns void
   */
  private report(lagMs: number, now: number): void {
    const blockedSince = now - lagMs - EVENT_LOOP_CHECK_INTERVAL_MS
    const { running, finished } = this.registry.snapshot(blockedSince)
    const describe = (request: TrackedRequest) =>
      `${request.method} ${request.url} ${(request.finishedAt ?? now) - request.startedAt}ms` +
      (request.userId ? ` user=${request.userId}` : "")
    const list = (requests: TrackedRequest[]) =>
      requests.slice(0, REPORTED_REQUESTS_LIMIT).map(describe).join("; ") || "none"

    this.logger.error(
      `Event loop blocked for ~${lagMs}ms — running: ${list(running)} | finished slow: ${list(finished)}`,
    )
  }
}
