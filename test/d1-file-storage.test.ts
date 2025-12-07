import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Database } from '../src/db';
import { D1FileStorageService } from '../src/services/d1-file-storage';
import { UnsupportedFileTypeError, FileTooLargeError } from '../src/lib/errors';
import { faker } from '@faker-js/faker';
import { mockDb } from './setup';

describe('D1FileStorageService', () => {
  let service: D1FileStorageService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new D1FileStorageService(mockDb);
  });

  describe('uploadFile', () => {
    it('should upload file successfully', async () => {
      const fileKey = 'test-key';
      const fileName = 'test.epub';
      const fileType = 'application/epub+zip';
      const fileSize = 1024000;
      const chunks = [
        {
          chunkIndex: 0,
          chunkSize: 1024000,
          chunkHash: 'abc123'
        }
      ];

      mockDb.insert = vi.fn().mockReturnValue({
        values: vi.fn().mockReturnValue({
          run: vi.fn(),
        }),
      });

      const result = await service.uploadFile(fileKey, fileName, fileType, fileSize, chunks);

      expect(result).toMatchObject({
        id: expect.any(String),
        fileKey,
        fileName,
        fileType,
        fileSize,
        createdAt: expect.any(Date)
      });
      expect(mockDb.insert).toHaveBeenCalled();
    });

    it('should upload file complete successfully', async () => {
      const fileKey = 'test-key';
      const fileName = 'test.epub';
      const fileType = 'application/epub+zip';
      const fileSize = 1024000;
      const fileData = Buffer.from('EPUB content');

      mockDb.insert = vi.fn().mockReturnValue({
        values: vi.fn().mockReturnValue({
          run: vi.fn(),
        }),
      });

      const result = await service.uploadFileComplete(fileKey, fileName, fileType, fileSize, fileData);

      expect(result).toMatchObject({
        id: expect.any(String),
        fileKey,
        fileName,
        fileType,
        fileSize,
        createdAt: expect.any(Date)
      });
      expect(mockDb.insert).toHaveBeenCalled();
    });

    it('should reject unsupported file types', async () => {
      const fileKey = 'test-key';
      const fileName = 'test.exe';
      const fileType = 'application/x-executable';
      const fileSize = 1024000;
      const chunks = [];

      await expect(
        service.uploadFile(fileKey, fileName, fileType, fileSize, chunks)
      ).rejects.toThrow(UnsupportedFileTypeError);
    });

    it('should reject files larger than max size', async () => {
      const fileKey = 'test-key';
      const fileName = 'large.epub';
      const fileType = 'application/epub+zip';
      const fileSize = 100 * 1024 * 1024; // 100MB
      const chunks = [];

      await expect(
        service.uploadFile(fileKey, fileName, fileType, fileSize, chunks)
      ).rejects.toThrow(FileTooLargeError);
    });

    it('should handle invalid file names', async () => {
      const fileKey = 'test-key';
      const fileName = '';
      const fileType = 'application/epub+zip';
      const fileSize = 1024000;
      const chunks = [];

      await expect(
        service.uploadFile(fileKey, fileName, fileType, fileSize, chunks)
      ).rejects.toThrow('Invalid file name');
    });
  });

  describe('downloadFile', () => {
    it('should download file successfully', async () => {
      const fileId = 'file-123';
      const fileData = Buffer.from('EPUB content');

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            get: vi.fn().mockResolvedValue({
              id: fileId,
              fileData: fileData,
              chunks: null
            }),
          }),
        }),
      });

      const result = await service.downloadFile(fileId);

      expect(result).toEqual(fileData);
    });

    it('should throw error for non-existent file', async () => {
      const fileId = 'non-existent-key';

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            get: vi.fn().mockResolvedValue(null),
          }),
        }),
      });

      await expect(service.downloadFile(fileId)).rejects.toThrow('File not found');
    });

    it('should handle chunked files', async () => {
      const fileId = 'chunked-key';

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            get: vi.fn().mockResolvedValue({
              id: fileId,
              fileData: null,
              chunks: JSON.stringify([{ chunkIndex: 0, chunkSize: 100, chunkHash: 'hash' }]),
              chunkCount: 1,
            }),
          }),
        }),
      });

      await expect(service.downloadFile(fileId)).rejects.toThrow('Chunk reconstruction not implemented');
    });
  });

  describe('getFileMetadata', () => {
    it('should return file metadata', async () => {
      const fileId = 'file-123';

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            get: vi.fn().mockResolvedValue({
              id: fileId,
              fileKey: 'test-key',
              fileName: 'test.epub',
              fileType: 'application/epub+zip',
              fileSize: 1000,
              createdAt: new Date(),
              chunks: null,
              chunkCount: 0
            }),
          }),
        }),
      });

      const result = await service.getFileMetadata(fileId);

      expect(result).toMatchObject({
        id: fileId,
        fileKey: 'test-key',
        fileName: 'test.epub',
        fileType: 'application/epub+zip',
        fileSize: 1000,
        createdAt: expect.any(Date)
      });
    });

    it('should return null for non-existent file', async () => {
      const fileId = 'non-existent-key';

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            get: vi.fn().mockResolvedValue(null),
          }),
        }),
      });

      const result = await service.getFileMetadata(fileId);

      expect(result).toBeNull();
    });
  });

  describe('getFileChunks', () => {
    it('should return file chunks', async () => {
      const fileId = 'file-123';
      const chunks = [
        {
          chunkIndex: 0,
          chunkSize: 1024,
          chunkHash: 'abc123'
        }
      ];

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            get: vi.fn().mockResolvedValue({
              id: fileId,
              chunks: JSON.stringify(chunks),
              chunkCount: 1
            }),
          }),
        }),
      });

      const result = await service.getFileChunks(fileId);

      expect(result).toEqual(chunks);
    });

    it('should return null for non-existent file', async () => {
      const fileId = 'non-existent-key';

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            get: vi.fn().mockResolvedValue(null),
          }),
        }),
      });

      const result = await service.getFileChunks(fileId);

      expect(result).toBeNull();
    });
  });

  describe('getFileContent', () => {
    it('should return file content', async () => {
      const fileId = 'file-123';
      const fileData = Buffer.from('EPUB content');

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            get: vi.fn().mockResolvedValue({
              id: fileId,
              fileData: fileData,
              chunks: null
            }),
          }),
        }),
      });

      const result = await service.getFileContent(fileId);

      expect(result).toEqual(fileData);
    });

    it('should return null for non-existent file', async () => {
      const fileId = 'non-existent-key';

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            get: vi.fn().mockResolvedValue(null),
          }),
        }),
      });

      const result = await service.getFileContent(fileId);

      expect(result).toBeNull();
    });
  });

  describe('getFileById', () => {
    it('should return file by ID', async () => {
      const fileId = 'file-123';

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            get: vi.fn().mockResolvedValue({
              id: fileId,
              fileKey: 'test-key',
              fileName: 'test.epub',
              fileType: 'application/epub+zip',
              fileSize: 1000,
              createdAt: new Date(),
              chunks: null,
              chunkCount: 0
            }),
          }),
        }),
      });

      const result = await service.getFileById(fileId);

      expect(result).toMatchObject({
        id: fileId,
        fileKey: 'test-key',
        fileName: 'test.epub',
        fileType: 'application/epub+zip',
        fileSize: 1000,
        createdAt: expect.any(Date)
      });
    });

    it('should return null for non-existent file', async () => {
      const fileId = 'non-existent-key';

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            get: vi.fn().mockResolvedValue(null),
          }),
        }),
      });

      const result = await service.getFileById(fileId);

      expect(result).toBeNull();
    });
  });

  describe('getFileByKey', () => {
    it('should return file by key', async () => {
      const fileKey = 'test-key';

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            get: vi.fn().mockResolvedValue({
              id: 'file-123',
              fileKey: fileKey,
              fileName: 'test.epub',
              fileType: 'application/epub+zip',
              fileSize: 1000,
              createdAt: new Date(),
              chunks: null,
              chunkCount: 0
            }),
          }),
        }),
      });

      const result = await service.getFileByKey(fileKey);

      expect(result).toMatchObject({
        id: 'file-123',
        fileKey: fileKey,
        fileName: 'test.epub',
        fileType: 'application/epub+zip',
        fileSize: 1000,
        createdAt: expect.any(Date)
      });
    });

    it('should return null for non-existent file', async () => {
      const fileKey = 'non-existent-key';

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            get: vi.fn().mockResolvedValue(null),
          }),
        }),
      });

      const result = await service.getFileByKey(fileKey);

      expect(result).toBeNull();
    });
  });

  describe('deleteFile', () => {
    it('should delete file successfully', async () => {
      const fileId = 'file-123';

      mockDb.delete = vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          run: vi.fn(),
        }),
      });

      await service.deleteFile(fileId);

      expect(mockDb.delete).toHaveBeenCalled();
    });
  });

  describe('updateFileChunk', () => {
    it('should update file chunk successfully', async () => {
      const fileId = 'file-123';
      const chunkIndex = 0;
      const chunkData = Buffer.from('chunk data');

      mockDb.update = vi.fn().mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            run: vi.fn(),
          }),
        }),
      });

      await service.updateFileChunk(fileId, chunkIndex, chunkData);

      expect(mockDb.update).toHaveBeenCalled();
    });
  });

  describe('listFiles', () => {
    it('should list files', async () => {
      const files = [
        {
          id: 'file-1',
          fileKey: 'key1',
          fileName: 'test1.epub',
          fileType: 'application/epub+zip',
          fileSize: 1000,
          createdAt: new Date(),
          chunks: null,
          chunkCount: 0
        },
        {
          id: 'file-2',
          fileKey: 'key2',
          fileName: 'test2.pdf',
          fileType: 'application/pdf',
          fileSize: 2000,
          createdAt: new Date(),
          chunks: null,
          chunkCount: 0
        },
      ];

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockReturnValue({
              limit: vi.fn().mockReturnValue({
                offset: vi.fn().mockReturnValue({
                  all: vi.fn().mockResolvedValue(files),
                }),
              }),
            }),
          }),
        }),
      });

      const result = await service.listFiles(10, 0);

      expect(result).toHaveLength(2);
      expect(result[0]).toMatchObject({
        id: 'file-1',
        fileKey: 'key1',
        fileName: 'test1.epub',
        fileType: 'application/epub+zip',
        fileSize: 1000,
        createdAt: expect.any(Date)
      });
    });

    it('should handle pagination', async () => {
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

      await service.listFiles(5, 10);

      expect(mockDb.select).toHaveBeenCalled();
    });
  });

  describe('searchFiles', () => {
    it('should search files by name', async () => {
      const query = 'test';

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockReturnValue({
              all: vi.fn().mockResolvedValue([]),
            }),
          }),
        }),
      });

      await service.searchFiles(query);

      expect(mockDb.select).toHaveBeenCalled();
    });

    it('should filter by file type', async () => {
      const fileType = 'application/pdf';

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockReturnValue({
              all: vi.fn().mockResolvedValue([]),
            }),
          }),
        }),
      });

      await service.searchFiles(undefined, fileType);

      expect(mockDb.select).toHaveBeenCalled();
    });

    it('should filter by date range', async () => {
      const startDate = new Date('2024-01-01');
      const endDate = new Date('2024-12-31');

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockReturnValue({
              all: vi.fn().mockResolvedValue([]),
            }),
          }),
        }),
      });

      await service.searchFiles(undefined, undefined, startDate, endDate);

      expect(mockDb.select).toHaveBeenCalled();
    });
  });

  describe('getFileSize', () => {
    it('should return file size', async () => {
      const fileId = 'file-123';
      const fileSize = 1000;

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            get: vi.fn().mockResolvedValue({ fileSize }),
          }),
        }),
      });

      const result = await service.getFileSize(fileId);

      expect(result).toBe(fileSize);
    });

    it('should return null for non-existent file', async () => {
      const fileId = 'non-existent-key';

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            get: vi.fn().mockResolvedValue(null),
          }),
        }),
      });

      const result = await service.getFileSize(fileId);

      expect(result).toBeNull();
    });
  });

  describe('getStorageStats', () => {
    it('should return storage statistics', async () => {
      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            get: vi.fn().mockResolvedValue({ count: 5 }),
          }),
        }),
      });

      const stats = await service.getStorageStats();

      expect(stats).toMatchObject({
        totalFiles: 5,
        totalSize: 5,
        usedSpace: 0,
        availableSpace: Infinity,
      });
    });
  });

  describe('file validation', () => {
    it('should validate supported file types', async () => {
      const supportedTypes = [
        'application/epub+zip',
        'application/pdf',
        'text/markdown',
        'text/plain',
      ];

      for (const fileType of supportedTypes) {
        const fileKey = 'test-key';
        const fileName = `test.${fileType.split('/').pop()?.split('+').shift()}`;
        const fileSize = 1024000;
        const chunks = [];

        mockDb.insert = vi.fn().mockReturnValue({
          values: vi.fn().mockReturnValue({
            run: vi.fn(),
          }),
        });

        await expect(
          service.uploadFile(fileKey, fileName, fileType, fileSize, chunks)
        ).resolves.toBeDefined();
      }
    });

    it('should reject unsupported file types', async () => {
      const unsupportedTypes = [
        'application/x-executable',
        'image/jpeg',
        'video/mp4',
        'audio/mpeg',
      ];

      for (const fileType of unsupportedTypes) {
        const fileKey = 'test-key';
        const fileName = `test.${fileType.split('/').pop()}`;
        const fileSize = 1024000;
        const chunks = [];

        await expect(
          service.uploadFile(fileKey, fileName, fileType, fileSize, chunks)
        ).rejects.toThrow(UnsupportedFileTypeError);
      }
    });
  });

  describe('error handling', () => {
    it('should handle database errors gracefully', async () => {
      const fileKey = 'test-key';
      const fileName = 'test.epub';
      const fileType = 'application/epub+zip';
      const fileSize = 1024000;
      const chunks = [];

      mockDb.insert = vi.fn().mockReturnValue({
        values: vi.fn().mockReturnValue({
          run: vi.fn().mockRejectedValue(new Error('Database error')),
        }),
      });

      await expect(
        service.uploadFile(fileKey, fileName, fileType, fileSize, chunks)
      ).rejects.toThrow('Database error');
    });

    it('should handle download errors gracefully', async () => {
      const fileId = 'test-key';

      mockDb.select = vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            get: vi.fn().mockRejectedValue(new Error('Database error')),
          }),
        }),
      });

      await expect(service.downloadFile(fileId)).rejects.toThrow('Database error');
    });
  });

  describe('performance', () => {
    it('should handle multiple concurrent uploads', async () => {
      const files = Array.from({ length: 10 }, (_, i) => ({
        fileKey: `test-key-${i}`,
        fileName: `test${i}.epub`,
        fileType: 'application/epub+zip',
        fileSize: 1024000,
        chunks: []
      }));

      mockDb.insert = vi.fn().mockReturnValue({
        values: vi.fn().mockReturnValue({
          run: vi.fn(),
        }),
      });

      const startTime = Date.now();

      const results = await Promise.all(
        files.map(file => service.uploadFile(file.fileKey, file.fileName, file.fileType, file.fileSize, file.chunks))
      );

      const endTime = Date.now();
      const duration = endTime - startTime;

      expect(results).toHaveLength(10);
      expect(duration).toBeLessThan(2000); // Should complete within 2 seconds
      expect(mockDb.insert).toHaveBeenCalledTimes(10);
    });
  });
});