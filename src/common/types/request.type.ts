import type { Request } from "express"

export type RequestUser = {
  id: string
  username?: string
}

export type AuthenticatedRequest = Request & {
  user?: RequestUser
}

/** What a JWT may be used for; carried in its `type` claim. */
export enum JwtTokenType {
  /** Authenticates requests. */
  Access = "access",
  /** Only exchangeable for a new token pair on `auth/refreshToken`. */
  Refresh = "refresh",
}

/**
 * This type is used to generate jwt token without any field
 */
export type JwtPayload = {
  id: string
  username?: string
  /** Absent only on tokens issued before the claim existed; those are refused everywhere. */
  type?: JwtTokenType
  iat?: number
  exp?: number
}

export type Tokens = {
  accessToken: string
  refreshToken: string
}
