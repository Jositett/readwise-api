import { Hono } from 'hono';
import { setupDatabase } from '../src/db';
import { authRoutes } from '../src/routes/auth';
import { userRoutes } from '../src/routes/users';
import { contentRoutes } from '../src/routes/content';
import { chapterRoutes } from '../src/routes/chapters';
import { highlightRoutes } from '../src/routes/highlights';
import { progressRoutes } from '../src/routes/progress';
import { bookmarkRoutes } from '../src/routes/bookmarks';
import { uploadRoutes } from '../src/routes/upload';
import { adminRoutes } from '../src/routes/admin';
import { mockDb } from './setup';

/**
 * Creates a test app with proper database context and all routes
 */
export function createTestApp() {
  const app = new Hono();
  
  // Setup database middleware
  setupDatabase(app);
  
  // Add all routes
  app.route('/api/auth', authRoutes);
  app.route('/api/users', userRoutes);
  app.route('/api/content', contentRoutes);
  app.route('/api/chapters', chapterRoutes);
  app.route('/api/highlights', highlightRoutes);
  app.route('/api/progress', progressRoutes);
  app.route('/api/bookmarks', bookmarkRoutes);
  app.route('/api/upload', uploadRoutes);
  app.route('/api/admin', adminRoutes);
  
  return app;
}

/**
 * Creates a test app with mocked database context
 */
export function createMockTestApp() {
  const app = new Hono();
  
  // Setup database middleware with mocked database
  app.use('*', async (c: any, next: any) => {
    c.set('db', mockDb);
    await next();
  });
  
  // Add all routes with v1 prefix to match main app
  app.route('/api/v1/auth', authRoutes);
  app.route('/api/v1/users', userRoutes);
  app.route('/api/v1/content', contentRoutes);
  app.route('/api/v1/chapters', chapterRoutes);
  app.route('/api/v1/highlights', highlightRoutes);
  app.route('/api/v1/progress', progressRoutes);
  app.route('/api/v1/bookmarks', bookmarkRoutes);
  app.route('/api/v1/upload', uploadRoutes);
  app.route('/api/v1/admin', adminRoutes);
  
  return app;
}

/**
 * Creates a mock request with proper headers
 */
export function createMockRequest(
  method: string, 
  path: string, 
  body?: any, 
  headers: Record<string, string> = {}
) {
  const request = new Request(`http://localhost${path}`, {
    method,
    headers: new Headers(headers),
  });
  
  if (body) {
    (request as any).json = () => Promise.resolve(body);
  }
  
  return request;
}

/**
 * Common test data
 */
export const testUsers = {
  regularUser: {
    id: 'user-123',
    username: 'testuser',
    email: 'test@example.com',
    passwordHash: 'hashed-password',
    role: 'user',
    isActive: true,
    isVerified: true,
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
  },
  adminUser: {
    id: 'admin-123',
    username: 'admin',
    email: 'admin@example.com',
    passwordHash: 'hashed-password',
    role: 'admin',
    isActive: true,
    isVerified: true,
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
  }
};

export const testContent = {
  id: 'content-123',
  title: 'Test Content',
  description: 'Test Description',
  author: 'Test Author',
  isPublic: true,
  isPremium: false,
  createdBy: 'user-123',
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
  slug: 'test-content',
  views: 100,
  downloads: 50,
  rating: 4.5,
  tags: ['test', 'content'],
  metadata: { format: 'epub', size: '1MB' }
};

export const testProgress = {
  id: 'progress-123',
  contentId: 'content-123',
  userId: 'user-123',
  chapterId: 'chapter-123',
  percentage: 50,
  position: 'chapter-1:100',
  timeSpent: 600,
  wordsRead: 500,
  isCompleted: false,
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01')
};

export const testHighlight = {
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
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01')
};

export const testBookmark = {
  id: 'bookmark-123',
  contentId: 'content-123',
  userId: 'user-123',
  chapterId: 'chapter-123',
  position: 'chapter-1:100',
  title: 'Important section',
  note: 'Bookmark note',
  color: 'blue',
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01')
};

export const testChapter = {
  id: 'chapter-123',
  contentId: 'content-123',
  title: 'Chapter 1',
  content: 'Chapter content',
  order: 1,
  isFree: true,
  level: 1,
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01')
};

/**
 * Common test assertions
 */
export const expectSuccessResponse = (response: Response) => {
  expect(response.status).toBe(200);
  expect(response.headers.get('content-type')).toContain('application/json');
};

export const expectErrorResponse = (response: Response, expectedStatus: number) => {
  expect(response.status).toBe(expectedStatus);
  expect(response.headers.get('content-type')).toContain('application/json');
};

export const expectValidationErrors = (response: Response) => {
  expect(response.status).toBe(400);
  expect(response.headers.get('content-type')).toContain('application/json');
};

export const expectAuthErrors = (response: Response) => {
  expect(response.status).toBe(401);
  expect(response.headers.get('content-type')).toContain('application/json');
};

export const expectNotFoundErrors = (response: Response) => {
  expect(response.status).toBe(404);
  expect(response.headers.get('content-type')).toContain('application/json');
};