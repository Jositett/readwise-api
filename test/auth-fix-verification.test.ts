import { describe, it, expect } from 'vitest'
import { HashService } from '../src/lib/hash'

describe('Authentication Fix Verification', () => {
  describe('HashService', () => {
    it('should hash password with salt correctly', async () => {
      const password = 'demo123'
      const hashWithSalt = await HashService.hashPasswordWithSalt(password)
      
      expect(hashWithSalt).toBeDefined()
      expect(typeof hashWithSalt).toBe('string')
      expect(hashWithSalt.split(':')).toHaveLength(2) // hash:salt format
      
      const [hash, salt] = hashWithSalt.split(':')
      expect(hash).toBeDefined()
      expect(salt).toBeDefined()
      expect(hash).not.toBe(password)
      expect(salt).not.toBe(password)
    })

    it('should verify password correctly', async () => {
      const password = 'demo123'
      const hashWithSalt = await HashService.hashPasswordWithSalt(password)
      
      const isValid = await HashService.verifyPasswordWithSalt(password, hashWithSalt)
      expect(isValid).toBe(true)
    })

    it('should reject incorrect password', async () => {
      const password = 'demo123'
      const wrongPassword = 'wrongpassword'
      const hashWithSalt = await HashService.hashPasswordWithSalt(password)
      
      const isValid = await HashService.verifyPasswordWithSalt(wrongPassword, hashWithSalt)
      expect(isValid).toBe(false)
    })

    it('should handle malformed hash:salt format', async () => {
      const password = 'demo123'
      const malformedHash = 'just-a-hash'
      
      const isValid = await HashService.verifyPasswordWithSalt(password, malformedHash)
      expect(isValid).toBe(false)
    })

    it('should handle empty hash:salt', async () => {
      const password = 'demo123'
      const emptyHash = ':'
      
      const isValid = await HashService.verifyPasswordWithSalt(password, emptyHash)
      expect(isValid).toBe(false)
    })
  })

  describe('Password Hashing Consistency', () => {
    it('should generate different hashes for same password (due to salt)', async () => {
      const password = 'demo123'
      const hash1 = await HashService.hashPasswordWithSalt(password)
      const hash2 = await HashService.hashPasswordWithSalt(password)
      
      expect(hash1).not.toBe(hash2)
      
      // But both should verify correctly
      expect(await HashService.verifyPasswordWithSalt(password, hash1)).toBe(true)
      expect(await HashService.verifyPasswordWithSalt(password, hash2)).toBe(true)
    })

    it('should work with demo password "demo123"', async () => {
      const demoPassword = 'demo123'
      const hashWithSalt = await HashService.hashPasswordWithSalt(demoPassword)
      
      // Verify it works
      const isValid = await HashService.verifyPasswordWithSalt(demoPassword, hashWithSalt)
      expect(isValid).toBe(true)
      
      // Verify wrong password fails
      const isInvalid = await HashService.verifyPasswordWithSalt('wrongpassword', hashWithSalt)
      expect(isInvalid).toBe(false)
    })
  })
})