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
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger"
import { apiErrorResponses } from "@src/common/decorators/api-error-response.decorator.js"
import { GetUserId } from "@src/common/decorators/get-user-id.decorator.js"
import { type SuccessOutput, successOutputSchema } from "@src/common/dto/success.output.js"
import { IsAdminGuard } from "@src/common/guards/is-admin.guard.js"
import { IsLoggedInGuard } from "@src/common/guards/is-logged-in.guard.js"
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

/**
 * User Controller
 */
@ApiTags("User")
@Controller("user")
export class UserController {
  /**
   * Import service
   * @param userService Import User service
   */
  constructor(private userService: UserService) {}

  /**
   * * return the requester informations by requester Token
   * @param requesterId Get the userId from the Token
   * @returns User informations
   */
  @Get("me")
  @ApiOperation({
    operationId: "me",
    summary: "Get my information",
    description: "return the requester informations by requester Token",
  })
  @ApiResponse({
    standardSchema: userModelSchema,
    status: 200,
  })
  @SerializeOptions({ schema: userModelSchema })
  @UseGuards(IsLoggedInGuard)
  @apiErrorResponses([UserErrors.UserNotFound])
  async me(@GetUserId() requesterId: string): Promise<UserModel> {
    return await this.userService.me(requesterId)
  }

  /**
   * * Lets the requester update their own profile (name / username only)
   * @param requesterId Get the userId from the Token
   * @param data The fields the user is allowed to change about themselves
   * @returns Updated user informations or throw error
   * @throws {UserNotFound, UsernameIsDuplicated}
   */
  @Post("updateMe")
  @ApiOperation({
    operationId: "updateMe",
    summary: "Update my own profile",
    description: "Lets any logged-in user update their own name/username (not role or active).",
  })
  @ApiResponse({
    standardSchema: userModelSchema,
    status: 200,
  })
  @SerializeOptions({ schema: userModelSchema })
  @UseGuards(IsLoggedInGuard)
  @apiErrorResponses([UserErrors.UserNotFound])
  @apiErrorResponses([UserErrors.UsernameIsDuplicated])
  async updateMe(
    @GetUserId() requesterId: string,
    @Body({ schema: updateMeInputSchema }) data: UpdateMeInput,
  ): Promise<UserModel> {
    return await this.userService.updateMe(requesterId, data)
  }

  /**
   * * Takes the user's information and after validate the information create new User
   * @param data Necessary data for create user
   * @returns New User informations or throw error
   * @throws {UsernameIsDuplicated}
   */
  @Post("createUser")
  @ApiOperation({
    operationId: "createUser",
    summary: "Create new user",
    description: "Takes the user's information and after validate the information create new User",
  })
  @ApiResponse({
    standardSchema: userModelSchema,
    status: 201,
  })
  @SerializeOptions({ schema: userModelSchema })
  @UseGuards(IsAdminGuard)
  @apiErrorResponses([UserErrors.UsernameIsDuplicated])
  async createUser(
    @Body({ schema: createUserInputSchema }) data: CreateUserInput,
  ): Promise<UserModel> {
    return await this.userService.createUser(data)
  }

  /**
   * * Takes the information for search and sends the found items
   * @param data Information for search, pagination, sort
   * @returns Users found
   */
  @Get()
  @ApiOperation({
    operationId: "readUsers",
    summary: "List users",
    description: "Returns users matching the optional query filters, with pagination and sorting.",
  })
  @ApiResponse({
    standardSchema: readUserOutputSchema,
    status: 200,
  })
  @SerializeOptions({ schema: readUserOutputSchema })
  @UseGuards(IsAdminGuard)
  async readUsers(
    @Query({ schema: readUserQuerySchema }) query: ReadUserQuery,
  ): Promise<ReadUserOutput> {
    return await this.userService.readUsers(query)
  }

  /**
   * * Takes the necessary information for update user and sends the updated user
   * @param data Necessary data for update user
   * @returns Updated user Information or throw error
   * @throws {UserNotFound, UsernameIsDuplicated}
   */
  @Post("updateUser")
  @ApiOperation({
    operationId: "updateUser",
    summary: "Updated user",
    description: "Takes the necessary information for update user and sends the updated use",
  })
  @ApiResponse({
    standardSchema: userModelSchema,
    status: 200,
  })
  @SerializeOptions({ schema: userModelSchema })
  @UseGuards(IsAdminGuard)
  @apiErrorResponses([UserErrors.UserNotFound])
  @apiErrorResponses([UserErrors.UsernameIsDuplicated])
  async updateUser(
    @Body({ schema: updateUserInputSchema }) data: UpdateUserInput,
  ): Promise<UserModel> {
    return await this.userService.updateUser(data)
  }

  /**
   * * Take the information for find user and delete it
   * @param where Information for find the user
   * @returns True value or throw Error
   * @throws {UserNotFound}
   */
  @Delete(":id")
  @ApiOperation({
    operationId: "deleteUser",
    summary: "Delete user",
    description: "Soft-deletes the user identified by the path id (sets active to false).",
  })
  @ApiResponse({
    standardSchema: successOutputSchema,
    status: 200,
  })
  @SerializeOptions({ schema: successOutputSchema })
  @UseGuards(IsAdminGuard)
  @apiErrorResponses([UserErrors.UserNotFound])
  async deleteUser(@Param("id", { schema: z.uuid() }) id: string): Promise<SuccessOutput> {
    return await this.userService.deleteUser({ id })
  }
}
