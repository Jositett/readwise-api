import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Database } from '../src/db';
import { ErrorTrackingService } from '../src/services/error-tracking-service';
import { faker } from '@faker-js/faker';
import { mockDb } from './setup';

describe('ErrorTrackingService', () => {
  let service: ErrorTrackingService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new ErrorTrackingService(mockDb);
  });

  describe('logError', () => {
    it('should log error successfully', async () => {
      mockDb.insert = vi.fn().mockReturnValue({
        values: vi.fn().mockReturnValue({
          run: vi.fn(),
        }),
      });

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

      expect(mockDb.insert).toHaveBeenCalledWith(expect.any(Object));
    });

    it('should handle logging errors gracefully', async () => {
      mockDb.insert = vi.fn().mockReturnValue({
        values: vi.fn().mockReturnValue({
          run: vi.fn().mockRejectedValue(new Error('Database error')),
        }),
      });

      const errorEntry = {
        message: 'Test error',
        level: 'error' as const,
      };

      // Should not throw
      await expect(service.logError(errorEntry)).rejects.toThrow('Failed to log error');
    });
  });

  describe('logErrors', () => {
    it('should log multiple errors successfully', async () => {
      mockDb.insert = vi.fn().mockReturnValue({
        values: vi.fn().mockReturnValue({
          run: vi.fn(),
        }),
      });

      const errorEntries = [
        {
          message: 'Test error 1',
          level: 'error' as const,
          userId: '123',
        },
        {
          message: 'Test error 2',
          level: 'warning' as const,
          userId: '456',
        }
      ];

      await service.logErrors(errorEntries);

      expect(mockDb.insert).toHaveBeenCalledWith(expect.any(Object));
    });

    it('should handle logging multiple errors gracefully', async () => {
      mockDb.insert = vi.fn().mockReturnValue({
        values: vi.fn().mockReturnValue({
          run: vi.fn().mockRejectedValue(new Error('Database error')),
        }),
      });

      const errorEntries = [
        {
          message: 'Test error 1',
          level: 'error' as const,
        }
      ];

      // Should not throw
      await expect(service.logErrors(errorEntries)).rejects.toThrow('Failed to log errors');
    });
  });

  describe('getErrorStats', () => {
    it('should return error statistics', async () => {
      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            get: vi.fn().mockResolvedValue({ count: 5 }),
          }),
        }),
      });

      const stats = await service.getErrorStats();

      expect(stats).toMatchObject({
        total: 5,
        byLevel: {},
        byEnvironment: {},
        byUser: {},
        recentErrors: []
      });
    });

    it('should filter by date range', async () => {
      const startDate = new Date('2024-01-01');
      const endDate = new Date('2024-12-31');

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            get: vi.fn().mockResolvedValue({ count: 5 }),
          }),
        }),
      });

      await service.getErrorStats({ startDate, endDate });

      expect(mockDb.select).toHaveBeenCalled();
    });

    it('should filter by environment', async () => {
      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            get: vi.fn().mockResolvedValue({ count: 5 }),
          }),
        }),
      });

      await service.getErrorStats({ environment: 'production' });

      expect(mockDb.select).toHaveBeenCalled();
    });

    it('should filter by user', async () => {
      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            get: vi.fn().mockResolvedValue({ count: 5 }),
          }),
        }),
      });

      await service.getErrorStats({ userId: 'user123' });

      expect(mockDb.select).toHaveBeenCalled();
    });

    it('should filter by tags', async () => {
      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            get: vi.fn().mockResolvedValue({ count: 5 }),
          }),
        }),
      });

      await service.getErrorStats({ tags: ['api', 'database'] });

      expect(mockDb.select).toHaveBeenCalled();
    });
  });

  describe('getErrors', () => {
    it('should retrieve errors with pagination', async () => {
      const mockErrors = [
        {
          id: '1',
          message: 'Error 1',
          level: 'error',
          context: JSON.stringify({ userId: '123' }),
          tags: JSON.stringify(['api']),
          metadata: JSON.stringify({ requestId: 'req-123' }),
          createdAt: new Date(),
        },
      ];

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockReturnValue({
              limit: vi.fn().mockReturnValue({
                offset: vi.fn().mockReturnValue({
                  all: vi.fn().mockResolvedValue(mockErrors),
                }),
              }),
            }),
          }),
        }),
      });

      const errors = await service.getErrors({}, 10, 0);

      expect(errors).toHaveLength(1);
      expect(errors[0].context).toEqual({ userId: '123' });
      expect(errors[0].tags).toEqual(['api']);
      expect(errors[0].metadata).toEqual({ requestId: 'req-123' });
    });

    it('should filter by level', async () => {
      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockReturnValue({
              limit: vi.fn().mockReturnValue({
                offset: vi.fn().mockReturnValue({
                  all: vi.fn().mockResolvedValue([]),
                }),
              }),
            }),
          }),
        }),
      });

      await service.getErrors({ level: 'error' }, 10, 0);

      expect(mockDb.select).toHaveBeenCalled();
    });

    it('should filter by environment', async () => {
      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockReturnValue({
              limit: vi.fn().mockReturnValue({
                offset: vi.fn().mockReturnValue({
                  all: vi.fn().mockResolvedValue([]),
                }),
              }),
            }),
          }),
        }),
      });

      await service.getErrors({ environment: 'production' }, 10, 0);

      expect(mockDb.select).toHaveBeenCalled();
    });

    it('should filter by user', async () => {
      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockReturnValue({
              limit: vi.fn().mockReturnValue({
                offset: vi.fn().mockReturnValue({
                  all: vi.fn().mockResolvedValue([]),
                }),
              }),
            }),
          }),
        }),
      });

      await service.getErrors({ userId: 'user123' }, 10, 0);

      expect(mockDb.select).toHaveBeenCalled();
    });

    it('should filter by date range', async () => {
      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockReturnValue({
              limit: vi.fn().mockReturnValue({
                offset: vi.fn().mockReturnValue({
                  all: vi.fn().mockResolvedValue([]),
                }),
              }),
            }),
          }),
        }),
      });

      await service.getErrors({ startDate: new Date('2024-01-01'), endDate: new Date('2024-12-31') }, 10, 0);

      expect(mockDb.select).toHaveBeenCalled();
    });

    it('should filter by tags', async () => {
      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockReturnValue({
              limit: vi.fn().mockReturnValue({
                offset: vi.fn().mockReturnValue({
                  all: vi.fn().mockResolvedValue([]),
                }),
              }),
            }),
          }),
        }),
      });

      await service.getErrors({ tags: ['api', 'database'] }, 10, 0);

      expect(mockDb.select).toHaveBeenCalled();
    });
  });

  describe('getError', () => {
    it('should return error by ID', async () => {
      const mockError = {
        id: '1',
        message: 'Error 1',
        level: 'error',
        context: JSON.stringify({ userId: '123' }),
        tags: JSON.stringify(['api']),
        metadata: JSON.stringify({ requestId: 'req-123' }),
        createdAt: new Date(),
      };

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            get: vi.fn().mockResolvedValue(mockError),
          }),
        }),
      });

      const error = await service.getError('1');

      expect(error).toBeTruthy();
      expect(error?.context).toEqual({ userId: '123' });
      expect(error?.tags).toEqual(['api']);
      expect(error?.metadata).toEqual({ requestId: 'req-123' });
    });

    it('should return null for non-existent error', async () => {
      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            get: vi.fn().mockResolvedValue(null),
          }),
        }),
      });

      const error = await service.getError('non-existent');

      expect(error).toBeNull();
    });
  });

  describe('getErrorCount', () => {
    it('should return error count', async () => {
      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            get: vi.fn().mockResolvedValue({ count: 5 }),
          }),
        }),
      });

      const count = await service.getErrorCount();

      expect(count).toBe(5);
    });

    it('should filter count by level', async () => {
      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            get: vi.fn().mockResolvedValue({ count: 3 }),
          }),
        }),
      });

      const count = await service.getErrorCount({ level: 'error' });

      expect(count).toBe(3);
    });
  });

  describe('deleteError', () => {
    it('should delete error by ID', async () => {
      mockDb.delete = vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          run: vi.fn(),
        }),
      });

      await service.deleteError('1');

      expect(mockDb.delete).toHaveBeenCalled();
    });
  });

  describe('deleteErrors', () => {
    it('should delete errors with filters', async () => {
      mockDb.delete = vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          run: vi.fn(),
        }),
      });

      const deletedCount = await service.deleteErrors({ level: 'error' });

      expect(mockDb.delete).toHaveBeenCalled();
      expect(typeof deletedCount).toBe('number');
    });

    it('should delete errors older than specified days', async () => {
      mockDb.delete = vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          run: vi.fn(),
        }),
      });

      const deletedCount = await service.deleteErrors({ startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) });

      expect(mockDb.delete).toHaveBeenCalled();
      expect(typeof deletedCount).toBe('number');
    });
  });

  describe('convenience methods', () => {
    it('should log error level', async () => {
      mockDb.insert = vi.fn().mockReturnValue({
        values: vi.fn().mockReturnValue({
          run: vi.fn(),
        }),
      });

      await service.logError('Test error message', 'error', { userId: '123' }, { requestId: 'req-123' });

      expect(mockDb.insert).toHaveBeenCalled();
    });

    it('should log warning', async () => {
      mockDb.insert = vi.fn().mockReturnValue({
        values: vi.fn().mockReturnValue({
          run: vi.fn(),
        }),
      });

      await service.logError('Test warning message', 'warning', { userId: '123' }, { requestId: 'req-123' });

      expect(mockDb.insert).toHaveBeenCalled();
    });

    it('should log info', async () => {
      mockDb.insert = vi.fn().mockReturnValue({
        values: vi.fn().mockReturnValue({
          run: vi.fn(),
        }),
      });

      await service.logError('Test info message', 'info', { userId: '123' }, { requestId: 'req-123' });

      expect(mockDb.insert).toHaveBeenCalled();
    });
  });

  describe('integration with middleware', () => {
    it('should handle middleware integration', async () => {
      // Test that the service can be used in middleware context
      mockDb.insert = vi.fn().mockReturnValue({
        values: vi.fn().mockReturnValue({
          run: vi.fn(),
        }),
      });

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
      mockDb.insert = vi.fn().mockReturnValue({
        values: vi.fn().mockReturnValue({
          run: vi.fn(),
        }),
      });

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