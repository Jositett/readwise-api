import { vi, afterEach, afterAll } from 'vitest';
import { Hono } from 'hono';
import { vi, afterEach, afterAll } from 'vitest';
import { vi } from 'vitest';

// Mock Cloudflare environment variables
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret-key-for-testing';
process.env.JWT_REFRESH_SECRET = 'test-jwt-refresh-secret-key-for-testing';
process.env.EMAIL_API_KEY = 'test-email-api-key';
process.env.RESEND_API_KEY = 'test-resend-api-key';

console.log('DEBUG: Setting up comprehensive mock database...');

// Mock Cloudflare environment bindings for tests
const mockD1Database = {
  prepare: vi.fn().mockReturnValue({
    bind: vi.fn().mockReturnValue({
      all: vi.fn().mockResolvedValue([]),
      first: vi.fn().mockResolvedValue(null),
      run: vi.fn().mockResolvedValue({}),
    }),
  }),
};

const mockKVNamespace = {
  get: vi.fn().mockResolvedValue(null),
  put: vi.fn().mockResolvedValue(undefined),
  delete: vi.fn().mockResolvedValue(undefined),
  list: vi.fn().mockResolvedValue({ keys: [] }),
};

// Set up global Cloudflare environment bindings
globalThis.DB = mockD1Database;
globalThis.KV = mockKVNamespace;

// Mock Cloudflare environment for tests
const mockEnv = {
  DB: mockD1Database,
  KV: mockKVNamespace,
  JWT_SECRET: 'test-jwt-secret-key-for-testing',
  JWT_REFRESH_SECRET: 'test-jwt-refresh-secret-key-for-testing',
  EMAIL_API_KEY: 'test-email-api-key',
  RESEND_API_KEY: 'test-resend-api-key',
  NODE_ENV: 'test'
};

// Set global environment
globalThis.ENV = mockEnv;

// Import service mock factory
import { ServiceMockFactory, MockStateManager, MockResolutionMonitor } from './mocks/service-mocks';

