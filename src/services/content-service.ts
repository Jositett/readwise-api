import { eq, and, or, sql, like, desc, asc, count, type SQL } from 'drizzle-orm'
import type { Database } from '../db'
import {
  content,
  chapters,
  highlights,
  progress,
  bookmarks,
  contentViews,
  type Content,
  type Chapter,
  type Highlight,
  type ReadingProgress,
  type Bookmark
} from '../db/schema'
import {
  contentCreateSchema,
  contentUpdateSchema,
  chapterCreateSchema,
  chapterUpdateSchema,
  highlightCreateSchema,
  highlightUpdateSchema,
  progressUpdateSchema,
  bookmarkCreateSchema,
  searchSchema
} from '../lib/validators'
import { PaginationHelper, type BasePaginationParams } from '../lib/pagination'
import {
  ContentNotFoundError,
  ValidationError,
  ForbiddenError,
  NotFoundError,
  ConflictError
} from '../lib/errors'
import { structuredLogger } from '../middleware/logger'
import { z } from 'zod'

export interface ContentWithStats {
  id: string
  title: string
  slug: string | null
  description: string | null
  author: string | null
  type: 'book' | 'article' | 'document'
  status: 'draft' | 'published' | 'archived' | 'deleted'
  coverImage: string | null
  wordCount: number | null
  pageCount: number | null
  estimatedReadTime: number | null
  language: string | null
  genre: string | null
  tags: string[] | null
  isPublic: boolean
  allowDownload: boolean
  tierRequired: 'free' | 'premium' | 'enterprise' | null
  viewCount: number
  downloadCount: number
  rating: number | null
  ratingCount: number
  createdBy: string | null
  createdAt: Date
  updatedAt: Date
}

export interface ChapterWithContent {
  id: string
  contentId: string
  title: string
  order: number
  level: number
  startPosition: number | null
  endPosition: number | null
  wordCount: number | null
  estimatedReadTime: number | null
  createdAt: Date
}

export interface HighlightWithChapter {
  id: string
  contentId: string
  userId: string
  chapterId: string | null
  text: string
  startPosition: number
  endPosition: number
  color: 'yellow' | 'green' | 'blue' | 'pink' | 'purple'
  note: string | null
  tags: string[] | null
  isPublic: boolean
  createdAt: Date
  updatedAt: Date
  chapter: {
    id: string
    title: string
    order: number
  } | null
}

export interface ProgressWithChapter {
  id: string
  contentId: string
  userId: string
  chapterId: string | null
  progress: number
  position: string | null
  timeSpent: number
  wordsRead: number
  completed: boolean
  startedAt: Date
  lastReadAt: Date
  completedAt: Date | null
  chapter: {
    id: string
    title: string
    order: number
  } | null
}

export interface BookmarkWithChapter {
  id: string
  contentId: string
  userId: string
  chapterId: string | null
  title: string | null
  position: string | null
  note: string | null
  color: 'red' | 'orange' | 'yellow' | 'green' | 'blue'
  createdAt: Date
  updatedAt: Date
  chapter: {
    id: string
    title: string
    order: number
  } | null
}

export class ContentService {
  private readonly db: Database

  constructor(db: Database) {
    this.db = db
  }

