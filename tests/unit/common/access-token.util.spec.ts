import { JwtService } from "@nestjs/jwt"
import { JwtTokenType } from "@src/common/types/request.type.js"
import { verifyAccessToken } from "@src/common/utils/access-token.util.js"

describe("verifyAccessToken", () => {
  const jwtService = new JwtService({
    secret: "secret-secret-secret",
    signOptions: { expiresIn: 60 },
  })
  const claims = { id: "u1", username: "member" }

  it("returns the payload of an access token", () => {
    const token = jwtService.sign({ ...claims, type: JwtTokenType.Access })

    expect(verifyAccessToken(jwtService, token)).toMatchObject({
      ...claims,
      type: JwtTokenType.Access,
    })
  })

  it("refuses a refresh token", () => {
    const token = jwtService.sign({ ...claims, type: JwtTokenType.Refresh })

    expect(verifyAccessToken(jwtService, token)).toBeNull()
  })

  it("refuses a token issued before the type claim existed", () => {
    expect(verifyAccessToken(jwtService, jwtService.sign(claims))).toBeNull()
  })

  it("refuses an access token signed with another secret", () => {
    const token = new JwtService({ secret: "another-secret-value" }).sign({
      ...claims,
      type: JwtTokenType.Access,
    })

    expect(verifyAccessToken(jwtService, token)).toBeNull()
  })

  it("refuses an expired access token", () => {
    const token = jwtService.sign({ ...claims, type: JwtTokenType.Access }, { expiresIn: -1 })

    expect(verifyAccessToken(jwtService, token)).toBeNull()
  })

  it("refuses a value that is not a JWT", () => {
    expect(verifyAccessToken(jwtService, "not-a-jwt")).toBeNull()
    expect(verifyAccessToken(jwtService, "")).toBeNull()
  })
})
