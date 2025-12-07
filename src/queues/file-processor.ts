import { Hono } from 'hono'
import type { Database } from '../db'
import { eq, asc, gt, desc, and, lt } from 'drizzle-orm';
import { fileProcessingJobs } from '../db/schema';
import { FileService } from '../services/file-service'
import { EPUBParser } from '../services/epub-parser'
import { PDFParser } from '../services/pdf-parser'
import { ContentService } from '../services/content-service'
import { SearchService } from '../services/search-service'
import { ValidationError, FileProcessingError } from '../lib/errors'

export interface FileProcessingJob {
  id: string
  fileKey: string
  contentId?: string
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED'
  error?: string
  metadata?: any
  startedAt?: Date
  completedAt?: Date
  createdAt: Date
}

export interface ProcessingResult {
  success: boolean
  content?: any
  chapters?: any[]
  highlights?: any[]
  bookmarks?: any[]
  error?: string
  metadata?: any
}

export class FileProcessorQueue {
  private db: Database
  private fileService: FileService
  private epubParser: EPUBParser
  private pdfParser: PDFParser
  private contentService: ContentService
  private searchService: SearchService
  private isProcessing = false
  private maxRetries = 3
  private retryDelay = 5000 // 5 seconds

  constructor(db: Database) {
    this.db = db
    this.fileService = new FileService(db)
    this.epubParser = new EPUBParser()
    this.pdfParser = new PDFParser()
    this.contentService = new ContentService(db)
    this.searchService = new SearchService(db)
  }

  async processNextJob(): Promise<void> {
    if (this.isProcessing) {
      return
    }

    this.isProcessing = true

    try {
      const job = await this.getNextPendingJob()

      if (!job) {
        return
      }

      await this.updateJobStatus(job.id, 'PROCESSING', { startedAt: new Date() })

      try {
        const result = await this.processJob(job)
        
        if (result.success) {
          await this.completeJob(job.id, result)
        } else {
          await this.failJob(job.id, result.error || 'Unknown error')
        }
      } catch (error) {
        await this.handleJobError(job, error as Error)
      }
    } finally {
      this.isProcessing = false
    }
  }

  private async getNextPendingJob(): Promise<FileProcessingJob | null> {
    const job = await this.db.select().from(fileProcessingJobs).where(eq(fileProcessingJobs.status, 'PENDING')).orderBy(asc(fileProcessingJobs.createdAt)).get() as FileProcessingJob | undefined

    return job || null
  }

