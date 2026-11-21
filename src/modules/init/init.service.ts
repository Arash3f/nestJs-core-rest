import type { OnApplicationBootstrap } from "@nestjs/common"
import { Injectable, Logger } from "@nestjs/common"
import { EnvConfigService } from "@src/modules/config/env-config.service.js"
import { PrismaService } from "@src/modules/prisma/prisma.service.js"
import type { CreateUserInput } from "@src/modules/user/dto/create-user.input.js"
import * as argon2 from "argon2"

@Injectable()
export class InitService implements OnApplicationBootstrap {
  /**
   * generate logger library
   */
  private readonly logger = new Logger(InitService.name)

  /**
   * Import app services
   * @param prisma prisma service for connect to database
   */
  constructor(
    private prisma: PrismaService,
    private readonly envConf: EnvConfigService,
  ) {}

  /**
   * Seeds the default super-user and member-user on application startup.
   *
   * No-op unless `SEED_ON_BOOT` is enabled. Each user is upserted so the seed
   * is safe to run on every boot.
   *
   * @remarks
   * Uses `onApplicationBootstrap` (not `onModuleInit`) so Nest has already finished
   * every module's `onModuleInit` — including `PrismaService.$connect()` — before seeding.
   * That remains true under Nest 12's hierarchy-ordered hooks, which only reshuffle order
   * *within* the same lifecycle phase.
   */
  async onApplicationBootstrap() {
    if (this.envConf.seedOnBoot !== true) return

    try {
      this.logger.verbose("Seed Admin user started ...")
      await this.seedUser(this.envConf.defaultSuperUser)

      this.logger.verbose("Seed Member user started ...")
      await this.seedUser(this.envConf.defaultMemberUser)

      this.logger.verbose("Seed service finished :)")
    } catch (error) {
      // Always pass a string as the second arg: Nest 12 structured logging would otherwise
      // treat a non-Error object as params instead of part of the error entry.
      this.logger.error(
        "Seed service failed",
        error instanceof Error ? (error.stack ?? error.message) : String(error),
      )
      throw error
    }
  }

  /**
   * Upserts a single user from the given config.
   *
   * @param userConfig - Name, username, password and role of the user to seed
   *
   * @returns A promise that resolves once the user has been upserted.
   */
  private async seedUser(userConfig: CreateUserInput): Promise<void> {
    const { name, username, password, role } = userConfig

    const passwordHash = await argon2.hash(password, {
      type: argon2.argon2id,
      memoryCost: this.envConf.memoryCost,
      timeCost: this.envConf.timeCost,
      parallelism: this.envConf.parallelism,
    })

    const fields = { name, username, role, active: true }
    const createFields = { ...fields, passwordHash }

    await this.prisma.users.upsert({
      where: { username },
      update: fields,
      create: createFields,
    })
  }
}
