import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  SerializeOptions,
  UseGuards,
} from "@nestjs/common"
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger"
import { ThrottlerGuard } from "@nestjs/throttler"
import { apiErrorResponses } from "@src/common/decorators/api-error-response.decorator.js"
import { GetUserId } from "@src/common/decorators/get-user-id.decorator.js"
import { appExceptionResponseSchema } from "@src/common/dto/error-response.dto.js"
import { type SuccessOutput, successOutputSchema } from "@src/common/dto/success.output.js"
import { IsAdminGuard } from "@src/common/guards/is-admin.guard.js"
import { IsLoggedInGuard } from "@src/common/guards/is-logged-in.guard.js"
import { AuthService } from "@src/modules/auth/auth.service.js"
import { AuthErrors } from "@src/modules/auth/constants/errors.js"
import {
  type ChangeMyPasswordInput,
  changeMyPasswordInputSchema,
} from "@src/modules/auth/dto/change-my-password.input.js"
import {
  type ChangePasswordInput,
  changePasswordInputSchema,
} from "@src/modules/auth/dto/change-password.input.js"
import { type LoginInput, loginInputSchema } from "@src/modules/auth/dto/login.input.js"
import { type LoginOutput, loginOutputSchema } from "@src/modules/auth/dto/login.output.js"
import {
  type RefreshTokenInput,
  refreshTokenInputSchema,
} from "@src/modules/auth/dto/refresh-token.input.js"
import {
  type RefreshTokenOutput,
  refreshTokenOutputSchema,
} from "@src/modules/auth/dto/refresh-token.output.js"
import { type RegisterInput, registerInputSchema } from "@src/modules/auth/dto/register.input.js"
import { UserErrors } from "@src/modules/user/constants/errors.js"

const authRateLimitResponse = {
  status: HttpStatus.TOO_MANY_REQUESTS,
  description: "The authentication rate limit was exceeded.",
  standardSchema: appExceptionResponseSchema,
  headers: {
    "Retry-After": {
      description: "Seconds until another request is allowed.",
      schema: { type: "integer", minimum: 0 },
    },
  },
}

@ApiTags("Auth")
@Controller("auth")
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post("logIn")
  @UseGuards(ThrottlerGuard)
  @ApiOperation({
    operationId: "logIn",
    summary: "Login user",
  })
  @apiErrorResponses([AuthErrors.IncorrectUsernameOrPassword, AuthErrors.InactiveUser])
  @ApiResponse(authRateLimitResponse)
  @ApiResponse({ standardSchema: loginOutputSchema, status: 201 })
  @SerializeOptions({ schema: loginOutputSchema })
  async logIn(@Body({ schema: loginInputSchema }) data: LoginInput): Promise<LoginOutput> {
    return await this.authService.logIn(data)
  }

  @Post("register")
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(ThrottlerGuard)
  @ApiOperation({
    operationId: "register",
    summary: "Register a new member account",
    description:
      "Public self-registration. Always creates a Member and returns tokens (auto-login).",
  })
  @apiErrorResponses([UserErrors.UsernameIsDuplicated])
  @ApiResponse(authRateLimitResponse)
  @ApiResponse({ standardSchema: loginOutputSchema, status: 201 })
  @SerializeOptions({ schema: loginOutputSchema })
  async register(@Body({ schema: registerInputSchema }) data: RegisterInput): Promise<LoginOutput> {
    return await this.authService.register(data)
  }

  @Post("logout")
  @ApiOperation({
    operationId: "logout",
    summary: "Revoke the current user's refresh session",
  })
  @ApiBearerAuth()
  @apiErrorResponses([AuthErrors.UserIsNotAuthorized])
  @ApiResponse({ standardSchema: successOutputSchema, status: 201 })
  @SerializeOptions({ schema: successOutputSchema })
  @UseGuards(IsLoggedInGuard)
  async logout(@GetUserId() currentUserId: string): Promise<SuccessOutput> {
    return await this.authService.logout(currentUserId)
  }

  @Patch("changePassword")
  @ApiOperation({
    operationId: "changePassword",
    summary: "Update user password",
  })
  @ApiResponse({ standardSchema: successOutputSchema, status: 200 })
  @SerializeOptions({ schema: successOutputSchema })
  @ApiBearerAuth()
  @apiErrorResponses([
    UserErrors.UserNotFound,
    AuthErrors.UserIsNotAuthorized,
    AuthErrors.AccessDenied,
  ])
  @UseGuards(IsAdminGuard)
  async changePassword(@Body({ schema: changePasswordInputSchema }) data: ChangePasswordInput) {
    return await this.authService.changePassword(data)
  }

  @Patch("changeMyPassword")
  @ApiOperation({
    operationId: "changeMyPassword",
    summary: "Change the current user's password",
    description:
      "Self-service password change. Requires the current password before applying the new one.",
  })
  @ApiResponse({ standardSchema: successOutputSchema, status: 200 })
  @SerializeOptions({ schema: successOutputSchema })
  @ApiBearerAuth()
  @apiErrorResponses([
    UserErrors.UserNotFound,
    AuthErrors.IncorrectCurrentPassword,
    AuthErrors.UserIsNotAuthorized,
  ])
  @UseGuards(IsLoggedInGuard)
  async changeMyPassword(
    @GetUserId() requesterId: string,
    @Body({ schema: changeMyPasswordInputSchema }) data: ChangeMyPasswordInput,
  ): Promise<SuccessOutput> {
    return await this.authService.changeMyPassword(requesterId, data)
  }

  @Post("refreshToken")
  @UseGuards(ThrottlerGuard)
  @ApiOperation({
    operationId: "refreshToken",
    summary: "Rotate a refresh token",
    description:
      "One request can consume a refresh token. Store the returned pair for the next exchange.",
  })
  @ApiResponse({ standardSchema: refreshTokenOutputSchema, status: 201 })
  @ApiResponse(authRateLimitResponse)
  @SerializeOptions({ schema: refreshTokenOutputSchema })
  @apiErrorResponses([AuthErrors.UserIsNotAuthorized, AuthErrors.InValidRefreshToken])
  async refresh(
    @Body({ schema: refreshTokenInputSchema }) input: RefreshTokenInput,
  ): Promise<RefreshTokenOutput> {
    return await this.authService.refreshToken(input)
  }
}
