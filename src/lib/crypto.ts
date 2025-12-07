import { createCipheriv, createDecipheriv, randomBytes, scrypt } from 'crypto'
import { promisify } from 'util'

export class CryptoError extends Error {
  constructor(message: string, public code: string) {
    super(message)
    this.name = 'CryptoError'
  }
}

export class CryptoService {
  private static readonly ALGORITHM = 'aes-256-gcm'
  private static readonly KEY_LENGTH = 32
  private static readonly IV_LENGTH = 16
  private static readonly TAG_LENGTH = 16
  private static readonly SALT_LENGTH = 16

  private static scryptAsync = promisify(scrypt)

  private static async deriveKey(password: string, salt: Buffer): Promise<Buffer> {
    return (await this.scryptAsync(password, salt, this.KEY_LENGTH)) as Buffer
  }

  static async encrypt(text: string, password: string): Promise<string> {
    try {
      const salt = randomBytes(this.SALT_LENGTH)
      const iv = randomBytes(this.IV_LENGTH)
      const key = await this.deriveKey(password, salt)
      
      const cipher = createCipheriv(this.ALGORITHM, key, iv)
      let encrypted = cipher.update(text, 'utf8', 'hex')
      encrypted += cipher.final('hex')
      
      const tag = cipher.getAuthTag()
      
      return Buffer.concat([
        salt,
        iv,
        tag,
        Buffer.from(encrypted, 'hex')
      ]).toString('base64')
    } catch (error) {
      throw new CryptoError('Encryption failed', 'ENCRYPTION_ERROR')
    }
  }

  static async decrypt(encryptedText: string, password: string): Promise<string> {
    try {
      const buffer = Buffer.from(encryptedText, 'base64')
      
      const salt = buffer.subarray(0, this.SALT_LENGTH)
      const iv = buffer.subarray(this.SALT_LENGTH, this.SALT_LENGTH + this.IV_LENGTH)
      const tag = buffer.subarray(this.SALT_LENGTH + this.IV_LENGTH, this.SALT_LENGTH + this.IV_LENGTH + this.TAG_LENGTH)
      const encrypted = buffer.subarray(this.SALT_LENGTH + this.IV_LENGTH + this.TAG_LENGTH)
      
      const key = await this.deriveKey(password, salt)
      
      const decipher = createDecipheriv(this.ALGORITHM, key, iv)
      decipher.setAuthTag(tag)
      
      let decrypted = decipher.update(encrypted.toString('hex'), 'hex', 'utf8')
      decrypted += decipher.final('utf8')
      
      return decrypted
    } catch (error) {
      throw new CryptoError('Decryption failed', 'DECRYPTION_ERROR')
    }
  }

  static generateSecureRandomString(length: number = 32): string {
    return randomBytes(length).toString('hex')
  }

  static async hashFile(buffer: Buffer): Promise<string> {
    return new Promise((resolve, reject) => {
      const crypto = require('crypto')
      const hash = crypto.createHash('sha256')
      hash.update(buffer)
      resolve(hash.digest('hex'))
    })
  }
}
