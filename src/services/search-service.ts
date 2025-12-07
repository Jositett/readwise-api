import type { Database } from '../db'
import { z } from 'zod'
import { eq, and, or, like, desc, count, sql } from 'drizzle-orm';
import { content, chapters, highlights, bookmarks } from '../db/schema';

export interface SearchResult {
  id: string
  title: string
  author?: string
  type: 'content' | 'chapter' | 'highlight' | 'bookmark'
  content?: string
  excerpt?: string
  score: number
  metadata: {
    contentId?: string
    chapterId?: string
    userId?: string
    createdAt: Date
  }
}

export interface SearchOptions {
  query: string
  type?: 'content' | 'chapter' | 'highlight' | 'bookmark' | 'all'
  userId?: string
  contentId?: string
  limit?: number
  offset?: number
  sortBy?: 'relevance' | 'date' | 'title'
  sortOrder?: 'asc' | 'desc'
}

export class SearchService {
  private db: Database

  constructor(db: Database) {
    this.db = db
  }

  /**
   * Public getter for database access
   */
  get database() {
    return this.db
  }

  private addCondition(whereClause: any, condition: any): any {
    const result = and(whereClause, condition)
    if (!result) {
      throw new Error('Failed to create SQL condition')
    }
    return result
  }

  async search(options: SearchOptions): Promise<SearchResult[]> {
    const { query, type = 'all', userId, contentId, limit = 20, offset = 0, sortBy = 'relevance', sortOrder = 'desc' } = options

    if (!query || query.trim().length < 3) {
      return []
    }

    const searchQuery = this.escapeSearchQuery(query.trim())

    let results: SearchResult[] = []

    if (type === 'all' || type === 'content') {
      const contentResults = await this.searchContent(searchQuery, userId, contentId, limit, offset, sortBy, sortOrder)
      results = results.concat(contentResults)
    }

    if (type === 'all' || type === 'chapter') {
      const chapterResults = await this.searchChapters(searchQuery, userId, contentId, limit, offset, sortBy, sortOrder)
      results = results.concat(chapterResults)
    }

    if (type === 'all' || type === 'highlight') {
      const highlightResults = await this.searchHighlights(searchQuery, userId, contentId, limit, offset, sortBy, sortOrder)
      results = results.concat(highlightResults)
    }

    if (type === 'all' || type === 'bookmark') {
      const bookmarkResults = await this.searchBookmarks(searchQuery, userId, contentId, limit, offset, sortBy, sortOrder)
      results = results.concat(bookmarkResults)
    }

    // Sort and paginate results
    const sortedResults = this.sortResults(results, sortBy, sortOrder)
    return sortedResults.slice(offset, offset + limit)
  }

  private async searchContent(query: string, userId?: string, contentId?: string, limit?: number, offset?: number, sortBy?: string, sortOrder?: string): Promise<SearchResult[]> {
    try {
      // For now, use basic LIKE search - in production, this would use SQLite FTS or external search service
      let whereClause: any = like(content.title, `%${query}%`)
      
      if (userId) {
        const visibilityClause = or(
          eq(content.isPublic, true),
          eq(content.createdBy, userId)
        )
        if (!visibilityClause) {
          throw new Error('Failed to create visibility clause')
        }
        whereClause = this.addCondition(whereClause, visibilityClause)
      }

      if (contentId) {
        whereClause = this.addCondition(whereClause, eq(content.id, contentId))
      }

      const contents = await this.db.query.content.findMany({
        where: whereClause,
        limit,
        offset,
        with: {
          chapters: {
            columns: {
              id: true,
              title: true,
              order: true
            }
          }
        }
      })

      return contents.map(content => ({
        id: content.id,
        title: content.title,
        author: content.author || undefined,
        type: 'content' as const,
        content: content.searchContent || undefined,
        excerpt: content.description ? content.description.substring(0, 100) : '',
        score: 1.0,
        metadata: {
          contentId: content.id,
          createdAt: content.createdAt
        }
      }))
    } catch (error) {
      console.error('Search content error:', error)
      return []
    }
  }

