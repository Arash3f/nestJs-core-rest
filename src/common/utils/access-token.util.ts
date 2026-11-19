import type { JwtService } from "@nestjs/jwt"
import { type JwtPayload, JwtTokenType } from "@src/common/types/request.type.js"

/**
 * Verifies a JWT and accepts it only when it is an access token — the one check every entry
 * point that authenticates a caller shares.
 *
 * @remarks
 * Access and refresh tokens are signed with the same secret, so the signature alone cannot tell
 * them apart; the `type` claim does. A refresh token, and a token issued before the claim
 * existed, is refused here — a long-lived refresh token must never authenticate a request.
 *
 * @param jwtService - The JWT service configured with the application secret.
 * @param token - The bare token, without its `Bearer` scheme.
 *
 * @returns The verified payload, or `null` when the signature or expiry check fails or the
 * token is not an access token. Never throws.
 *
 * @example
 * ```ts
 * const payload = verifyAccessToken(this.jwtService, getJwtFromRequest(req))
 * if (payload) req.user = { id: payload.id, username: payload.username }
 * ```
 */
export function verifyAccessToken(jwtService: JwtService, token: string): JwtPayload | null {
  try {
    const payload = jwtService.verify<JwtPayload>(token)

    return payload.type === JwtTokenType.Access ? payload : null
  } catch {
    return null
  }
}
