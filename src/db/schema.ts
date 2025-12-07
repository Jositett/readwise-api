// src/db/schema.ts
import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core';
import { relations, type InferSelectModel, type InferInsertModel } from 'drizzle-orm';

/**
 * Users table - User accounts and preferences
 * @usedIn - users.ts, auth.ts
 * @relations - Has many: highlights, progress, bookmarks, ratings
 * @indexes - username, email
 */
export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  username: text('username').notNull(),
  email: text('email').notNull(),
  passwordHash: text('password_hash').notNull(),
  displayName: text('display_name'),
  avatar: text('avatar'),
  role: text('role', { enum: ['user', 'admin'] }).notNull().default('user'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  isVerified: integer('is_verified', { mode: 'boolean' }).notNull().default(false),
  tier: text('tier', { enum: ['free', 'premium', 'enterprise'] }).notNull().default('free'),
  preferences: text('preferences', { mode: 'json' }), // User preferences JSON
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()).$onUpdate(() => new Date()),
  lastLoginAt: integer('last_login_at', { mode: 'timestamp' }),
  deletedAt: integer('deleted_at', { mode: 'timestamp' }),
  metadata: text('metadata', { mode: 'json' }),
});

/**
 * Content table - Main table for books, articles, and documents
 * @usedIn - content.ts, chapters.ts, highlights.ts, progress.ts, bookmarks.ts, ratings.ts
 * @relations - Has many: chapters, highlights, progress, bookmarks, ratings
 * @indexes - title, author, genre, language, isPublic, isPremium, createdBy
 */
export const content = sqliteTable('content', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  description: text('description'),
  author: text('author'),
  language: text('language'),
  genre: text('genre'),
  tags: text('tags', { mode: 'json' }).$type<string[]>(),
  isPublic: integer('is_public', { mode: 'boolean' }).notNull().default(false),
  isPremium: integer('is_premium', { mode: 'boolean' }).notNull().default(false),
  price: integer('price'), // Zod: min 0, max 1000
  coverImage: text('cover_image'),
  fileUrl: text('file_url'),
  fileType: text('file_type'),
  fileSize: integer('file_size'),
  pageCount: integer('page_count'),
  wordCount: integer('word_count'),
  rating: real('rating'), // Average rating from ratings table
  ratingsCount: integer('ratings_count'),
  downloadsCount: integer('downloads_count'),
  viewsCount: integer('views_count'),
  createdBy: text('created_by').notNull().references(() => users.id),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()).$onUpdate(() => new Date()),
  publishedAt: integer('published_at', { mode: 'timestamp' }),
  deletedAt: integer('deleted_at', { mode: 'timestamp' }),
  metadata: text('metadata', { mode: 'json' }), // Additional metadata storage
  searchContent: text('search_content'), // Full-text search content
  content: text('content'), // Full content for search/indexing
  
  // Missing columns from analysis
  slug: text('slug'), // URL-friendly identifier
  status: text('status', { enum: ['draft', 'published', 'archived', 'deleted'] }).notNull().default('draft'),
  type: text('type', { enum: ['book', 'article', 'document'] }).notNull().default('book'),
  estimatedReadTime: integer('estimated_read_time'), // Estimated reading time in minutes
  allowDownload: integer('allow_download', { mode: 'boolean' }).notNull().default(true),
  tierRequired: text('tier_required', { enum: ['free', 'premium', 'enterprise'] }).notNull().default('free'),
  viewCount: integer('view_count').notNull().default(0),
  downloadCount: integer('download_count').notNull().default(0),
  ratingCount: integer('rating_count').notNull().default(0),
});

/**
 * Chapters table - Individual chapters within content
 * @usedIn - chapters.ts, highlights.ts, progress.ts, bookmarks.ts
 * @relations - Belongs to: content; Has many: highlights, progress, bookmarks
 * @indexes - contentId, order
 */
