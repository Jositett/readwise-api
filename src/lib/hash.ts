import { createHash, randomBytes } from 'crypto'

export class HashError extends Error {
  constructor(message: string, public code: string) {
    super(message)
    this.name = 'HashError'
  }
}

export class HashService {
  private static readonly SALT_LENGTH = 32
  private static readonly ITERATIONS = 10000
  private static readonly KEYLEN = 64
  private static readonly DIGEST = 'sha512'

  static generateSalt(): string {
    return randomBytes(this.SALT_LENGTH).toString('hex')
  }

  static async hashPassword(password: string, salt?: string): Promise<{ hash: string; salt: string }> {
    const useSalt = salt || this.generateSalt()

    return new Promise((resolve, reject) => {
      const hash = createHash(this.DIGEST)
      hash.update(password + useSalt)
      
      const hashed = hash.digest('hex')
      resolve({
        hash: hashed,
        salt: useSalt
      })
    })
  }

  static async verifyPassword(password: string, hash: string, salt: string): Promise<boolean> {
    const { hash: computedHash } = await this.hashPassword(password, salt)
    return computedHash === hash
  }

  static async hashPasswordWithSalt(password: string): Promise<string> {
    const { hash, salt } = await this.hashPassword(password)
    return `${hash}:${salt}`
  }

  static async verifyPasswordWithSalt(password: string, hashWithSalt: string): Promise<boolean> {
    const [hash, salt] = hashWithSalt.split(':')
    if (!hash || !salt) {
      return false
    }
    return this.verifyPassword(password, hash, salt)
  }

  static generateToken(length: number = 32): string {
    return randomBytes(length).toString('hex')
  }

  static generateResetToken(): string {
    return this.generateToken(64)
  }

  static generateEmailVerificationToken(): string {
    return this.generateToken(64)
  }

  static hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex')
  }
}
