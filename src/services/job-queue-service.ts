import type { Database } from '../db'
import { jobQueue } from '../db/schema'
import { eq, desc, and, sql, count } from 'drizzle-orm'
import { ValidationError, NotFoundError } from '../lib/errors'

export interface JobData {
  id: string
  title: string
  description?: string
  author?: string
  content?: string
  tags?: string[]
  metadata?: any
}

export interface Job {
  id: string
  jobType: string
  payload: JobData
  status: 'pending' | 'processing' | 'completed' | 'failed'
  priority: number
  attempts: number
  maxAttempts: number
  error?: string
  userId?: string
  scheduledAt: Date
  startedAt?: Date
  completedAt?: Date
  createdAt: Date
  updatedAt: Date
  metadata?: any
}

export class JobQueueService {
  private db: Database

  constructor(db: Database) {
    this.db = db
    console.log('[JobQueueService] Initialized with database')
  }

  async enqueueJob(jobType: string, payload: JobData, priority: number = 0, maxAttempts: number = 3): Promise<Job> {
    try {
      const job: Job = {
        id: crypto.randomUUID(),
        jobType,
        payload,
        status: 'pending',
        priority,
        attempts: 0,
        maxAttempts,
        scheduledAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date()
      }

      await this.db.insert(jobQueue).values(job).run()

      return job
    } catch (error) {
      throw new ValidationError(`Failed to enqueue job: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  async getJob(id: string): Promise<Job | null> {
    try {
      const job = await this.db.select().from(jobQueue).where(eq(jobQueue.id, id)).get()

      if (!job) {
        return null
      }

      return {
        id: job.id,
        jobType: job.jobType,
        payload: job.payload as JobData,
        status: job.status,
        priority: job.priority,
        attempts: job.attempts,
        maxAttempts: job.maxAttempts,
        error: job.error ?? undefined,
        userId: job.userId ?? undefined,
        scheduledAt: job.scheduledAt,
        startedAt: job.startedAt ?? undefined,
        completedAt: job.completedAt ?? undefined,
        createdAt: job.createdAt,
        updatedAt: job.updatedAt,
        metadata: job.metadata
      }
    } catch (error) {
      throw new NotFoundError(`Failed to get job: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  async getNextJob(jobType?: string): Promise<Job | null> {
    try {
      let whereClause: any = eq(jobQueue.status, 'pending')

      if (jobType) {
        whereClause = and(whereClause, eq(jobQueue.jobType, jobType))
      }

      const job = await this.db.select().from(jobQueue).where(whereClause).orderBy(desc(jobQueue.priority), jobQueue.createdAt).limit(1).get()

      if (!job) {
        return null
      }

      return {
        id: job.id,
        jobType: job.jobType,
        payload: job.payload as JobData,
        status: job.status,
        priority: job.priority,
        attempts: job.attempts,
        maxAttempts: job.maxAttempts,
        error: job.error ?? undefined,
        userId: job.userId ?? undefined,
        scheduledAt: job.scheduledAt,
        startedAt: job.startedAt ?? undefined,
        completedAt: job.completedAt ?? undefined,
        createdAt: job.createdAt,
        updatedAt: job.updatedAt,
        metadata: job.metadata
      }
    } catch (error) {
      throw new NotFoundError(`Failed to get next job: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  async startJob(id: string): Promise<void> {
    try {
      await this.db.update(jobQueue)
        .set({
          status: 'processing',
          startedAt: new Date(),
          attempts: sql`${jobQueue.attempts} + 1`,
          updatedAt: new Date()
        })
        .where(eq(jobQueue.id, id))
        .run()
    } catch (error) {
      throw new NotFoundError(`Failed to start job: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  async completeJob(id: string): Promise<void> {
    try {
      await this.db.update(jobQueue)
        .set({
          status: 'completed',
          completedAt: new Date(),
          updatedAt: new Date()
        })
        .where(eq(jobQueue.id, id))
        .run()
    } catch (error) {
      throw new NotFoundError(`Failed to complete job: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  async failJob(id: string, error: string): Promise<void> {
    try {
      await this.db.update(jobQueue)
        .set({
          status: 'failed',
          error,
          updatedAt: new Date()
        })
        .where(eq(jobQueue.id, id))
        .run()
    } catch (error) {
      throw new NotFoundError(`Failed to fail job: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  async retryJob(id: string, error: string): Promise<boolean> {
    try {
      const job = await this.getJob(id)

      if (!job) {
        return false
      }

      if (job.attempts >= job.maxAttempts) {
        await this.failJob(id, error)
        return false
      }

      await this.db.update(jobQueue)
        .set({
          status: 'pending',
          error,
          startedAt: null,
          updatedAt: new Date()
        })
        .where(eq(jobQueue.id, id))
        .run()

      return true
    } catch (error) {
      throw new NotFoundError(`Failed to retry job: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  async getJobs(status?: 'pending' | 'processing' | 'completed' | 'failed', jobType?: string, limit: number = 50, offset: number = 0): Promise<Job[]> {
    try {
      let whereClause: any = sql`1=1`

      if (status) {
        whereClause = and(whereClause, eq(jobQueue.status, status))
      }

      if (jobType) {
        whereClause = and(whereClause, eq(jobQueue.jobType, jobType))
      }

      const jobs = await this.db.select().from(jobQueue).where(whereClause).orderBy(desc(jobQueue.createdAt)).limit(limit).offset(offset).all()

      return jobs.map(job => ({
        id: job.id,
        jobType: job.jobType,
        payload: job.payload as JobData,
        status: job.status,
        priority: job.priority,
        attempts: job.attempts,
        maxAttempts: job.maxAttempts,
        error: job.error ?? undefined,
        userId: job.userId ?? undefined,
        scheduledAt: job.scheduledAt,
        startedAt: job.startedAt ?? undefined,
        completedAt: job.completedAt ?? undefined,
        createdAt: job.createdAt,
        updatedAt: job.updatedAt,
        metadata: job.metadata
      }))
    } catch (error) {
      throw new NotFoundError(`Failed to get jobs: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  async getJobStats(): Promise<{
    pending: number
    processing: number
    completed: number
    failed: number
    total: number
  }> {
    try {
      const stats = await this.db.select({
        status: jobQueue.status,
        count: count()
      }).from(jobQueue).groupBy(jobQueue.status).all()

      const result = {
        pending: 0,
        processing: 0,
        completed: 0,
        failed: 0,
        total: 0
      }

      stats.forEach(stat => {
        result[stat.status] = stat.count
        result.total += stat.count
      })

      return result
    } catch (error) {
      throw new NotFoundError(`Failed to get job stats: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  async deleteJob(id: string): Promise<void> {
    try {
      await this.db.delete(jobQueue).where(eq(jobQueue.id, id)).run()
    } catch (error) {
      throw new NotFoundError(`Failed to delete job: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  async clearCompletedJobs(daysOld: number = 7): Promise<number> {
    try {
      const cutoffDate = new Date(Date.now() - daysOld * 24 * 60 * 60 * 1000)

      const result = await this.db.delete(jobQueue)
        .where(and(
          eq(jobQueue.status, 'completed'),
          sql`${jobQueue.completedAt} < ${cutoffDate}`
        ))
        .run()

      return (result as any).changes || 0
    } catch (error) {
      throw new NotFoundError(`Failed to clear completed jobs: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  // Missing methods that are referenced in file-processor.ts and cron-worker.ts
  async processNextBatch(): Promise<number> {
    console.log('[JobQueueService] processNextBatch called')
    try {
      // Get next pending job
      const job = await this.getNextJob()
      if (!job) {
        return 0
      }

      // Start processing
      await this.startJob(job.id)
      
      // Simulate processing (in real implementation, this would be handled by worker)
      console.log(`[JobQueueService] Processing job ${job.id} of type ${job.jobType}`)
      
      // For now, mark as completed
      await this.completeJob(job.id)
      
      return 1
    } catch (error) {
      console.error('[JobQueueService] Error processing batch:', error)
      throw error
    }
  }

  async cleanupOldJobs(hoursOld: number = 24): Promise<number> {
    console.log('[JobQueueService] cleanupOldJobs called with hoursOld:', hoursOld)
    try {
      const cutoffDate = new Date(Date.now() - hoursOld * 60 * 60 * 1000)

      const result = await this.db.delete(jobQueue)
        .where(and(
          eq(jobQueue.status, 'completed'),
          sql`${jobQueue.completedAt} < ${cutoffDate}`
        ))
        .run()

      const deletedCount = (result as any).changes || 0
      console.log(`[JobQueueService] Cleaned up ${deletedCount} old jobs`)
      return deletedCount
    } catch (error) {
      console.error('[JobQueueService] Error cleaning up old jobs:', error)
      throw new NotFoundError(`Failed to cleanup old jobs: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }
}