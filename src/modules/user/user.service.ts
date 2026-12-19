import { Injectable } from "@nestjs/common"
import type { Users } from "@prisma/client"
import { Prisma } from "@prisma/client"
import { AppException } from "@src/app.exception.js"
import type { IdInput } from "@src/common/dto/id.input.js"
import type { SuccessOutput } from "@src/common/dto/success.output.js"
import { AuthService } from "@src/modules/auth/auth.service.js"
import { PrismaService } from "@src/modules/prisma/prisma.service.js"
import { convertPaginationToPrismaFilter } from "@src/modules/prisma/utils/pagination.convert.js"
import { convertSortByToPrismaFilter } from "@src/modules/prisma/utils/sort-by.convert.js"
import { UserErrors } from "@src/modules/user/constants/errors.js"
import type { CreateUserInput } from "@src/modules/user/dto/create-user.input.js"
import type { ReadUserQuery } from "@src/modules/user/dto/read-user.input.js"
import type { ReadUserOutput } from "@src/modules/user/dto/read-user.output.js"
import type { UpdateMeInput } from "@src/modules/user/dto/update-me.input.js"
import type { UpdateUserInput } from "@src/modules/user/dto/update-user.input.js"
import type { UserModel } from "@src/modules/user/model/user.model.js"
import cleanDeepImport from "clean-deep"

/** `clean-deep` is CJS; under NodeNext the default import is a module namespace. */
const cleanDeep = cleanDeepImport as unknown as <T extends object>(input: T) => T

/**
 * User service
 */
@Injectable()
export class UserService {
  /**
   * import services
   * @param prisma prisma service for call database
   * @param error error service for throw error
   */
  constructor(
    private prisma: PrismaService,
    private authService: AuthService,
  ) {}

  /**
   * * return the requester informations by requester Token
   * @param requesterId Get the userId from the Token
   * @returns User informations
   * @throws {AppException} UserErrors.UserNotFound - When user not found
   */
  async me(requesterId: string): Promise<UserModel> {
    const user = await this.prisma.users.findUnique({
      where: {
        id: requesterId,
      },
      select: {
        id: true,
        username: true,
        active: true,
        name: true,
        role: true,
        createdDate: true,
        updatedDate: true,
        passwordHash: false,
      },
    })

    if (!user) {
      throw new AppException(UserErrors.UserNotFound)
    }

    return user
  }

