# N+1 Query Optimization Plan

## Overview
This document outlines the N+1 query issues identified in the Readera Cloudflare API and the optimization strategies to resolve them.

## Identified N+1 Query Issues

### 1. Content Service (`src/services/content-service.ts`)

#### Issue: Mapping Functions with Individual Queries
**Problem:** The mapping functions `mapHighlightWithChapter()`, `mapProgressWithChapter()`, and `mapBookmarkWithChapter()` are called for each item in a list, but they expect chapter data to be pre-fetched. However, the current implementation doesn't pre-fetch this data, leading to N+1 queries.

**Affected Methods:**
- `listHighlights()` - Lines 516-525
- `listProgress()` - Lines 623-627  
- `listBookmarks()` - Lines 670-679

**Current Code Pattern:**
```typescript
// This causes N+1 queries - each highlight triggers a separate chapter query
return highlightsList.map((highlight: Highlight) => this.mapHighlightWithChapter(highlight))
```

**Solution:**
1. Add batch fetching method `batchFetchChapters()` to fetch all required chapters in a single query
2. Create batch mapping methods that accept pre-fetched chapter data
3. Update list methods to use batch fetching before mapping

### 2. Search Service (`src/services/search-service.ts`)

#### Issue: Separate Queries for Related Data
**Problem:** Search methods fetch related content and chapter data separately for each result item.

**Affected Methods:**
- `searchContent()` - Lines 84-136 (fetches chapters separately)
- `searchChapters()` - Lines 138-190 (fetches content separately)
- `searchHighlights()` - Lines 192-249 (fetches content and chapters separately)
- `searchBookmarks()` - Lines 251-311 (fetches content and chapters separately)

**Current Code Pattern:**
```typescript
// This causes N+1 queries - each chapter triggers a separate content query
const chaptersList = await this.db.query.chapters.findMany({
  where: whereClause,
  with: {
    content: { /* separate query for each chapter */ }
  }
})
```

**Solution:**
1. Replace `findMany()` with `select()` and `leftJoin()` to fetch related data in single queries
2. Remove unnecessary `with` clauses that trigger separate queries
3. Use proper JOIN syntax to fetch all required data at once

### 3. Route Handlers

#### Issue: Reading History Route (`src/routes/content.ts`)
**Problem:** The reading history endpoint fetches content data separately for each progress record.

**Affected Method:**
- `GET /user/:userId/history` - Lines 396-426

**Current Code Pattern:**
```typescript
// This causes N+1 queries - each progress record triggers a separate content query
const progressRecords = await db.query.progress.findMany({
  with: {
    content: true // separate query for each progress record
  }
})
```

**Solution:**
1. Use `select()` with `leftJoin()` to fetch progress and content in a single query
2. Project only the required fields to reduce data transfer

#### Issue: User Statistics Route (`src/routes/users.ts`)
**Problem:** Multiple separate count queries for different statistics.

**Affected Method:**
- `GET /:userId/stats` - Lines 203-253

**Current Code Pattern:**
```typescript
// Multiple separate count queries
const contentCount = await db.select({ count: count() }).from(content).where(...)
const progressStats = await db.select({...}).from(progress).where(...)
const highlightsCount = await db.select({ count: count() }).from(highlights).where(...)
const bookmarksCount = await db.select({ count: count() }).from(bookmarks).where(...)
```

**Solution:**
1. Use a single query with conditional aggregation
2. Use `UNION ALL` to combine multiple counts into one query
3. Cache frequently accessed statistics

## Optimization Strategies

### 1. Batch Fetching Pattern
```typescript
// Add to ContentService
private async batchFetchChapters(chapterIds: string[]): Promise<Map<string, any>> {
  if (chapterIds.length === 0) return new Map()
  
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
```

### 2. JOIN-based Queries
```typescript
// Replace findMany with select + join
const results = await this.db.select({
  highlight: highlights,
  content: {
    id: content.id,
    title: content.title,
    author: content.author
  },
  chapter: {
    id: chapters.id,
    title: chapters.title,
    order: chapters.order
  }
})
.from(highlights)
.leftJoin(content, eq(highlights.contentId, content.id))
.leftJoin(chapters, eq(highlights.chapterId, chapters.id))
.where(whereClause)
```

