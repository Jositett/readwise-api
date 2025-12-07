import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Database } from '../src/db';
import { ErrorTrackingService } from '../src/services/error-tracking-service';
import { faker } from '@faker-js/faker';

describe('ErrorTrackingService - Simple Tests', () => {
  let service: ErrorTrackingService;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('logError', () => {
    it('should log error successfully', async () => {
      const mockDb = {
        insert: vi.fn().mockReturnValue({
          values: vi.fn().mockReturnValue({
            run: vi.fn(),
          }),
        }),
      };

      service = new ErrorTrackingService(mockDb as unknown as Database);

      const errorEntry = {
        message: 'Test error',
        level: 'error' as const,
        stack: 'Error stack',
        context: { userId: '123' },
        userId: '123',
        url: 'http://localhost:8787/test',
        userAgent: 'Test Agent',
        ipAddress: '127.0.0.1',
        environment: 'test',
        tags: ['api', 'database'],
        metadata: { requestId: 'req-123' },
      };

      await service.logError(errorEntry);

      expect(mockDb.insert).toHaveBeenCalled();
    });

    it('should handle logging errors gracefully', async () => {
      const mockDb = {
        insert: vi.fn().mockReturnValue({
          values: vi.fn().mockReturnValue({
            run: vi.fn().mockRejectedValue(new Error('Database error')),
          }),
        }),
      };

      service = new ErrorTrackingService(mockDb as unknown as Database);

      const errorEntry = {
        message: 'Test error',
        level: 'error' as const,
      };

      // Should not throw
      await expect(service.logError(errorEntry)).resolves.toBeUndefined();
    });
  });

  describe('convenience methods', () => {
    it('should log error level', async () => {
      const mockDb = {
        insert: vi.fn().mockReturnValue({
          values: vi.fn().mockReturnValue({
            run: vi.fn(),
          }),
        }),
      };

      service = new ErrorTrackingService(mockDb as unknown as Database);

      await service.logErrorLevel('Test error message', { userId: '123' }, { requestId: 'req-123' });

      expect(mockDb.insert).toHaveBeenCalled();
    });

    it('should log warning', async () => {
      const mockDb = {
        insert: vi.fn().mockReturnValue({
          values: vi.fn().mockReturnValue({
            run: vi.fn(),
          }),
        }),
      };

      service = new ErrorTrackingService(mockDb as unknown as Database);

      await service.logWarning('Test warning message', { userId: '123' }, { requestId: 'req-123' });

      expect(mockDb.insert).toHaveBeenCalled();
    });

    it('should log info', async () => {
      const mockDb = {
        insert: vi.fn().mockReturnValue({
          values: vi.fn().mockReturnValue({
            run: vi.fn(),
          }),
        }),
      };

      service = new ErrorTrackingService(mockDb as unknown as Database);

      await service.logInfo('Test info message', { userId: '123' }, { requestId: 'req-123' });

      expect(mockDb.insert).toHaveBeenCalled();
    });
  });

  describe('cleanup methods', () => {
    it('should delete old errors', async () => {
      const mockDb = {
        delete: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            run: vi.fn(),
          }),
        }),
      };

      service = new ErrorTrackingService(mockDb as unknown as Database);

      const deletedCount = await service.deleteOldErrors(30);

      expect(mockDb.delete).toHaveBeenCalled();
      expect(typeof deletedCount).toBe('number');
    });

    it('should clear all errors', async () => {
      const mockDb = {
        delete: vi.fn().mockReturnValue({
          run: vi.fn(),
        }),
      };

      service = new ErrorTrackingService(mockDb as unknown as Database);

      const deletedCount = await service.clearAllErrors();

      expect(mockDb.delete).toHaveBeenCalled();
      expect(typeof deletedCount).toBe('number');
    });
  });

  describe('integration with middleware', () => {
    it('should handle middleware integration', async () => {
      const mockDb = {
        insert: vi.fn().mockReturnValue({
          values: vi.fn().mockReturnValue({
            run: vi.fn(),
          }),
        }),
      };

      service = new ErrorTrackingService(mockDb as unknown as Database);

      // Simulate middleware error logging
      const middlewareError = {
        message: 'Middleware error',
        level: 'error' as const,
        context: {
          request: {
            method: 'GET',
            url: '/api/test',
            headers: { 'user-agent': 'test-agent' },
          },
          response: { status: 500 },
        },
        environment: 'test',
        tags: ['middleware', 'api'],
      };

      await service.logError(middlewareError);

      expect(mockDb.insert).toHaveBeenCalled();
    });
  });

  describe('performance', () => {
    it('should handle bulk error logging', async () => {
      const mockDb = {
        insert: vi.fn().mockReturnValue({
          values: vi.fn().mockReturnValue({
            run: vi.fn(),
          }),
        }),
      };

      service = new ErrorTrackingService(mockDb as unknown as Database);

      const startTime = Date.now();

      // Log 100 errors
      const promises = Array.from({ length: 100 }, (_, i) =>
        service.logError({
          message: `Error ${i}`,
          level: 'error' as const,
          context: { iteration: i },
        })
      );

      await Promise.all(promises);

      const endTime = Date.now();
      const duration = endTime - startTime;

      expect(duration).toBeLessThan(5000); // Should complete within 5 seconds
      expect(mockDb.insert).toHaveBeenCalledTimes(100);
    });
  });
});