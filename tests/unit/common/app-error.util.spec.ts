import { HttpStatus } from "@nestjs/common"
import type { AppErrorDescriptor } from "@src/app.exception.js"
import { AppException } from "@src/app.exception.js"
import { ModuleNames } from "@src/common/constants.js"
import {
  formatErrorContext,
  isAppError,
  withDeveloperMessage,
} from "@src/common/utils/app-error.util.js"

const accessDenied: AppErrorDescriptor = {
  code: 2,
  statusCode: HttpStatus.FORBIDDEN,
  module: ModuleNames.AuthModule,
  message: "access denied",
  persianTranslation: "دسترسی ندارید",
}

/** Same `code` as {@link accessDenied} in another module — must not match. */
const sameCodeOtherModule: AppErrorDescriptor = { ...accessDenied, module: ModuleNames.UserModule }

/** Same `module` as {@link accessDenied} with another `code` — must not match. */
const sameModuleOtherCode: AppErrorDescriptor = { ...accessDenied, code: 3 }

describe("app-error.util", () => {
  describe("isAppError", () => {
    it("matches an AppException carrying the descriptor's module and code", () => {
      expect(isAppError(new AppException(accessDenied), accessDenied)).toBe(true)
    })

    it("matches on (module, code) only, ignoring message and developerMessage", () => {
      const error = new AppException(withDeveloperMessage(accessDenied, "user-1 not allowed"))

      expect(isAppError(error, { ...accessDenied, message: "another wording" })).toBe(true)
    })

    it("rejects the same code in another module", () => {
      expect(isAppError(new AppException(accessDenied), sameCodeOtherModule)).toBe(false)
    })

    it("rejects another code in the same module", () => {
      expect(isAppError(new AppException(accessDenied), sameModuleOtherCode)).toBe(false)
    })

    it("rejects a plain Error and non-error values", () => {
      expect(isAppError(new Error("connection reset"), accessDenied)).toBe(false)
      expect(isAppError({ ...accessDenied }, accessDenied)).toBe(false)
      expect(isAppError(undefined, accessDenied)).toBe(false)
      expect(isAppError(null, accessDenied)).toBe(false)
    })
  })

  describe("withDeveloperMessage", () => {
    it("returns a copy with developerMessage and leaves the descriptor untouched", () => {
      const result = withDeveloperMessage(accessDenied, "extra context")

      expect(result).toEqual({ ...accessDenied, developerMessage: "extra context" })
      expect(accessDenied).not.toHaveProperty("developerMessage")
    })
  })

  describe("formatErrorContext", () => {
    it('joins the present fields as key="value" pairs', () => {
      expect(formatErrorContext({ userId: "u-1", attempt: 2, dryRun: false })).toBe(
        'userId="u-1", attempt="2", dryRun="false"',
      )
    })

    it("omits null, undefined and empty-string fields", () => {
      expect(formatErrorContext({ a: null, b: undefined, c: "", d: "x" })).toBe('d="x"')
      expect(formatErrorContext({ a: null })).toBe("")
    })
  })
})
