import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from "@nestjs/common"
import type { AuthenticatedRequest } from "@src/common/types/request.type.js"
import { InFlightRequestsRegistry } from "@src/modules/event-loop-monitor/in-flight-requests.registry.js"
import { finalize, type Observable } from "rxjs"

/**
 * Registers every HTTP request with {@link InFlightRequestsRegistry} for its whole lifetime, so the
 * event-loop monitor can name the requests running when the loop was blocked.
 */
@Injectable()
export class InFlightRequestsInterceptor implements NestInterceptor {
  constructor(private readonly registry: InFlightRequestsRegistry) {}

  /**
   * Tracks the request until its response completes or fails.
   *
   * @param context - Execution context of the route
   * @param next - The route handler
   *
   * @returns The handler's response, unchanged
   */
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== "http") return next.handle()
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>()

    const id = this.registry.start({
      method: request.method,
      url: request.originalUrl,
      userId: request.user?.id,
    })
    return next.handle().pipe(finalize(() => this.registry.finish(id)))
  }
}
