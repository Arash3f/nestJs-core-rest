import type { NestApplicationOptions } from "@nestjs/common"
import { isObserveEnabled, ObserveInstrument } from "@src/observe.js"

/**
 * Shared `NestFactory.create` options for HTTP bootstrap (main + e2e).
 *
 * @remarks
 * - `bodyParser: false` so `configureApp` can register parsers with a custom limit.
 * - Nest 12 route diagnostics warn/fail on shadowed or duplicate routes.
 * - Observe instrumentation attaches only when Observe credentials are configured.
 */
export function createNestAppOptions(
  overrides: NestApplicationOptions = {},
): NestApplicationOptions {
  return {
    bodyParser: false,
    bufferLogs: true,
    routeConflictPolicy: { duplicate: "error", shadow: "warn" },
    routeResolutionStrategy: "specificity",
    ...(isObserveEnabled() ? { instrument: ObserveInstrument } : {}),
    ...overrides,
  }
}
