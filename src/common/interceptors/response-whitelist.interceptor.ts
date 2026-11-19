import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  Logger,
  type NestInterceptor,
} from "@nestjs/common"
import { Reflector } from "@nestjs/core"
import { RAW_RESPONSE_KEY } from "@src/common/decorators/raw-response.decorator.js"
import {
  pruneToResponseSchema,
  resolveHandlerResponseSchema,
  type ResponseFieldNode,
} from "@src/common/utils/response-schema.util.js"
import { map, type Observable } from "rxjs"

/**
 * Strips every field a REST route does not declare in its response DTO.
 *
 * @remarks
 * The whitelist is derived from the `@ApiProperty` / `@ApiPropertyOptional` metadata of the
 * class named by the route's 2xx `@ApiResponse`, so the DTOs that already document the API
 * are the single source of truth — no `@Expose` bookkeeping, and Swagger can never drift
 * from the bytes on the wire.
 *
 * A return type annotation only constrains the *declared* shape: TypeScript's excess-property
 * check does not apply to a Prisma result flowing through a service, so an over-broad `select`
 * (e.g. one that forgets to drop `passwordHash`) silently reaches the client. This interceptor is
 * what closes that gap.
 *
 * Exemptions:
 * - Non-HTTP contexts are skipped.
 * - `@RawResponse()` opts a route out explicitly.
 * - A route with no class-backed 2xx response is passed through and warned about once, so a
 *   missing DTO degrades to an unfiltered body instead of emptying a live endpoint's response.
 */
@Injectable()
export class ResponseWhitelistInterceptor implements NestInterceptor {
  private readonly logger = new Logger(ResponseWhitelistInterceptor.name)

  /**
   * Per-handler memo of resolved trees, so the metadata walk happens once per route.
   *
   * @remarks
   * `null` records "no class-backed response DTO" and doubles as the guard that keeps the
   * warning to a single line per route.
   */
  private readonly schemas = new WeakMap<object, ResponseFieldNode | null>()

  /**
   * @param reflector - Nest reflector used to read the `@RawResponse()` marker.
   */
  constructor(private readonly reflector: Reflector) {}

  /**
   * Prunes the handler's payload down to the fields declared on its response DTO.
   *
   * @param context - Nest execution context; non-HTTP transports are left untouched.
   * @param next - Downstream handler chain.
   *
   * @returns Observable of the pruned payload, or of the untouched payload for non-HTTP
   * contexts, `@RawResponse()` routes and routes without a class-backed 2xx `@ApiResponse`.
   */
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== "http") {
      return next.handle()
    }

    const handler = context.getHandler()
    const isExempt = this.reflector.getAllAndOverride<boolean>(RAW_RESPONSE_KEY, [
      handler,
      context.getClass(),
    ])
    if (isExempt) {
      return next.handle()
    }

    const schema = this.resolveSchema(handler, context)
    if (!schema) {
      return next.handle()
    }

    return next.handle().pipe(map((data) => pruneToResponseSchema(data, schema)))
  }

  /**
   * Resolves and memoizes the whitelist tree of a route handler.
   *
   * @param handler - The controller method reference for the current route.
   * @param context - Execution context, used to name the route in the warning.
   *
   * @returns The tree for the route, or `null` when the route declares no class-backed 2xx
   * response — warned about once per handler.
   */
  private resolveSchema(
    handler: { name: string },
    context: ExecutionContext,
  ): ResponseFieldNode | null {
    const memoized = this.schemas.get(handler)
    if (memoized !== undefined) {
      return memoized
    }

    const schema = resolveHandlerResponseSchema(handler) ?? null
    this.schemas.set(handler, schema)

    if (!schema) {
      this.logger.warn(
        `${context.getClass().name}.${handler.name} declares no 2xx @ApiResponse({ type }) — its response is sent unfiltered. Give it a response DTO, or mark it @RawResponse() if that is intended.`,
      )
    }

    return schema
  }
}
