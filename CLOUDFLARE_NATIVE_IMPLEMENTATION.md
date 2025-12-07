# Cloudflare-Native Implementation Guide

This document outlines the implementation of Cloudflare-native alternatives for paid services, enabling the application to run on the free Cloudflare Workers tier.

## Overview

The following paid services have been replaced with D1-based alternatives:

1. **Sentry (Error Tracking)** → D1 Error Logs
2. **R2 (File Storage)** → D1 File Storage
3. **Queues (Background Processing)** → D1 Job Queue + Cron Triggers

## Implementation Details

### 1. D1 Error Tracking Service

**Location**: [`src/services/error-tracking-service.ts`](src/services/error-tracking-service.ts)

**Database Table**: `error_logs`

**Features**:
- Structured error logging with levels (error, warning, info)
- Context and metadata storage
- Error statistics and analytics
- User tracking and environment filtering
- Automatic cleanup of old errors

**API Endpoints**:
```typescript
// Log an error
await errorService.logError({
  message: 'Error message',
  level: 'error',
  stack: error.stack,
  context: { userId, url, userAgent },
  environment: 'production',
  tags: ['api', 'database']
});

// Get error statistics
const stats = await errorService.getErrorStats(startDate, endDate, environment);

// Get error list
const errors = await errorService.getErrors(limit, offset, level, environment, userId);
```

### 2. D1 File Storage Service

**Location**: [`src/services/d1-file-storage.ts`](src/services/d1-file-storage.ts)

**Database Table**: `file_storage`

**Features**:
- File upload/download using D1 BLOB storage
- Automatic file chunking for files > 256KB
- File metadata and search capabilities
- User-based file organization
- Storage statistics and quotas

**File Limits**:
- Maximum file size: 1MB (D1 BLOB limit)
- Supported types: EPUB, PDF, Markdown, Text
- Chunk size: 256KB for large files

**API Endpoints**:
```typescript
// Upload file
const result = await fileStorage.uploadFile(
  fileName, fileType, fileBuffer, userId, metadata
);

// Download file
const buffer = await fileStorage.downloadFile(fileKey);

// List user files
const files = await fileStorage.listUserFiles(userId, limit, offset);

// Search files
const results = await fileStorage.searchFiles(userId, query, fileType);
```

### 3. D1 Job Queue Service

**Location**: [`src/services/job-queue-service.ts`](src/services/job-queue-service.ts)

**Database Table**: `job_queue`

**Features**:
- Priority-based job scheduling
- Automatic retry logic with exponential backoff
- Job status tracking (pending, processing, completed, failed)
- Batch processing for efficiency
- Automatic cleanup of old jobs

**Job Types**:
- `file_processing`: Process uploaded files (EPUB/PDF parsing)

**API Endpoints**:
```typescript
// Enqueue job
const jobId = await jobQueue.enqueueJob(payload, priority);

// Process jobs
const processed = await jobQueue.processNextBatch();

// Get job status
const status = await jobQueue.getJobStatus(jobId);

// Get queue statistics
const stats = await jobQueue.getQueueStats();
```

### 4. Cron-Based Background Processing

**Location**: [`src/workers/cron-worker.ts`](src/workers/cron-worker.ts)

**Configuration**: [`wrangler.toml`](wrangler.toml)

**Features**:
- Scheduled job processing using Cloudflare Cron Triggers
- Development: Every 30 seconds (`*/30 * * * *`)
- Production: Every 5 minutes (`*/5 * * * *`)
- Automatic error tracking and logging
- Job cleanup and maintenance

**Cron Schedule**:
```toml
# Development
[[env.development.cron_triggers]]
pattern = "*/30 * * * *"

# Production
[[env.production.cron_triggers]]
pattern = "*/5 * * * *"
```

## Database Schema

### Error Logs Table
```sql
CREATE TABLE error_logs (
    id TEXT PRIMARY KEY,
    message TEXT NOT NULL,
    level TEXT NOT NULL DEFAULT 'error',
    stack TEXT,
    context TEXT, -- JSON
    userId TEXT REFERENCES users(id),
    url TEXT,
    userAgent TEXT,
    ipAddress TEXT,
    environment TEXT NOT NULL DEFAULT 'development',
    tags TEXT, -- JSON array
    createdAt INTEGER NOT NULL,
    metadata TEXT -- JSON
);
```

### File Storage Table
```sql
CREATE TABLE file_storage (
    id TEXT PRIMARY KEY,
    fileKey TEXT NOT NULL UNIQUE,
    fileName TEXT NOT NULL,
    fileType TEXT NOT NULL,
    fileSize INTEGER NOT NULL,
    content TEXT, -- BLOB as base64
    chunks TEXT, -- JSON array of chunks
    chunkCount INTEGER NOT NULL DEFAULT 1,
    uploadedBy TEXT REFERENCES users(id),
    createdAt INTEGER NOT NULL,
    updatedAt INTEGER NOT NULL,
    metadata TEXT -- JSON
);
```

