import { Transform } from "class-transformer"

/**
 * Coerces a numeric payload value to its string form and trims string input.
 *
 * Useful for fields stored as text that clients may send as JSON numbers (codes, phone numbers);
 * without this, `@IsString()` would reject those payloads. Any other input type is returned
 * untouched so the accompanying validator rejects it instead of silently stringifying it.
 *
 * @returns A property decorator that transforms the value during `plainToInstance`.
 *
 * @example
 * ```ts
 * @IsString()
 * @ToTrimmedString()
 * productCode: string
 * ```
 */
export const ToTrimmedString = (): PropertyDecorator =>
  Transform(({ value }): unknown => {
    if (typeof value === "number") return String(value)
    if (typeof value === "string") return value.trim()
    return value
  })