  private async searchChapters(query: string, userId?: string, contentId?: string, limit?: number, offset?: number, sortBy?: string, sortOrder?: string): Promise<SearchResult[]> {
    try {
      let whereClause: any = like(chapters.title, `%${query}%`)

      if (contentId) {
        whereClause = this.addCondition(whereClause, eq(chapters.contentId, contentId))
      }

      if (userId) {
        const visibilityClause2 = or(
          eq(content.isPublic, true),
          eq(content.createdBy, userId)
        )
        if (!visibilityClause2) {
          throw new Error('Failed to create visibility clause 2')
        }
        whereClause = this.addCondition(whereClause, visibilityClause2)
      }

      const chaptersList = await this.db.query.chapters.findMany({
        where: whereClause,
        limit,
        offset,
        with: {
          content: {
            columns: {
              id: true,
              title: true,
              author: true
            }
          }
        }
      })

      return chaptersList.map(chapter => ({
        id: chapter.id,
        title: chapter.title,
        author: chapter.content?.author || undefined,
        type: 'chapter' as const,
        content: '',
        excerpt: this.generateExcerpt(chapter.title, query),
        score: this.calculateScore(chapter.title, query),
        metadata: {
          contentId: chapter.contentId,
          chapterId: chapter.id,
          createdAt: chapter.createdAt
        }
      }))
    } catch (error) {
      console.error('Search chapters error:', error)
      return []
    }
  }

  private async searchHighlights(query: string, userId?: string, contentId?: string, limit?: number, offset?: number, sortBy?: string, sortOrder?: string): Promise<SearchResult[]> {
    try {
      let whereClause: any = sql`1=1`
      
      if (query) {
        whereClause = this.addCondition(whereClause, like(highlights.text, `%${query}%`))
      }

      if (userId) {
        whereClause = this.addCondition(whereClause, eq(highlights.userId, userId))
      }

      if (contentId) {
        whereClause = this.addCondition(whereClause, eq(highlights.contentId, contentId))
      }

      const highlightResults = await this.db.query.highlights.findMany({
        where: whereClause,
        limit,
        offset,
        with: {
          content: {
            columns: {
              id: true,
              title: true,
              author: true
            }
          },
          chapter: {
            columns: {
              id: true,
              title: true,
              order: true
            }
          }
        }
      })

      return highlightResults.map(highlight => ({
        id: highlight.id,
        title: `Highlight in ${highlight.content?.title || 'Unknown Content'}`,
        author: highlight.content?.author || undefined,
        type: 'highlight' as const,
        content: highlight.text,
        excerpt: highlight.context?.substring(0, 100) || '',
        score: 1.0,
        metadata: {
          contentId: highlight.contentId,
          chapterId: highlight.chapterId || undefined,
          userId: highlight.userId,
          createdAt: highlight.createdAt
        }
      }))
    } catch (error) {
      console.error('Search highlights error:', error)
      return []
    }
  }

  private async searchBookmarks(query: string, userId?: string, contentId?: string, limit?: number, offset?: number, sortBy?: string, sortOrder?: string): Promise<SearchResult[]> {
    try {
      const orCondition = or(
        like(bookmarks.title ?? '', `%${query}%`),
        like(bookmarks.note ?? '', `%${query}%`)
      )
      if (!orCondition) {
        throw new Error('Failed to create OR condition')
      }
      let whereClause: any = orCondition

      if (userId) {
        whereClause = this.addCondition(whereClause, eq(bookmarks.userId, userId))
      }

      if (contentId) {
        whereClause = this.addCondition(whereClause, eq(bookmarks.contentId, contentId))
      }

      const bookmarkResults = await this.db.query.bookmarks.findMany({
        where: whereClause,
        limit,
        offset,
        with: {
          content: {
            columns: {
              id: true,
              title: true,
              author: true
            }
          },
          chapter: {
            columns: {
              id: true,
              title: true,
              order: true
            }
          }
        }
      })

      return bookmarkResults.map(bookmark => ({
        id: bookmark.id,
        title: `Bookmark in ${bookmark.content?.title || 'Unknown Content'}`,
        author: bookmark.content?.author || undefined,
        type: 'bookmark' as const,
        content: bookmark.note || '',
        excerpt: `Page ${bookmark.page}, Position ${bookmark.position}`,
        score: 1.0,
        metadata: {
          contentId: bookmark.contentId,
          chapterId: bookmark.chapterId || undefined,
          userId: bookmark.userId,
          createdAt: bookmark.createdAt
        }
      }))
    } catch (error) {
      console.error('Search bookmarks error:', error)
      return []
    }
  }