// Enhanced mock data storage with proper data structures
const mockData = {
  users: [
    {
      id: 'user-123',
      username: 'testuser',
      email: 'test@example.com',
      passwordHash: 'hashed-password',
      role: 'user',
      isActive: true,
      isVerified: true,
      createdAt: new Date('2024-01-01T00:00:00.000Z'),
      updatedAt: new Date('2024-01-01T00:00:00.000Z'),
      lastLoginAt: new Date('2024-01-01T00:00:00.000Z'),
      metadata: { preferences: { theme: 'light' } }
    },
    {
      id: 'admin-123',
      username: 'admin',
      email: 'admin@example.com',
      passwordHash: 'hashed-password',
      role: 'admin',
      isActive: true,
      isVerified: true,
      createdAt: new Date('2024-01-01T00:00:00.000Z'),
      updatedAt: new Date('2024-01-01T00:00:00.000Z'),
      lastLoginAt: new Date('2024-01-01T00:00:00.000Z'),
      metadata: { preferences: { theme: 'dark' } }
    }
  ],
  content: [
    {
      id: 'content-123',
      title: 'Test Content',
      description: 'Test Description',
      author: 'Test Author',
      isPublic: true,
      isPremium: false,
      createdBy: 'user-123',
      createdAt: new Date('2024-01-01T00:00:00.000Z'),
      updatedAt: new Date('2024-01-01T00:00:00.000Z'),
      slug: 'test-content',
      views: 100,
      downloads: 50,
      rating: 4.5,
      tags: ['test', 'content'],
      metadata: { format: 'epub', size: '1MB' },
      status: 'published',
      type: 'book',
      viewCount: 100,
      downloadCount: 50,
      ratingCount: 10
    },
    {
      id: 'content-456',
      title: 'Private Content',
      description: 'Private Description',
      author: 'Private Author',
      isPublic: false,
      isPremium: true,
      createdBy: 'user-123',
      createdAt: new Date('2024-01-01T00:00:00.000Z'),
      updatedAt: new Date('2024-01-01T00:00:00.000Z'),
      slug: 'private-content',
      views: 0,
      downloads: 0,
      rating: 0,
      tags: ['private'],
      metadata: { format: 'pdf', size: '2MB' },
      status: 'draft',
      type: 'book',
      viewCount: 0,
      downloadCount: 0,
      ratingCount: 0
    }
  ],
  progress: [
    {
      id: 'progress-123',
      contentId: 'content-123',
      userId: 'user-123',
      chapterId: 'chapter-123',
      percentage: 50,
      position: 'chapter-1:100',
      timeSpent: 600,
      wordsRead: 500,
      isCompleted: false,
      createdAt: new Date('2024-01-01T00:00:00.000Z'),
      updatedAt: new Date('2024-01-01T00:00:00.000Z'),
      startedAt: new Date('2024-01-01T00:00:00.000Z'),
      completedAt: null
    }
  ],
  highlights: [
    {
      id: 'highlight-123',
      contentId: 'content-123',
      userId: 'user-123',
      chapterId: 'chapter-123',
      text: 'Important text',
      startPosition: 100,
      endPosition: 200,
      color: 'yellow',
      note: 'Important note',
      isPublic: false,
      createdAt: new Date('2024-01-01T00:00:00.000Z'),
      updatedAt: new Date('2024-01-01T00:00:00.000Z'),
      tags: ['important']
    }
  ],
  bookmarks: [
    {
      id: 'bookmark-123',
      contentId: 'content-123',
      userId: 'user-123',
      chapterId: 'chapter-123',
      position: 'chapter-1:100',
      title: 'Important section',
      note: 'Bookmark note',
      color: 'blue',
      createdAt: new Date('2024-01-01T00:00:00.000Z'),
      updatedAt: new Date('2024-01-01T00:00:00.000Z')
    }
  ],
  chapters: [
    {
      id: 'chapter-123',
      contentId: 'content-123',
      title: 'Chapter 1',
      content: 'Chapter content',
      order: 1,
      isFree: true,
      level: 1,
      createdAt: new Date('2024-01-01T00:00:00.000Z'),
      updatedAt: new Date('2024-01-01T00:00:00.000Z'),
      html: '<p>Chapter content</p>',
      htmlPath: '/chapters/chapter-1.html',
      estimatedReadTime: 10
    }
  ],
  contentRatings: [
    {
      id: 'rating-123',
      rating: 5,
      review: 'Great content!',
      contentId: 'content-123',
      userId: 'user-123',
      createdAt: new Date('2024-01-01T00:00:00.000Z'),
      updatedAt: new Date('2024-01-01T00:00:00.000Z'),
      deletedAt: null
    }
  ],
  auditLog: [
    {
      id: 'audit-123',
      action: 'CREATE',
      resourceType: 'content',
      resourceId: 'content-123',
      userId: 'user-123',
      oldValues: null,
      newValues: { title: 'Test Content' },
      ipAddress: '127.0.0.1',
      userAgent: 'Test Agent',
      createdAt: new Date('2024-01-01T00:00:00.000Z'),
      metadata: { source: 'api' }
    }
  ],
  sessions: [
    {
      id: 'session-123',
      userId: 'user-123',
      token: 'test-token',
      expiresAt: new Date('2024-12-31T23:59:59.999Z'),
      createdAt: new Date('2024-01-01T00:00:00.000Z'),
      metadata: { device: 'test' }
    }
  ],
  emailVerifications: [
    {
      id: 'email-123',
      userId: 'user-123',
      email: 'test@example.com',
      token: 'test-token',
      expiresAt: new Date('2024-12-31T23:59:59.999Z'),
      isUsed: false,
      createdAt: new Date('2024-01-01T00:00:00.000Z'),
      usedAt: null
    }
  ],
  fileProcessingJobs: [
    {
      id: 'job-123',
      fileKey: 'test-file-key',
      contentId: 'content-123',
      status: 'COMPLETED',
      error: null,
      metadata: { processedAt: '2024-01-01T00:00:00.000Z' },
      startedAt: new Date('2024-01-01T00:00:00.000Z'),
      completedAt: new Date('2024-01-01T00:00:00.000Z'),
      createdAt: new Date('2024-01-01T00:00:00.000Z'),
      updatedAt: new Date('2024-01-01T00:00:00.000Z')
    }
  ],
  errorLogs: [
    {
      id: 'error-123',
      message: 'Test error',
      level: 'error',
      stack: 'Test stack trace',
      context: { userId: 'user-123' },
      userId: 'user-123',
      url: '/api/test',
      userAgent: 'Test Agent',
      ipAddress: '127.0.0.1',
      environment: 'test',
      tags: ['test'],
      createdAt: new Date('2024-01-01T00:00:00.000Z'),
      metadata: { source: 'test' }
    }
  ],
  jobQueue: [
    {
      id: 'queue-123',
      jobType: 'test_job',
      payload: { data: 'test' },
      status: 'completed',
      priority: 0,
      attempts: 1,
      maxAttempts: 3,
      error: null,
      userId: 'user-123',
      scheduledAt: new Date('2024-01-01T00:00:00.000Z'),
      startedAt: new Date('2024-01-01T00:00:00.000Z'),
      completedAt: new Date('2024-01-01T00:00:00.000Z'),
      createdAt: new Date('2024-01-01T00:00:00.000Z'),
      updatedAt: new Date('2024-01-01T00:00:00.000Z'),
      metadata: { source: 'test' }
    }
  ],
  fileStorage: [
    {
      id: 'file-123',
      fileKey: 'test-file-key',
      fileName: 'test.epub',
      fileType: 'application/epub+zip',
      fileSize: 1024,
      content: 'test content',
      chunks: null,
      chunkCount: 1,
      uploadedBy: 'user-123',
      createdAt: new Date('2024-01-01T00:00:00.000Z'),
      updatedAt: new Date('2024-01-01T00:00:00.000Z'),
      metadata: { source: 'test' }
    }
  ],
  comments: [
    {
      id: 'comment-123',
      content: 'Great content!',
      isPublic: true,
      userId: 'user-123',
      contentId: 'content-123',
      chapterId: 'chapter-123',
      parentId: null,
      likesCount: 0,
      repliesCount: 0,
      createdAt: new Date('2024-01-01T00:00:00.000Z'),
      updatedAt: new Date('2024-01-01T00:00:00.000Z'),
      deletedAt: null,
      metadata: { source: 'test' }
    }
  ],
  contentViews: [
    {
      id: 'view-123',
      contentId: 'content-123',
      userId: 'user-123',
      viewCount: 1,
      lastViewedAt: new Date('2024-01-01T00:00:00.000Z'),
      createdAt: new Date('2024-01-01T00:00:00.000Z'),
      updatedAt: new Date('2024-01-01T00:00:00.000Z'),
      metadata: { source: 'test' }
    }
  ],
};

