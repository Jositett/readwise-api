import { describe, it, expect, beforeEach, vi, Mock } from 'vitest';
import { Database } from '../src/db';
import { JobQueueService } from '../src/services/job-queue-service';
import { D1FileStorageService } from '../src/services/d1-file-storage';
import { EPUBParser } from '../src/services/epub-parser';
import { PDFParser } from '../src/services/pdf-parser';
import { ContentService } from '../src/services/content-service';
import { SearchService } from '../src/services/search-service';
import { ValidationError, FileProcessingError } from '../src/lib/errors';
import { faker } from '@faker-js/faker';
import { mockDb } from './setup';

// Mock services
vi.mock('../src/services/d1-file-storage');
vi.mock('../src/services/epub-parser');
vi.mock('../src/services/pdf-parser');
vi.mock('../src/services/content-service');
vi.mock('../src/services/search-service');

describe('JobQueueService', () => {
  let service: JobQueueService;
  let mockFileStorage: Mock<D1FileStorageService>;
  let mockEPUBParser: Mock<EPUBParser>;
  let mockPDFParser: Mock<PDFParser>;
  let mockContentService: Mock<ContentService>;
  let mockSearchService: Mock<SearchService>;

  beforeEach(() => {
    vi.clearAllMocks();

    mockFileStorage = {
      downloadFile: vi.fn(),
      getFileMetadata: vi.fn(),
    } as unknown as Mock<D1FileStorageService>;

    mockEPUBParser = {
      parse: vi.fn(),
    } as unknown as Mock<EPUBParser>;

    mockPDFParser = {
      parse: vi.fn(),
    } as unknown as Mock<PDFParser>;

    mockContentService = {
      updateContent: vi.fn(),
      createChapter: vi.fn(),
    } as unknown as Mock<ContentService>;

    mockSearchService = {
      indexContent: vi.fn(),
    } as unknown as Mock<SearchService>;

    // Mock the constructor to return our mocks
    vi.mocked(D1FileStorageService).mockImplementation(() => mockFileStorage as any);
    vi.mocked(EPUBParser).mockImplementation(() => mockEPUBParser as any);
    vi.mocked(PDFParser).mockImplementation(() => mockPDFParser as any);
    vi.mocked(ContentService).mockImplementation(() => mockContentService as any);
    vi.mocked(SearchService).mockImplementation(() => mockSearchService as any);

    service = new JobQueueService(mockDb);
  });

  describe('enqueueJob', () => {
    it('should enqueue job successfully', async () => {
      const payload = {
        type: 'file_processing' as const,
        data: {
          fileKey: 'test-key',
          contentId: 'content123',
          userId: 'user123',
        },
      };

      mockDb.insert = vi.fn().mockReturnValue({
        values: vi.fn().mockReturnValue({
          run: vi.fn(),
        }),
      });

      const jobId = await service.enqueueJob(payload, 1);

      expect(typeof jobId).toBe('string');
      expect(mockDb.insert).toHaveBeenCalled();
    });

    it('should use default priority if not provided', async () => {
      const payload = {
        type: 'file_processing' as const,
        data: {
          fileKey: 'test-key',
          userId: 'user123',
        },
      };

      mockDb.insert = vi.fn().mockReturnValue({
        values: vi.fn().mockReturnValue({
          run: vi.fn(),
        }),
      });

      const jobId = await service.enqueueJob(payload);

      expect(typeof jobId).toBe('string');
    });
  });

  describe('processNextBatch', () => {
    it('should process pending jobs', async () => {
      const jobs = [
        {
          id: 'job1',
          jobType: 'file_processing',
          payload: JSON.stringify({
            type: 'file_processing',
            data: { fileKey: 'key1', contentId: 'content1', userId: 'user1' },
          }),
          status: 'PENDING',
          priority: 0,
          attempts: 0,
          maxAttempts: 3,
          scheduledAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockReturnValue({
              limit: vi.fn().mockReturnValue({
                offset: vi.fn().mockReturnValue({
                  all: vi.fn().mockResolvedValue(jobs),
                }),
              }),
            }),
          }),
        }),
      });

      mockDb.update = vi.fn().mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            run: vi.fn(),
          }),
        }),
      });

      // Mock successful job processing
      mockFileStorage.downloadFile = vi.fn().mockResolvedValue(Buffer.from('EPUB content'));
      mockFileStorage.getFileMetadata = vi.fn().mockResolvedValue({
        fileName: 'test.epub',
        fileType: 'application/epub+zip',
      });
      mockEPUBParser.parse = vi.fn().mockResolvedValue({
        metadata: { title: 'Test Book', author: 'Test Author' },
        chapters: [{ title: 'Chapter 1', content: 'Content', order: 1 }],
        content: 'Full content',
      });

      const processed = await service.processNextBatch();

      expect(processed).toBe(1);
      expect(mockDb.select).toHaveBeenCalled();
    });

    it('should handle job processing errors', async () => {
      const jobs = [
        {
          id: 'job1',
          jobType: 'file_processing',
          payload: JSON.stringify({
            type: 'file_processing',
            data: { fileKey: 'key1', contentId: 'content1', userId: 'user1' },
          }),
          status: 'PENDING',
          priority: 0,
          attempts: 0,
          maxAttempts: 3,
          scheduledAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockReturnValue({
              limit: vi.fn().mockReturnValue({
                offset: vi.fn().mockReturnValue({
                  all: vi.fn().mockResolvedValue(jobs),
                }),
              }),
            }),
          }),
        }),
      });

      mockDb.update = vi.fn().mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            run: vi.fn(),
          }),
        }),
      });

      // Mock job processing failure
      mockFileStorage.downloadFile = vi.fn().mockRejectedValue(new Error('File not found'));

      const processed = await service.processNextBatch();

      expect(processed).toBe(1);
    });

    it('should retry failed jobs', async () => {
      const jobs = [
        {
          id: 'job1',
          jobType: 'file_processing',
          payload: JSON.stringify({
            type: 'file_processing',
            data: { fileKey: 'key1', contentId: 'content1', userId: 'user1' },
          }),
          status: 'PENDING',
          priority: 0,
          attempts: 2,
          maxAttempts: 3,
          scheduledAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockReturnValue({
              limit: vi.fn().mockReturnValue({
                offset: vi.fn().mockReturnValue({
                  all: vi.fn().mockResolvedValue(jobs),
                }),
              }),
            }),
          }),
        }),
      });

      mockDb.update = vi.fn().mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            run: vi.fn(),
          }),
        }),
      });

      // Mock job processing failure
      mockFileStorage.downloadFile = vi.fn().mockRejectedValue(new Error('File not found'));

      await service.processNextBatch();

      expect(mockDb.update).toHaveBeenCalled();
    });

    it('should mark job as failed after max retries', async () => {
      const jobs = [
        {
          id: 'job1',
          jobType: 'file_processing',
          payload: JSON.stringify({
            type: 'file_processing',
            data: { fileKey: 'key1', contentId: 'content1', userId: 'user1' },
          }),
          status: 'PENDING',
          priority: 0,
          attempts: 3,
          maxAttempts: 3,
          scheduledAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockReturnValue({
              limit: vi.fn().mockReturnValue({
                offset: vi.fn().mockReturnValue({
                  all: vi.fn().mockResolvedValue(jobs),
                }),
              }),
            }),
          }),
        }),
      });

      mockDb.update = vi.fn().mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            run: vi.fn(),
          }),
        }),
      });

      // Mock job processing failure
      mockFileStorage.downloadFile = vi.fn().mockRejectedValue(new Error('File not found'));

      await service.processNextBatch();

      expect(mockDb.update).toHaveBeenCalled();
    });
  });

  describe('processJob', () => {
    it('should process file processing job', async () => {
      const payload = {
        type: 'file_processing' as const,
        data: {
          fileKey: 'test-key',
          contentId: 'content123',
          userId: 'user123',
        },
      };

      mockFileStorage.downloadFile = vi.fn().mockResolvedValue(Buffer.from('EPUB content'));
      mockFileStorage.getFileMetadata = vi.fn().mockResolvedValue({
        fileName: 'test.epub',
        fileType: 'application/epub+zip',
      });
      mockEPUBParser.parse = vi.fn().mockResolvedValue({
        metadata: { title: 'Test Book', author: 'Test Author' },
        chapters: [{ title: 'Chapter 1', content: 'Content', order: 1 }],
        content: 'Full content',
      });

      const result = await service.processJob('job123', payload);

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
    });

    it('should handle unknown job types', async () => {
      const payload = {
        type: 'unknown' as any,
        data: {},
      };

      await expect(service.processJob('job123', payload)).rejects.toThrow(ValidationError);
    });

    it('should handle file processing errors', async () => {
      const payload = {
        type: 'file_processing' as const,
        data: {
          fileKey: 'test-key',
          contentId: 'content123',
          userId: 'user123',
        },
      };

      mockFileStorage.downloadFile = vi.fn().mockRejectedValue(new Error('File not found'));

      await expect(service.processJob('job123', payload)).rejects.toThrow(FileProcessingError);
    });
  });

  describe('processEPUBFile', () => {
    it('should process EPUB file successfully', async () => {
      const data = {
        fileKey: 'test-key',
        contentId: 'content123',
        userId: 'user123',
      };

      const fileContent = Buffer.from('EPUB content');
      const fileMetadata = {
        fileName: 'test.epub',
        fileType: 'application/epub+zip',
      };

      mockFileStorage.downloadFile = vi.fn().mockResolvedValue(fileContent);
      mockFileStorage.getFileMetadata = vi.fn().mockResolvedValue(fileMetadata);
      mockEPUBParser.parse = vi.fn().mockResolvedValue({
        metadata: { title: 'Test Book', author: 'Test Author', wordCount: 1000 },
        chapters: [{ title: 'Chapter 1', content: 'Content', order: 1, level: 1, endPosition: 100, wordCount: 100 }],
        content: 'Full content',
      });

      const result = await (service as any).processEPUBFile(data, fileContent);

      expect(result.success).toBe(true);
      expect(mockContentService.updateContent).toHaveBeenCalled();
      expect(mockContentService.createChapter).toHaveBeenCalled();
      expect(mockSearchService.indexContent).toHaveBeenCalled();
    });

    it('should handle EPUB parsing errors', async () => {
      const data = {
        fileKey: 'test-key',
        contentId: 'content123',
        userId: 'user123',
      };

      const fileContent = Buffer.from('EPUB content');

      mockFileStorage.downloadFile = vi.fn().mockResolvedValue(fileContent);
      mockFileStorage.getFileMetadata = vi.fn().mockResolvedValue({
        fileName: 'test.epub',
        fileType: 'application/epub+zip',
      });
      mockEPUBParser.parse = vi.fn().mockRejectedValue(new Error('EPUB parsing failed'));

      await expect((service as any).processEPUBFile(data, fileContent)).rejects.toThrow(FileProcessingError);
    });
  });

  describe('processPDFFIle', () => {
    it('should process PDF file successfully', async () => {
      const data = {
        fileKey: 'test-key',
        contentId: 'content123',
        userId: 'user123',
      };

      const fileContent = Buffer.from('PDF content');
      const fileMetadata = {
        fileName: 'test.pdf',
        fileType: 'application/pdf',
      };

      mockFileStorage.downloadFile = vi.fn().mockResolvedValue(fileContent);
      mockFileStorage.getFileMetadata = vi.fn().mockResolvedValue(fileMetadata);
      mockPDFParser.parse = vi.fn().mockResolvedValue({
        metadata: { title: 'Test PDF', author: 'Test Author', wordCount: 1000, pageCount: 10 },
        content: 'Full PDF content',
      });

      const result = await (service as any).processPDFFIle(data, fileContent);

      expect(result.success).toBe(true);
      expect(mockContentService.updateContent).toHaveBeenCalled();
      expect(mockContentService.createChapter).toHaveBeenCalled();
      expect(mockSearchService.indexContent).toHaveBeenCalled();
    });

    it('should handle PDF parsing errors', async () => {
      const data = {
        fileKey: 'test-key',
        contentId: 'content123',
        userId: 'user123',
      };

      const fileContent = Buffer.from('PDF content');

      mockFileStorage.downloadFile = vi.fn().mockResolvedValue(fileContent);
      mockFileStorage.getFileMetadata = vi.fn().mockResolvedValue({
        fileName: 'test.pdf',
        fileType: 'application/pdf',
      });
      mockPDFParser.parse = vi.fn().mockRejectedValue(new Error('PDF parsing failed'));

      await expect((service as any).processPDFFIle(data, fileContent)).rejects.toThrow(FileProcessingError);
    });
  });

  describe('getJobStatus', () => {
    it('should return job status', async () => {
      const job = {
        id: 'job123',
        jobType: 'file_processing',
        payload: JSON.stringify({ type: 'file_processing', data: {} }),
        status: 'COMPLETED',
        priority: 0,
        attempts: 0,
        maxAttempts: 3,
        scheduledAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
        metadata: JSON.stringify({ result: 'success' }),
      };

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            get: vi.fn().mockResolvedValue(job),
          }),
        }),
      });

      const result = await service.getJobStatus('job123');

      expect(result).toMatchObject({
        id: 'job123',
        status: 'COMPLETED',
        payload: { type: 'file_processing', data: {} },
        metadata: { result: 'success' },
      });
    });

    it('should return null for non-existent job', async () => {
      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            get: vi.fn().mockResolvedValue(null),
          }),
        }),
      });

      const result = await service.getJobStatus('non-existent');

      expect(result).toBeNull();
    });
  });

  describe('listJobs', () => {
    it('should list jobs with pagination', async () => {
      const jobs = [
        {
          id: 'job1',
          jobType: 'file_processing',
          payload: JSON.stringify({ type: 'file_processing', data: {} }),
          status: 'COMPLETED',
          priority: 0,
          attempts: 0,
          maxAttempts: 3,
          scheduledAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockReturnValue({
              limit: vi.fn().mockReturnValue({
                offset: vi.fn().mockReturnValue({
                  all: vi.fn().mockResolvedValue(jobs),
                }),
              }),
            }),
          }),
        }),
      });

      const result = await service.listJobs('COMPLETED', 10, 0);

      expect(result).toHaveLength(1);
      expect(result[0].payload).toEqual({ type: 'file_processing', data: {} });
    });

    it('should list all jobs when no status filter', async () => {
      const jobs = [
        {
          id: 'job1',
          jobType: 'file_processing',
          payload: JSON.stringify({ type: 'file_processing', data: {} }),
          status: 'COMPLETED',
          priority: 0,
          attempts: 0,
          maxAttempts: 3,
          scheduledAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockReturnValue({
              limit: vi.fn().mockReturnValue({
                offset: vi.fn().mockReturnValue({
                  all: vi.fn().mockResolvedValue(jobs),
                }),
              }),
            }),
          }),
        }),
      });

      const result = await service.listJobs(undefined, 10, 0);

      expect(result).toHaveLength(1);
    });
  });

  describe('cancelJob', () => {
    it('should cancel job successfully', async () => {
      mockDb.update = vi.fn().mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            run: vi.fn(),
          }),
        }),
      });

      await service.cancelJob('job123');

      expect(mockDb.update).toHaveBeenCalled();
    });
  });

  describe('cleanupOldJobs', () => {
    it('should cleanup old jobs', async () => {
      mockDb.delete = vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          run: vi.fn(),
        }),
      });

      const deletedCount = await service.cleanupOldJobs(24);

      expect(mockDb.delete).toHaveBeenCalled();
      expect(typeof deletedCount).toBe('number');
    });
  });

  describe('getQueueStats', () => {
    it('should return queue statistics', async () => {
      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            get: vi.fn().mockResolvedValue({ count: 5 }),
          }),
        }),
      });

      const stats = await service.getQueueStats();

      expect(stats).toMatchObject({
        pending: 5,
        processing: 5,
        completed: 5,
        failed: 5,
        total: 5,
      });
    });
  });

  describe('priority handling', () => {
    it('should process high priority jobs first', async () => {
      const jobs = [
        {
          id: 'job1',
          jobType: 'file_processing',
          payload: JSON.stringify({ type: 'file_processing', data: {} }),
          status: 'PENDING',
          priority: 10, // High priority
          attempts: 0,
          maxAttempts: 3,
          scheduledAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: 'job2',
          jobType: 'file_processing',
          payload: JSON.stringify({ type: 'file_processing', data: {} }),
          status: 'PENDING',
          priority: 0, // Low priority
          attempts: 0,
          maxAttempts: 3,
          scheduledAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockReturnValue({
              limit: vi.fn().mockReturnValue({
                offset: vi.fn().mockReturnValue({
                  all: vi.fn().mockResolvedValue(jobs),
                }),
              }),
            }),
          }),
        }),
      });

      mockDb.update = vi.fn().mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            run: vi.fn(),
          }),
        }),
      });

      mockFileStorage.downloadFile = vi.fn().mockResolvedValue(Buffer.from('content'));
      mockFileStorage.getFileMetadata = vi.fn().mockResolvedValue({ fileName: 'test.epub', fileType: 'application/epub+zip' });
      mockEPUBParser.parse = vi.fn().mockResolvedValue({ metadata: {}, chapters: [], content: 'content' });

      await service.processNextBatch();

      expect(mockDb.select).toHaveBeenCalled();
    });
  });

  describe('batch processing', () => {
    it('should process multiple jobs in batch', async () => {
      const jobs = Array.from({ length: 5 }, (_, i) => ({
        id: `job${i}`,
        jobType: 'file_processing',
        payload: JSON.stringify({ type: 'file_processing', data: { fileKey: `key${i}` } }),
        status: 'PENDING',
        priority: 0,
        attempts: 0,
        maxAttempts: 3,
        scheduledAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      }));

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockReturnValue({
              limit: vi.fn().mockReturnValue({
                offset: vi.fn().mockReturnValue({
                  all: vi.fn().mockResolvedValue(jobs),
                }),
              }),
            }),
          }),
        }),
      });

      mockDb.update = vi.fn().mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            run: vi.fn(),
          }),
        }),
      });

      mockFileStorage.downloadFile = vi.fn().mockResolvedValue(Buffer.from('content'));
      mockFileStorage.getFileMetadata = vi.fn().mockResolvedValue({ fileName: 'test.epub', fileType: 'application/epub+zip' });
      mockEPUBParser.parse = vi.fn().mockResolvedValue({ metadata: {}, chapters: [], content: 'content' });

      const processed = await service.processNextBatch();

      expect(processed).toBe(5);
    });
  });

  describe('error handling', () => {
    it('should handle database errors gracefully', async () => {
      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockReturnValue({
              limit: vi.fn().mockReturnValue({
                offset: vi.fn().mockReturnValue({
                  all: vi.fn().mockRejectedValue(new Error('Database error')),
                }),
              }),
            }),
          }),
        }),
      });

      const processed = await service.processNextBatch();

      expect(processed).toBe(0);
    });

    it('should handle file storage errors', async () => {
      const jobs = [
        {
          id: 'job1',
          jobType: 'file_processing',
          payload: JSON.stringify({ type: 'file_processing', data: { fileKey: 'key1' } }),
          status: 'PENDING',
          priority: 0,
          attempts: 0,
          maxAttempts: 3,
          scheduledAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockReturnValue({
              limit: vi.fn().mockReturnValue({
                offset: vi.fn().mockReturnValue({
                  all: vi.fn().mockResolvedValue(jobs),
                }),
              }),
            }),
          }),
        }),
      });

      mockDb.update = vi.fn().mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            run: vi.fn(),
          }),
        }),
      });

      mockFileStorage.downloadFile = vi.fn().mockRejectedValue(new Error('File not found'));

      const processed = await service.processNextBatch();

      expect(processed).toBe(1);
    });
  });

  describe('performance', () => {
    it('should handle concurrent job processing', async () => {
      const jobs = Array.from({ length: 10 }, (_, i) => ({
        id: `job${i}`,
        jobType: 'file_processing',
        payload: JSON.stringify({ type: 'file_processing', data: { fileKey: `key${i}` } }),
        status: 'PENDING',
        priority: 0,
        attempts: 0,
        maxAttempts: 3,
        scheduledAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      }));

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockReturnValue({
              limit: vi.fn().mockReturnValue({
                offset: vi.fn().mockReturnValue({
                  all: vi.fn().mockResolvedValue(jobs),
                }),
              }),
            }),
          }),
        }),
      });

      mockDb.update = vi.fn().mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            run: vi.fn(),
          }),
        }),
      });

      mockFileStorage.downloadFile = vi.fn().mockResolvedValue(Buffer.from('content'));
      mockFileStorage.getFileMetadata = vi.fn().mockResolvedValue({ fileName: 'test.epub', fileType: 'application/epub+zip' });
      mockEPUBParser.parse = vi.fn().mockResolvedValue({ metadata: {}, chapters: [], content: 'content' });

      const startTime = Date.now();

      const promises = Array.from({ length: 3 }, () => service.processNextBatch());
      await Promise.all(promises);

      const endTime = Date.now();
      const duration = endTime - startTime;

      expect(duration).toBeLessThan(3000); // Should complete within 3 seconds
    });
  });
});