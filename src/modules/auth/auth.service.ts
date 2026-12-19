import { Injectable } from "@nestjs/common"
import { JwtService } from "@nestjs/jwt"
import type { Users } from "@prisma/client"
import { Prisma, Role } from "@prisma/client"
import { AppException } from "@src/app.exception.js"
import type { SuccessOutput } from "@src/common/dto/success.output.js"
import type { JwtPayload, Tokens } from "@src/common/types/request.type.js"
import { JwtTokenType } from "@src/common/types/request.type.js"
import { AuthErrors } from "@src/modules/auth/constants/errors.js"
import type { ChangeMyPasswordInput } from "@src/modules/auth/dto/change-my-password.input.js"
import type { ChangePasswordInput } from "@src/modules/auth/dto/change-password.input.js"
import type { LoginInput } from "@src/modules/auth/dto/login.input.js"
import type { LoginOutput } from "@src/modules/auth/dto/login.output.js"
import type { RefreshTokenInput } from "@src/modules/auth/dto/refresh-token.input.js"
import type { RefreshTokenOutput } from "@src/modules/auth/dto/refresh-token.output.js"
import type { RegisterInput } from "@src/modules/auth/dto/register.input.js"
import { EnvConfigService } from "@src/modules/config/env-config.service.js"
import { PrismaService } from "@src/modules/prisma/prisma.service.js"
import { UserErrors } from "@src/modules/user/constants/errors.js"
import * as argon2 from "argon2"
import { randomUUID } from "node:crypto"

/**
 * Auth service
 */
@Injectable()
export class AuthService {
  /**
   * import services
   * @param prisma prisma service for call database
   * @param jwt jwt service for generate toekn
   */
  constructor(
    private prisma: PrismaService,
    private envConfig: EnvConfigService,
    private jwt: JwtService,
  ) {}

  /**
   * Takes the user's information and after validate the information returns the user's jwt Token
   *
   * @param data - Necessary data for login user
   *
   * @returns User's jwt Token
   *
   * @throws {AppException} AuthErrors.IncorrectUsernameOrPassword
   * @throws {AppException} AuthErrors.InactiveUser - When the account has been deactivated/soft-deleted.
   */
  async logIn(data: LoginInput): Promise<LoginOutput> {
    const { password, username } = data

    const user = await this.verifyUserExistenceByUsername(username)
    if (!user.active) throw new AppException(AuthErrors.InactiveUser)
    await this.verifyUserPassword(user.passwordHash, password)
    const tokens = await this.generateToken(user.username, user.id)
    await this.storeRefreshToken(user.id, tokens.refreshToken)

    return tokens
  }

  async logout(userId: string): Promise<SuccessOutput> {
    await this.removeRefreshToken(userId)
    return { success: true }
  }

  /**
   * Public self-registration: create a new account and immediately log it in.
   *
   * The role is forced to `Member` here — it is never taken from the request —
   * so a visitor can't sign themselves up as an Admin. Implemented directly
   * against Prisma (rather than delegating to `UserService.createUser`) to keep
   * `AuthService` free of a circular dependency on `UserService`.
   *
   * @param data - Name, username and password for the new account.
   *
   * @returns The new user's jwt tokens (already logged in).
   *
   * @throws {AppException} UserErrors.UsernameIsDuplicated
   */
  async register(data: RegisterInput): Promise<LoginOutput> {
    const { name, username, password } = data
    const hashedPassword = await this.generatedHashedPassword(password)

    try {
      await this.prisma.users.create({
        data: {
          name,
          username: username.toLowerCase(),
          passwordHash: hashedPassword,
          role: Role.Member,
        },
      })
    } catch (error: unknown) {
      this.prisma.handlePrismaErrors({
        error: error,
        duplicatedErrors: [
          {
            error: UserErrors.UsernameIsDuplicated,
            field: Prisma.UsersScalarFieldEnum.username,
          },
        ],
      })
    }

    return await this.logIn({ username, password })
  }