export const chapters = sqliteTable('chapters', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  content: text('content'),
  order: integer('order').notNull(),
  isFree: integer('is_free', { mode: 'boolean' }).notNull().default(false),
  startPosition: integer('start_position'),
  endPosition: integer('end_position'),
  wordCount: integer('word_count'),
  contentId: text('content_id').notNull().references(() => content.id),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()).$onUpdate(() => new Date()),
  deletedAt: integer('deleted_at', { mode: 'timestamp' }),
  metadata: text('metadata', { mode: 'json' }),
  html: text('html'), // HTML content for rendering
  htmlPath: text('html_path'), // Path to HTML file
  
  // Missing columns from analysis
  level: integer('level').notNull().default(1), // Chapter level/depth
  estimatedReadTime: integer('estimated_read_time'), // Estimated reading time in minutes
});

/**
 * Highlights table - User highlights within content
 * @usedIn - highlights.ts
 * @relations - Belongs to: content, chapter
 * @indexes - userId, contentId, chapterId
 */
export const highlights = sqliteTable('highlights', {
  id: text('id').primaryKey(),
  text: text('text').notNull(),
  color: text('color', { enum: ['yellow', 'green', 'blue', 'pink', 'orange'] }).notNull(),
  startPosition: integer('start_position').notNull(),
  endPosition: integer('end_position').notNull(),
  context: text('context'),
  note: text('note'),
  userId: text('user_id').notNull().references(() => users.id),
  contentId: text('content_id').notNull().references(() => content.id),
  chapterId: text('chapter_id').references(() => chapters.id),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()).$onUpdate(() => new Date()),
  deletedAt: integer('deleted_at', { mode: 'timestamp' }),
  metadata: text('metadata', { mode: 'json' }),
  
  // Missing columns from analysis
  isPublic: integer('is_public', { mode: 'boolean' }).notNull().default(false), // Whether highlight is public
  tags: text('tags', { mode: 'json' }).$type<string[]>(), // Tags for the highlight
});

/**
 * Progress table - User reading progress tracking
 * @usedIn - progress.ts
 * @relations - Belongs to: content, chapter
 * @indexes - userId, contentId, chapterId
 */
export const progress = sqliteTable('progress', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id),
  contentId: text('content_id').notNull().references(() => content.id),
  chapterId: text('chapter_id').references(() => chapters.id),
  page: integer('page'),
  position: integer('position'),
  percentage: integer('percentage').notNull().default(0),
  isCompleted: integer('is_completed', { mode: 'boolean' }).notNull().default(false),
  lastReadAt: integer('last_read_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()).$onUpdate(() => new Date()),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()).$onUpdate(() => new Date()),
  metadata: text('metadata', { mode: 'json' }),
  
  // Missing columns from analysis
  timeSpent: integer('time_spent').notNull().default(0), // Time spent reading in seconds
  wordsRead: integer('words_read').notNull().default(0), // Number of words read
  completed: integer('completed', { mode: 'boolean' }).notNull().default(false), // Whether content is completed
  startedAt: integer('started_at', { mode: 'timestamp' }), // When reading started
  completedAt: integer('completed_at', { mode: 'timestamp' }), // When reading was completed
});

/**
 * Bookmarks table - User bookmarks within content
 * @usedIn - bookmarks.ts
 * @relations - Belongs to: content, chapter
 * @indexes - userId, contentId, chapterId
 */
export const bookmarks = sqliteTable('bookmarks', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  note: text('note'),
  page: integer('page'),
  position: integer('position').notNull(),
  userId: text('user_id').notNull().references(() => users.id),
  contentId: text('content_id').notNull().references(() => content.id),
  chapterId: text('chapter_id').references(() => chapters.id),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()).$onUpdate(() => new Date()),
  deletedAt: integer('deleted_at', { mode: 'timestamp' }),
  metadata: text('metadata', { mode: 'json' }),
  
  // Missing columns from analysis
  color: text('color', { enum: ['yellow', 'green', 'blue', 'pink', 'orange'] }).notNull().default('yellow'), // Bookmark color
});

/**
 * Content ratings table - User ratings and reviews for content
 * @usedIn - ratings.ts
 * @relations - Belongs to: content
 * @indexes - contentId, userId
 */
export const contentRatings = sqliteTable('content_ratings', {
  id: text('id').primaryKey(),
  rating: integer('rating').notNull(),
  review: text('review'),
  contentId: text('content_id').notNull().references(() => content.id),
  userId: text('user_id').notNull().references(() => users.id),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()).$onUpdate(() => new Date()),
  deletedAt: integer('deleted_at', { mode: 'timestamp' }),
  metadata: text('metadata', { mode: 'json' }),
});

