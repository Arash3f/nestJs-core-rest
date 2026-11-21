import { SetMetadata } from "@nestjs/common"

/**
 * Metadata key marking a route that intentionally skips response schema serialization.
 *
 * Prefer omitting `@SerializeOptions({ schema })` on the handler — Nest's
 * `StandardSchemaSerializerInterceptor` already passes responses through when no schema is set.
 * This decorator remains as an explicit documentation marker for that intent.
 */
export const RAW_RESPONSE_KEY = "rawResponse"

/**
 * Documents that a route intentionally emits an unfiltered response body.
 *
 * @remarks
 * With Zod / Standard Schema serialization, simply leave `@SerializeOptions` off the handler.
 * Prefer attaching a response schema: an unfiltered route can leak any field its service selects.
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
