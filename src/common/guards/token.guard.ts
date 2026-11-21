import type { CanActivate, ExecutionContext } from "@nestjs/common"
import { Injectable } from "@nestjs/common"
import { JwtService } from "@nestjs/jwt"
import type { AuthenticatedRequest } from "@src/common/types/request.type.js"
import { verifyAccessToken } from "@src/common/utils/access-token.util.js"
import { getJwtFromRequest } from "@src/common/utils/jwt-extract.util.js"

@Injectable()
export class TokenGuard implements CanActivate {
  constructor(private readonly jwtService: JwtService) {}

  /**
   * Verifies the bearer JWT and attaches its user identity to the request.
   *
   * Non-blocking by design: it never rejects the request. A missing, malformed, or invalid
   * token — and a refresh token presented as a bearer token — simply leaves `req.user` unset;
   * downstream guards enforce authorization.
   *
   * @param context - The execution context for the incoming request.
   * @returns `true` always.
   */
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>()
    const token = getJwtFromRequest(req)
    if (!token) return true

    const payload = verifyAccessToken(this.jwtService, token)
    if (payload) {
      req.user = { id: payload.id, username: payload.username }
    }

    return true
  }
}