// Helper function to deep clone objects
function deepClone(obj: any): any {
  return JSON.parse(JSON.stringify(obj));
}

// Helper function to evaluate WHERE conditions
function evaluateCondition(item: any, condition: any): boolean {
  if (typeof condition === 'object' && condition !== null) {
    if (condition.and && Array.isArray(condition.and)) {
      return condition.and.every(cond => evaluateCondition(item, cond));
    }
    if (condition.or && Array.isArray(condition.or)) {
      return condition.or.some(cond => evaluateCondition(item, cond));
    }
    if (condition.eq !== undefined) {
      const field = Object.keys(condition)[0];
      const itemValue = item[field];
      const conditionValue = condition.eq;
      
      // Handle date comparisons - convert both to Date objects for comparison
      if (itemValue instanceof Date && typeof conditionValue === 'string') {
        return itemValue.getTime() === new Date(conditionValue).getTime();
      }
      if (typeof itemValue === 'string' && conditionValue instanceof Date) {
        return new Date(itemValue).getTime() === conditionValue.getTime();
      }
      
      return itemValue === conditionValue;
    }
    if (condition.gt !== undefined) {
      return item[Object.keys(condition)[0]] > condition.gt;
    }
    if (condition.gte !== undefined) {
      return item[Object.keys(condition)[0]] >= condition.gte;
    }
    if (condition.lt !== undefined) {
      return item[Object.keys(condition)[0]] < condition.lt;
    }
    if (condition.lte !== undefined) {
      return item[Object.keys(condition)[0]] <= condition.lte;
    }
    if (condition.like !== undefined) {
      const field = Object.keys(condition)[0];
      return String(item[field]).toLowerCase().includes(String(condition.like).toLowerCase());
    }
    // Handle direct field comparisons
    return Object.entries(condition).every(([key, value]) => {
      if (typeof value === 'object' && value !== null && value.eq !== undefined) {
        return item[key] === value.eq;
      }
      return item[key] === value;
    });
  }
  return false;
}

