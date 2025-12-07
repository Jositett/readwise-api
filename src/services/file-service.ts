import type { Database } from '../db'
import { D1FileStorageService } from './d1-file-storage'
import { ValidationError, NotFoundError } from '../lib/errors'

export interface FileMetadata {
  id: string
  fileKey: string
  fileName: string
  fileType: string
  fileSize: number
  checksum?: any
  createdAt: Date
}

export interface ChunkMetadata {
  chunkIndex: number
  chunkSize: number
  chunkHash: string
}

export interface FileChunk {
  chunkIndex: number
  data: ArrayBuffer
  hash: string
}

export class FileService {
  private storage: D1FileStorageService

  constructor(db: Database) {
    this.storage = new D1FileStorageService(db)
  }

  /**
   * Get a presigned URL for file upload
   */
  async getPresignedUploadUrl(userId: string, fileName: string, fileType: string, fileSize: number): Promise<{ url: string; fileKey: string }> {
    // For now, return a mock presigned URL
    // In a real implementation, this would integrate with your storage provider
    const fileKey = `${userId}/${Date.now()}_${fileName}`
    return {
      url: `https://example.com/upload/${fileKey}`,
      fileKey
    }
  }

  /**
   * Process an uploaded file
   */
  async processFile(fileKey: string, contentId?: string): Promise<{ jobId: string; status: string }> {
    // For now, return a mock job
    // In a real implementation, this would queue the file for processing
    return {
      jobId: crypto.randomUUID(),
      status: 'queued'
    }
  }

  /**
   * Get file processing status
   */
  async getProcessingStatus(fileKey: string): Promise<{ status: string; progress: number; message?: string }> {
    // For now, return a mock status
    // In a real implementation, this would check the actual processing status
    return {
      status: 'completed',
      progress: 100,
      message: 'File processed successfully'
    }
  }

  /**
   * Get file download URL
   */
  async getDownloadUrl(fileKey: string): Promise<{ url: string }> {
    // For now, return a mock download URL
    // In a real implementation, this would generate a presigned download URL
    return {
      url: `https://example.com/download/${fileKey}`
    }
  }

  /**
   * Get files for a specific user
   */
  async getUserFiles(userId: string): Promise<FileMetadata[]> {
    // For now, return all files (in a real implementation, you'd filter by userId)
    // This would require adding a userId field to the files table
    return await this.storage.listFiles(100, 0)
  }

  /**
   * Validate file before upload (static method)
   */
  static async validateFile(fileName: string, fileType: string, fileSize: number): Promise<{ isValid: boolean; errors?: string[] }> {
    const errors: string[] = []

    // Validate file type
    const allowedTypes = ['epub', 'pdf', 'markdown', 'text']
    if (!allowedTypes.includes(fileType)) {
      errors.push('Unsupported file type')
    }

    // Validate file size
    const maxSize = {
      epub: 50 * 1024 * 1024, // 50MB
      pdf: 100 * 1024 * 1024, // 100MB
      markdown: 10 * 1024 * 1024, // 10MB
      text: 5 * 1024 * 1024 // 5MB
    }

    const maxFileSize = maxSize[fileType as keyof typeof maxSize] || maxSize.epub
    if (fileSize > maxFileSize) {
      errors.push(`File too large. Maximum size for ${fileType} is ${maxFileSize / (1024 * 1024)}MB`)
    }

    return {
      isValid: errors.length === 0,
      errors: errors.length > 0 ? errors : undefined
    }
  }

  async uploadFile(fileKey: string, fileName: string, fileType: string, fileSize: number, chunks: ChunkMetadata[]): Promise<FileMetadata> {
    try {
      return await this.storage.uploadFile(fileKey, fileName, fileType, fileSize, chunks)
    } catch (error) {
      throw new ValidationError(`Failed to upload file: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  async uploadFileComplete(fileKey: string, fileName: string, fileType: string, fileSize: number, fileData: ArrayBuffer): Promise<FileMetadata> {
    try {
      return await this.storage.uploadFileComplete(fileKey, fileName, fileType, fileSize, fileData)
    } catch (error) {
      throw new ValidationError(`Failed to upload file: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  async getFileMetadata(fileId: string): Promise<FileMetadata | null> {
    try {
      return await this.storage.getFileMetadata(fileId)
    } catch (error) {
      throw new NotFoundError(`Failed to get file metadata: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  async getFileChunks(fileId: string): Promise<ChunkMetadata[] | null> {
    try {
      return await this.storage.getFileChunks(fileId)
    } catch (error) {
      throw new NotFoundError(`Failed to get file chunks: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  async getFileContent(fileId: string): Promise<ArrayBuffer | null> {
    try {
      return await this.storage.getFileContent(fileId)
    } catch (error) {
      throw new NotFoundError(`Failed to get file content: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  async updateFileChunk(fileId: string, chunkIndex: number, chunkData: ArrayBuffer): Promise<void> {
    try {
      await this.storage.updateFileChunk(fileId, chunkIndex, chunkData)
    } catch (error) {
      throw new ValidationError(`Failed to update file chunk: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  async deleteFile(fileId: string): Promise<void> {
    try {
      await this.storage.deleteFile(fileId)
    } catch (error) {
      throw new NotFoundError(`Failed to delete file: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  async listFiles(limit: number = 100, offset: number = 0): Promise<FileMetadata[]> {
    try {
      return await this.storage.listFiles(limit, offset)
    } catch (error) {
      throw new NotFoundError(`Failed to list files: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  async getFileById(fileId: string): Promise<FileMetadata | null> {
    try {
      return await this.storage.getFileById(fileId)
    } catch (error) {
      throw new NotFoundError(`Failed to get file: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  async getFileByKey(fileKey: string): Promise<FileMetadata | null> {
    try {
      return await this.storage.getFileByKey(fileKey)
    } catch (error) {
      throw new NotFoundError(`Failed to get file: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }
}