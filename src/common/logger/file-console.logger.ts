import { ConsoleLogger, type LogLevel } from "@nestjs/common"
import { isNaturalError } from "@src/common/logger/is-natural-error.js"
import { createWriteStream, existsSync, mkdirSync, type WriteStream } from "fs"
import { join } from "path"

/** Options of {@link FileConsoleLogger}. */
export type FileConsoleLoggerOptions = {
  /** Directory for log files (created if missing). Defaults to `<cwd>/logs`. */
  logDir?: string
  /** Swagger UI path, so 404 scanner probes under it stay out of the unnatural-errors file. */
  swaggerPath?: string
}

/**
 * NestJS console logger that also appends every line to a file under `logs/`.
 *
 * @remarks
 * Terminal scrollback is limited; this keeps the same Nest output in
 * `logs/app-YYYY-MM-DD.log` so older messages stay searchable on disk.
 * Errors that are not routine auth/scanner noise ({@link isNaturalError}) are also mirrored to
 * `logs/app-YYYY-MM-DD.unnatural-errors.log` for quicker triage.
 *
 * The file streams rotate automatically when the UTC calendar day changes,
 * without requiring a process restart. Disk failures are swallowed — logging never breaks the app.
 */
export class FileConsoleLogger extends ConsoleLogger {
  private readonly logDir: string
  private readonly swaggerPath?: string
  private currentDate: string
  private stream: WriteStream
  private unnaturalStream: WriteStream

  /**
   * Creates a dual console + file logger.
   *
   * @param logLevels - Nest log levels to enable (same as `app.useLogger([...])`).
   * @param options - Log directory and Swagger path, see {@link FileConsoleLoggerOptions}.
   */
  constructor(logLevels: LogLevel[], options: FileConsoleLoggerOptions = {}) {
    /**
     * Nest 12 treats plain objects after the message as structured params by default.
     * This logger's overrides still use the classic `(message, context?)` shape and mirror
     * that same text to disk, so keep the pre-v12 behaviour.
     */
    super({ logLevels, structuredParams: false })

    const logDir = options.logDir ?? join(process.cwd(), "logs")
    if (!existsSync(logDir)) {
      mkdirSync(logDir, { recursive: true })
    }

    this.logDir = logDir
    this.swaggerPath = options.swaggerPath
    this.currentDate = FileConsoleLogger.utcDate()
    this.stream = this.openStream(this.currentDate, "app")
    this.unnaturalStream = this.openStream(this.currentDate, "unnatural")
  }

  /**
   * Appends a line to the log file without printing to the terminal.
   *
   * @param level - Log level label (e.g. `LOG`, `HTTP`).
   * @param message - Message body (string or object).
   * @param context - Optional Nest logger context.
   */
  logToFile(level: string, message: unknown, context?: string): void {
    this.append(level, message, context)
  }

  /**
   * Writes a formatted line to the log file (best-effort; never throws).
   *
   * @param level - Log level label.
   * @param message - Message body (string or object). Used as-is for unnatural classification.
   * @param context - Optional Nest logger context.
   * @param stack - Optional stack trace appended after the message body.
   */
  private append(level: string, message: unknown, context?: string, stack?: string): void {
    this.ensureCurrentDayStream()
    const ctx = context ? `[${context}] ` : ""
    const body = typeof message === "string" ? message : this.formatForFile(message)
    const withStack = stack ? `${body}\n${stack}` : body
    const line = `${new Date().toISOString()} [${level}] ${ctx}${withStack}\n`
    try {
      this.stream.write(line)
      if (level === "ERROR" && !isNaturalError(message, this.swaggerPath)) {
        this.unnaturalStream.write(line)
      }
    } catch {
      // ignore disk write failures so logging never breaks the app
    }
  }

  /**
   * Switches to today's log files when the UTC day has changed.
   */
  private ensureCurrentDayStream(): void {
    const date = FileConsoleLogger.utcDate()
    if (date === this.currentDate) {
      return
    }

    try {
      this.stream.end()
      this.unnaturalStream.end()
    } catch {
      // ignore close failures; new streams are opened below
    }

    this.currentDate = date
    this.stream = this.openStream(date, "app")
    this.unnaturalStream = this.openStream(date, "unnatural")
  }

  /**
   * Opens an append stream for the day's main or unnatural-errors log.
   *
   * @param date - UTC date string `YYYY-MM-DD`.
   * @param kind - `app` → `app-<date>.log`; `unnatural` → `app-<date>.unnatural-errors.log`.
   *
   * @returns A write stream for that file.
   */
  private openStream(date: string, kind: "app" | "unnatural"): WriteStream {
    const filename = kind === "app" ? `app-${date}.log` : `app-${date}.unnatural-errors.log`
    const stream = createWriteStream(join(this.logDir, filename), { flags: "a" })
    // An unhandled stream 'error' (unwritable dir, full disk) would crash the process.
    stream.on("error", () => undefined)
    return stream
  }

  /**
   * @returns Today's UTC date as `YYYY-MM-DD`.
   */
  private static utcDate(): string {
    return new Date().toISOString().slice(0, 10)
  }

  /**
   * Formats non-string payloads for the log file only.
   *
   * @remarks
   * Must not be named `stringifyMessage` — that overrides Nest's
   * `ConsoleLogger.stringifyMessage` and would change terminal formatting.
   *
   * @param message - Value passed to a logger method.
   *
   * @returns A string for the file.
   */
  private formatForFile(message: unknown): string {
    if (message instanceof Error) {
      return message.stack ?? message.message
    }
    try {
      return JSON.stringify(message, null, 2)
    } catch {
      return String(message)
    }
  }

  /** @inheritdoc */
  override log(message: unknown, context?: string): void {
    super.log(message, context)
    this.append("LOG", message, context)
  }

  /** @inheritdoc */
  override error(message: unknown, stackOrContext?: string, context?: string): void {
    super.error(message, stackOrContext, context)
    const ctx =
      context ?? (stackOrContext && !stackOrContext.includes("\n") ? stackOrContext : undefined)
    const stack =
      typeof stackOrContext === "string" && stackOrContext.includes("\n")
        ? stackOrContext
        : undefined
    this.append("ERROR", message, ctx, stack)
  }

  /** @inheritdoc */
  override warn(message: unknown, context?: string): void {
    super.warn(message, context)
    this.append("WARN", message, context)
  }

  /** @inheritdoc */
  override debug(message: unknown, context?: string): void {
    super.debug(message, context)
    this.append("DEBUG", message, context)
  }

  /** @inheritdoc */
  override verbose(message: unknown, context?: string): void {
    super.verbose(message, context)
    this.append("VERBOSE", message, context)
  }
}
