import { createObserveModule } from "@nestjs/observe"

/**
 * Nest Observe SDK pair — module + instrument hook bound to the same config.
 *
 * Wired only when `OBSERVE_APP_KEY` and `OBSERVE_APP_SECRET` are set, so the
 * boilerplate boots without a Nest Observe account.
 */
export const { ObserveModule, ObserveInstrument } = createObserveModule()

/** Whether Observe credentials are present in the process environment. */
export function isObserveEnabled(): boolean {
  return Boolean(process.env.OBSERVE_APP_KEY && process.env.OBSERVE_APP_SECRET)
}

/**
 * Root Observe module options used when {@link isObserveEnabled} is true.
 *
 * @returns Options for `ObserveModule.forRoot`.
 */
export function observeRootOptions() {
  return {
    appKey: process.env.OBSERVE_APP_KEY as string,
    appSecret: process.env.OBSERVE_APP_SECRET as string,
    serviceId: process.env.OBSERVE_SERVICE_ID ?? "nest-js-core-rest",
  }
}