/**
 * Content views table - Tracks content views for analytics
 * @usedIn - analytics, content.ts
 * @relations - Belongs to: content, user
 * @indexes - contentId, userId, createdAt
 */
export const contentViews = sqliteTable('content_views', {
  id: text('id').primaryKey(),
  contentId: text('content_id').notNull().references(() => content.id),
  userId: text('user_id').references(() => users.id),
  viewCount: integer('view_count').notNull().default(1),
  lastViewedAt: integer('last_viewed_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()).$onUpdate(() => new Date()),
  metadata: text('metadata', { mode: 'json' }),
});

/**
 * Comments table - User comments on content
 * @usedIn - comments.ts
 * @relations - Belongs to: content, user, parent comment
 * @indexes - contentId, userId, parentId
 */
// Missing tables that need to be added

/**
 * File processing jobs table - Tracks file processing operations
 * @usedIn - file-processor.ts
 * @relations - Belongs to: content
 * @indexes - status, createdAt
 */
export const fileProcessingJobs = sqliteTable('file_processing_jobs', {
  id: text('id').primaryKey(),
  fileKey: text('file_key').notNull(),
  contentId: text('content_id').references(() => content.id),
  status: text('status', { enum: ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'] }).notNull().default('PENDING'),
  error: text('error'),
  metadata: text('metadata', { mode: 'json' }),
  startedAt: integer('started_at', { mode: 'timestamp' }),
  completedAt: integer('completed_at', { mode: 'timestamp' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()).$onUpdate(() => new Date()),
});

/**
 * Sessions table - User sessions for authentication
 * @usedIn - auth-service.ts
 * @relations - Belongs to: user
 * @indexes - userId, token, expiresAt
 */
export const sessions = sqliteTable('sessions', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id),
  token: text('token').notNull(),
  expiresAt: integer('expires_at', { mode: 'timestamp' }).notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
  metadata: text('metadata', { mode: 'json' }),
});

/**
 * Email verifications table - Email verification tokens
 * @usedIn - auth-service.ts
 * @relations - Belongs to: user
 * @indexes - userId, token, email
 */
export const emailVerifications = sqliteTable('email_verifications', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id),
  email: text('email').notNull(),
  token: text('token').notNull(),
  expiresAt: integer('expires_at', { mode: 'timestamp' }).notNull(),
  isUsed: integer('is_used', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
  usedAt: integer('used_at', { mode: 'timestamp' }),
});

// Self-referencing foreign key - define after all tables to avoid circular dependency issues
export const comments = sqliteTable('comments', {
  id: text('id').primaryKey(),
  content: text('content').notNull(),
  isPublic: integer('is_public', { mode: 'boolean' }).notNull().default(true),
  userId: text('user_id').notNull().references(() => users.id),
  contentId: text('content_id').notNull().references(() => content.id),
  chapterId: text('chapter_id').references(() => chapters.id),
  parentId: text('parent_id'),
  likesCount: integer('likes_count').notNull().default(0),
  repliesCount: integer('replies_count').notNull().default(0),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()).$onUpdate(() => new Date()),
  deletedAt: integer('deleted_at', { mode: 'timestamp' }),
  metadata: text('metadata', { mode: 'json' }),
});

/**
 * Audit log table - Tracks system changes for compliance
 * @usedIn - audit.ts
 * @relations - Belongs to: user
 * @indexes - userId, action, createdAt
 */
export const auditLog = sqliteTable('audit_log', {
  id: text('id').primaryKey(),
  action: text('action').notNull(), // e.g., 'CREATE', 'UPDATE', 'DELETE'
  resourceType: text('resource_type').notNull(), // e.g., 'content', 'user', 'chapter'
  resourceId: text('resource_id').notNull(),
  userId: text('user_id').references(() => users.id),
  oldValues: text('old_values', { mode: 'json' }), // Previous state
  newValues: text('new_values', { mode: 'json' }), // New state
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
  metadata: text('metadata', { mode: 'json' }),
});

