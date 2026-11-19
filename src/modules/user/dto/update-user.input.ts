import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger"
import { Role } from "@prisma/client"
import { IdInput } from "@src/common/dto/id.input.js"
import { Type } from "class-transformer"
import { IsBoolean, IsEnum, IsOptional, IsString, ValidateNested } from "class-validator"

/**
 * Data transfers object to Update User Input
 */
export class UpdateUserDataInput {
  /**
   * user username
   */
  @ApiPropertyOptional({ type: String })
  @IsString()
  @IsOptional()
  username?: string

  /**
   * user activity
   */
  @ApiPropertyOptional({ type: Boolean })
  @IsBoolean()
  @IsOptional()
  active?: boolean

  /**
   * user role
   */
  @ApiPropertyOptional({ enum: Role })
  @IsEnum(Role)
  @IsOptional()
  role?: Role

  /**
   * user name
   */
  @ApiPropertyOptional({ type: String })
  @IsString()
  @IsOptional()
  name?: string
}

/**
 * update use input
 */
export class UpdateUserInput {
  /**
   * find target user
   */
  @Type(() => IdInput)
  @ApiProperty({ type: IdInput })
  @ValidateNested()
  where: IdInput

  /**
   * update data
   */
  @Type(() => UpdateUserDataInput)
  @ApiProperty({ type: UpdateUserDataInput })
  @ValidateNested()
  data: UpdateUserDataInput
}