  /**
   * Admin-only: set a new password for the user identified by `input.where.id`.
   *
   * The target is taken from the request body (this is an admin endpoint guarded by
   * `IsAdminGuard`), not from the caller's token. A non-existent target surfaces as
   * `UserErrors.UserNotFound` via {@link PrismaService.handlePrismaErrors} (Prisma `P2025`).
   *
   * @param input - Target user (`where.id`) and the new password (`data.newPassword`).
   *
   * @returns `{ success: true }` once the password has been updated.
   *
   * @throws {AppException} UserErrors.UserNotFound - When no user matches `input.where.id`.
   */
  async changePassword(input: ChangePasswordInput): Promise<SuccessOutput> {
    const {
      data: { newPassword },
      where: { id },
    } = input

    const hashedPassword = await this.generatedHashedPassword(newPassword)

    try {
      await this.prisma.users.update({
        where: { id },
        data: { passwordHash: hashedPassword, refreshTokenHash: null },
      })

      return { success: true }
    } catch (error: unknown) {
      this.prisma.handlePrismaErrors({
        error: error,
        notFoundError: UserErrors.UserNotFound,
      })
    }
  }

  /**
   * Self-service password change for the logged-in user.
   *
   * Unlike the admin `changePassword`, this verifies the requester's current
   * password before applying the new one, so a stolen access token alone is not
   * enough to lock the owner out. Clearing `refreshTokenHash` forces a re-login.
   *
   * @param userId - The requester's id (from their token).
   * @param data - Current password (for verification) and the new password.
   *
   * @returns `{ success: true }` when the password is updated.
   *
   * @throws {AppException} UserErrors.UserNotFound
   * @throws {AppException} AuthErrors.IncorrectCurrentPassword
   */
  async changeMyPassword(userId: string, data: ChangeMyPasswordInput): Promise<SuccessOutput> {
    const user = await this.prisma.users.findUnique({ where: { id: userId } })
    if (!user) throw new AppException(UserErrors.UserNotFound)

    const valid = await argon2.verify(user.passwordHash, data.currentPassword)
    if (!valid) throw new AppException(AuthErrors.IncorrectCurrentPassword)

    const hashedPassword = await this.generatedHashedPassword(data.newPassword)
    await this.prisma.users.update({
      where: { id: userId },
      data: { passwordHash: hashedPassword, refreshTokenHash: null },
    })

    return { success: true }
  }

  /**
   * Consumes the verified refresh session atomically and issues a new token pair.
   *
   * @param input - Refresh token presented for rotation
   *
   * @returns New user tokens
   *
   * @throws {AppException} AuthErrors.UserIsNotAuthorized - When the user is gone, inactive or logged out
   * @throws {AppException} AuthErrors.InValidRefreshToken - When the token is invalid, expired,
   * has the wrong type, or the verified session was rotated or revoked before the write
   */
  async refreshToken(input: RefreshTokenInput): Promise<RefreshTokenOutput> {
    // `verify` (not `decode`) so an expired or tampered refresh token is rejected
    // here at the JWT layer instead of slipping through to the hash comparison below.
    let decodeToken: JwtPayload
    try {
      decodeToken = this.jwt.verify<JwtPayload>(input.refreshToken)
    } catch {
      throw new AppException(AuthErrors.InValidRefreshToken)
    }
    // An access token shares the secret, so only the `type` claim keeps it from being exchanged here.
    if (decodeToken.type !== JwtTokenType.Refresh) {
      throw new AppException(AuthErrors.InValidRefreshToken)
    }

    const user = await this.prisma.users.findUnique({ where: { id: decodeToken.id } })
    if (!user || !user.active || !user.refreshTokenHash) {
      throw new AppException(AuthErrors.UserIsNotAuthorized)
    }

    const isValid = await this.validateRefreshToken(user.refreshTokenHash, input.refreshToken)
    if (!isValid) {
      throw new AppException(AuthErrors.InValidRefreshToken)
    }

    const tokens = await this.generateToken(user.username, user.id)
    const refreshTokenHash = await this.generatedHashedPassword(tokens.refreshToken)
    // The verified hash is the session version. Revocation or another rotation invalidates it.
    const { count } = await this.prisma.users.updateMany({
      where: { id: user.id, active: true, refreshTokenHash: user.refreshTokenHash },
      data: { refreshTokenHash },
    })
    if (count === 0) throw new AppException(AuthErrors.InValidRefreshToken)

    return tokens
  }

