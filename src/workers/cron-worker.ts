import type { Database } from '../db'
import { JobQueueService } from '../services/job-queue-service'

export interface CronEnv {
  DB: D1Database
  KV: KVNamespace
  ENVIRONMENT: string
}

export default {
  async scheduled(controller: ScheduledController, env: CronEnv, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(processJobs(env.DB as any));
  }
};

async function processJobs(db: Database): Promise<void> {
  try {
    const jobQueue = new JobQueueService(db);
    
    // Process up to 10 jobs per cron execution
    const processed = await jobQueue.processNextBatch();
    
    console.log(`Cron worker processed ${processed} jobs`);
    
    // Clean up old completed jobs (older than 24 hours)
    const cleaned = await jobQueue.cleanupOldJobs(24);
    console.log(`Cron worker cleaned up ${cleaned} old jobs`);
    
  } catch (error) {
    console.error('Cron worker error:', error);
    
    // Log error to D1 error tracking
    try {
      const jobQueue = new JobQueueService(db);
      const errorService = jobQueue as any; // Access error service if available
      
      if (errorService.errorService) {
        await errorService.errorService.logError({
          message: `Cron worker failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
          level: 'error',
          stack: error instanceof Error ? error.stack : undefined,
          context: {
            worker: 'cron',
            type: 'job_processing'
          },
          environment: process.env.ENVIRONMENT || 'development',
          tags: ['cron', 'job-queue', 'error'],
        });
      }
    } catch (logError) {
      console.error('Failed to log cron error:', logError);
    }
  }
}