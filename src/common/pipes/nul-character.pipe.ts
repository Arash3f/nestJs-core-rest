import type { ArgumentMetadata, PipeTransform } from "@nestjs/common"
import { Injectable } from "@nestjs/common"
import { AppException } from "@src/app.exception.js"
import { containsNulCharacter } from "@src/common/utils/nul-character.util.js"
import { PrismaErrors } from "@src/modules/prisma/constants/errors.js"

/** The handler arguments that carry client-supplied text. */
const CHECKED_ARGUMENT_TYPES: ReadonlySet<ArgumentMetadata<unknown>["type"]> = new Set([
  "body",
  "query",
  "param",
])

/**
 * Global pipe that refuses a request whose body, query or path parameters carry a NUL character.
 *
 * Postgres cannot store or compare one, so without this any route passing such a string to a
 * query fails with a 500. Registered before `StandardSchemaValidationPipe`, so it sees the parsed payload as
 * plain objects.
 */
@Injectable()
export class NulCharacterPipe implements PipeTransform<unknown, unknown> {
  /**
   * Checks one handler argument for NUL characters.
   *
   * @param value - The raw argument value.
   * @param metadata - Where the argument comes from.
   *
   * @returns The same value, unchanged.
   *
   * @throws {AppException} PrismaErrors.NulCharacterNotAllowed - When a string or object key of a body, query or path argument contains a NUL character.
   */
  transform(value: unknown, metadata: ArgumentMetadata<unknown>): unknown {
    if (!CHECKED_ARGUMENT_TYPES.has(metadata.type)) return value
    if (containsNulCharacter(value)) {
      throw new AppException(PrismaErrors.NulCharacterNotAllowed)
    }

    return value
  }
}
