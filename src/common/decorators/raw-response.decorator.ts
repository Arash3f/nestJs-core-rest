import { SetMetadata } from "@nestjs/common"

/**
 * Metadata key read by `ResponseWhitelistInterceptor` to skip response pruning.
 */
export const RAW_RESPONSE_KEY = "rawResponse"

/**
 * Exempts a route (or a whole controller) from response whitelisting.
 *
 * @returns A decorator that marks the target so `ResponseWhitelistInterceptor` emits the
 * handler's payload untouched.
 *
 * @remarks
 * Only for routes whose body genuinely cannot be described by a DTO class — an opaque
 * pass-through payload, or a shape documented with an inline `@ApiResponse({ schema })`.
 * Prefer declaring a DTO: an exempt route can leak any field its service happens to select.
 *
 * @example
 * ```ts
 * @Post("proxyRawPayload")
 * @RawResponse()
 * @ApiResponse({ status: 200, schema: { type: "object" } })
 * async proxyRawPayload(): Promise<Record<string, unknown>> {}
 * ```
 */
export const RawResponse = () => SetMetadata<string, boolean>(RAW_RESPONSE_KEY, true)
