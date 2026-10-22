/** How often the monitor checks that the event loop is still turning. */
export const EVENT_LOOP_CHECK_INTERVAL_MS = 500

/** A tick arriving this much later than scheduled is reported as a blocked event loop. */
export const EVENT_LOOP_BLOCK_THRESHOLD_MS = 500

/** Finished requests slower than this are kept briefly, so a report can still name them. */
export const SLOW_REQUEST_THRESHOLD_MS = 500

/** How many recently finished slow requests are kept. */
export const RECENT_SLOW_REQUESTS_LIMIT = 20

/** Requests listed per category in one report. */
export const REPORTED_REQUESTS_LIMIT = 8
