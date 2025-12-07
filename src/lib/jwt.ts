import { SignJWT, jwtVerify, type JWTPayload } from 'jose'
import { z } from 'zod'
import type { Env } from '@/types/env'
const jwtSchema = z.object({
  userId: z.string(),
  email: z.string().email(),
  role: z.enum(['user', 'admin']),
  iat: z.number(),
  exp: z.number()
})

export interface JWTPayloadWithUserId extends JWTPayload {
  userId: string
  email: string
  role: 'user' | 'admin'
}

export class JWTError extends Error {
  constructor(message: string, public code: string) {
    super(message)
    this.name = 'JWTError'
  }
}

export class JWTService {
  private secret: Uint8Array
  private refreshSecret: Uint8Array
  private issuer: string
  private audience: string

  constructor(env: Env) {
    console.log('DEBUG: JWTService(env) called - checking environment variables')
    const jwtSecret = env.JWT_SECRET
    const jwtRefreshSecret = env.JWT_REFRESH_SECRET
    const jwtIssuer = env.JWT_ISSUER || 'readwise-api'
    const jwtAudience = env.JWT_AUDIENCE || 'readwise-app'

    console.log('DEBUG: JWT secrets check - JWT_SECRET:', !!jwtSecret, 'JWT_REFRESH_SECRET:', !!jwtRefreshSecret)

    if (!jwtSecret || !jwtRefreshSecret) {
      console.log('DEBUG: JWT secrets missing - this will cause startup failure')
      throw new JWTError('JWT secrets not configured', 'CONFIG_ERROR')
    }

    this.secret = new TextEncoder().encode(jwtSecret)
    this.refreshSecret = new TextEncoder().encode(jwtRefreshSecret)
    this.issuer = jwtIssuer
    this.audience = jwtAudience
    console.log('DEBUG: JWTService initialized successfully')
  }

  async generateTokens(userId: string, email: string, role: 'user' | 'admin') {
    const now = Math.floor(Date.now() / 1000)
    const accessTokenExpiry = 15 * 60 // 15 minutes
    const refreshTokenExpiry = 7 * 24 * 60 * 60 // 7 days

    const accessToken = await new SignJWT({ userId, email, role })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt(now)
      .setExpirationTime(now + accessTokenExpiry)
      .setIssuer(this.issuer)
      .setAudience(this.audience)
      .sign(this.secret)

    const refreshToken = await new SignJWT({ userId, email, role })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt(now)
      .setExpirationTime(now + refreshTokenExpiry)
      .setIssuer(this.issuer)
      .setAudience(this.audience)
      .sign(this.refreshSecret)

    return {
      accessToken,
      refreshToken,
      expiresIn: accessTokenExpiry
    }
  }

  async verifyAccessToken(token: string): Promise<JWTPayloadWithUserId> {
    try {
      const { payload } = await jwtVerify(token, this.secret, {
        issuer: this.issuer,
        audience: this.audience
      })

      return jwtSchema.parse(payload) as JWTPayloadWithUserId
    } catch (error) {
      throw new JWTError('Invalid access token', 'INVALID_TOKEN')
    }
  }

  async verifyRefreshToken(token: string): Promise<JWTPayloadWithUserId> {
    try {
      const { payload } = await jwtVerify(token, this.refreshSecret, {
        issuer: this.issuer,
        audience: this.audience
      })

      return jwtSchema.parse(payload) as JWTPayloadWithUserId
    } catch (error) {
      throw new JWTError('Invalid refresh token', 'INVALID_TOKEN')
    }
  }

  async refreshTokens(refreshToken: string) {
    const payload = await this.verifyRefreshToken(refreshToken)
    return this.generateTokens(payload.userId, payload.email, payload.role)
  }

  extractTokenFromHeader(authorizationHeader?: string): string | null {
    if (!authorizationHeader) {
      return null
    }

    const parts = authorizationHeader.split(' ')
    if (parts.length !== 2 || parts[0] !== 'Bearer') {
      return null
    }

    return parts[1] ?? null
  }
}