// Error tracking table - D1-based error tracking to replace Sentry
export const errorLogs = sqliteTable('error_logs', {
  id: text('id').primaryKey(),
  message: text('message').notNull(),
  level: text('level', { enum: ['error', 'warning', 'info'] }).notNull().default('error'),
  stack: text('stack'),
  context: text('context', { mode: 'json' }), // Additional context JSON
  userId: text('user_id').references(() => users.id),
  url: text('url'),
  userAgent: text('user_agent'),
  ipAddress: text('ip_address'),
  environment: text('environment').notNull().default('development'),
  tags: text('tags', { mode: 'json' }).$type<string[]>(), // Tags for categorization
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
  metadata: text('metadata', { mode: 'json' }), // Additional metadata
});

// Job queue table - D1-based job queue to replace Queues
export const jobQueue = sqliteTable('job_queue', {
  id: text('id').primaryKey(),
  jobType: text('job_type').notNull(), // e.g., 'file_processing', 'email_sending'
  payload: text('payload', { mode: 'json' }).notNull(), // Job data
  status: text('status', { enum: ['pending', 'processing', 'completed', 'failed'] }).notNull().default('pending'),
  priority: integer('priority').notNull().default(0),
  attempts: integer('attempts').notNull().default(0),
  maxAttempts: integer('max_attempts').notNull().default(3),
  error: text('error'),
  userId: text('user_id').references(() => users.id), // User who created this job
  scheduledAt: integer('scheduled_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
  startedAt: integer('started_at', { mode: 'timestamp' }),
  completedAt: integer('completed_at', { mode: 'timestamp' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()).$onUpdate(() => new Date()),
  metadata: text('metadata', { mode: 'json' }),
});

// File storage table - D1-based file storage to replace R2
export const fileStorage = sqliteTable('file_storage', {
  id: text('id').primaryKey(),
  fileKey: text('file_key').notNull().unique(),
  fileName: text('file_name').notNull(),
  fileType: text('file_type').notNull(),
  fileSize: integer('file_size').notNull(),
  content: text('content'), // Store file content as text (BLOB storage in D1)
  chunks: text('chunks', { mode: 'json' }).$type<Array<{ chunkIndex: number; chunkSize: number; chunkHash: string }>>(), // For large files
  chunkCount: integer('chunk_count').notNull().default(1),
  uploadedBy: text('uploaded_by').references(() => users.id),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()).$onUpdate(() => new Date()),
  metadata: text('metadata', { mode: 'json' }),
});

// RELATIONS - Define after all tables to avoid circular dependency issues
export const userRelations = relations(users, ({ many }) => ({
  highlights: many(highlights),
  progress: many(progress),
  bookmarks: many(bookmarks),
  ratings: many(contentRatings),
  views: many(contentViews),
  comments: many(comments),
  auditLogs: many(auditLog),
  createdContent: many(content),
}));

export const contentRelations = relations(content, ({ many, one }) => ({
  chapters: many(chapters),
  highlights: many(highlights),
  progress: many(progress),
  bookmarks: many(bookmarks),
  ratings: many(contentRatings),
  views: many(contentViews),
  comments: many(comments),
  createdByUser: one(users, {
    fields: [content.createdBy],
    references: [users.id],
  }),
}));

export const chapterRelations = relations(chapters, ({ one, many }) => ({
  content: one(content, {
    fields: [chapters.contentId],
    references: [content.id],
  }),
  highlights: many(highlights),
  progress: many(progress),
  bookmarks: many(bookmarks),
}));

export const highlightRelations = relations(highlights, ({ one }) => ({
  user: one(users, {
    fields: [highlights.userId],
    references: [users.id],
  }),
  content: one(content, {
    fields: [highlights.contentId],
    references: [content.id],
  }),
  chapter: one(chapters, {
    fields: [highlights.chapterId],
    references: [chapters.id],
  }),
}));

export const progressRelations = relations(progress, ({ one }) => ({
  user: one(users, {
    fields: [progress.userId],
    references: [users.id],
  }),
  content: one(content, {
    fields: [progress.contentId],
    references: [content.id],
  }),
  chapter: one(chapters, {
    fields: [progress.chapterId],
    references: [chapters.id],
  }),
}));

export const bookmarkRelations = relations(bookmarks, ({ one }) => ({
  user: one(users, {
    fields: [bookmarks.userId],
    references: [users.id],
  }),
  content: one(content, {
    fields: [bookmarks.contentId],
    references: [content.id],
  }),
  chapter: one(chapters, {
    fields: [bookmarks.chapterId],
    references: [chapters.id],
  }),
}));

export const ratingRelations = relations(contentRatings, ({ one }) => ({
  user: one(users, {
    fields: [contentRatings.userId],
    references: [users.id],
  }),
  content: one(content, {
    fields: [contentRatings.contentId],
    references: [content.id],
  }),
}));

export const viewRelations = relations(contentViews, ({ one }) => ({
  user: one(users, {
    fields: [contentViews.userId],
    references: [users.id],
  }),
  content: one(content, {
    fields: [contentViews.contentId],
    references: [content.id],
  }),
}));

export const commentRelations = relations(comments, ({ one, many }) => ({
  user: one(users, {
    fields: [comments.userId],
    references: [users.id],
  }),
  content: one(content, {
    fields: [comments.contentId],
    references: [content.id],
  }),
  parent: one(comments, {
    fields: [comments.parentId],
    references: [comments.id],
  }),
  replies: many(comments, { relationName: 'replies' }),
}));

export const auditLogRelations = relations(auditLog, ({ one }) => ({
  user: one(users, {
    fields: [auditLog.userId],
    references: [users.id],
  }),
}));

export const errorLogRelations = relations(errorLogs, ({ one }) => ({
  user: one(users, {
    fields: [errorLogs.userId],
    references: [users.id],
  }),
}));

export const jobQueueRelations = relations(jobQueue, ({ one }) => ({
  user: one(users, {
    fields: [jobQueue.userId],
    references: [users.id],
  }),
}));

export const fileStorageRelations = relations(fileStorage, ({ one }) => ({
  user: one(users, {
    fields: [fileStorage.uploadedBy],
    references: [users.id],
  }),
}));

// Export types for TypeScript - Use the actual table definitions
export type Content = InferSelectModel<typeof content>;
export type NewContent = InferInsertModel<typeof content>;

export type Chapter = InferSelectModel<typeof chapters>;
export type NewChapter = InferInsertModel<typeof chapters>;

export type Highlight = InferSelectModel<typeof highlights>;
export type NewHighlight = InferInsertModel<typeof highlights>;

export type ReadingProgress = InferSelectModel<typeof progress>;
export type NewReadingProgress = InferInsertModel<typeof progress>;

export type Bookmark = InferSelectModel<typeof bookmarks>;
export type NewBookmark = InferInsertModel<typeof bookmarks>;

export type ContentRating = InferSelectModel<typeof contentRatings>;
export type NewContentRating = InferInsertModel<typeof contentRatings>;

export type ContentView = InferSelectModel<typeof contentViews>;
export type NewContentView = InferInsertModel<typeof contentViews>;

export type Comment = InferSelectModel<typeof comments>;
export type NewComment = InferInsertModel<typeof comments>;

export type AuditLog = InferSelectModel<typeof auditLog>;
export type NewAuditLog = InferInsertModel<typeof auditLog>;
export type FileProcessingJob = InferSelectModel<typeof fileProcessingJobs>;
export type NewFileProcessingJob = InferInsertModel<typeof fileProcessingJobs>;

export type ErrorLog = InferSelectModel<typeof errorLogs>;
export type NewErrorLog = InferInsertModel<typeof errorLogs>;

export type JobQueue = InferSelectModel<typeof jobQueue>;
export type NewJobQueue = InferInsertModel<typeof jobQueue>;

export type FileStorage = InferSelectModel<typeof fileStorage>;
export type NewFileStorage = InferInsertModel<typeof fileStorage>;

export type Session = InferSelectModel<typeof sessions>;
export type NewSession = InferInsertModel<typeof sessions>;

export type EmailVerification = InferSelectModel<typeof emailVerifications>;
export type NewEmailVerification = InferInsertModel<typeof emailVerifications>;

export type User = InferSelectModel<typeof users>;
export type NewUser = InferInsertModel<typeof users>;

// Alias for fileStorage table to maintain compatibility with d1-file-storage.ts
export const files = fileStorage;