// Helper function to apply ORDER BY
function applyOrderBy(data: any[], orderBy: any): any[] {
  if (!orderBy) return data;
  
  const orderField = typeof orderBy === 'object' ? Object.keys(orderBy)[0] : orderBy;
  const orderDirection = typeof orderBy === 'object' ? orderBy[orderField] : 'asc';
  
  return [...data].sort((a, b) => {
    const aVal = a[orderField];
    const bVal = b[orderField];
    
    if (aVal < bVal) return orderDirection === 'asc' ? -1 : 1;
    if (aVal > bVal) return orderDirection === 'asc' ? 1 : -1;
    return 0;
  });
}

// Enhanced Drizzle ORM Query Builder
class MockQueryBuilder {
  private tableName: string;
  private whereConditions: any[] = [];
  private orderByClause: any = null;
  private limitClause: number | null = null;
  private offsetClause: number | null = null;
  private selectFields: string[] | null = null;

  constructor(tableName: string) {
    this.tableName = tableName;
  }

  select(fields?: string | string[]): MockQueryBuilder {
    if (fields) {
      this.selectFields = Array.isArray(fields) ? fields : [fields];
    }
    return this;
  }

  from(tableName: string): MockQueryBuilder {
    this.tableName = tableName;
    return this;
  }

  where(condition: any): MockQueryBuilder {
    this.whereConditions.push(condition);
    return this;
  }

  orderBy(order: any): MockQueryBuilder {
    this.orderByClause = order;
    return this;
  }

  limit(count: number): MockQueryBuilder {
    this.limitClause = count;
    return this;
  }

  offset(count: number): Promise<any[]> {
    this.offsetClause = count;
    return this.all();
  }

  groupBy(fields: string | string[]): MockQueryBuilder {
    // Group by is not implemented for simplicity
    return this;
  }

  all(): Promise<any[]> {
    let data = deepClone(mockData[this.tableName] || []);
    
    // Apply WHERE conditions
    if (this.whereConditions.length > 0) {
      data = data.filter(item =>
        this.whereConditions.every(condition => evaluateCondition(item, condition))
      );
    }
    
    // Apply ORDER BY
    if (this.orderByClause) {
      data = applyOrderBy(data, this.orderByClause);
    }
    
    // Apply OFFSET
    if (this.offsetClause) {
      data = data.slice(this.offsetClause);
    }
    
    // Apply LIMIT
    if (this.limitClause) {
      data = data.slice(0, this.limitClause);
    }
    
    // Apply SELECT fields
    if (this.selectFields) {
      data = data.map(item => {
        const result: any = {};
        this.selectFields!.forEach(field => {
          if (item[field] !== undefined) {
            result[field] = item[field];
          }
        });
        return result;
      });
    }
    
    return Promise.resolve(data);
  }

  get(): Promise<any> {
    return this.all().then(results => results[0] || null);
  }

  run(): Promise<{ changes: number }> {
    return Promise.resolve({ changes: 1 });
  }

  returning(fields: string | string[] = ['id']): Promise<any[]> {
    return this.all();
  }

  // Add Promise compatibility methods to make the query builder chainable
  then(onFulfilled: any, onRejected: any): Promise<any> {
    return this.all().then(onFulfilled, onRejected);
  }

  catch(onRejected: any): Promise<any> {
    return this.all().catch(onRejected);
  }

  // Add missing methods for insert, update, delete operations
  insert(): MockQueryBuilder {
    return new MockQueryBuilder(this.tableName);
  }

  update(): MockQueryBuilder {
    return new MockQueryBuilder(this.tableName);
  }