  private sortResults(results: SearchResult[], sortBy: string, sortOrder: string): SearchResult[] {
    return results.sort((a, b) => {
      let comparison = 0

      switch (sortBy) {
        case 'relevance':
          comparison = b.score - a.score
          break
        case 'date':
          comparison = a.metadata.createdAt.getTime() - b.metadata.createdAt.getTime()
          break
        case 'title':
          comparison = a.title.localeCompare(b.title)
          break
        default:
          comparison = b.score - a.score
      }

      return sortOrder === 'asc' ? comparison : -comparison
    })
  }

  private calculateScore(text: string, query: string): number {
    const textLower = text.toLowerCase()
    const queryLower = query.toLowerCase()

    let score = 0

    // Exact match bonus
    if (textLower === queryLower) {
      score += 100
    }

    // StartsWith bonus
    if (textLower.startsWith(queryLower)) {
      score += 50
    }

    // Contains bonus
    if (textLower.includes(queryLower)) {
      score += 25
    }

    // Word boundary bonus
    const words = textLower.split(/\s+/)
    const queryWords = queryLower.split(/\s+/)
    const wordMatches = queryWords.filter(queryWord => 
      words.some(word => word.startsWith(queryWord))
    ).length
    score += wordMatches * 10

    return score
  }

  private generateExcerpt(text: string, query: string, maxLength: number = 200): string {
    if (!text) return ''

    const queryLower = query.toLowerCase()
    const textLower = text.toLowerCase()

    // Find the first occurrence of the query
    const index = textLower.indexOf(queryLower)
    if (index === -1) {
      return text.length > maxLength ? text.substring(0, maxLength) + '...' : text
    }

    // Calculate excerpt boundaries
    const start = Math.max(0, index - 50)
    const end = Math.min(text.length, index + query.length + 50)

    const excerpt = text.substring(start, end)
    return (start > 0 ? '...' : '') + excerpt + (end < text.length ? '...' : '')
  }

  private escapeSearchQuery(query: string): string {
    // Escape special characters for LIKE queries
    return query.replace(/[%_]/g, '\\$&')
  }

  async indexContent(contentData: {
    contentId: string
    title: string
    description?: string
    author?: string
    content?: string
    tags?: string[]
    metadata?: any
  }): Promise<void> {
    // In production, this would index content in a search engine like Elasticsearch or Meilisearch
    // For now, we'll just log the indexing request
    console.log(`Indexing content ${contentData.contentId} for search`)
  }

  async deleteFromIndex(contentId: string): Promise<void> {
    // In production, this would remove content from the search index
    console.log(`Removing content ${contentId} from search index`)
  }

  async reindexAll(): Promise<void> {
    // In production, this would rebuild the entire search index
    console.log('Rebuilding search index')
  }

  async getSearchSuggestions(query: string, limit: number = 5): Promise<string[]> {
    if (!query || query.trim().length < 2) {
      return []
    }

    try {
      // Get suggestions from content titles and chapter titles
      const contentSuggestions = await this.db.select({ title: content.title })
        .from(content)
        .where(like(content.title, `%${query}%`))
        .limit(limit)

      const chapterSuggestions = await this.db.select({ title: chapters.title })
        .from(chapters)
        .where(like(chapters.title, `%${query}%`))
        .limit(limit)

      const suggestions = [
        ...contentSuggestions.map(c => c.title),
        ...chapterSuggestions.map(c => c.title)
      ]

      // Remove duplicates and return
      return [...new Set(suggestions)].slice(0, limit)
    } catch (error) {
      console.error('Search suggestions error:', error)
      return []
    }
  }
}