  async createContent(userId: string, data: z.infer<typeof contentCreateSchema>): Promise<ContentWithStats> {
    const startTime = Date.now()
    const operationId = crypto.randomUUID()
    
    structuredLogger.performance({
      operation: 'createContent',
      operationId,
      userId,
      metadata: {
        title: data.title,
        type: data.type
      }
    })

    try {
      const validatedData = contentCreateSchema.parse(data)
      const slug = this.generateSlug(validatedData.title)

      // Check for existing content with same slug
      const existingContent = await this.db.select().from(content).where(eq(content.slug, slug)).get()
      if (existingContent) {
        structuredLogger.warn('Content creation failed: duplicate title', {
          operationId,
          userId,
          title: validatedData.title,
          slug
        })
        throw new ConflictError(`Content with title "${validatedData.title}" already exists`)
      }

      const [newContent] = await this.db.insert(content).values({
        id: crypto.randomUUID(),
        ...validatedData,
        slug,
        createdBy: userId,
        type: validatedData.type || 'book',
        status: validatedData.status || 'draft',
        viewCount: 0,
        downloadCount: 0,
        ratingCount: 0,
        language: validatedData.language || 'en',
        isPublic: validatedData.isPublic ?? false,
        allowDownload: validatedData.allowDownload ?? false,
        tierRequired: validatedData.tierRequired || 'free'
      }).returning()

      if (!newContent) {
        structuredLogger.error('Content creation failed: database insert returned no result', {
          operationId,
          userId,
          title: validatedData.title
        })
        throw new Error('Failed to create content in database')
      }

      const duration = Date.now() - startTime
      structuredLogger.info('Content created successfully', {
        operationId,
        userId,
        contentId: newContent.id,
        title: newContent.title,
        duration
      })

      return this.mapContentWithStats(newContent)
    } catch (error) {
      const duration = Date.now() - startTime
      if (error instanceof z.ZodError) {
        structuredLogger.warn('Content creation failed: validation error', {
          operationId,
          userId,
          errors: error.issues,
          duration
        })
        throw new ValidationError('Invalid content data provided', error.issues)
      }
      
      structuredLogger.error('Content creation failed: unexpected error', {
        operationId,
        userId,
        error: error instanceof Error ? error.message : 'Unknown error',
        duration
      })
      
      throw error
    }
  }

