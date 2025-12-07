import { describe, it, expect, beforeEach, vi, afterAll, beforeAll } from 'vitest';
import { Hono } from 'hono';
import { ErrorTrackingService } from '../src/services/error-tracking-service';
import { D1FileStorageService } from '../src/services/d1-file-storage';
import { JobQueueService } from '../src/services/job-queue-service';
import { ContentService } from '../src/services/content-service';
import { AuthService } from '../src/services/auth-service';
import { faker } from '@faker-js/faker';
import { mockDb } from './setup';

// Define Database type for tests
type Database = typeof mockDb;

// Mock Cloudflare environment
const mockEnv = {
  DB: mockDb,
  KV: {
    get: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
  EMAIL_API_KEY: 'test-key',
  JWT_SECRET: 'test-secret',
  NODE_ENV: 'test',
};

describe('Cloudflare Native Integration Tests', () => {
  let app: Hono;
  let db: Database;
  let errorService: ErrorTrackingService;
  let fileService: D1FileStorageService;
  let jobService: JobQueueService;
  let contentService: ContentService;
  let authService: AuthService;

  beforeAll(async () => {
    // Initialize services
    db = mockDb;
    errorService = new ErrorTrackingService(db);
    fileService = new D1FileStorageService(db);
    jobService = new JobQueueService(db);
    contentService = new ContentService(db);
    authService = new AuthService(db, mockEnv as any);

    // Initialize app
    app = new Hono();
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterAll(async () => {
    // Cleanup
  });

  describe('End-to-End Workflow Testing', () => {
    it('should handle complete file upload and processing workflow', async () => {
      // 1. Create user
      const userData = {
        username: faker.internet.userName(),
        email: faker.internet.email(),
        password: 'password123',
      };

      const user = await authService.register(userData);
      expect(user).toBeDefined();

      // 2. Upload file
      const fileContent = Buffer.from('EPUB content');
      const uploadResult = await fileService.uploadFile(
        'test.epub',
        'application/epub+zip',
        fileContent,
        user.id,
        { originalName: 'test.epub' }
      );

      expect(uploadResult).toMatchObject({
        fileName: 'test.epub',
        fileType: 'application/epub+zip',
        fileSize: fileContent.length,
      });

      // 3. Create content
      const contentData = {
        title: 'Test Book',
        description: 'A test book',
        author: 'Test Author',
        isPublic: true,
        isPremium: false,
        createdBy: user.id,
        fileUrl: uploadResult.key,
        fileType: 'application/epub+zip',
      };

      const content = await contentService.createContent(contentData);
      expect(content).toBeDefined();

      // 4. Create job for file processing
      const jobPayload = {
        type: 'file_processing' as const,
        data: {
          fileKey: uploadResult.key,
          contentId: content.id,
          userId: user.id,
        },
      };

      const jobId = await jobService.enqueueJob(jobPayload, 1);
      expect(jobId).toBeDefined();

      // 5. Process job
      const processed = await jobService.processNextBatch();
      expect(processed).toBeGreaterThan(0);

      // 6. Verify content was updated
      const updatedContent = await contentService.getContent(content.id);
      expect(updatedContent).toBeDefined();
      expect(updatedContent?.title).toBe('Test Book');

      // 7. Log success
      await errorService.logInfo('Workflow completed successfully', {
        userId: user.id,
        contentId: content.id,
        fileId: uploadResult.key,
      });
    });

    it('should handle error scenarios gracefully', async () => {
      const user = await authService.register({
        username: faker.internet.userName(),
        email: faker.internet.email(),
        password: 'password123',
      });

      // Test file upload error
      try {
        await fileService.uploadFile(
          'large.epub',
          'application/epub+zip',
          Buffer.alloc(2 * 1024 * 1024), // 2MB file
          user.id
        );
      } catch (error) {
        expect(error).toBeDefined();
        await errorService.logError({
          message: 'File upload failed',
          level: 'error',
          context: { userId: user.id, error: error.message },
          tags: ['file-upload', 'error'],
        });
      }

      // Test job processing error
      const jobPayload = {
        type: 'file_processing' as const,
        data: {
          fileKey: 'non-existent-key',
          contentId: 'content123',
          userId: user.id,
        },
      };

      const jobId = await jobService.enqueueJob(jobPayload);
      const processed = await jobService.processNextBatch();

      expect(processed).toBeGreaterThan(0);

      // Verify error was logged
      const errors = await errorService.getErrors(10, 0, 'error');
      expect(errors.length).toBeGreaterThan(0);
    });
  });

  describe('Service Interaction Verification', () => {
    it('should verify error tracking integration with all services', async () => {
      const user = await authService.register({
        username: faker.internet.userName(),
        email: faker.internet.email(),
        password: 'password123',
      });

      // Test error logging from different services
      const errorScenarios = [
        {
          service: 'auth',
          message: 'Authentication failed',
          context: { userId: user.id, reason: 'invalid_token' },
        },
        {
          service: 'file-storage',
          message: 'File upload failed',
          context: { userId: user.id, reason: 'file_too_large' },
        },
        {
          service: 'job-queue',
          message: 'Job processing failed',
          context: { userId: user.id, reason: 'file_not_found' },
        },
        {
          service: 'content',
          message: 'Content creation failed',
          context: { userId: user.id, reason: 'validation_error' },
        },
      ];

      for (const scenario of errorScenarios) {
        await errorService.logError({
          message: scenario.message,
          level: 'error',
          context: scenario.context,
          tags: [scenario.service, 'integration-test'],
          environment: 'test',
        });
      }

      // Verify all errors were logged
      const allErrors = await errorService.getErrors(100, 0, 'error');
      const integrationErrors = allErrors.filter(error => 
        error.tags?.includes('integration-test')
      );

      expect(integrationErrors.length).toBe(errorScenarios.length);
    });

    it('should verify file storage and job queue integration', async () => {
      const user = await authService.register({
        username: faker.internet.userName(),
        email: faker.internet.email(),
        password: 'password123',
      });

      // Upload file
      const fileContent = Buffer.from('Test content');
      const uploadResult = await fileService.uploadFile(
        'test.txt',
        'text/plain',
        fileContent,
        user.id
      );

      // Verify file can be downloaded
      const downloadedContent = await fileService.downloadFile(uploadResult.key);
      expect(downloadedContent).toEqual(fileContent);

      // Create job to process the file
      const jobPayload = {
        type: 'file_processing' as const,
        data: {
          fileKey: uploadResult.key,
          userId: user.id,
        },
      };

      const jobId = await jobService.enqueueJob(jobPayload);
      const jobStatus = await jobService.getJobStatus(jobId);

      expect(jobStatus).toBeDefined();
      expect(jobStatus?.status).toBe('pending');
    });

    it('should verify content service and search integration', async () => {
      const user = await authService.register({
        username: faker.internet.userName(),
        email: faker.internet.email(),
        password: 'password123',
      });

      // Create content
      const contentData = {
        title: 'Integration Test Book',
        description: 'A book for integration testing',
        author: 'Test Author',
        isPublic: true,
        isPremium: false,
        createdBy: user.id,
        content: 'Full book content for testing',
        searchContent: 'Full book content for testing',
      };

      const content = await contentService.createContent(contentData);
      expect(content).toBeDefined();

      // Verify content can be searched
      const foundContent = await contentService.getContent(content.id);
      expect(foundContent?.title).toBe('Integration Test Book');

      // Test content update
      const updatedData = {
        title: 'Updated Integration Test Book',
        description: 'Updated description',
      };

      const updatedContent = await contentService.updateContent(content.id, user.id, updatedData);
      expect(updatedContent?.title).toBe('Updated Integration Test Book');
    });
  });

  describe('Performance Under Load', () => {
    it('should handle multiple concurrent file uploads', async () => {
      const user = await authService.register({
        username: faker.internet.userName(),
        email: faker.internet.email(),
        password: 'password123',
      });

      const fileCount = 10;
      const files = Array.from({ length: fileCount }, (_, i) => ({
        fileName: `test${i}.epub`,
        fileType: 'application/epub+zip',
        fileContent: Buffer.from(`EPUB content ${i}`),
        uploadedBy: user.id,
      }));

      const startTime = Date.now();

      const uploadPromises = files.map(file =>
        fileService.uploadFile(file.fileName, file.fileType, file.fileContent, file.uploadedBy)
      );

      const results = await Promise.all(uploadPromises);

      const endTime = Date.now();
      const duration = endTime - startTime;

      expect(results).toHaveLength(fileCount);
      expect(duration).toBeLessThan(5000); // Should complete within 5 seconds
    });

    it('should handle multiple concurrent job processing', async () => {
      const user = await authService.register({
        username: faker.internet.userName(),
        email: faker.internet.email(),
        password: 'password123',
      });

      // Create multiple jobs
      const jobCount = 5;
      const jobPromises = Array.from({ length: jobCount }, async (_, i) => {
        const fileContent = Buffer.from(`Content ${i}`);
        const uploadResult = await fileService.uploadFile(
          `test${i}.txt`,
          'text/plain',
          fileContent,
          user.id
        );

        const jobPayload = {
          type: 'file_processing' as const,
          data: {
            fileKey: uploadResult.key,
            userId: user.id,
          },
        };

        return jobService.enqueueJob(jobPayload);
      });

      const jobIds = await Promise.all(jobPromises);

      // Process jobs concurrently
      const startTime = Date.now();

      const processPromises = Array.from({ length: 3 }, () => jobService.processNextBatch());
      await Promise.all(processPromises);

      const endTime = Date.now();
      const duration = endTime - startTime;

      expect(duration).toBeLessThan(10000); // Should complete within 10 seconds
    });

    it('should handle high volume error logging', async () => {
      const errorCount = 100;
      const errors = Array.from({ length: errorCount }, (_, i) => ({
        message: `Error ${i}`,
        level: 'error' as const,
        context: { iteration: i, timestamp: Date.now() },
        tags: ['performance-test'],
        environment: 'test',
      }));

      const startTime = Date.now();

      const errorPromises = errors.map(error => errorService.logError(error));
      await Promise.all(errorPromises);

      const endTime = Date.now();
      const duration = endTime - startTime;

      expect(duration).toBeLessThan(3000); // Should complete within 3 seconds

      // Verify errors were logged
      const loggedErrors = await errorService.getErrors(200, 0, 'error');
      const performanceErrors = loggedErrors.filter(error => 
        error.tags?.includes('performance-test')
      );

      expect(performanceErrors.length).toBe(errorCount);
    });
  });

  describe('Error Scenarios', () => {
    it('should handle database connection errors', async () => {
      // Mock database error
      vi.spyOn(db, 'insert').mockImplementation(() => {
        throw new Error('Database connection failed');
      });

      const user = await authService.register({
        username: faker.internet.userName(),
        email: faker.internet.email(),
        password: 'password123',
      });

      try {
        await fileService.uploadFile(
          'test.epub',
          'application/epub+zip',
          Buffer.from('content'),
          user.id
        );
      } catch (error) {
        expect(error).toBeDefined();
        await errorService.logError({
          message: 'Database connection failed during file upload',
          level: 'error',
          context: { error: error.message },
          tags: ['database', 'error-handling'],
        });
      }

      // Verify error was logged
      const errors = await errorService.getErrors(10, 0, 'error');
      const dbErrors = errors.filter(error => error.tags?.includes('database'));

      expect(dbErrors.length).toBeGreaterThan(0);
    });

    it('should handle file processing failures', async () => {
      const user = await authService.register({
        username: faker.internet.userName(),
        email: faker.internet.email(),
        password: 'password123',
      });

      // Upload a file that will cause processing to fail
      const uploadResult = await fileService.uploadFile(
        'test.epub',
        'application/epub+zip',
        Buffer.from('invalid epub content'),
        user.id
      );

      const jobPayload = {
        type: 'file_processing' as const,
        data: {
          fileKey: uploadResult.key,
          userId: user.id,
        },
      };

      const jobId = await jobService.enqueueJob(jobPayload);
      const processed = await jobService.processNextBatch();

      expect(processed).toBeGreaterThan(0);

      // Verify job failed and error was logged
      const jobStatus = await jobService.getJobStatus(jobId);
      expect(jobStatus?.status).toBe('failed');

      const errors = await errorService.getErrors(10, 0, 'error');
      const processingErrors = errors.filter(error => 
        error.context?.jobId === jobId || error.message.includes('processing')
      );

      expect(processingErrors.length).toBeGreaterThan(0);
    });

    it('should handle authentication failures', async () => {
      try {
        await authService.login({
          email: 'nonexistent@example.com',
          password: 'wrongpassword',
        });
      } catch (error) {
        await errorService.logError({
          message: 'Authentication failed',
          level: 'warning',
          context: { reason: 'user_not_found' },
          tags: ['auth', 'security'],
        });
      }

      // Verify authentication error was logged
      const errors = await errorService.getErrors(10, 0, 'warning');
      const authErrors = errors.filter(error => error.tags?.includes('auth'));

      expect(authErrors.length).toBeGreaterThan(0);
    });

    it('should handle cleanup of failed operations', async () => {
      const user = await authService.register({
        username: faker.internet.userName(),
        email: faker.internet.email(),
        password: 'password123',
      });

      // Create some failed operations
      const uploadResult = await fileService.uploadFile(
        'test.epub',
        'application/epub+zip',
        Buffer.from('content'),
        user.id
      );

      // Log some errors
      await errorService.logError({
        message: 'Test error for cleanup',
        level: 'error',
        context: { userId: user.id },
        tags: ['cleanup-test'],
      });

      // Create a failed job
      const jobPayload = {
        type: 'file_processing' as const,
        data: {
          fileKey: 'non-existent',
          userId: user.id,
        },
      };

      const jobId = await jobService.enqueueJob(jobPayload);
      await jobService.processNextBatch();

      // Verify cleanup operations work
      const oldErrors = await errorService.deleteOldErrors(1); // Delete errors older than 1 day
      const queueStats = await jobService.getQueueStats();

      expect(typeof oldErrors).toBe('number');
      expect(queueStats).toBeDefined();
    });
  });

  describe('Service Health Monitoring', () => {
    it('should monitor error tracking service health', async () => {
      // Log some test errors
      await errorService.logError({
        message: 'Health check error',
        level: 'info',
        tags: ['health-check'],
      });

      const stats = await errorService.getErrorStats();
      expect(stats).toBeDefined();
      expect(typeof stats.total).toBe('number');

      const errors = await errorService.getErrors(10, 0);
      expect(Array.isArray(errors)).toBe(true);
    });

    it('should monitor file storage service health', async () => {
      const user = await authService.register({
        username: faker.internet.userName(),
        email: faker.internet.email(),
        password: 'password123',
      });

      const stats = await fileService.getStorageStats(user.id);
      expect(stats).toBeDefined();
      expect(typeof stats.totalFiles).toBe('number');

      const files = await fileService.listUserFiles(user.id, 5, 0);
      expect(Array.isArray(files)).toBe(true);
    });

    it('should monitor job queue service health', async () => {
      const stats = await jobService.getQueueStats();
      expect(stats).toBeDefined();
      expect(typeof stats.pending).toBe('number');
      expect(typeof stats.processing).toBe('number');
      expect(typeof stats.completed).toBe('number');
      expect(typeof stats.failed).toBe('number');
      expect(typeof stats.total).toBe('number');
    });
  });
});