  /**
   * * Takes the user's information and after validate the information create new User
   * @param input Necessary data for create user
   * @returns New User informations or throw error
   * @throws {AppException} UserErrors.UsernameIsDuplicated - When username is duplicated
   */
  async createUser(data: CreateUserInput): Promise<UserModel> {
    const { password, username, name, role } = data
    const hashedPassword = await this.authService.generatedHashedPassword(password)

    const createUserInput: Prisma.UsersCreateInput = {
      name,
      passwordHash: hashedPassword,
      username: username.toLowerCase(),
      role,
    }

    try {
      return await this.prisma.users.create({
        data: createUserInput,
        select: {
          id: true,
          username: true,
          active: true,
          name: true,
          role: true,
          createdDate: true,
          updatedDate: true,
          passwordHash: false,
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
  }

  /**
   * Counts all matches and reads one ordered page from the same repeatable-read snapshot.
   * The ID tie-breaker keeps offset pages deterministic for an unchanged dataset.
   * @param query - User filters and pagination options
   * @returns Total matches and the requested page
   */
  async readUsers(query: ReadUserQuery): Promise<ReadUserOutput> {
    let whereClause: Prisma.UsersWhereInput = {
      id: query.id,
      active: query.active,
      username: {
        mode: "insensitive",
        contains: query.username,
      },
      name: { mode: "insensitive", contains: query.name },
      role: query.role,
    }

    whereClause = cleanDeep(whereClause)

    const countQuery = this.prisma.users.count({ where: whereClause })
    const pageQuery = this.prisma.users.findMany({
      where: whereClause,
      ...convertSortByToPrismaFilter(
        { field: query.sortField, descending: query.sortDescending ?? true },
        Prisma.ModelName.Users,
      ),
      ...convertPaginationToPrismaFilter({ take: query.take, skip: query.skip }),
      select: {
        id: true,
        username: true,
        active: true,
        name: true,
        role: true,
        createdDate: true,
        updatedDate: true,
        passwordHash: false,
      },
    })

    const [count, data] = await this.prisma.$transaction([countQuery, pageQuery], {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
    })

    return { count, data }
  }

  /**
   * * Takes the necessary information for update user and sends the updated user
   * @param input Necessary data for update user
   * @returns Updated user Information or throw error
   * @throws {AppException} UserErrors.UserNotFound - When user not found
   * @throws {AppException} UserErrors.UsernameIsDuplicated - When username is duplicated
   */
  async updateUser(input: UpdateUserInput): Promise<UserModel> {
    const {
      data,
      where: { id },
    } = input

    let updateClause: Prisma.UsersUpdateInput = {
      name: data.name,
      username: data.username?.toLowerCase(),
      active: data.active,
      role: data.role,
    }

    updateClause = cleanDeep(updateClause)

    try {
      return await this.prisma.users.update({
        where: {
          id,
        },
        data: updateClause,
        select: {
          id: true,
          username: true,
          active: true,
          name: true,
          role: true,
          createdDate: true,
          updatedDate: true,
          passwordHash: false,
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
        notFoundError: UserErrors.UserNotFound,
      })
    }
  }

  /**
   * * Lets a logged-in user update their own profile (name / username only)
   * @param requesterId The user id taken from the requester's token
   * @param data The fields the user is allowed to change about themselves
   * @returns Updated user Information or throw error
   * @throws {AppException} UserErrors.UserNotFound - When user not found
   * @throws {AppException} UserErrors.UsernameIsDuplicated - When username is duplicated
   */
  async updateMe(requesterId: string, data: UpdateMeInput): Promise<UserModel> {
    let updateClause: Prisma.UsersUpdateInput = {
      name: data.name,
      username: data.username?.toLowerCase(),
    }

    updateClause = cleanDeep(updateClause)

    try {
      return await this.prisma.users.update({
        where: {
          id: requesterId,
        },
        data: updateClause,
        select: {
          id: true,
          username: true,
          active: true,
          name: true,
          role: true,
          createdDate: true,
          updatedDate: true,
          passwordHash: false,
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
        notFoundError: UserErrors.UserNotFound,
      })
    }
  }

  /**
   * * Take the information for find user and delete it
   * @param where Information for find the user
   * @returns True value or throw Error
   * @throws {AppException} UserErrors.UserNotFound - When user not found
   */
  async deleteUser(where: IdInput): Promise<SuccessOutput> {
    const { id } = where

    try {
      await this.prisma.users.update({
        where: { id },
        data: { active: false, refreshTokenHash: null },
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
   * * Verify duplicate username with exception name
   * @param username Target username for Verify
   * @param exceptionName The username that should not be considered in the verification operation (Optional)
   * @returns result of operation
   * @throws {AppException} UserErrors.UsernameIsDuplicated - When username is duplicated
   */
  async verifyDuplicateUsernameWithException(
    username: string,
    exceptionName?: string,
  ): Promise<boolean> {
    const user = await this.prisma.users.findFirst({
      where: {
        username: username.toLowerCase(),
        NOT: {
          username: exceptionName,
        },
      },
    })

    if (user) throw new AppException(UserErrors.UsernameIsDuplicated)

    return true
  }

  /**
   * * Verify User Existance By UserID
   * @param userId Target User Id for Verify Existance
   * @returns User Object or throw Error
   * @throws {AppException} UserErrors.UserNotFound - When user not found
   */
  async verifyUserExistenceByUserId(userId: string): Promise<Users> {
    const user = await this.prisma.users.findUnique({
      where: {
        id: userId,
      },
    })

    if (!user) throw new AppException(UserErrors.UserNotFound)

    return user
  }
}
