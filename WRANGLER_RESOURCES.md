# 🚀 Cloudflare Wrangler Resources Guide

This comprehensive guide covers all aspects of managing Cloudflare resources for the Readera API project, including complete resource creation, cost optimization, development vs production setup, and integration with the existing codebase.

## 📋 Table of Contents

1. [Complete Resource Creation Commands](#complete-resource-creation-commands)
2. [Cost Analysis & Optimization](#cost-analysis--optimization)
3. [Development vs Production Setup](#development-vs-production-setup)
4. [Integration with Existing Codebase](#integration-with-existing-codebase)
5. [Security Best Practices](#security-best-practices)
6. [Testing Procedures](#testing-procedures)
7. [Deployment Checklist](#deployment-checklist)

## 🛠️ Complete Resource Creation Commands

### Prerequisites

```bash
# Install Wrangler CLI
npm install -g @cloudflare/wrangler

# Login to Cloudflare
wrangler login

# Set environment variables
export CLOUDFLARE_ACCOUNT_ID="your-account-id"
export CLOUDFLARE_API_TOKEN="your-api-token"
```

### 1. D1 Database Setup

#### Create Development Database

```bash
# Create the database
wrangler d1 create readwise-dev

# Expected output:
# ⬢  Created DB database readwise-dev
# ⬢  ID: 12345678-1234-1234-1234-123456789012
# ⬢  Use this ID to connect to the database

# Store the ID for later use
export DEV_D1_ID="12345678-1234-1234-1234-123456789012"
```

#### Create Production Database

```bash
# Create the production database
wrangler d1 create readwise-production

# Store the ID for later use
export PROD_D1_ID="87654321-4321-4321-4321-210987654321"
```

#### Apply Initial Migrations

```bash
# Generate migration
bun run db:generate

# Apply to development
bun run db:migrate

# Apply to production (after setting production env vars)
bun run db:migrate:prod
```

### 2. R2 Storage Setup

#### Create Development Bucket

```bash
# Create the bucket
wrangler r2 bucket create readwise-content-dev

# Configure CORS for development
wrangler r2 bucket configure readwise-content-dev \
  --allowed-headers="*" \
  --allowed-methods="GET,PUT,DELETE,HEAD,POST" \
  --allowed-origin="http://localhost:3000,http://127.0.0.1:3000" \
  --max-age-secs=86400

# Set lifecycle rules for development (auto-delete after 30 days)
wrangler r2 object delete --prefix "temp/" --bucket readwise-content-dev
```

#### Create Production Bucket

```bash
# Create the production bucket
wrangler r2 bucket create readwise-content

# Configure CORS for production
wrangler r2 bucket configure readwise-content \
  --allowed-headers="*" \
  --allowed-methods="GET,PUT,DELETE,HEAD,POST" \
  --allowed-origin="https://readwise.com,https://www.readwise.com" \
  --max-age-secs=86400

# Set lifecycle rules for production (auto-delete failed uploads after 7 days)
wrangler r2 object delete --prefix "uploads/incomplete/" --bucket readwise-content
```

### 3. KV Namespace Setup

#### Create Development Namespace

```bash
# Create the namespace
wrangler kv:namespace create "READWISE_CACHE_DEV"

# Expected output:
# ⬢  Success! Created namespace with id 11111111111111111111111111111111

# Store the ID
export DEV_KV_ID="11111111111111111111111111111111"
```

#### Create Production Namespace

```bash
# Create the production namespace
wrangler kv:namespace create "READWISE_CACHE_PROD"

# Store the ID
export PROD_KV_ID="22222222222222222222222222222222"
```

### 4. Queue Setup

#### Create Development Queue

```bash
# Create the queue
wrangler queues create readwise-jobs

# Create dead letter queue for failed jobs
wrangler queues create readwise-jobs-dlq

# Configure queue settings
wrangler queues update readwise-jobs \
  --max-batch-size=10 \
  --max-batch-timeout=30 \
  --dead-letter-queue=readwise-jobs-dlq
```

#### Create Production Queue

```bash
# Create the production queue
wrangler queues create readwise-jobs-prod

# Create production dead letter queue
wrangler queues create readwise-jobs-prod-dlq

# Configure production queue settings
wrangler queues update readwise-jobs-prod \
  --max-batch-size=50 \
  --max-batch-timeout=60 \
  --dead-letter-queue=readwise-jobs-prod-dlq
```

### 5. Complete Environment Configuration

#### Development Environment

```bash
# Set environment variables
wrangler vars set ENVIRONMENT --env development --value development
wrangler vars set FRONTEND_URL --env development --value "http://localhost:3000"
wrangler vars set CLOUDFLARE_R2_BUCKET --env development --value "readwise-content-dev"
wrangler vars set CLOUDFLARE_ACCOUNT_ID --env development --value "$CLOUDFLARE_ACCOUNT_ID"
wrangler vars set CLOUDFLARE_D1_DATABASE_ID --env development --value "$DEV_D1_ID"

# Set secrets
echo "your-jwt-secret-key-here" | wrangler secret put JWT_SECRET --env development
echo "your-jwt-refresh-secret-key-here" | wrangler secret put JWT_REFRESH_SECRET --env development

# Optional: Set email and monitoring secrets
echo "your-resend-api-key" | wrangler secret put RESEND_API_KEY --env development
echo "https://your-sentry-dsn@sentry.io/project-id" | wrangler secret put SENTRY_DSN --env development
```

#### Production Environment

```bash
# Set environment variables
wrangler vars set ENVIRONMENT --env production --value production
wrangler vars set FRONTEND_URL --env production --value "https://readwise.com"
wrangler vars set CLOUDFLARE_R2_BUCKET --env production --value "readwise-content"
wrangler vars set CLOUDFLARE_ACCOUNT_ID --env production --value "$CLOUDFLARE_ACCOUNT_ID"
wrangler vars set CLOUDFLARE_D1_DATABASE_ID --env production --value "$PROD_D1_ID"

# Set secrets (use real values in production)
echo "your-production-jwt-secret-key" | wrangler secret put JWT_SECRET --env production
echo "your-production-jwt-refresh-secret-key" | wrangler secret put JWT_REFRESH_SECRET --env production
echo "your-production-resend-api-key" | wrangler secret put RESEND_API_KEY --env production
echo "https://your-production-sentry-dsn@sentry.io/project-id" | wrangler secret put SENTRY_DSN --env production
echo "sk_live_your-stripe-secret-key" | wrangler secret put STRIPE_SECRET_KEY --env production
echo "whsec_your-stripe-webhook-secret" | wrangler secret put STRIPE_WEBHOOK_SECRET --env production
```

## 💰 Cost Analysis & Optimization

### Resource Cost Breakdown

| Resource | Development Cost | Production Cost | Monthly Estimate |
|----------|------------------|-----------------|------------------|
| **D1 Database** | $5/month (first 1M reads free) | $20-50/month | $25-55 |
| **R2 Storage** | $0.015/GB + $0.01/10k reads | $0.015/GB + $0.01/10k reads | $5-50 |
| **KV Namespace** | $0.50/million reads | $0.50/million reads | $1-10 |
| **Queues** | $0.50/million operations | $0.50/million operations | $1-5 |
| **Workers** | 100k requests free | Pay-as-you-go | $0-10 |
| **Total** | - | - | **$32-120** |

### Cost Optimization Strategies

#### 1. D1 Database Optimization

```sql
-- Index optimization for common queries
CREATE INDEX idx_content_user_id ON content(user_id);
CREATE INDEX idx_content_created_at ON content(created_at);
CREATE INDEX idx_highlights_content_id ON highlights(content_id);
CREATE INDEX idx_progress_user_content ON progress(user_id, content_id);

-- Archive old data (keep only last 2 years)
DELETE FROM progress WHERE created_at < datetime('now', '-2 years');
DELETE FROM highlights WHERE created_at < datetime('now', '-2 years');
```

#### 2. R2 Storage Optimization

```bash
# Set lifecycle rules to auto-delete old files
wrangler r2 object delete --prefix "temp/" --bucket readwise-content --older-than 7

# Compress files before upload
gzip -r uploads/

# Use appropriate cache headers
wrangler r2 object put --cache-control "public, max-age=31536000" file.key
```

#### 3. KV Cache Optimization

```typescript
// Cache frequently accessed data
export class OptimizedCacheService {
  async getCachedUser(userId: string): Promise<User | null> {
    // Try cache first
    let user = await this.get<User>(`user:${userId}`);
    if (user) return user;

    // Fetch from database
    user = await this.db.query.users.findFirst({
      where: eq(users.id, userId)
    });

    // Cache for 1 hour
    if (user) {
      await this.set(`user:${userId}`, user, 3600);
    }

    return user;
  }
}
```

#### 4. Queue Optimization

```typescript
// Batch processing for better efficiency
export class BatchFileProcessor {
  async processBatch(jobs: FileProcessingJob[]): Promise<void> {
    // Process multiple jobs in a single execution
    const results = await Promise.allSettled(
      jobs.map(job => this.processJob(job))
    );

    // Handle failures
    results.forEach((result, index) => {
      if (result.status === 'rejected') {
        console.error(`Job ${index} failed:`, result.reason);
      }
    });
  }
}
```

### Monthly Cost Monitoring

```bash
# Check D1 usage
wrangler d1 execute readwise-production --command "SELECT COUNT(*) FROM content;"

# Check R2 storage usage
wrangler r2 object list --bucket readwise-content | wc -l

# Check KV usage
wrangler kv:namespace get-stats --binding READWISE_CACHE_PROD

# Check Queue usage
wrangler queues get-stats --queue readwise-jobs-prod
```

## 🏗️ Development vs Production Setup

### Key Differences

| Aspect | Development | Production |
|--------|-------------|------------|
| **Database** | readwise-dev | readwise-production |
| **R2 Bucket** | readwise-content-dev | readwise-content |
| **KV Namespace** | READWISE_CACHE_DEV | READWISE_CACHE_PROD |
| **Queue** | readwise-jobs | readwise-jobs-prod |
| **CORS** | localhost:3000 | readwise.com |
| **Rate Limits** | Higher limits | Stricter limits |
| **Logging** | Debug level | Error level |
| **Error Handling** | Detailed errors | User-friendly errors |
| **Monitoring** | Optional | Required |

### Development Setup

```toml
# wrangler.toml - Development
[env.development]
name = "readwise-api-dev"
workers_dev = true

# D1
[[env.development.d1_databases]]
binding = "DB"
database_name = "readwise-dev"
database_id = "${DEV_D1_ID}"

# R2
[[env.development.r2_buckets]]
binding = "R2"
bucket_name = "readwise-content-dev"

# KV
[[env.development.kv_namespaces]]
binding = "KV"
id = "${DEV_KV_ID}"
preview_id = "${DEV_KV_ID}"

# Queue
[[env.development.queues.producers]]
binding = "QUEUE"
queue = "readwise-jobs"

[[env.development.queues.consumers]]
queue = "readwise-jobs"
max_batch_size = 10
max_batch_timeout = 30
dead_letter_queue = "readwise-jobs-dlq"

# Variables
[env.development.vars]
ENVIRONMENT = "development"
FRONTEND_URL = "http://localhost:3000"
LOG_LEVEL = "debug"
```

### Production Setup

```toml
# wrangler.toml - Production
[env.production]
name = "readwise-api"
route = { pattern = "api.readwise.com/*", zone_name = "readwise.com" }

# D1
[[env.production.d1_databases]]
binding = "DB"
database_name = "readwise-production"
database_id = "${PROD_D1_ID}"

# R2
[[env.production.r2_buckets]]
binding = "R2"
bucket_name = "readwise-content"

# KV
[[env.production.kv_namespaces]]
binding = "KV"
id = "${PROD_KV_ID}"

# Queue
[[env.production.queues.producers]]
binding = "QUEUE"
queue = "readwise-jobs-prod"

[[env.production.queues.consumers]]
queue = "readwise-jobs-prod"
max_batch_size = 50
max_batch_timeout = 60
dead_letter_queue = "readwise-jobs-prod-dlq"

# Variables
[env.production.vars]
ENVIRONMENT = "production"
FRONTEND_URL = "https://readwise.com"
LOG_LEVEL = "error"
```

### Environment-Specific Configuration

```typescript
// src/config/environment.ts
export interface EnvironmentConfig {
  environment: 'development' | 'production';
  frontendUrl: string;
  logLevel: 'debug' | 'info' | 'warn' | 'error';
  rateLimits: {
    windowMs: number;
    maxRequests: number;
  };
  features: {
    emailNotifications: boolean;
    monitoring: boolean;
    payments: boolean;
  };
}

export function getConfig(env: string): EnvironmentConfig {
  if (env === 'production') {
    return {
      environment: 'production',
      frontendUrl: process.env.FRONTEND_URL || 'https://readwise.com',
      logLevel: 'error',
      rateLimits: {
        windowMs: 900000, // 15 minutes
        maxRequests: 100
      },
      features: {
        emailNotifications: true,
        monitoring: true,
        payments: true
      }
    };
  }

  return {
    environment: 'development',
    frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000',
    logLevel: 'debug',
    rateLimits: {
      windowMs: 900000,
      maxRequests: 1000 // Higher limit for development
    },
    features: {
      emailNotifications: false,
      monitoring: false,
      payments: false
    }
  };
}
```

## 🔗 Integration with Existing Codebase

### 1. Service Layer Integration

```typescript
// src/services/index.ts
import { FileService } from './file-service';
import { CacheService } from './cache-service';
import { FileProcessor } from './file-processor';
import { Database } from '../db';

export interface Services {
  fileService: FileService;
  cacheService: CacheService;
  fileProcessor: FileProcessor;
  db: Database;
}

export function initializeServices(env: any): Services {
  return {
    fileService: new FileService(env.R2),
    cacheService: new CacheService(env.KV),
    fileProcessor: new FileProcessor(env.QUEUE),
    db: drizzle(env.DB)
  };
}
```

### 2. Middleware Integration

```typescript
// src/middleware/services.ts
import { Hono } from 'hono';
import { initializeServices } from '../services';

export function setupServices(app: Hono) {
  app.use('*', async (c: any, next: any) => {
    const services = initializeServices(c.env);
    c.set('services', services);
    await next();
  });
}
```

### 3. Route Integration

```typescript
// src/routes/upload.ts
import { Hono } from 'hono';

export const uploadRoutes = new Hono();

uploadRoutes.post('/', async (c: any) => {
  const { fileService, cacheService, fileProcessor, db } = c.get('services');
  const userId = c.get('userId');
  
  try {
    const file = await c.req.parseBody();
    
    // Upload to R2
    const uploadResult = await fileService.uploadFile(
      file, 
      userId, 
      file.type
    );
    
    // Cache upload info
    await cacheService.set(`upload:${uploadResult.key}`, {
      userId,
      fileName: file.name,
      uploadedAt: new Date().toISOString(),
      status: 'uploaded'
    }, 3600);
    
    // Queue for processing
    await fileProcessor.enqueueJob({
      userId,
      fileKey: uploadResult.key,
      fileName: file.name,
      contentType: file.type
    });
    
    return c.json({
      success: true,
      data: uploadResult
    });
  } catch (error) {
    console.error('Upload failed:', error);
    return c.json({
      success: false,
      message: 'Upload failed',
      error: error.message
    }, 500);
  }
});
```

### 4. Database Schema Integration

```typescript
// src/db/schema.ts
import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core';

// Content table
export const content = sqliteTable('content', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId: text('user_id').notNull(),
  title: text('title').notNull(),
  author: text('author'),
  contentType: text('content_type').notNull(), // 'epub', 'pdf'
  fileKey: text('file_key').notNull(), // R2 object key
  fileSize: integer('file_size'),
  pageCount: integer('page_count'),
  status: text('status').notNull().default('uploaded'), // 'uploaded', 'processing', 'completed', 'failed'
  metadata: text('metadata', { mode: 'json' }), // JSON string of metadata
  createdAt: integer('created_at', { mode: 'timestamp' }).$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).$onUpdateFn(() => new Date())
});

// Progress tracking
export const progress = sqliteTable('progress', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId: text('user_id').notNull(),
  contentId: text('content_id').notNull(),
  currentPage: integer('current_page'),
  progressPercent: real('progress_percent'),
  lastReadAt: integer('last_read_at', { mode: 'timestamp' }).$defaultFn(() => new Date()),
  readingTime: integer('reading_time'), // in seconds
  finishedAt: integer('finished_at', { mode: 'timestamp' })
});

// Create indexes for performance
export const indexes = [
  'CREATE INDEX idx_content_user_id ON content(user_id)',
  'CREATE INDEX idx_content_status ON content(status)',
  'CREATE INDEX idx_progress_user_content ON progress(user_id, content_id)',
  'CREATE INDEX idx_progress_last_read ON progress(lastReadAt DESC)'
];
```

### 5. Error Handling Integration

```typescript
// src/lib/error-handler.ts
import { Hono } from 'hono';

export function setupErrorHandling(app: Hono) {
  app.onError(async (err, c) => {
    const env = c.get('env') as any;
    const services = c.get('services') as any;
    
    // Log error
    console.error('Request failed:', err);
    
    // Report to monitoring (production only)
    if (env.ENVIRONMENT === 'production' && services?.monitoring) {
      await services.monitoring.reportError(err, {
        url: c.req.url,
        method: c.req.method,
        userAgent: c.req.header('user-agent'),
        ip: c.req.header('cf-connecting-ip')
      });
    }
    
    // Return user-friendly error
    return c.json({
      success: false,
      message: 'An unexpected error occurred',
      code: 'INTERNAL_ERROR'
    }, 500);
  });
}
```

## 🔒 Security Best Practices

### 1. Secrets Management

```bash
# Use strong, unique secrets for each environment
openssl rand -base64 32  # Generate JWT secret
openssl rand -base64 32  # Generate refresh token secret

# Store secrets securely
wrangler secret put JWT_SECRET
wrangler secret put JWT_REFRESH_SECRET

# Never commit secrets to version control
echo ".env" >> .gitignore
echo "*.key" >> .gitignore
echo "*.pem" >> .gitignore
```

### 2. CORS Configuration

```typescript
// src/middleware/cors.ts
import { Hono } from 'hono';

export function setupCORS(app: Hono, allowedOrigins: string[]) {
  app.use('*', async (c: any, next: any) => {
    const origin = c.req.header('origin');
    
    if (origin && allowedOrigins.includes(origin)) {
      c.header('Access-Control-Allow-Origin', origin);
    }
    
    c.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    c.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
    c.header('Access-Control-Allow-Credentials', 'true');
    
    if (c.req.method === 'OPTIONS') {
      return c.text('', 200);
    }
    
    await next();
  });
}
```

### 3. Rate Limiting

```typescript
// src/middleware/rate-limit.ts
import { Hono } from 'hono';

interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
  skipSuccessfulRequests?: boolean;
}

export function setupRateLimit(app: Hono, config: RateLimitConfig) {
  const requests = new Map<string, { count: number; resetTime: number }>();
  
  app.use('*', async (c: any, next: any) => {
    const ip = c.req.header('cf-connecting-ip') || c.req.ip;
    const now = Date.now();
    const windowStart = Math.floor(now / config.windowMs) * config.windowMs;
    
    const clientStats = requests.get(ip);
    
    if (!clientStats || clientStats.resetTime <= now) {
      requests.set(ip, { count: 1, resetTime: windowStart + config.windowMs });
      await next();
      return;
    }
    
    if (clientStats.count >= config.maxRequests) {
      return c.json({
        success: false,
        message: 'Too many requests, please try again later',
        code: 'RATE_LIMIT_EXCEEDED'
      }, 429);
    }
    
    clientStats.count++;
    await next();
  });
}
```

### 4. Input Validation

```typescript
// src/lib/validators.ts
import { z } from 'zod';

export const fileUploadSchema = z.object({
  body: z.object({
    fileName: z.string().min(1, 'File name is required'),
    contentType: z.enum(['epub', 'pdf'], {
      errorMap: () => ({ message: 'Invalid file type' })
    })
  }),
  files: z.object({
    file: z.any().refine(file => file.size > 0, 'File is required')
  })
});

export const userSchema = z.object({
  body: z.object({
    email: z.string().email('Invalid email format'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    name: z.string().min(2, 'Name must be at least 2 characters')
  })
});
```

### 5. Database Security

```sql
-- Use parameterized queries (already handled by Drizzle ORM)
-- Never use string concatenation in queries

-- Example of secure query with Drizzle
const user = await db.select()
  .from(users)
  .where(eq(users.id, userId))  -- Safe: parameterized
  .limit(1);

-- Example of INSECURE query (don't do this)
-- const user = await db.execute(`SELECT * FROM users WHERE id = ${userId}`);
```

## 🧪 Testing Procedures

### 1. Local Development Testing

```bash
# Start development server
bun run dev

# Test database connection
curl http://localhost:3000/health

# Test file upload
curl -X POST \
  -F "file=@test.epub" \
  -H "Authorization: Bearer your-jwt-token" \
  http://localhost:3000/api/v1/upload

# Test cache functionality
curl -X GET \
  -H "Authorization: Bearer your-jwt-token" \
  http://localhost:3000/api/v1/cache/test

# Test queue processing
curl -X POST \
  -H "Authorization: Bearer your-jwt-token" \
  -H "Content-Type: application/json" \
  -d '{"jobType": "file-processing", "data": {"fileKey": "test-key"}}' \
  http://localhost:3000/api/v1/queue/test
```

### 2. Integration Testing

```typescript
// test/integration.test.ts
import { describe, it, expect } from 'vitest';
import { app } from '../src/index';

describe('Integration Tests', () => {
  it('should handle complete file upload flow', async () => {
    // 1. Upload file
    const uploadResponse = await app.request('/api/v1/upload', {
      method: 'POST',
      body: createFormData(),
      headers: { 'Authorization': 'Bearer test-token' }
    });

    expect(uploadResponse.status).toBe(200);
    const uploadData = await uploadResponse.json();

    // 2. Check file in R2
    const fileResponse = await app.request(`/api/v1/files/${uploadData.data.key}`, {
      method: 'GET',
      headers: { 'Authorization': 'Bearer test-token' }
    });

    expect(fileResponse.status).toBe(200);

    // 3. Check cache
    const cacheResponse = await app.request('/api/v1/cache/test', {
      method: 'GET',
      headers: { 'Authorization': 'Bearer test-token' }
    });

    expect(cacheResponse.status).toBe(200);
  });

  it('should handle queue processing', async () => {
    const job = {
      userId: 'test-user',
      fileKey: 'test-file-key',
      fileName: 'test.epub',
      contentType: 'application/epub+zip'
    };

    const response = await app.request('/api/v1/queue/process', {
      method: 'POST',
      body: JSON.stringify(job),
      headers: { 
        'Content-Type': 'application/json',
        'Authorization': 'Bearer test-token'
      }
    });

    expect(response.status).toBe(200);
  });
});
```

### 3. Production Testing

```bash
# Test production deployment
curl https://api.readwise.com/health

# Test CORS
curl -H "Origin: https://readwise.com" \
     -H "Access-Control-Request-Method: POST" \
     -H "Access-Control-Request-Headers: Content-Type" \
     -X OPTIONS https://api.readwise.com/

# Test rate limiting
for i in {1..150}; do curl -s -o /dev/null -w "%{http_code}\n" \
  -H "Authorization: Bearer test-token" \
  https://api.readwise.com/api/v1/test; done

# Test database performance
wrangler d1 execute readwise-production \
  --command "EXPLAIN QUERY PLAN SELECT * FROM content WHERE user_id = 'test-user';"
```

### 4. Load Testing

```bash
# Install artillery
npm install -g artillery

# Create load test config
cat > load-test.yml << EOF
config:
  target: 'https://api.readwise.com'
  phases:
    - duration: 60
      arrivalRate: 10
    - duration: 120
      arrivalRate: 50
    - duration: 60
      arrivalRate: 100
scenarios:
  - name: "File Upload Flow"
    weight: 70
    flow:
      - post:
          url: "/api/v1/upload"
          headers:
            Authorization: "Bearer test-token"
          formData:
            file: "@test.epub"
  - name: "Content Retrieval"
    weight: 30
    flow:
      - get:
          url: "/api/v1/content"
          headers:
            Authorization: "Bearer test-token"
EOF

# Run load test
artillery run load-test.yml
```

## 🚀 Deployment Checklist

### Pre-Deployment

- [ ] All placeholder IDs replaced in `wrangler.toml`
- [ ] Environment variables configured for production
- [ ] Secrets set using `wrangler secret put`
- [ ] CORS configured for production domain
- [ ] Database migrations applied
- [ ] R2 bucket configured with proper CORS
- [ ] KV namespaces created and configured
- [ ] Queues created and configured
- [ ] Rate limiting configured
- [ ] Monitoring and logging configured

### Deployment Steps

```bash
# 1. Build the application
bun run build

# 2. Deploy to development
wrangler publish --env development

# 3. Run integration tests
bun test:integration

# 4. Deploy to production
wrangler publish --env production

# 5. Verify deployment
curl https://api.readwise.com/health

# 6. Run production tests
bun test:production

# 7. Monitor for errors
wrangler tail --env production
```

### Post-Deployment

- [ ] Health check endpoints responding
- [ ] Database connections working
- [ ] R2 uploads functioning
- [ ] KV cache working
- [ ] Queue processing active
- [ ] Monitoring dashboards showing data
- [ ] Error rates within acceptable limits
- [ ] Performance metrics within SLA
- [ ] Security headers properly configured
- [ ] CORS working correctly

### Rollback Plan

```bash
# If issues occur, rollback to previous version
wrangler rollback --env production

# Check rollback status
wrangler deployments --env production

# Monitor rollback
wrangler tail --env production
```

## 📞 Support & Troubleshooting

### Common Issues

1. **Deployment fails with "Resource not found"**
   - Check that all resource IDs are correctly set in `wrangler.toml`
   - Verify resources exist in Cloudflare dashboard

2. **CORS errors in browser**
   - Check CORS configuration in `wrangler.toml` and R2 bucket
   - Verify `Access-Control-Allow-Origin` header

3. **Rate limiting too aggressive**
   - Adjust rate limit settings in middleware
   - Monitor actual traffic patterns

4. **Database connection issues**
   - Verify D1 database ID and API token
   - Check database quota and limits

5. **R2 upload failures**
   - Check bucket permissions and CORS
   - Verify file size limits

### Getting Help

- **Documentation**: [Cloudflare Workers Docs](https://developers.cloudflare.com/workers/)
- **Community**: [Cloudflare Community](https://community.cloudflare.com/)
- **Support**: Create issue in repository with:
  - Environment details
  - Error messages
  - Steps to reproduce
  - Relevant logs

---

**Note**: This guide provides comprehensive setup instructions. Always test changes in development before applying to production. Monitor resource usage and costs regularly to optimize performance and expenses.