  async updateContent(contentId: string, userId: string, data: z.infer<typeof contentUpdateSchema>): Promise<ContentWithStats> {
    try {
      const validatedData = contentUpdateSchema.parse(data)

      // Check if content exists and user owns it
      const existingContent = await this.db.select().from(content).where(eq(content.id, contentId)).get()
      if (!existingContent) {
        throw new ContentNotFoundError('Content not found')
      }

      if (existingContent.createdBy !== userId) {
        throw new ForbiddenError('You do not have permission to update this content')
      }

      const [updatedContent] = await this.db.update(content).set({
        ...validatedData,
        updatedAt: new Date()
      }).where(eq(content.id, contentId)).returning()

      if (!updatedContent) {
        throw new Error('Failed to update content')
      }

      return this.mapContentWithStats(updatedContent)
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new ValidationError('Invalid content data', error.issues)
      }
      throw error
    }
  }

  async getContentById(contentId: string, userId?: string): Promise<ContentWithStats | null> {
    const contentRecord = await this.db.select().from(content).where(eq(content.id, contentId)).get()
    if (!contentRecord) {
      return null
    }

    if (!contentRecord.isPublic && contentRecord.createdBy !== userId) {
      throw new ForbiddenError('Access denied to this content')
    }

    return this.mapContentWithStats(contentRecord)
  }

  async getContentBySlug(slug: string, userId?: string): Promise<ContentWithStats | null> {
    const contentRecord = await this.db.select().from(content).where(eq(content.slug, slug)).get()
    if (!contentRecord) {
      return null
    }

    if (!contentRecord.isPublic && contentRecord.createdBy !== userId) {
      throw new ForbiddenError('Access denied to this content')
    }

    return this.mapContentWithStats(contentRecord)
  }

  async listContent(userId?: string, filters?: {
    type?: string
    status?: string
    isPublic?: boolean
    createdBy?: string
    search?: string
  }, pagination?: BasePaginationParams): Promise<{ items: ContentWithStats[]; total: number }> {
    const validatedPagination = PaginationHelper.validatePagination(pagination || {})

    const conditions = this.buildContentListConditions(filters, userId)
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined

    const orderClause = this.buildContentListOrder(validatedPagination.sortOrder)

    const [itemsResult, totalResult] = await Promise.all([
      this.db.select().from(content).where(whereClause ?? sql`1=1`).orderBy(orderClause).limit(validatedPagination.limit).offset(validatedPagination.offset),
      this.db.select({ count: count() }).from(content).where(whereClause ?? sql`1=1`)
    ])

    return {
      items: itemsResult.map(item => this.mapContentWithStats(item)),
      total: totalResult[0]?.count || 0
    }
  }

  /**
   * Build WHERE conditions for content listing
   */
  private buildContentListConditions(filters?: {
    type?: string
    status?: string
    isPublic?: boolean
    createdBy?: string
    search?: string
  }, userId?: string): Array<SQL<unknown>> {
    const conditions: Array<SQL<unknown>> = []

    if (filters?.type) conditions.push(eq(content.type, filters.type as any))
    if (filters?.status) conditions.push(eq(content.status, filters.status as any))
    if (filters?.isPublic !== undefined) conditions.push(eq(content.isPublic, filters.isPublic))
    if (filters?.createdBy) conditions.push(eq(content.createdBy, filters.createdBy))
    if (filters?.search) conditions.push(like(content.title, `%${filters.search}%`))

    // Always require content to be public OR owned by user (if logged in)
    const visibilityConditions = [eq(content.isPublic, true)]
    if (userId) {
      visibilityConditions.push(eq(content.createdBy, userId))
    }
    const visibilityClause = or(...visibilityConditions)
    if (visibilityClause) {
      conditions.push(visibilityClause)
    }

    return conditions
  }

  /**
   * Build ORDER BY clause for content listing
   */
  private buildContentListOrder(sortOrder?: string): SQL<unknown> {
    return sortOrder === 'desc'
      ? desc(content.createdAt)
      : asc(content.createdAt)
  }

  async deleteContent(contentId: string, userId: string): Promise<void> {
    const existingContent = await this.db.select().from(content).where(eq(content.id, contentId)).get() as Content | undefined

    if (!existingContent) {
      throw new ContentNotFoundError('Content not found')
    }

    // Check if user owns the content
    if (existingContent.createdBy !== userId) {
      throw new ForbiddenError('You do not have permission to delete this content')
    }

    await this.db.delete(content).where(eq(content.id, contentId))
  }

  async createChapter(contentId: string, data: z.infer<typeof chapterCreateSchema>): Promise<ChapterWithContent> {
    try {
      const validatedData = chapterCreateSchema.parse(data)

      // Check if content exists
      const existingContent = await this.db.select().from(content).where(eq(content.id, contentId)).get() as Content | undefined

      if (!existingContent) {
        throw new ContentNotFoundError('Content not found')
      }

      const [newChapter] = await this.db.insert(chapters).values({
        id: crypto.randomUUID(),
        ...validatedData,
        contentId,
        createdAt: new Date()
      }).returning()

      if (!newChapter) {
        throw new Error('Failed to create chapter')
      }

      return this.mapChapterWithContent(newChapter as Chapter)
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new ValidationError('Invalid chapter data', error.issues)
      }
      throw error
    }
  }

  async updateChapter(chapterId: string, data: z.infer<typeof chapterUpdateSchema>): Promise<ChapterWithContent> {
    try {
      const validatedData = chapterUpdateSchema.parse(data)

      const [updatedChapter] = await this.db.update(chapters).set({
        ...validatedData,
        updatedAt: new Date()
      }).where(eq(chapters.id, chapterId)).returning()

      if (!updatedChapter) {
        throw new NotFoundError('Chapter not found')
      }

      return this.mapChapterWithContent(updatedChapter as Chapter)
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new ValidationError('Invalid chapter data', error.issues)
      }
      throw error
    }
  }

  async getChapterById(chapterId: string): Promise<ChapterWithContent | null> {
    const chapter = await this.db.select().from(chapters).where(eq(chapters.id, chapterId)).get() as Chapter | undefined

    if (!chapter) {
      return null
    }

    return this.mapChapterWithContent(chapter)
  }

  async listChapters(contentId: string): Promise<ChapterWithContent[]> {
    const chaptersList = await this.db.select().from(chapters).where(eq(chapters.contentId, contentId)).orderBy(asc(chapters.order))

    return chaptersList.map((chapter: Chapter) => this.mapChapterWithContent(chapter))
  }

  async deleteChapter(chapterId: string): Promise<void> {
    await this.db.delete(chapters).where(eq(chapters.id, chapterId))
  }

  async createHighlight(userId: string, data: z.infer<typeof highlightCreateSchema>): Promise<HighlightWithChapter> {
    try {
      const validatedData = highlightCreateSchema.parse(data)

      // Ensure startPosition and endPosition are provided
      if (validatedData.startPosition === undefined || validatedData.endPosition === undefined) {
        throw new ValidationError('startPosition and endPosition are required for highlights')
      }

      const [newHighlight] = await this.db.insert(highlights).values({
        id: crypto.randomUUID(),
        ...validatedData,
        userId,
        createdAt: new Date(),
        updatedAt: new Date()
      }).returning()

      if (!newHighlight) {
        throw new Error('Failed to create highlight')
      }

      return this.mapHighlightWithChapter(newHighlight as Highlight)
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new ValidationError('Invalid highlight data', error.issues)
      }
      throw error
    }
  }

  async updateHighlight(highlightId: string, userId: string, data: z.infer<typeof highlightUpdateSchema>): Promise<HighlightWithChapter> {
    try {
      const validatedData = highlightUpdateSchema.parse(data)

      const existingHighlight = await this.db.select().from(highlights).where(eq(highlights.id, highlightId)).get() as Highlight | undefined

      if (!existingHighlight) {
        throw new NotFoundError('Highlight not found')
      }

      // Check if user owns the highlight
      if (existingHighlight.userId !== userId) {
        throw new ForbiddenError('You do not have permission to update this highlight')
      }

      const [updatedHighlight] = await this.db.update(highlights).set({
        ...validatedData,
        updatedAt: new Date()
      }).where(eq(highlights.id, highlightId)).returning()

      if (!updatedHighlight) {
        throw new Error('Failed to update highlight')
      }

      return this.mapHighlightWithChapter(updatedHighlight as Highlight)
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new ValidationError('Invalid highlight data', error.issues)
      }
      throw error
    }
  }

  async getHighlightById(highlightId: string): Promise<HighlightWithChapter | null> {
    const highlight = await this.db.select().from(highlights).where(eq(highlights.id, highlightId)).get() as Highlight | undefined

    if (!highlight) {
      return null
    }

    return this.mapHighlightWithChapter(highlight)
  }

  async listHighlights(contentId: string, userId: string): Promise<HighlightWithChapter[]> {
    const highlightsList = await this.db.select().from(highlights).where(
      and(
        eq(highlights.contentId, contentId),
        eq(highlights.userId, userId)
      )
    ).orderBy(desc(highlights.createdAt))

    // Batch fetch chapters to avoid N+1 queries
    const chapterIds = highlightsList.map(h => h.chapterId).filter(Boolean) as string[]
    const chapterMap = await this.batchFetchChapters(chapterIds)

    return highlightsList.map((highlight: Highlight) => this.mapHighlightWithChapterBatch(highlight, chapterMap))
  }

  async deleteHighlight(highlightId: string, userId: string): Promise<void> {
    const existingHighlight = await this.db.select().from(highlights).where(eq(highlights.id, highlightId)).get() as Highlight | undefined

    if (!existingHighlight) {
      throw new NotFoundError('Highlight not found')
    }

    // Check if user owns the highlight
    if (existingHighlight.userId !== userId) {
      throw new ForbiddenError('You do not have permission to delete this highlight')
    }

    await this.db.delete(highlights).where(eq(highlights.id, highlightId))
  }

  async createProgress(userId: string, data: z.infer<typeof progressUpdateSchema>): Promise<ProgressWithChapter> {
    try {
      const validatedData = progressUpdateSchema.parse(data)

      const [newProgress] = await this.db.insert(progress).values({
        id: crypto.randomUUID(),
        ...validatedData,
        userId,
        lastReadAt: new Date(),
        updatedAt: new Date(),
        position: validatedData.position ? Number.parseInt(validatedData.position) : null
      }).returning()

      if (!newProgress) {
        throw new Error('Failed to create progress')
      }

      return this.mapProgressWithChapter(newProgress as ReadingProgress)
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new ValidationError('Invalid progress data', error.issues)
      }
      throw error
    }
  }

  async updateProgress(contentId: string, userId: string, data: z.infer<typeof progressUpdateSchema>): Promise<ProgressWithChapter> {
    try {
      const validatedData = progressUpdateSchema.parse(data)

      const existingProgress = await this.db.select().from(progress).where(
        and(
          eq(progress.contentId, contentId),
          eq(progress.userId, userId)
        )
      ).get() as ReadingProgress | undefined

      if (!existingProgress) {
        return this.createProgress(userId, { ...validatedData, contentId })
      }

      const [updatedProgress] = await this.db.update(progress).set({
        ...validatedData,
        lastReadAt: new Date(),
        updatedAt: new Date(),
        position: validatedData.position ? Number.parseInt(validatedData.position) : null
      }).where(
        and(
          eq(progress.contentId, contentId),
          eq(progress.userId, userId)
        )
      ).returning()

      if (!updatedProgress) {
        throw new Error('Failed to update progress')
      }

      return this.mapProgressWithChapter(updatedProgress as ReadingProgress)
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new ValidationError('Invalid progress data', error.issues)
      }
      throw error
    }
  }

  async getProgress(contentId: string, userId: string): Promise<ProgressWithChapter | null> {
    const progressRecord = await this.db.select().from(progress).where(
      and(
        eq(progress.contentId, contentId),
        eq(progress.userId, userId)
      )
    ).get() as ReadingProgress | undefined

    if (!progressRecord) {
      return null
    }

    return this.mapProgressWithChapter(progressRecord)
  }

  async listProgress(userId: string): Promise<ProgressWithChapter[]> {
    const progressList = await this.db.select().from(progress).where(eq(progress.userId, userId)).orderBy(desc(progress.lastReadAt))

    // Batch fetch chapters to avoid N+1 queries
    const chapterIds = progressList.map(p => p.chapterId).filter(Boolean) as string[]
    const chapterMap = await this.batchFetchChapters(chapterIds)

    return progressList.map((progressRecord: ReadingProgress) => this.mapProgressWithChapterBatch(progressRecord, chapterMap))
  }

  async createBookmark(userId: string, data: z.infer<typeof bookmarkCreateSchema>): Promise<BookmarkWithChapter> {
    try {
      const validatedData = bookmarkCreateSchema.parse(data)

      const bookmarkData: any = {
        id: crypto.randomUUID(),
        ...validatedData,
        userId,
        createdAt: new Date(),
        updatedAt: new Date()
      }
      
      if (validatedData.position) {
        bookmarkData.position = Number.parseInt(validatedData.position)
      }
      
      const [newBookmark] = await this.db.insert(bookmarks).values(bookmarkData).returning()

      if (!newBookmark) {
        throw new Error('Failed to create bookmark')
      }

      return this.mapBookmarkWithChapter(newBookmark as Bookmark)
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new ValidationError('Invalid bookmark data', error.issues)
      }
      throw error
    }
  }

  async getBookmarkById(bookmarkId: string): Promise<BookmarkWithChapter | null> {
    const bookmark = await this.db.select().from(bookmarks).where(eq(bookmarks.id, bookmarkId)).get() as Bookmark | undefined

    if (!bookmark) {
      return null
    }

    return this.mapBookmarkWithChapter(bookmark)
  }

  async listBookmarks(contentId: string, userId: string): Promise<BookmarkWithChapter[]> {
    const bookmarksList = await this.db.select().from(bookmarks).where(
      and(
        eq(bookmarks.contentId, contentId),
        eq(bookmarks.userId, userId)
      )
    ).orderBy(desc(bookmarks.createdAt))

    // Batch fetch chapters to avoid N+1 queries
    const chapterIds = bookmarksList.map(b => b.chapterId).filter(Boolean) as string[]
    const chapterMap = await this.batchFetchChapters(chapterIds)

    return bookmarksList.map((bookmark: Bookmark) => this.mapBookmarkWithChapterBatch(bookmark, chapterMap))
  }

  async deleteBookmark(bookmarkId: string, userId: string): Promise<void> {
    const existingBookmark = await this.db.select().from(bookmarks).where(eq(bookmarks.id, bookmarkId)).get() as Bookmark | undefined

    if (!existingBookmark) {
      throw new NotFoundError('Bookmark not found')
    }

    // Check if user owns the bookmark
    if (existingBookmark.userId !== userId) {
      throw new ForbiddenError('You do not have permission to delete this bookmark')
    }

    await this.db.delete(bookmarks).where(eq(bookmarks.id, bookmarkId))
  }

  async searchContent(query: string, userId?: string, pagination?: BasePaginationParams): Promise<{ items: ContentWithStats[]; total: number }> {
    const validatedQuery = searchSchema.parse({ query })
    const validatedPagination = PaginationHelper.validatePagination(pagination || {})

    const conditions = this.buildSearchConditions(query, userId)
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined

    const [itemsResult, totalResult] = await Promise.all([
      this.db.select().from(content).where(whereClause ?? sql`1=1`).orderBy(desc(content.createdAt)).limit(validatedPagination.limit).offset(validatedPagination.offset),
      this.db.select({ count: count() }).from(content).where(whereClause ?? sql`1=1`)
    ])

    return {
      items: itemsResult.map(item => this.mapContentWithStats(item)),
      total: totalResult[0]?.count || 0
    }
  }

  /**
   * Build WHERE conditions for content search
   */
  private buildSearchConditions(query: string, userId?: string): Array<SQL<unknown>> {
    const conditions: Array<SQL<unknown>> = []

    if (query) {
      conditions.push(like(content.title, `%${query}%`))
    }

    // Always require content to be public OR owned by user (if logged in)
    const visibilityConditions = [eq(content.isPublic, true)]
    if (userId) {
      visibilityConditions.push(eq(content.createdBy, userId))
    }
    const visibilityClause = or(...visibilityConditions)
    if (visibilityClause) {
      conditions.push(visibilityClause)
    }

    return conditions
  }

  async incrementViewCount(contentId: string, sessionId?: string): Promise<void> {
    await this.db.update(content).set({
      viewCount: sql`${content.viewCount} + 1`
    }).where(eq(content.id, contentId))

    // Track view in content_views table
    if (sessionId) {
      const viewData: any = {
        id: crypto.randomUUID(),
        contentId,
        lastViewedAt: new Date()
      }
      
      if (sessionId != null) {
        viewData.sessionId = sessionId
      }
      
      await this.db.insert(contentViews).values(viewData)
    }
  }

  async incrementDownloadCount(contentId: string): Promise<void> {
    await this.db.update(content).set({
      downloadCount: sql`${content.downloadCount} + 1`
    }).where(eq(content.id, contentId))
  }

  private mapContentWithStats(item: Content): ContentWithStats {
    return {
      id: item.id,
      title: item.title,
      slug: item.slug,
      description: item.description,
      author: item.author,
      type: item.type,
      status: item.status,
      coverImage: item.coverImage,
      wordCount: item.wordCount,
      pageCount: item.pageCount,
      estimatedReadTime: item.estimatedReadTime,
      language: item.language,
      genre: item.genre,
      tags: item.tags || [],
      isPublic: item.isPublic,
      allowDownload: item.allowDownload,
      tierRequired: item.tierRequired,
      viewCount: item.viewCount,
      downloadCount: item.downloadCount,
      rating: item.rating,
      ratingCount: item.ratingCount,
      createdBy: item.createdBy,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt
    }
  }

  private mapChapterWithContent(item: Chapter): ChapterWithContent {
    return {
      id: item.id,
      contentId: item.contentId,
      title: item.title,
      order: item.order,
      level: item.level,
      startPosition: item.startPosition,
      endPosition: item.endPosition,
      wordCount: item.wordCount,
      estimatedReadTime: item.estimatedReadTime,
      createdAt: item.createdAt
    }
  }

  private mapHighlightWithChapter(item: any): HighlightWithChapter {
    return {
      id: item.id,
      contentId: item.contentId,
      userId: item.userId,
      chapterId: item.chapterId,
      text: item.text,
      startPosition: item.startPosition,
      endPosition: item.endPosition,
      color: item.color,
      note: item.note,
      tags: item.tags || null,
      isPublic: item.isPublic,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
      chapter: item.chapter ? {
        id: item.chapter.id,
        title: item.chapter.title,
        order: item.chapter.order
      } : null
    }
  }

  private mapProgressWithChapter(item: any): ProgressWithChapter {
    return {
      id: item.id,
      contentId: item.contentId,
      userId: item.userId,
      chapterId: item.chapterId,
      progress: item.progress,
      position: item.position,
      timeSpent: item.timeSpent,
      wordsRead: item.wordsRead,
      completed: item.completed,
      startedAt: item.startedAt,
      lastReadAt: item.lastReadAt,
      completedAt: item.completedAt,
      chapter: item.chapter ? {
        id: item.chapter.id,
        title: item.chapter.title,
        order: item.chapter.order
      } : null
    }
  }

  private mapBookmarkWithChapter(item: any): BookmarkWithChapter {
    return {
      id: item.id,
      contentId: item.contentId,
      userId: item.userId,
      chapterId: item.chapterId,
      title: item.title,
      position: item.position,
      note: item.note,
      color: item.color,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
      chapter: item.chapter ? {
        id: item.chapter.id,
        title: item.chapter.title,
        order: item.chapter.order
      } : null
    }
  }

  /**
   * Batch fetch chapters for multiple items to avoid N+1 queries
   */
  private async batchFetchChapters(chapterIds: string[]): Promise<Map<string, any>> {
    if (chapterIds.length === 0) {
      return new Map()
    }

    const chaptersList = await this.db.select().from(chapters).where(
      sql`${chapters.id} IN (${chapterIds.join(',')})`
    )

    const chapterMap = new Map<string, any>()
    chaptersList.forEach(chapter => {
      chapterMap.set(chapter.id, {
        id: chapter.id,
        title: chapter.title,
        order: chapter.order
      })
    })

    return chapterMap
  }

  /**
   * Enhanced mapping methods that support pre-fetched chapter data
   */
  private mapHighlightWithChapterBatch(item: any, chapterMap: Map<string, any>): HighlightWithChapter {
    return {
      id: item.id,
      contentId: item.contentId,
      userId: item.userId,
      chapterId: item.chapterId,
      text: item.text,
      startPosition: item.startPosition,
      endPosition: item.endPosition,
      color: item.color,
      note: item.note,
      tags: item.tags || null,
      isPublic: item.isPublic,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
      chapter: item.chapterId ? chapterMap.get(item.chapterId) || null : null
    }
  }

  private mapProgressWithChapterBatch(item: any, chapterMap: Map<string, any>): ProgressWithChapter {
    return {
      id: item.id,
      contentId: item.contentId,
      userId: item.userId,
      chapterId: item.chapterId,
      progress: item.progress,
      position: item.position,
      timeSpent: item.timeSpent,
      wordsRead: item.wordsRead,
      completed: item.completed,
      startedAt: item.startedAt,
      lastReadAt: item.lastReadAt,
      completedAt: item.completedAt,
      chapter: item.chapterId ? chapterMap.get(item.chapterId) || null : null
    }
  }

  private mapBookmarkWithChapterBatch(item: any, chapterMap: Map<string, any>): BookmarkWithChapter {
    return {
      id: item.id,
      contentId: item.contentId,
      userId: item.userId,
      chapterId: item.chapterId,
      title: item.title,
      position: item.position,
      note: item.note,
      color: item.color,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
      chapter: item.chapterId ? chapterMap.get(item.chapterId) || null : null
    }
  }

  private generateSlug(title: string): string {
    return title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
  }
}