### 3. Database Indexing
**Recommended Indexes:**
```sql
-- For content queries
CREATE INDEX idx_content_is_public ON content(is_public);
CREATE INDEX idx_content_created_by ON content(created_by);
CREATE INDEX idx_content_title ON content(title);

-- For relationship queries
CREATE INDEX idx_highlights_user_id ON highlights(user_id);
CREATE INDEX idx_highlights_content_id ON highlights(content_id);
CREATE INDEX idx_highlights_chapter_id ON highlights(chapter_id);

CREATE INDEX idx_progress_user_id ON progress(user_id);
CREATE INDEX idx_progress_content_id ON progress(content_id);
CREATE INDEX idx_progress_chapter_id ON progress(chapter_id);

CREATE INDEX idx_bookmarks_user_id ON bookmarks(user_id);
CREATE INDEX idx_bookmarks_content_id ON bookmarks(content_id);
CREATE INDEX idx_bookmarks_chapter_id ON bookmarks(chapter_id);

CREATE INDEX idx_chapters_content_id ON chapters(content_id);
CREATE INDEX idx_chapters_order ON chapters(order);
```

### 4. Query Result Caching
**Implementation Strategy:**
```typescript
// Add caching layer for expensive queries
interface CacheService {
  get<T>(key: string): Promise<T | null>
  set<T>(key: string, value: T, ttl: number): Promise<void>
  invalidate(pattern: string): Promise<void>
}

// Cache expensive search results and statistics
const cacheKey = `user_stats:${userId}`
const cachedStats = await this.cache.get(cacheKey)
if (cachedStats) return cachedStats

const stats = await this.calculateUserStats(userId)
await this.cache.set(cacheKey, stats, 300) // 5 minute TTL
```

### 5. Query Performance Monitoring
**Implementation Strategy:**
```typescript
// Add query timing and logging
const startTime = Date.now()
const result = await this.db.query.someQuery()
const duration = Date.now() - startTime

if (duration > 1000) { // Log slow queries
  console.warn(`Slow query detected: ${duration}ms`, {
    query: 'someQuery',
    duration,
    params: queryParams
  })
}
```

## Implementation Priority

### Phase 1: High Impact, Low Risk
1. ✅ **Content Service Batch Fetching** - Add `batchFetchChapters()` and update mapping methods
2. ✅ **Route Handler Optimization** - Fix reading history and user stats endpoints

### Phase 2: Medium Impact, Medium Risk  
1. **Search Service JOINs** - Replace N+1 queries with JOIN-based queries
2. **Database Indexing** - Add indexes for frequently queried fields

### Phase 3: Long-term Improvements
1. **Query Caching** - Implement caching for expensive operations
2. **Performance Monitoring** - Add query timing and slow query detection
3. **Advanced Optimization** - Consider query result pagination and lazy loading

## Expected Performance Improvements

### Before Optimization
- **Reading History**: 1 + N queries (1 progress query + N content queries)
- **User Stats**: 4 separate count queries
- **Highlight Lists**: 1 + N queries (1 highlights query + N chapter queries)
- **Search Results**: 1 + N + M queries (1 main query + N content queries + M chapter queries)

### After Optimization  
- **Reading History**: 1 query (JOIN)
- **User Stats**: 1 query (UNION or conditional aggregation)
- **Highlight Lists**: 2 queries (1 highlights + 1 batch chapter fetch)
- **Search Results**: 1 query (JOIN-based)

### Performance Gains
- **Query Reduction**: 60-80% reduction in database queries
- **Response Time**: 40-60% improvement for list operations
- **Database Load**: Significant reduction in concurrent connections
- **Scalability**: Better performance under high load

## Testing Strategy

### Unit Tests
- Test batch fetching methods return correct data
- Verify JOIN queries return expected results
- Test error handling for failed queries

### Integration Tests  
- Test complete API endpoints with optimized queries
- Verify data consistency after optimizations
- Test performance improvements with realistic data volumes

### Load Tests
- Measure response times before/after optimization
- Test database connection pool usage
- Verify improvements scale with concurrent users

## Risk Assessment

### Low Risk
- Batch fetching in content service (data consistency maintained)
- Route handler JOINs (simpler queries)

### Medium Risk  
- Search service JOINs (complex query restructuring)
- Database indexing (potential index maintenance overhead)

### Mitigation Strategies
- Implement changes incrementally
- Maintain backward compatibility during transition
- Monitor query performance after deployment
- Have rollback plan for each phase

## Next Steps

1. **Review and Approve Plan** - Get stakeholder approval for the optimization strategy
2. **Implement Phase 1** - Start with content service and route handler optimizations
3. **Testing and Validation** - Verify optimizations work correctly and improve performance
4. **Deploy and Monitor** - Deploy to staging, monitor performance, then production
5. **Continue with Phase 2** - Implement search service optimizations and indexing
6. **Long-term Enhancements** - Add caching and monitoring features

## Conclusion

This optimization plan addresses the critical N+1 query issues in the Readera Cloudflare API. By implementing these changes, we can expect significant performance improvements, better scalability, and reduced database load. The phased approach allows for careful testing and validation while minimizing risk to the production system.