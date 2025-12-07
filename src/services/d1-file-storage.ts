import type { Database } from '../db'
import { files } from '../db/schema'
import { eq } from 'drizzle-orm'
import { NotFoundError } from '../lib/errors'

export interface FileMetadata {
  id: string
  fileKey: string
  fileName: string
  fileType: string
  fileSize: number
  checksum?: null | ChunkMetadata[]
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

export class D1FileStorageService {
  private readonly db: Database

  constructor(db: Database) {
    this.db = db
  }

  async uploadFile(fileKey: string, fileName: string, fileType: string, fileSize: number, chunks: ChunkMetadata[]): Promise<FileMetadata> {
    try {
      const fileId = crypto.randomUUID();
      await this.db.insert(files).values({
        id: fileId,
        fileKey,
        fileName,
        fileType,
        fileSize,
        chunks: JSON.stringify(chunks) as any,
        chunkCount: chunks.length,
        createdAt: new Date(),
        updatedAt: new Date()
      }).run()

      return {
        id: fileId,
        fileKey,
        fileName,
        fileType,
        fileSize,
        checksum: chunks,
        createdAt: new Date()
      }
    } catch (error) {
      throw new Error(`Failed to upload file: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  async uploadFileComplete(fileKey: string, fileName: string, fileType: string, fileSize: number, fileData: ArrayBuffer): Promise<FileMetadata> {
    try {
      const fileId = crypto.randomUUID();
      const contentString = this.arrayBufferToString(fileData);
      
      await this.db.insert(files).values({
        id: fileId,
        fileKey,
        fileName,
        fileType,
        fileSize,
        content: contentString,
        chunks: null,
        chunkCount: 0,
        createdAt: new Date(),
        updatedAt: new Date()
      }).run()

      return {
        id: fileId,
        fileKey,
        fileName,
        fileType,
        fileSize,
        checksum: null,
        createdAt: new Date()
      }
    } catch (error) {
      throw new Error(`Failed to upload file: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  async getFileMetadata(fileId: string): Promise<FileMetadata | null> {
    try {
      const file = await this.db.select().from(files).where(eq(files.id, fileId)).get()

      if (!file) {
        return null
      }

      const fileMetadata: FileMetadata = {
        id: file.id,
        fileKey: file.fileKey,
        fileName: file.fileName,
        fileType: file.fileType,
        fileSize: file.fileSize,
        checksum: file.chunks ? JSON.parse(file.chunks as unknown as string) as ChunkMetadata[] : null,
        createdAt: file.createdAt
      }

      return fileMetadata
    } catch (error) {
      throw new Error(`Failed to get file metadata: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  async getFileChunks(fileId: string): Promise<ChunkMetadata[] | null> {
    try {
      const file = await this.db.select({ chunks: files.chunks }).from(files).where(eq(files.id, fileId)).get()

      if (!file?.chunks) {
        return null
      }

      return JSON.parse(file.chunks as unknown as string) as ChunkMetadata[]
    } catch (error) {
      throw new Error(`Failed to get file chunks: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  async getFileContent(fileId: string): Promise<ArrayBuffer | null> {
    try {
      const file = await this.db.select({ content: files.content }).from(files).where(eq(files.id, fileId)).get()

      if (!file?.content) {
        return null
      }

      return this.stringToArrayBuffer(file.content)
    } catch (error) {
      throw new Error(`Failed to get file content: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  async updateFileChunk(fileId: string, chunkIndex: number, chunkData: ArrayBuffer): Promise<void> {
    try {
      const chunks = await this.getFileChunks(fileId)

      if (!chunks) {
        throw new NotFoundError('File chunks not found')
      }

      // Update the specific chunk
      const chunkToUpdate = chunks[chunkIndex];
      if (!chunkToUpdate) {
        throw new NotFoundError(`Chunk at index ${chunkIndex} not found`)
      }

      chunks[chunkIndex] = {
        ...chunkToUpdate,
        chunkHash: this.calculateChunkHash(chunkData)
      }

      await this.db.update(files)
        .set({
          chunks: JSON.stringify(chunks) as any,
          updatedAt: new Date()
        })
        .where(eq(files.id, fileId))
        .run()
    } catch (error) {
      throw new Error(`Failed to update file chunk: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  async deleteFile(fileId: string): Promise<void> {
    try {
      await this.db.delete(files).where(eq(files.id, fileId)).run()
    } catch (error) {
      throw new Error(`Failed to delete file: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  async listFiles(limit: number = 100, offset: number = 0): Promise<FileMetadata[]> {
    try {
      const fileRecords = await this.db.select().from(files).limit(limit).offset(offset).all()

      return fileRecords.map(file => ({
        id: file.id,
        fileKey: file.fileKey,
        fileName: file.fileName,
        fileType: file.fileType,
        fileSize: file.fileSize,
        checksum: file.chunks ? JSON.parse(file.chunks as unknown as string) as ChunkMetadata[] : null,
        createdAt: file.createdAt
      }))
    } catch (error) {
      throw new Error(`Failed to list files: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  async getFileById(fileId: string): Promise<FileMetadata | null> {
    try {
      const file = await this.db.select().from(files).where(eq(files.id, fileId)).get()

      if (!file) {
        return null
      }

      return {
        id: file.id,
        fileKey: file.fileKey,
        fileName: file.fileName,
        fileType: file.fileType,
        fileSize: file.fileSize,
        checksum: file.chunks ? JSON.parse(file.chunks as unknown as string) as ChunkMetadata[] : null,
        createdAt: file.createdAt
      }
    } catch (error) {
      throw new Error(`Failed to get file: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  async getFileByKey(fileKey: string): Promise<FileMetadata | null> {
    try {
      const file = await this.db.select().from(files).where(eq(files.fileKey, fileKey)).get()

      if (!file) {
        return null
      }

      return {
        id: file.id,
        fileKey: file.fileKey,
        fileName: file.fileName,
        fileType: file.fileType,
        fileSize: file.fileSize,
        checksum: file.chunks ? JSON.parse(file.chunks as unknown as string) as ChunkMetadata[] : null,
        createdAt: file.createdAt
      }
    } catch (error) {
      throw new Error(`Failed to get file: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  private calculateChunkHash(chunkData: ArrayBuffer): string {
    // Simple hash calculation for chunk validation
    const hashArray = Array.from(new Uint8Array(chunkData || new ArrayBuffer(0)))
    return hashArray.reduce((acc, byte) => acc + byte.toString(16), '')
  }

  private arrayBufferToString(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i] ?? 0);
    }
    return btoa(binary);
  }

  private stringToArrayBuffer(str: string): ArrayBuffer {
    const binary = atob(str);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  }
}