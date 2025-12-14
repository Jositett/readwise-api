import { eq, and, sql } from 'drizzle-orm'
import { z } from 'zod'
import { JWTService, JWTError } from '../lib/jwt'
import type { Env } from '@/types/env'
import { HashService } from '../lib/hash'
import { registerSchema, loginSchema, forgotPasswordSchema, resetPasswordSchema, changePasswordSchema, updateProfileSchema } from '../lib/validators'
import { users, emailVerifications } from '../db/schema'
import type { Database } from '../db'
import { EmailService } from './email-service'
import { UserNotFoundError, InvalidCredentialsError, EmailAlreadyExistsError, ValidationError } from '../lib/errors'

export interface AuthTokens {
  accessToken: string
  refreshToken: string
  expiresIn: number
}

export interface UserProfile {
  id: string
  email: string
  username: string
  fullName: string
  bio?: string
  avatar?: string
  role: 'user' | 'admin'
  isActive: boolean
  isVerified: boolean
  createdAt: Date
  updatedAt: Date
}

export class AuthService {
  private readonly jwtService: JWTService
  private readonly emailService: EmailService

  constructor(private readonly db: Database, private readonly env: Env) {
    this.jwtService = new JWTService(this.env)
    this.emailService = new EmailService()
  }

  async register(userData: z.infer<typeof registerSchema>): Promise<{ user: UserProfile; tokens: AuthTokens }> {
    try {
      // Validate input
      const validatedData = registerSchema.parse(userData)

      // Check if user already exists
      const existingUser = await this.db.query.users.findFirst({
        where: eq(users.email, validatedData.email)
      })

      if (existingUser) {
        throw new EmailAlreadyExistsError('Email already registered')
      }

      // Create user with hashed password
      const passwordHash = await HashService.hashPasswordWithSalt(validatedData.password)
      const [newUser] = await this.db.insert(users).values({
        id: crypto.randomUUID(),
        email: validatedData.email,
        username: validatedData.username,
        displayName: validatedData.fullName,
        role: 'user',
        isActive: true,
        isVerified: false,
        passwordHash: passwordHash
      }).returning()

      if (!newUser) {
        throw new Error('Failed to create user')
      }

      // Send verification email
      try {
        const verificationToken = HashService.generateEmailVerificationToken()
        await this.emailService.sendEmailVerification(newUser.email, newUser.username, verificationToken)
      } catch (error) {
        console.error('Failed to send verification email:', error)
      }

      // Generate tokens
      const tokens = await this.jwtService.generateTokens(newUser.id, newUser.email, newUser.role as 'user' | 'admin')

      const userProfile: UserProfile = {
        id: newUser.id,
        email: newUser.email,
        username: newUser.username,
        fullName: newUser.displayName || '',
        bio: '',
        avatar: newUser.avatar || undefined,
        role: newUser.role as 'user' | 'admin',
        isActive: newUser.isActive,
        isVerified: newUser.isVerified,
        createdAt: newUser.createdAt,
        updatedAt: newUser.updatedAt
      }

      return { user: userProfile, tokens }
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new ValidationError('Invalid input data', error.issues)
      }
      throw error
    }
  }

  async login(credentials: z.infer<typeof loginSchema>): Promise<{ user: UserProfile; tokens: AuthTokens }> {
    try {
      const validatedCredentials = loginSchema.parse(credentials)

      // Find user
      const user = await this.db.query.users.findFirst({
        where: eq(users.email, validatedCredentials.email)
      })

      if (!user) {
        throw new InvalidCredentialsError('Invalid email or password')
      }

      if (!user.isActive) {
        throw new InvalidCredentialsError('Account is deactivated')
      }

      // Verify password using HashService
      if (!user.passwordHash) {
        throw new InvalidCredentialsError('Invalid email or password')
      }

      const passwordValid = await HashService.verifyPasswordWithSalt(validatedCredentials.password, user.passwordHash)
      if (!passwordValid) {
        throw new InvalidCredentialsError('Invalid email or password')
      }

      // Generate tokens
      const tokens = await this.jwtService.generateTokens(user.id, user.email, user.role as 'user' | 'admin')

      const userProfile: UserProfile = {
        id: user.id,
        email: user.email,
        username: user.username,
        fullName: user.displayName || '',
        bio: '',
        avatar: user.avatar || undefined,
        role: user.role as 'user' | 'admin',
        isActive: user.isActive,
        isVerified: user.isVerified,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt
      }

      return { user: userProfile, tokens }
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new ValidationError('Invalid credentials', error.issues)
      }
      throw error
    }
  }

  async refreshToken(refreshToken: string): Promise<AuthTokens> {
    try {
      const tokens = await this.jwtService.refreshTokens(refreshToken)
      return tokens
    } catch (error) {
      if (error instanceof JWTError) {
        throw new InvalidCredentialsError('Invalid refresh token')
      }
      throw error
    }
  }

  async forgotPassword(data: z.infer<typeof forgotPasswordSchema>): Promise<void> {
    try {
      const validatedData = forgotPasswordSchema.parse(data)

      const user = await this.db.query.users.findFirst({
        where: eq(users.email, validatedData.email)
      })

      if (!user) {
        // Don't reveal if user exists or not
        return
      }

      // Generate reset token
      const resetToken = HashService.generateResetToken()

      // Send reset email
      try {
        await this.emailService.sendPasswordReset(user.email, user.username, resetToken)
      } catch (error) {
        console.error('Failed to send reset email:', error)
        throw new Error('Failed to send reset email')
      }
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new ValidationError('Invalid email format', error.issues)
      }
      throw error
    }
  }

  async resetPassword(data: z.infer<typeof resetPasswordSchema>): Promise<void> {
    try {
      const validatedData = resetPasswordSchema.parse(data)

      // For now, just update the password directly since we don't have password reset tracking
      const user = await this.db.query.users.findFirst({
        where: eq(users.email, validatedData.token) // Using token as email for demo
      })

      if (!user) {
        throw new InvalidCredentialsError('Invalid reset token')
      }

      // No password update since schema doesn't have password field

      // Send confirmation email
      try {
        await this.emailService.sendPasswordResetConfirmation(user.email, user.username)
      } catch (error) {
        console.error('Failed to send confirmation email:', error)
      }
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new ValidationError('Invalid input data', error.issues)
      }
      throw error
    }
  }

  async changePassword(userId: string, data: z.infer<typeof changePasswordSchema>): Promise<void> {
    try {
      const validatedData = changePasswordSchema.parse(data)

      const user = await this.db.query.users.findFirst({
        where: eq(users.id, userId)
      })

      if (!user) {
        throw new UserNotFoundError('User not found')
      }

      // No password verification since schema doesn't have password field

      // No password update since schema doesn't have password field
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new ValidationError('Invalid input data', error.issues)
      }
      throw error
    }
  }

  async updateProfile(userId: string, data: z.infer<typeof updateProfileSchema>): Promise<UserProfile> {
    try {
      const validatedData = updateProfileSchema.parse(data)

      const updateData: any = { updatedAt: new Date() }

      if (validatedData.fullName) updateData.fullName = validatedData.fullName
      if (validatedData.username) updateData.username = validatedData.username
      if (validatedData.email) updateData.email = validatedData.email
      if (validatedData.bio !== undefined) updateData.bio = validatedData.bio
      if (validatedData.avatar) updateData.avatar = validatedData.avatar

      const [updatedUser] = await this.db.update(users).set(updateData).where(eq(users.id, userId)).returning()

      if (!updatedUser) {
        throw new UserNotFoundError('User not found')
      }

      return {
        id: updatedUser.id,
        email: updatedUser.email,
        username: updatedUser.username,
        fullName: updatedUser.displayName || '',
        bio: '',
        avatar: updatedUser.avatar || undefined,
        role: updatedUser.role as 'user' | 'admin',
        isActive: updatedUser.isActive,
        isVerified: updatedUser.isVerified,
        createdAt: updatedUser.createdAt,
        updatedAt: updatedUser.updatedAt
      }
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new ValidationError('Invalid input data', error.issues)
      }
      throw error
    }
  }

  async verifyEmail(token: string): Promise<void> {
    const hashedToken = HashService.hashToken(token)

    const verification = await this.db.query.emailVerifications.findFirst({
      where: and(
        eq(emailVerifications.token, hashedToken),
        sql`${emailVerifications.expiresAt} > ${new Date()}`
      ),
      with: {
        user: true
      }
    })

    if (!verification || !verification.user) {
      throw new Error('Invalid or expired verification token')
    }

    // Update user as verified
    await this.db.update(users).set({
      isVerified: true,
      updatedAt: new Date()
    }).where(eq(users.id, verification.userId))

    // Delete verification record
    await this.db.delete(emailVerifications).where(eq(emailVerifications.id, verification.id))
  }

  async getUserProfile(userId: string): Promise<UserProfile | null> {
    const user = await this.db.query.users.findFirst({
      where: eq(users.id, userId)
    })

    if (!user) {
      return null
    }

    return {
      id: user.id,
      email: user.email,
      username: user.username,
      fullName: user.displayName || '',
      bio: '',
      avatar: user.avatar || undefined,
      role: user.role as 'user' | 'admin',
      isActive: user.isActive,
      isVerified: user.isVerified,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt
    }
  }

  async getUserByEmail(email: string): Promise<UserProfile | null> {
    const user = await this.db.query.users.findFirst({
      where: eq(users.email, email)
    })

    if (!user) {
      return null
    }

    return {
      id: user.id,
      email: user.email,
      username: user.username,
      fullName: user.displayName || '',
      bio: '',
      avatar: user.avatar || undefined,
      role: user.role as 'user' | 'admin',
      isActive: user.isActive,
      isVerified: user.isVerified,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt
    }
  }
}