  delete(): MockQueryBuilder {
    return new MockQueryBuilder(this.tableName);
  }
}

// Enhanced table-specific query builder
class MockTableQueryBuilder {
  private tableName: string;

  constructor(tableName: string) {
    this.tableName = tableName;
  }

  findMany(options: any = {}): Promise<any[]> {
    let data = deepClone(mockData[this.tableName] || []);
    
    // Apply WHERE conditions
    if (options.where) {
      data = data.filter(item => evaluateCondition(item, options.where));
    }
    
    // Apply ORDER BY
    if (options.orderBy) {
      data = applyOrderBy(data, options.orderBy);
    }
    
    // Apply LIMIT
    if (options.limit) {
      data = data.slice(0, options.limit);
    }
    
    // Apply OFFSET
    if (options.offset) {
      data = data.slice(options.offset);
    }
    
    return Promise.resolve(data);
  }

  findFirst(options: any = {}): Promise<any> {
    return this.findMany(options).then(results => results[0] || null);
  }

  findUnique(options: any = {}): Promise<any> {
    if (options.where?.id) {
      const data = mockData[this.tableName] || [];
      return Promise.resolve(data.find(item => item.id === options.where.id) || null);
    }
    return this.findFirst(options);
  }

  where(condition: any): MockQueryBuilder {
    return new MockQueryBuilder(this.tableName).where(condition);
  }

  insert(): MockQueryBuilder {
    return new MockQueryBuilder(this.tableName);
  }

  update(): MockQueryBuilder {
    return new MockQueryBuilder(this.tableName);
  }

  delete(): MockQueryBuilder {
    return new MockQueryBuilder(this.tableName);
  }
}

// Create a proper Drizzle ORM mock with enhanced functionality
function createMockDrizzleQuery() {
  return new MockQueryBuilder('');
}

// Enhanced mock query builder that supports actual Drizzle patterns
function createEnhancedMockQuery(tableName: string) {
  return new MockTableQueryBuilder(tableName);
}

// Enhanced mock database instance with comprehensive Drizzle ORM support
const mockDb = {
  // Query builder methods that properly implement Drizzle patterns
  select: vi.fn().mockImplementation((fields?: string | string[]) => {
    const queryBuilder = new MockQueryBuilder('');
    return fields ? queryBuilder.select(fields) : queryBuilder;
  }),
  
  insert: vi.fn().mockImplementation((table) => {
    const queryBuilder = new MockQueryBuilder('');
    return queryBuilder.insert();
  }),
  
  update: vi.fn().mockImplementation((table) => {
    const queryBuilder = new MockQueryBuilder('');
    return queryBuilder.update();
  }),
  
  delete: vi.fn().mockImplementation((table) => {
    const queryBuilder = new MockQueryBuilder('');
    return queryBuilder.delete();
  }),
  
  count: vi.fn().mockImplementation(() => {
    const queryBuilder = new MockQueryBuilder('');
    return queryBuilder.select(['count(*)']);
  }),
  
  transaction: vi.fn().mockImplementation(async (callback) => {
    return await callback(mockDb);
  }),
  
  // Enhanced query property with table-specific methods that support actual Drizzle patterns
  query: {
    users: createEnhancedMockQuery('users'),
    content: createEnhancedMockQuery('content'),
    progress: createEnhancedMockQuery('progress'),
    highlights: createEnhancedMockQuery('highlights'),
    bookmarks: createEnhancedMockQuery('bookmarks'),
    chapters: createEnhancedMockQuery('chapters'),
    contentRatings: createEnhancedMockQuery('contentRatings'),
    auditLog: createEnhancedMockQuery('auditLog'),
    sessions: createEnhancedMockQuery('sessions'),
    emailVerifications: createEnhancedMockQuery('emailVerifications'),
    fileProcessingJobs: createEnhancedMockQuery('fileProcessingJobs'),
    errorLogs: createEnhancedMockQuery('errorLogs'),
    jobQueue: createEnhancedMockQuery('jobQueue'),
    fileStorage: createEnhancedMockQuery('fileStorage'),
    comments: createEnhancedMockQuery('comments'),
    contentViews: createEnhancedMockQuery('contentViews'),
  },
  
  // Add Drizzle functions
  eq: (field: string, value: any) => ({ [field]: { eq: value } }),
  and: (...conditions: any[]) => ({ and: conditions }),
  or: (...conditions: any[]) => ({ or: conditions }),
  sql: (query: string) => ({ sql: query }),
  desc: (field: string) => ({ [field]: 'desc' }),
  asc: (field: string) => ({ [field]: 'asc' }),
  gte: (field: string, value: any) => ({ [field]: { gte: value } }),
  lte: (field: string, value: any) => ({ [field]: { lte: value } }),
  gt: (field: string, value: any) => ({ [field]: { gt: value } }),
  lt: (field: string, value: any) => ({ [field]: { lt: value } }),
  like: (field: string, value: string) => ({ [field]: { like: value } }),
  
  // Add schema reference for tests that need it
  schema: {},
  
  // Add proper Drizzle ORM methods for compatibility
  get: vi.fn().mockImplementation(() => Promise.resolve(null)),
  all: vi.fn().mockImplementation(() => Promise.resolve([])),
  run: vi.fn().mockImplementation(() => Promise.resolve({ changes: 0, lastInsertRowid: 1 })),
  first: vi.fn().mockImplementation(() => Promise.resolve(null)),
  orderBy: vi.fn().mockImplementation(() => mockDb),
  limit: vi.fn().mockImplementation(() => mockDb),
  offset: vi.fn().mockImplementation(() => mockDb),
  where: vi.fn().mockImplementation(() => mockDb),
};

