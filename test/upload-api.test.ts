import { describe, it, expect, beforeEach, vi } from 'vitest'
import { Hono } from 'hono'
import { FileService } from '../src/services/file-service'
import { createMockUser, mockDb } from './setup'

describe('Upload API', () => {
  let app: Hono
  let mockFileService: FileService

  beforeEach(() => {
    app = new Hono()
    
    // Mock services
    mockFileService = {
      getPresignedUploadUrl: vi.fn(),
      uploadFile: vi.fn(),
      uploadFileComplete: vi.fn(),
      processFile: vi.fn(),
      getProcessingStatus: vi.fn(),
      getFileMetadata: vi.fn(),
      getFileChunks: vi.fn(),
      getFileContent: vi.fn(),
      updateFileChunk: vi.fn(),
      deleteFile: vi.fn(),
      getDownloadUrl: vi.fn(),
      getFileById: vi.fn(),
      getFileByKey: vi.fn(),
      getUserFiles: vi.fn(),
      listFiles: vi.fn(),
      validateFile: vi.fn(),
    } as any

    // Mock context
    app.use('*', async (c, next) => {
      c.set('db', mockDb)
      await next()
    })

    // Import routes after mocking
    const { uploadRoutes } = require('../src/routes/upload')
    app.route('/api/upload', uploadRoutes)
  })

  describe('POST /api/upload/presigned-url', () => {
    it('should generate presigned URL successfully', async () => {
      const uploadData = {
        fileName: 'test.epub',
        fileType: 'epub',
        fileSize: 1024000
      }

      const mockPresignedUrl = {
        url: 'https://example.com/upload-url',
        fields: {
          key: 'file-123',
          AWSAccessKeyId: 'test-key',
          policy: 'test-policy',
          signature: 'test-signature'
        }
      }

      mockFileService.getPresignedUploadUrl.mockResolvedValue(mockPresignedUrl)

      const response = await app.request('/api/upload/presigned-url', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'user-123'
        },
        body: JSON.stringify(uploadData)
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.message).toBe('Presigned URL generated successfully')
      expect(data.data).toEqual(mockPresignedUrl)
      expect(mockFileService.getPresignedUploadUrl).toHaveBeenCalledWith(
        'user-123',
        uploadData.fileName,
        uploadData.fileType,
        uploadData.fileSize
      )
    })

    it('should return 401 when no user ID provided', async () => {
      const uploadData = {
        fileName: 'test.epub',
        fileType: 'epub',
        fileSize: 1024000
      }

      const response = await app.request('/api/upload/presigned-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(uploadData)
      })

      expect(response.status).toBe(401)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Authentication required')
    })

    it('should return validation error for invalid input', async () => {
      const invalidData = {
        fileName: '',
        fileType: 'invalid-type',
        fileSize: -1000
      }

      const validationError = new Error('Validation error')
      validationError.name = 'ValidationError'
      validationError.errors = [
        'File name is required',
        'Invalid file type',
        'File size must be a positive integer'
      ]

      mockFileService.getPresignedUploadUrl.mockRejectedValue(validationError)

      const response = await app.request('/api/upload/presigned-url', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'user-123'
        },
        body: JSON.stringify(invalidData)
      })

      expect(response.status).toBe(400)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Validation error')
      expect(data.errors).toEqual([
        'File name is required',
        'Invalid file type',
        'File size must be a positive integer'
      ])
    })

    it('should return 413 for file too large', async () => {
      const uploadData = {
        fileName: 'test.epub',
        fileType: 'epub',
        fileSize: 100000000 // 100MB, too large for epub
      }

      const fileTooLargeError = new Error('File too large')
      fileTooLargeError.name = 'FileTooLargeError'

      mockFileService.getPresignedUploadUrl.mockRejectedValue(fileTooLargeError)

      const response = await app.request('/api/upload/presigned-url', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'user-123'
        },
        body: JSON.stringify(uploadData)
      })

      expect(response.status).toBe(413)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('File too large')
    })

    it('should return 415 for unsupported file type', async () => {
      const uploadData = {
        fileName: 'test.xyz',
        fileType: 'xyz',
        fileSize: 1024000
      }

      const unsupportedFileTypeError = new Error('Unsupported file type')
      unsupportedFileTypeError.name = 'UnsupportedFileTypeError'

      mockFileService.getPresignedUploadUrl.mockRejectedValue(unsupportedFileTypeError)

      const response = await app.request('/api/upload/presigned-url', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'user-123'
        },
        body: JSON.stringify(uploadData)
      })

      expect(response.status).toBe(415)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Unsupported file type')
    })
  })

  describe('POST /api/upload/file', () => {
    it('should upload file successfully', async () => {
      const mockFile = new File(['file content'], 'test.epub', { type: 'application/epub+zip' })
      const mockPresignedUrl = {
        url: 'https://example.com/upload-url',
        fileKey: 'user-123/123456789_test.epub'
      }

      mockFileService.uploadFileComplete.mockResolvedValue(mockPresignedUrl)

      const formData = new FormData()
      formData.append('file', mockFile)

      const response = await app.request('/api/upload/file', {
        method: 'POST',
        headers: { 'X-User-Id': 'user-123' },
        body: formData
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.message).toBe('File uploaded successfully')
      expect(data.data).toEqual(mockPresignedUrl)
      expect(mockFileService.uploadFileComplete).toHaveBeenCalled()
    })

    it('should return 400 when no file provided', async () => {
      const response = await app.request('/api/upload/file', {
        method: 'POST',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(400)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('No file provided')
    })

    it('should return 413 for file too large', async () => {
      const mockFile = new File(['file content'], 'test.epub', { type: 'application/epub+zip' })

      const fileTooLargeError = new Error('File too large')
      fileTooLargeError.name = 'FileTooLargeError'

      mockFileService.uploadFileComplete.mockRejectedValue(fileTooLargeError)

      const formData = new FormData()
      formData.append('file', mockFile)

      const response = await app.request('/api/upload/file', {
        method: 'POST',
        headers: { 'X-User-Id': 'user-123' },
        body: formData
      })

      expect(response.status).toBe(413)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('File too large')
    })
  })

  describe('POST /api/upload/process', () => {
    it('should start file processing successfully', async () => {
      const processData = {
        fileKey: 'file-123',
        contentId: 'content-123'
      }

      const mockJob = {
        id: 'job-123',
        status: 'processing',
        fileKey: 'file-123',
        createdAt: new Date()
      }

      mockFileService.processFile.mockResolvedValue(mockJob)

      const response = await app.request('/api/upload/process', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(processData)
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.message).toBe('File processing started')
      expect(data.data).toEqual(mockJob)
      expect(mockFileService.processFile).toHaveBeenCalledWith(processData.fileKey, processData.contentId)
    })

    it('should return 400 when no file key provided', async () => {
      const response = await app.request('/api/upload/process', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      })

      expect(response.status).toBe(400)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('File key is required')
    })

    it('should return validation error for invalid input', async () => {
      const invalidData = {
        fileKey: '',
        contentId: ''
      }

      const validationError = new Error('Validation error')
      validationError.name = 'ValidationError'
      validationError.errors = ['File key is required', 'Content ID is required']

      mockFileService.processFile.mockRejectedValue(validationError)

      const response = await app.request('/api/upload/process', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(invalidData)
      })

      expect(response.status).toBe(400)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Validation error')
      expect(data.errors).toEqual(['File key is required', 'Content ID is required'])
    })
  })

  describe('GET /api/upload/status/:fileKey', () => {
    it('should get processing status successfully', async () => {
      const fileKey = 'file-123'
      const mockStatus = {
        status: 'completed',
        progress: 100,
        message: 'Processing completed successfully',
        processedAt: new Date()
      }

      mockFileService.getProcessingStatus.mockResolvedValue(mockStatus)

      const response = await app.request(`/api/upload/status/${fileKey}`, {
        method: 'GET'
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockStatus)
      expect(mockFileService.getProcessingStatus).toHaveBeenCalledWith(fileKey)
    })

    it('should handle server errors', async () => {
      const fileKey = 'file-123'

      mockFileService.getProcessingStatus.mockRejectedValue(new Error('Database error'))

      const response = await app.request(`/api/upload/status/${fileKey}`, {
        method: 'GET'
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Failed to get processing status')
    })
  })

  describe('GET /api/upload/metadata/:fileKey', () => {
    it('should get file metadata successfully', async () => {
      const fileKey = 'file-123'
      const mockMetadata = {
        fileName: 'test.epub',
        fileType: 'application/epub+zip',
        fileSize: 1024000,
        uploadedAt: new Date(),
        checksum: 'abc123'
      }

      mockFileService.getFileMetadata.mockResolvedValue(mockMetadata)

      const response = await app.request(`/api/upload/metadata/${fileKey}`, {
        method: 'GET'
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockMetadata)
      expect(mockFileService.getFileMetadata).toHaveBeenCalledWith(fileKey)
    })

    it('should handle server errors', async () => {
      const fileKey = 'file-123'

      mockFileService.getFileMetadata.mockRejectedValue(new Error('Database error'))

      const response = await app.request(`/api/upload/metadata/${fileKey}`, {
        method: 'GET'
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Failed to get file metadata')
    })
  })

  describe('DELETE /api/upload/:fileKey', () => {
    it('should delete file successfully', async () => {
      const fileKey = 'file-123'

      mockFileService.deleteFile.mockResolvedValue(undefined)

      const response = await app.request(`/api/upload/${fileKey}`, {
        method: 'DELETE',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.message).toBe('File deleted successfully')
      expect(mockFileService.deleteFile).toHaveBeenCalledWith(fileKey)
    })

    it('should return 401 when no user ID provided', async () => {
      const fileKey = 'file-123'

      const response = await app.request(`/api/upload/${fileKey}`, {
        method: 'DELETE'
      })

      expect(response.status).toBe(401)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Authentication required')
    })

    it('should handle server errors', async () => {
      const fileKey = 'file-123'

      mockFileService.deleteFile.mockRejectedValue(new Error('Database error'))

      const response = await app.request(`/api/upload/${fileKey}`, {
        method: 'DELETE',
        headers: { 'X-User-Id': 'user-123' }
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Failed to delete file')
    })
  })

  describe('GET /api/upload/download/:fileKey', () => {
    it('should get download URL successfully', async () => {
      const fileKey = 'file-123'
      const mockDownloadUrl = {
        url: 'https://example.com/download/file-123',
        expiresAt: new Date(Date.now() + 3600000)
      }

      mockFileService.getDownloadUrl.mockResolvedValue(mockDownloadUrl)

      const response = await app.request(`/api/upload/download/${fileKey}`, {
        method: 'GET'
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockDownloadUrl)
      expect(mockFileService.getDownloadUrl).toHaveBeenCalledWith(fileKey)
    })

    it('should handle server errors', async () => {
      const fileKey = 'file-123'

      mockFileService.getDownloadUrl.mockRejectedValue(new Error('Database error'))

      const response = await app.request(`/api/upload/download/${fileKey}`, {
        method: 'GET'
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Failed to get download URL')
    })
  })

  describe('GET /api/upload/user/:userId', () => {
    it('should get user files successfully', async () => {
      const userId = 'user-123'
      const mockFiles = [
        {
          key: 'file-1',
          fileName: 'test1.epub',
          fileType: 'application/epub+zip',
          fileSize: 1024000,
          uploadedAt: new Date()
        },
        {
          key: 'file-2',
          fileName: 'test2.pdf',
          fileType: 'application/pdf',
          fileSize: 2048000,
          uploadedAt: new Date()
        }
      ]

      mockFileService.getUserFiles.mockResolvedValue(mockFiles)

      const response = await app.request(`/api/upload/user/${userId}`, {
        method: 'GET'
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockFiles)
      expect(mockFileService.getUserFiles).toHaveBeenCalledWith(userId)
    })

    it('should return empty array for user with no files', async () => {
      const userId = 'user-123'

      mockFileService.getUserFiles.mockResolvedValue([])

      const response = await app.request(`/api/upload/user/${userId}`, {
        method: 'GET'
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual([])
    })
  })

  describe('POST /api/upload/validate', () => {
    it('should validate file successfully', async () => {
      const validationData = {
        fileName: 'test.epub',
        fileType: 'epub',
        fileSize: 1024000
      }

      const mockValidation = {
        isValid: true,
        errors: [],
        warnings: []
      }

      mockFileService.validateFile.mockResolvedValue(mockValidation)

      const response = await app.request('/api/upload/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validationData)
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toEqual(mockValidation)
      expect(mockFileService.validateFile).toHaveBeenCalledWith(
        validationData.fileName,
        validationData.fileType,
        validationData.fileSize
      )
    })

    it('should return 413 for file too large', async () => {
      const validationData = {
        fileName: 'test.epub',
        fileType: 'epub',
        fileSize: 100000000 // 100MB, too large
      }

      const fileTooLargeError = new Error('File too large')
      fileTooLargeError.name = 'FileTooLargeError'

      mockFileService.validateFile.mockRejectedValue(fileTooLargeError)

      const response = await app.request('/api/upload/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validationData)
      })

      expect(response.status).toBe(413)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('File too large')
    })

    it('should return 415 for unsupported file type', async () => {
      const validationData = {
        fileName: 'test.xyz',
        fileType: 'xyz',
        fileSize: 1024000
      }

      const unsupportedFileTypeError = new Error('Unsupported file type')
      unsupportedFileTypeError.name = 'UnsupportedFileTypeError'

      mockFileService.validateFile.mockRejectedValue(unsupportedFileTypeError)

      const response = await app.request('/api/upload/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validationData)
      })

      expect(response.status).toBe(415)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Unsupported file type')
    })
  })

  describe('GET /api/upload/limits', () => {
    it('should get upload limits successfully', async () => {
      const response = await app.request('/api/upload/limits', {
        method: 'GET'
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data).toHaveProperty('maxFileSize')
      expect(data.data).toHaveProperty('supportedTypes')
      expect(data.data).toHaveProperty('maxConcurrentUploads')
      expect(data.data.maxFileSize).toHaveProperty('epub')
      expect(data.data.maxFileSize).toHaveProperty('pdf')
      expect(data.data.maxFileSize).toHaveProperty('markdown')
      expect(data.data.maxFileSize).toHaveProperty('text')
      expect(data.data.supportedTypes).toContain('epub')
      expect(data.data.supportedTypes).toContain('pdf')
      expect(data.data.supportedTypes).toContain('markdown')
      expect(data.data.supportedTypes).toContain('text')
      expect(typeof data.data.maxConcurrentUploads).toBe('number')
    })
  })

  describe('Error Handling', () => {
    it('should handle unexpected errors gracefully', async () => {
      const uploadData = {
        fileName: 'test.epub',
        fileType: 'epub',
        fileSize: 1024000
      }

      mockFileService.getPresignedUploadUrl.mockRejectedValue(new Error('Database error'))

      const response = await app.request('/api/upload/presigned-url', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'user-123'
        },
        body: JSON.stringify(uploadData)
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Failed to generate presigned URL')
    })

    it('should handle database connection errors', async () => {
      const userId = 'user-123'

      mockFileService.getUserFiles.mockRejectedValue(new Error('Database connection failed'))

      const response = await app.request(`/api/upload/user/${userId}`, {
        method: 'GET'
      })

      expect(response.status).toBe(500)
      const data = await response.json()
      expect(data.success).toBe(false)
      expect(data.message).toBe('Failed to get user files')
    })
  })

  describe('Edge Cases', () => {
    it('should handle very large file names', async () => {
      const uploadData = {
        fileName: 'x'.repeat(1000) + '.epub', // Very long file name
        fileType: 'epub',
        fileSize: 1024000
      }

      const mockPresignedUrl = {
        url: 'https://example.com/upload-url',
        fields: { key: 'file-123' }
      }

      mockFileService.getPresignedUploadUrl.mockResolvedValue(mockPresignedUrl)

      const response = await app.request('/api/upload/presigned-url', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'user-123'
        },
        body: JSON.stringify(uploadData)
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data.fields.key).toBeDefined()
    })

    it('should handle files with special characters in name', async () => {
      const uploadData = {
        fileName: 'Special chars: !@#$%^&*()_+-=[]{}|;:,.<>?.epub',
        fileType: 'epub',
        fileSize: 1024000
      }

      const mockPresignedUrl = {
        url: 'https://example.com/upload-url',
        fields: { key: 'file-123' }
      }

      mockFileService.getPresignedUploadUrl.mockResolvedValue(mockPresignedUrl)

      const response = await app.request('/api/upload/presigned-url', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'user-123'
        },
        body: JSON.stringify(uploadData)
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data.fields.key).toBeDefined()
    })

    it('should handle zero-byte files', async () => {
      const uploadData = {
        fileName: 'empty.epub',
        fileType: 'epub',
        fileSize: 0
      }

      const mockPresignedUrl = {
        url: 'https://example.com/upload-url',
        fields: { key: 'file-123' }
      }

      mockFileService.getPresignedUploadUrl.mockResolvedValue(mockPresignedUrl)

      const response = await app.request('/api/upload/presigned-url', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'user-123'
        },
        body: JSON.stringify(uploadData)
      })

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.success).toBe(true)
      expect(data.data.fields.key).toBeDefined()
    })
  })
})