  private async processJob(job: FileProcessingJob): Promise<ProcessingResult> {
    try {
      // Download file from R2 (for now, mock this)
      const fileContent = await this.downloadFile(job.fileKey)

      // Determine file type
      const fileType = this.getFileType(job.fileKey)

      let result: ProcessingResult

      switch (fileType) {
        case 'epub':
          result = await this.processEPUB(job, fileContent)
          break
        case 'pdf':
          result = await this.processPDF(job, fileContent)
          break
        default:
          throw new ValidationError(`Unsupported file type: ${fileType}`)
      }

      return result
    } catch (error) {
      throw new FileProcessingError(`Failed to process file: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  private async processEPUB(job: FileProcessingJob, fileContent: Buffer): Promise<ProcessingResult> {
    try {
      // Parse EPUB
      const epubData = await this.epubParser.parse(fileContent)

      // Update content with parsed data
      if (job.contentId) {
        // DEBUG: Log the metadata structure
        console.log('DEBUG: EPUB metadata structure:', JSON.stringify(epubData.metadata, null, 2));
        
        const updateData = {
          title: epubData.metadata.title || 'Untitled',
          author: epubData.metadata.author,
          description: epubData.metadata.description,
          language: epubData.metadata.language,
          content: epubData.content,
          searchContent: epubData.content,
          wordCount: epubData.metadata.wordCount,
          pageCount: epubData.chapters.length,
          type: 'book' as const,
          status: 'published' as const,
          isPublic: true,
          allowDownload: true,
          tierRequired: 'free' as const
        };
        
        console.log('DEBUG: Update data structure:', JSON.stringify(updateData, null, 2));
        
        await this.contentService.updateContent(job.contentId, job.contentId || 'system', updateData)

        // Create chapters
        for (const chapter of epubData.chapters) {
          const chapterData = {
            title: chapter.title,
            content: chapter.content || '',
            order: chapter.order,
            isFree: true,
            contentId: job.contentId,
            level: chapter.level || 1,
            endPosition: chapter.endPosition,
            wordCount: chapter.wordCount
          };
          
          // DEBUG: Log chapter data structure before calling createChapter
          console.log('DEBUG: Chapter data structure:', JSON.stringify(chapterData, null, 2));
          console.log('DEBUG: Content ID:', job.contentId);
          
          await this.contentService.createChapter(job.contentId, chapterData)
        }

        // Index for search
        await this.searchService.indexContent({
          contentId: job.contentId,
          title: updateData.title,
          description: updateData.description,
          author: updateData.author,
          content: updateData.content,
          tags: [],
          metadata: {}
        });

        return {
          success: true,
          content: epubData.content,
          chapters: epubData.chapters,
          metadata: epubData.metadata
        };
      }

      return {
        success: true,
        content: epubData.content,
        chapters: epubData.chapters,
        metadata: epubData.metadata
      };
    } catch (error) {
      throw new FileProcessingError(`EPUB processing failed: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  private async processPDF(job: FileProcessingJob, fileContent: Buffer): Promise<ProcessingResult> {
    try {
      // Parse PDF
      const pdfData = await this.pdfParser.parse(fileContent)

      // Update content with parsed data
      if (job.contentId) {
        const updateData = {
          title: pdfData.metadata.title || 'Untitled PDF',
          author: pdfData.metadata.author,
          description: pdfData.metadata.description || '',
          language: pdfData.metadata.language,
          content: pdfData.content,
          searchContent: pdfData.content,
          wordCount: pdfData.metadata.wordCount,
          pageCount: pdfData.metadata.pageCount,
          type: 'document' as const,
          status: 'published' as const,
          isPublic: true,
          allowDownload: true,
          tierRequired: 'free' as const
        };

        await this.contentService.updateContent(job.contentId, job.contentId || 'system', updateData)

        // PDF processing doesn't create chapters from sections in this implementation

        // Index for search
        await this.searchService.indexContent({
          contentId: job.contentId,
          title: updateData.title,
          description: updateData.description,
          author: updateData.author,
          content: updateData.content,
          tags: [],
          metadata: {}
        });

        return {
          success: true,
          content: pdfData.content,
          chapters: [],
          metadata: pdfData.metadata
        };
      }

      return {
        success: true,
        content: pdfData.content,
        chapters: [],
        metadata: pdfData.metadata
      };
    } catch (error) {
      throw new FileProcessingError(`PDF processing failed: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  private async downloadFile(fileKey: string): Promise<Buffer> {
    // For now, return a mock buffer
    // In production, this would download from Cloudflare R2
    return Buffer.from('Mock file content for processing')
  }

  private getFileType(fileKey: string): 'epub' | 'pdf' | 'unknown' {
    const extension = fileKey.split('.').pop()?.toLowerCase()
    if (extension === 'epub') return 'epub'
    if (extension === 'pdf') return 'pdf'
    return 'unknown'
  }

  private async updateJobStatus(jobId: string, status: FileProcessingJob['status'], metadata?: any): Promise<void> {
    const updateData: any = {
      status,
      updatedAt: new Date()
    }

    if (status === 'PROCESSING') {
      updateData.startedAt = metadata?.startedAt || new Date()
    } else if (status === 'COMPLETED') {
      updateData.completedAt = metadata?.completedAt || new Date()
    }

    if (metadata) {
      updateData.metadata = JSON.stringify(metadata)
    }

    await this.db.update(fileProcessingJobs)
      .set(updateData)
      .where(eq(fileProcessingJobs.id, jobId))
  }

  private async completeJob(jobId: string, result: ProcessingResult): Promise<void> {
    await this.db.update(fileProcessingJobs)
      .set({
        status: 'COMPLETED',
        completedAt: new Date(),
        metadata: JSON.stringify(result.metadata),
        updatedAt: new Date()
      })
      .where(eq(fileProcessingJobs.id, jobId))
  }

  private async failJob(jobId: string, error: string): Promise<void> {
    await this.db.update(fileProcessingJobs)
      .set({
        status: 'FAILED',
        error,
        completedAt: new Date(),
        updatedAt: new Date()
      })
      .where(eq(fileProcessingJobs.id, jobId))
  }

  private async handleJobError(job: FileProcessingJob, error: Error): Promise<void> {
    const currentRetries = job.metadata?.retries || 0

    if (currentRetries < this.maxRetries) {
      // Retry the job
      await this.db.update(fileProcessingJobs)
        .set({
          status: 'PENDING',
          error: error.message,
          metadata: JSON.stringify({
            ...job.metadata,
            retries: currentRetries + 1,
            lastError: error.message
          }),
          updatedAt: new Date()
        })
        .where(eq(fileProcessingJobs.id, job.id))
      
      // Wait before retrying
      await new Promise(resolve => setTimeout(resolve, this.retryDelay))
      await this.processNextJob()
    } else {
      // Max retries exceeded, mark as failed
      await this.failJob(job.id, `Max retries exceeded. Last error: ${error.message}`)
    }
  }

  async getJobStatus(jobId: string): Promise<FileProcessingJob | null> {
    const job = await this.db.select().from(fileProcessingJobs).where(eq(fileProcessingJobs.id, jobId)).get() as FileProcessingJob | undefined

    return job || null
  }

  async listJobs(status?: FileProcessingJob['status']): Promise<FileProcessingJob[]> {
    let whereClause

    if (status) {
      whereClause = eq(fileProcessingJobs.status, status)
    } else {
      whereClause = gt(fileProcessingJobs.createdAt, new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)) // Last 7 days
    }

    const jobs = await this.db.select().from(fileProcessingJobs).where(whereClause).orderBy(desc(fileProcessingJobs.createdAt)).limit(100) as FileProcessingJob[]

    return jobs
  }

  async cancelJob(jobId: string): Promise<void> {
    await this.db.update(fileProcessingJobs)
      .set({
        status: 'FAILED',
        error: 'Job cancelled by user',
        completedAt: new Date(),
        updatedAt: new Date()
      })
      .where(eq(fileProcessingJobs.id, jobId))
  }

  async cleanupCompletedJobs(daysOld: number = 30): Promise<number> {
    const cutoffDate = new Date(Date.now() - daysOld * 24 * 60 * 60 * 1000)
    
    const result = await this.db.delete(fileProcessingJobs)
      .where(and(
        eq(fileProcessingJobs.status, 'COMPLETED'),
        lt(fileProcessingJobs.completedAt, cutoffDate)
      ))
    
    return (result as any).changes || 0
  }
}

// Worker for processing jobs
export function createFileProcessorWorker(db: Database) {
  const queue = new FileProcessorQueue(db)

  return {
    async processJob(): Promise<void> {
      await queue.processNextJob()
    },

    async processAllJobs(): Promise<void> {
      let hasMoreJobs = true

      while (hasMoreJobs) {
        await queue.processNextJob()
        const pendingJobs = await queue.listJobs('PENDING')
        hasMoreJobs = pendingJobs.length > 0
      }
    }
  }
}

// Scheduled job processor
export async function scheduleFileProcessor(db: Database): Promise<void> {
  const queue = new FileProcessorQueue(db)

  // Process jobs every 30 seconds
  setInterval(async () => {
    try {
      await queue.processNextJob()
    } catch (error) {
      console.error('File processor scheduler error:', error)
    }
  }, 30000)
}