// Setup console for testing
const originalConsole = console;

// Global test utilities
export const createMockUser = (overrides = {}) => ({
  id: 'user-123',
  username: 'testuser',
  email: 'test@example.com',
  passwordHash: 'hashed-password',
  role: 'user',
  isActive: true,
  isVerified: true,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides
});

export const createMockContent = (overrides = {}) => ({
  id: 'content-123',
  title: 'Test Content',
  description: 'Test Description',
  author: 'Test Author',
  isPublic: true,
  isPremium: false,
  createdBy: 'user-123',
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides
});

export const createMockProgress = (overrides = {}) => ({
  id: 'progress-123',
  contentId: 'content-123',
  userId: 'user-123',
  chapterId: 'chapter-123',
  percentage: 50,
  position: 'chapter-1:100',
  timeSpent: 600,
  wordsRead: 500,
  isCompleted: false,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides
});

export const createMockHighlight = (overrides = {}) => ({
  id: 'highlight-123',
  contentId: 'content-123',
  userId: 'user-123',
  chapterId: 'chapter-123',
  text: 'Important text',
  startPosition: 100,
  endPosition: 200,
  color: 'yellow',
  note: 'Important note',
  isPublic: false,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides
});

export const createMockBookmark = (overrides = {}) => ({
  id: 'bookmark-123',
  contentId: 'content-123',
  userId: 'user-123',
  chapterId: 'chapter-123',
  position: 'chapter-1:100',
  title: 'Important section',
  note: 'Bookmark note',
  color: 'blue',
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides
});

export const createMockChapter = (overrides = {}) => ({
  id: 'chapter-123',
  contentId: 'content-123',
  title: 'Chapter 1',
  content: 'Chapter content',
  order: 1,
  isFree: true,
  level: 1,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides
});

export const createMockFile = (overrides = {}) => ({
  key: 'file-123',
  fileName: 'test.epub',
  fileType: 'application/epub+zip',
  fileSize: 1024,
  uploadedBy: 'user-123',
  createdAt: new Date(),
  chunkCount: 1,
  ...overrides
});

// Mock file upload helpers
export function createMockFileObject(name: string, type: string, size: number): File {
  const blob = new Blob([Array.from({ length: size }, () => 'x').join('')], { type });
  return new File([blob], name, { type });
}

// Enhanced error creators for testing
export const createValidationError = (errors: string[]) => {
  const error = new Error('Validation error');
  error.name = 'ValidationError';
  error.errors = errors;
  return error;
};

export const createNotFoundError = (message: string) => {
  const error = new Error(message);
  error.name = 'NotFoundError';
  return error;
};

