import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  SerializeOptions,
  UseGuards,
} from "@nestjs/common"
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger"
import { apiErrorResponses } from "@src/common/decorators/api-error-response.decorator.js"
import { GetUserId } from "@src/common/decorators/get-user-id.decorator.js"
import { type SuccessOutput, successOutputSchema } from "@src/common/dto/success.output.js"
import { IsAdminGuard } from "@src/common/guards/is-admin.guard.js"
import { IsLoggedInGuard } from "@src/common/guards/is-logged-in.guard.js"
import { AuthErrors } from "@src/modules/auth/constants/errors.js"
import { PrismaErrors } from "@src/modules/prisma/constants/errors.js"
import { UserErrors } from "@src/modules/user/constants/errors.js"
import {
  type CreateUserInput,
  createUserInputSchema,
} from "@src/modules/user/dto/create-user.input.js"
import { type ReadUserQuery, readUserQuerySchema } from "@src/modules/user/dto/read-user.input.js"
import {
  type ReadUserOutput,
  readUserOutputSchema,
} from "@src/modules/user/dto/read-user.output.js"
import { type UpdateMeInput, updateMeInputSchema } from "@src/modules/user/dto/update-me.input.js"
import {
  type UpdateUserInput,
  updateUserInputSchema,
} from "@src/modules/user/dto/update-user.input.js"
import { type UserModel, userModelSchema } from "@src/modules/user/model/user.model.js"
import { UserService } from "@src/modules/user/user.service.js"
import { z } from "zod"

/** User profile and administrative user management endpoints. */
@ApiTags("User")
@ApiBearerAuth()
@Controller("user")
export class UserController {
  constructor(private userService: UserService) {}

  @Get("me")
  @ApiOperation({
    operationId: "me",
    summary: "Get the authenticated user's profile",
  })
  @ApiResponse({
    standardSchema: userModelSchema,
    status: 200,
  })
  @SerializeOptions({ schema: userModelSchema })
  @UseGuards(IsLoggedInGuard)
  @apiErrorResponses([UserErrors.UserNotFound, AuthErrors.UserIsNotAuthorized])
  async me(@GetUserId() requesterId: string): Promise<UserModel> {
    return await this.userService.me(requesterId)
  }

  @Post("updateMe")
  @ApiOperation({
    operationId: "updateMe",
    summary: "Update my own profile",
    description: "Lets an active user update their own name and username.",
  })
  @ApiResponse({
    standardSchema: userModelSchema,
    status: 201,
  })
  @SerializeOptions({ schema: userModelSchema })
  @UseGuards(IsLoggedInGuard)
  @apiErrorResponses([
    UserErrors.UserNotFound,
    UserErrors.UsernameIsDuplicated,
    AuthErrors.UserIsNotAuthorized,
  ])
  async updateMe(
    @GetUserId() requesterId: string,
    @Body({ schema: updateMeInputSchema }) data: UpdateMeInput,
  ): Promise<UserModel> {
    return await this.userService.updateMe(requesterId, data)
  }

  @Post("createUser")
  @ApiOperation({
    operationId: "createUser",
    summary: "Create a user",
    description: "An active administrator can create a member or another administrator.",
  })
  @ApiResponse({
    standardSchema: userModelSchema,
    status: 201,
  })
  @SerializeOptions({ schema: userModelSchema })
  @UseGuards(IsAdminGuard)
  @apiErrorResponses([
    UserErrors.UsernameIsDuplicated,
    AuthErrors.UserIsNotAuthorized,
    AuthErrors.AccessDenied,
  ])
  async createUser(
    @Body({ schema: createUserInputSchema }) data: CreateUserInput,
  ): Promise<UserModel> {
    return await this.userService.createUser(data)
  }

  @Get()
  @ApiOperation({
    operationId: "readUsers",
    summary: "List users",
    description:
      "Returns the matching count and page from one database snapshot, with stable sorting by ID for ties.",
  })
  @ApiResponse({
    standardSchema: readUserOutputSchema,
    status: 200,
  })
  @SerializeOptions({ schema: readUserOutputSchema })
  @UseGuards(IsAdminGuard)
  @apiErrorResponses([
    PrismaErrors.InvalidSortField,
    AuthErrors.UserIsNotAuthorized,
    AuthErrors.AccessDenied,
  ])
  async readUsers(
    @Query({ schema: readUserQuerySchema }) query: ReadUserQuery,
  ): Promise<ReadUserOutput> {
    return await this.userService.readUsers(query)
  }

  @Post("updateUser")
  @ApiOperation({
    operationId: "updateUser",
    summary: "Update a user",
    description: "An administrator can update a user's profile, role, or active status.",
  })
  @ApiResponse({
    standardSchema: userModelSchema,
    status: 201,
  })
  @SerializeOptions({ schema: userModelSchema })
  @UseGuards(IsAdminGuard)
  @apiErrorResponses([
    UserErrors.UserNotFound,
    UserErrors.UsernameIsDuplicated,
    AuthErrors.UserIsNotAuthorized,
    AuthErrors.AccessDenied,
  ])
  async updateUser(
    @Body({ schema: updateUserInputSchema }) data: UpdateUserInput,
  ): Promise<UserModel> {
    return await this.userService.updateUser(data)
  }

  @Delete(":id")
  @ApiOperation({
    operationId: "deleteUser",
    summary: "Delete user",
    description: "Deactivates the user and revokes their stored refresh session.",
  })
  @ApiResponse({
    standardSchema: successOutputSchema,
    status: 200,
  })
  @SerializeOptions({ schema: successOutputSchema })
  @UseGuards(IsAdminGuard)
  @apiErrorResponses([
    UserErrors.UserNotFound,
    AuthErrors.UserIsNotAuthorized,
    AuthErrors.AccessDenied,
  ])
  async deleteUser(@Param("id", { schema: z.uuid() }) id: string): Promise<SuccessOutput> {
    return await this.userService.deleteUser({ id })
  }
}