  /**
   * Hash Password
   *
   * @param password The user's password to be Hashed
   *
   * @returns Hashed password
   */
  async generatedHashedPassword(password: string): Promise<string> {
    return await argon2.hash(password, {
      type: argon2.argon2id,
      memoryCost: this.envConfig.memoryCost,
      timeCost: this.envConfig.timeCost,
      parallelism: this.envConfig.parallelism,
    })
  }
  /**
   * Verify User with UserPassword
   *
   * @param userPassword Target user password
   * @param password Target User password
   *
   * @returns result operation
   *
   * @throws {AppException} AuthErrors.IncorrectUsernameOrPassword
   */
  private async verifyUserPassword(userPassword: string, password: string): Promise<boolean> {
    const valid = await argon2.verify(userPassword, password)
    if (!valid) throw new AppException(AuthErrors.IncorrectUsernameOrPassword)

    return valid
  }

  /**
   * Generate Token
   *
   * Both tokens share the secret; the `type` claim is what keeps a refresh token from
   * authenticating a request (`verifyAccessToken`) and an access token from being refreshed.
   *
   * @param username user username
   * @param userId user id
   *
   * @returns user tokens
   */
  private async generateToken(username: string, userId: string): Promise<Tokens> {
    const payload: JwtPayload = {
      username: username.toLowerCase(),
      id: userId,
    }

    const accessToken = await this.jwt.signAsync({ ...payload, type: JwtTokenType.Access })

    const refreshToken = await this.jwt.signAsync(
      { ...payload, type: JwtTokenType.Refresh },
      { expiresIn: this.envConfig.jwtRefreshExpire, jwtid: randomUUID() },
    )

    return { accessToken, refreshToken }
  }

  /**
   * Verify User Existance By Username
   *
   * @param username Target username for Verify
   *
   * @returns User Object or throw Error
   *
   * @throws {AppException} AuthErrors.IncorrectUsernameOrPassword
   */
  async verifyUserExistenceByUsername(username: string): Promise<Users> {
    const user = await this.prisma.users.findUnique({
      where: {
        username: username.toLowerCase(),
      },
    })

    if (!user) throw new AppException(AuthErrors.IncorrectUsernameOrPassword)

    return user
  }

  /**
   * Remove refresh token
   *
   * @param userId Target username
   *
   * @returns void
   */
  private async removeRefreshToken(userId: string): Promise<void> {
    await this.prisma.users.update({
      where: { id: userId },
      data: { refreshTokenHash: null },
    })
  }

  /**
   * Verify Refresh token
   *
   * @param refreshTokenHash database refresh token
   * @param refreshToken requested refresh token
   *
   * @returns result of operation
   */
  private async validateRefreshToken(
    refreshTokenHash: string,
    refreshToken: string,
  ): Promise<boolean> {
    const valid = await argon2.verify(refreshTokenHash, refreshToken)
    return valid
  }

  /**
   * Store refresh Token in db
   *
   * @param userId target user
   * @param refreshToken requested refresh token
   *
   * @returns result of operation
   */
  private async storeRefreshToken(userId: string, refreshToken: string): Promise<void> {
    const hashedToken = await this.generatedHashedPassword(refreshToken)
    await this.prisma.users.update({
      where: { id: userId },
      data: { refreshTokenHash: hashedToken },
    })
  }
}