export const createForbiddenError = (message: string) => {
  const error = new Error(message);
  error.name = 'ForbiddenError';
  return error;
};

export const createConflictError = (message: string) => {
  const error = new Error(message);
  error.name = 'ConflictError';
  return error;
};

// Test helpers for common scenarios
export const setupAuthContext = (app: any, userId: string = 'user-123') => {
  app.use('*', async (c: any, next: any) => {
    c.set('db', mockDb);
    await next();
  });
};

export const createMockRequest = (method: string, path: string, body?: any, headers?: any) => {
  const request = new Request(`http://localhost${path}`, {
    method,
    headers: new Headers(headers || {}),
  });
  
  if (body) {
    (request as any).json = () => Promise.resolve(body);
  }
  
  return request;
};

// Mock API responses
export const mockApiResponse = {
  success: true,
  message: 'Operation successful',
  data: {}
};

export const mockErrorApiResponse = {
  success: false,
  message: 'An error occurred',
  errors: []
};

// Test configuration
export const TEST_CONFIG = {
  timeout: 10000,
  retries: 3,
  parallel: true
};

// Enhanced test setup with service injection
let globalServiceMocks = {
  authService: ServiceMockFactory.createAuthService(),
  contentService: ServiceMockFactory.createContentService(),
  fileService: ServiceMockFactory.createFileService(),
  searchService: ServiceMockFactory.createSearchService(),
  emailService: ServiceMockFactory.createEmailService(),
};

export const mockStateManager = new MockStateManager();
export const mockResolutionMonitor = new MockResolutionMonitor();

export function resetServiceMocks() {
  ServiceMockFactory.resetAllMocks(
    globalServiceMocks.authService,
    globalServiceMocks.contentService,
    globalServiceMocks.fileService,
    globalServiceMocks.searchService,
    globalServiceMocks.emailService
  );
  mockStateManager.clear();
  mockResolutionMonitor.clear();
}

export function setServiceMock(type: string, mock: any) {
  globalServiceMocks[type] = mock;
}

export function getServiceMock(type: string) {
  return globalServiceMocks[type];
}

// Enhanced test setup function
export function createTestApp() {
  const app = new Hono();
  
  // Setup middleware with debugging
  app.use('*', async (c, next) => {
    console.log('DEBUG: Setting up mock database in context');
    c.set('db', mockDb);
    
    // Verify database is set
    const db = c.get('db');
    if (!db) {
      console.error('DEBUG: Failed to set database context');
      throw new Error('Database context not set');
    }
    
    await next();
  });

  // Authentication middleware (optional for tests)
  app.use('*', async (c, next) => {
    const userId = c.req.header('X-User-Id');
    if (userId) {
      console.log(`DEBUG: Auth - Setting user context: ${userId}`);
      c.set('user', {
        id: userId,
        email: 'test@example.com',
        role: 'user',
        isActive: true,
        isVerified: true,
        lastActivity: new Date()
      });
    }
    await next();
  });

  return app;
}

// Enhanced app setup with service injection
export function createTestAppWithServices() {
  const app = createTestApp();
  
  // Inject service mocks into context
  app.use('*', async (c, next) => {
    c.set('authService', globalServiceMocks.authService);
    c.set('contentService', globalServiceMocks.contentService);
    c.set('fileService', globalServiceMocks.fileService);
    c.set('searchService', globalServiceMocks.searchService);
    c.set('emailService', globalServiceMocks.emailService);
    
    // Log service injection
    console.log('DEBUG: Service mocks injected into context');
    
    await next();
  });
  
  return app;
}

// Route mounting helper
export function mountRoutes(app: Hono) {
  const { authRoutes } = require('../src/routes/auth');
  const { contentRoutes } = require('../src/routes/content');
  
  app.route('/api/v1/auth', authRoutes);
  app.route('/api/v1/content', contentRoutes);
  
  return app;
}

// Cleanup after each test
afterEach(() => {
  vi.clearAllMocks();
  vi.resetAllMocks();
  resetServiceMocks();
});

// Cleanup after all tests
afterAll(() => {
  vi.restoreAllMocks();
});

// Export mock database for tests
export { mockDb };