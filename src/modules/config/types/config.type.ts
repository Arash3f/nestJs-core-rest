export type ConfigUserType = {
  name: string
  username: string
  password: string
}

export type ConfigDatabaseType = {
  connectionUrl: string
  name: string
  username: string
  password: string
  port: string
  host: string
  /** Upper bound of the `pg` pool (`DATABASE_POOL_MAX`, defaulted when unset). */
  poolMax: number
  connectTimeoutMs: number
  statementTimeoutMs: number
}

export enum EnvType {
  Production = "production",
  Development = "development",
  Test = "test",
}