### Job Queue Table
```sql
CREATE TABLE job_queue (
    id TEXT PRIMARY KEY,
    jobType TEXT NOT NULL,
    payload TEXT NOT NULL, -- JSON
    status TEXT NOT NULL DEFAULT 'pending',
    priority INTEGER NOT NULL DEFAULT 0,
    attempts INTEGER NOT NULL DEFAULT 0,
    maxAttempts INTEGER NOT NULL DEFAULT 3,
    error TEXT,
    scheduledAt INTEGER NOT NULL,
    startedAt INTEGER,
    completedAt INTEGER,
    createdAt INTEGER NOT NULL,
    updatedAt INTEGER NOT NULL,
    metadata TEXT, -- JSON
    userId TEXT REFERENCES users(id)
);
```

## Migration

### Database Migration
**Location**: [`drizzle/0001_cloudflare_native_services.sql`](drizzle/0001_cloudflare_native_services.sql)

Run the migration:
```bash
# Development
bun run db:migrate

# Production
bun run db:migrate:prod
```

### Updated File Service
**Location**: [`src/services/file-service.ts`](src/services/file-service.ts)

The file service has been updated to use D1 storage instead of R2:
- `uploadFile()`: Now uses D1FileStorageService
- `downloadFile()`: Returns direct API endpoints
- `processFile()`: Uses JobQueueService for background processing
- `getUserFiles()`: Lists files from D1 storage

### Updated Error Middleware
**Location**: [`src/middleware/error.ts`](src/middleware/error.ts)

The error middleware now tracks errors in D1:
- Automatic error logging with context
- Environment and user tracking
- Structured error data with metadata
- Integration with audit logging

## Cost Savings

### Before (Paid Services)
- **R2 Storage**: $0.015/GB/month + $0.01/request
- **Queues**: $0.50/million operations
- **Sentry**: $26/month (starter plan)

### After (Free Tier)
- **D1 Database**: Free (included in Workers)
- **Cron Triggers**: Free
- **KV Storage**: Free (existing)

**Estimated Monthly Savings**: $26-50+

## Performance Considerations

### File Storage
- **Pros**: 
  - No external API calls
  - Direct database access
  - Simplified architecture
- **Cons**:
  - 1MB file size limit
  - Higher database storage usage
  - No CDN caching for files

### Background Processing
- **Pros**:
  - Predictable execution schedule
  - No queue service costs
  - Full control over processing logic
- **Cons**:
  - Less real-time than push queues
  - Limited to cron schedule intervals

### Error Tracking
- **Pros**:
  - Full data ownership
  - No external dependencies
  - Custom error analysis
- **Cons**:
  - No advanced alerting
  - Limited search capabilities
  - No error grouping

## Monitoring and Maintenance

### Error Monitoring
```typescript
// Get error statistics
const stats = await errorService.getErrorStats(
  new Date(Date.now() - 24 * 60 * 60 * 1000), // Last 24 hours
  new Date(),
  'production'
);

console.log(`Errors today: ${stats.errors}`);
console.log(`Unique users affected: ${stats.uniqueUsers}`);
```

### Storage Monitoring
```typescript
// Get storage statistics
const stats = await fileStorage.getStorageStats(userId);

console.log(`Total files: ${stats.totalFiles}`);
console.log(`Total size: ${stats.totalSize} bytes`);
```

### Job Queue Monitoring
```typescript
// Get queue statistics
const stats = await jobQueue.getQueueStats();

console.log(`Pending jobs: ${stats.pending}`);
console.log(`Failed jobs: ${stats.failed}`);
console.log(`Processing rate: ${stats.completed} jobs`);
```

## Future Enhancements

1. **File Storage Optimization**:
   - Implement file compression
   - Add file deduplication
   - Consider hybrid storage (small files in D1, large files in R2)

2. **Error Tracking Enhancement**:
   - Add error alerting via email
   - Implement error rate limiting
   - Create error dashboards

3. **Job Queue Enhancement**:
   - Add job dependencies
   - Implement job priorities
   - Add job progress tracking

4. **Performance Monitoring**:
   - Add request/response time tracking
   - Implement performance metrics
   - Create system health checks

## Testing

### Unit Tests
```bash
# Run all tests
bun test

# Run specific test files
bun test src/services/error-tracking-service.test.ts
bun test src/services/d1-file-storage.test.ts
bun test src/services/job-queue-service.test.ts
```

### Integration Tests
```bash
# Test file upload/download
curl -X POST http://localhost:8787/upload/file \
  -F "file=@test.epub" \
  -H "X-User-Id: user-123"

# Test error tracking
curl -X POST http://localhost:8787/test/error \
  -H "Content-Type: application/json" \
  -d '{"message": "Test error"}'

# Test job processing
curl -X POST http://localhost:8787/jobs/process \
  -H "Content-Type: application/json" \
  -d '{"type": "file_processing", "data": {"fileKey": "test-key"}}'
```

## Conclusion

This Cloudflare-native implementation successfully replaces paid services with free D1-based alternatives, reducing costs while maintaining functionality. The implementation provides:

- ✅ Zero-cost error tracking and monitoring
- ✅ File storage without R2 dependency  
- ✅ Background processing without Queues
- ✅ Full compatibility with free Cloudflare Workers plan
- ✅ Structured data and easy querying
- ✅ Customizable error handling and job processing

The solution is production-ready and provides a solid foundation for scaling within Cloudflare's free tier limitations.