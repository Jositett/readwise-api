# 📋 Cloudflare Resources Setup Guide

This comprehensive guide ensures your Cloudflare Workers project is properly configured with all required resources: D1 database, R2 storage, KV caching, Queues for background processing, and environment configuration.

## 🚨 Important Notice: Placeholder IDs

**This project contains placeholder resource IDs that MUST be replaced with real Cloudflare resource IDs before deployment.**

Current placeholder IDs in [`wrangler.toml`](wrangler.toml):
- `your-dev-database-id` - Replace with your D1 database ID
- `your-dev-kv-id` - Replace with your KV namespace ID
- `your-prod-database-id` - Replace with your production D1 database ID
- `your-prod-kv-id` - Replace with your production KV namespace ID

**Failure to replace these placeholders will result in deployment failures.**

## 📦 Complete Resource Overview

### Required Cloudflare Resources

| Resource | Purpose | Development | Production | Cost |
|----------|---------|-------------|------------|------|
| **D1 Database** | User data, content metadata, progress tracking | `readwise-dev` | `readwise-production` | $5-50/month |
| **R2 Storage** | File storage for EPUB/PDF uploads | `readwise-content-dev` | `readwise-content` | $0.015/GB/month |
| **KV Namespace** | Caching, user sessions, configuration | `readwise-cache-dev` | `readwise-cache` | $0.50/million reads |
| **Queues** | Background file processing | `readwise-jobs` | `readwise-jobs-prod` | $0.50/million operations |

### Environment Variables & Secrets

The project requires these environment variables and secrets to be configured:

#### Environment Variables (Non-Secret)
```env
# Application
ENVIRONMENT=development
FRONTEND_URL=http://localhost:3000

# Cloudflare Resources
CLOUDFLARE_ACCOUNT_ID=your-account-id
CLOUDFLARE_D1_DATABASE_ID=your-database-id
CLOUDFLARE_R2_BUCKET=readwise-content-dev
```

#### Secrets (Set via `wrangler secret put`)
```env
# Authentication
JWT_SECRET=your-super-secret-jwt-key-here
JWT_REFRESH_SECRET=your-super-secret-refresh-key-here

# Email (Optional)
RESEND_API_KEY=your-resend-api-key

# Monitoring (Optional)
SENTRY_DSN=https://your-sentry-dsn@sentry.io/project-id

# Payments (Optional)
STRIPE_SECRET_KEY=sk_test_your-stripe-secret-key
STRIPE_WEBHOOK_SECRET=whsec_your-webhook-secret
```

## 🚀 Quick Verification

Run the comprehensive verification script to check all your Cloudflare resource setup:

```bash
bun run verify:d1
```

This script will:

- ✅ Verify D1 module imports
- ✅ Check all required files exist
- ✅ Test TypeScript compilation
- ✅ Test database connection
- ✅ Validate schema structure
- ✅ Verify migration support
- ✅ Check R2 bucket configuration
- ✅ Verify KV namespace setup
- ✅ Test Queue configuration
- ✅ Validate environment variables

## 🔧 Configuration Files

### 1. TypeScript Configuration (`tsconfig.json`)

```json
{
  "compilerOptions": {
    "module": "ESNext",
    "moduleResolution": "bundler",
    "target": "ESNext",
    "types": ["@cloudflare/workers-types", "node", "bun-types"],
    "strict": true,
    "skipLibCheck": false,
    "paths": {
      "@/*": ["src/*"]
    }
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist"]
}
```

### 2. Drizzle Configuration (`drizzle.config.ts`)

```typescript
import type { Config } from 'drizzle-kit';

const isDevelopment = process.env.NODE_ENV === 'development';

export default {
  schema: './src/db/schema.ts',
  out: './src/db/migrations',
  dialect: 'sqlite',
  driver: isDevelopment ? 'better-sqlite' : 'd1-http',
  dbCredentials: isDevelopment
    ? { url: './local.db' }
    : {
        accountId: process.env.CLOUDFLARE_ACCOUNT_ID || '',
        databaseId: process.env.CLOUDFLARE_D1_DATABASE_ID || '',
        token: process.env.CLOUDFLARE_API_TOKEN || '',
      },
} satisfies Config;
```

### 3. Environment Variables Configuration

Create a `.env` file in your project root:

```env
# Application
NODE_ENV=development
PORT=3000
ENVIRONMENT=development
FRONTEND_URL=http://localhost:3000

# Database
DATABASE_URL="mysql://user:password@host:port/database"

# Authentication
JWT_SECRET=your-super-secret-jwt-key-here
JWT_REFRESH_SECRET=your-super-secret-refresh-key-here
JWT_EXPIRES_IN=15m
REFRESH_TOKEN_EXPIRES_IN=7d
BCRYPT_ROUNDS=12

# Cloudflare R2 (File Storage)
CLOUDFLARE_R2_ACCESS_KEY_ID=your-access-key
CLOUDFLARE_R2_SECRET_ACCESS_KEY=your-secret-key
CLOUDFLARE_R2_BUCKET=readwise-content-dev
CLOUDFLARE_R2_ACCOUNT_ID=your-account-id

# Email (Optional)
EMAIL_PROVIDER=resend
EMAIL_API_KEY=your-resend-api-key
EMAIL_FROM=noreply@readwise.com

# Logging
LOG_LEVEL=debug

# CORS
CORS_ORIGIN=http://localhost:3000

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
```

### 4. Database Connection (`src/db/index.ts`)

```typescript
import { drizzle } from 'drizzle-orm/d1';
import { Hono } from 'hono'

declare module 'hono' {
  interface ContextVariableMap {
    db: ReturnType<typeof drizzle>
  }
}

export type Database = ReturnType<typeof drizzle>

export function setupDatabase(app: Hono) {
  app.use('*', async (c: any, next: any) => {
    const db = drizzle(c.env.DB)
    c.set('db', db)
    await next()
  })
}
```

### 5. R2 Storage Service (`src/services/file-service.ts`)

```typescript
import { R2Bucket } from '@cloudflare/workers-types';

export interface FileUploadResult {
  key: string;
  url: string;
  size: number;
  etag: string;
}

export class FileService {
  constructor(private r2: R2Bucket) {}

  async uploadFile(
    file: File,
    userId: string,
    contentType: string
  ): Promise<FileUploadResult> {
    const key = `${userId}/${Date.now()}_${file.name}`;
    
    const object = await this.r2.put(key, file, {
      httpMetadata: {
        contentType,
        cacheControl: 'public, max-age=31536000'
      }
    });

    return {
      key,
      url: `https://${this.r2.bucketName}.r2.cloudflarestorage.com/${key}`,
      size: file.size,
      etag: object?.etag || ''
    };
  }

  async getFile(key: string): Promise<R2Object | null> {
    return await this.r2.get(key);
  }

  async deleteFile(key: string): Promise<void> {
    await this.r2.delete(key);
  }
}
```

### 6. KV Cache Service (`src/services/cache-service.ts`)

```typescript
import { KVNamespace } from '@cloudflare/workers-types';

export class CacheService {
  constructor(private kv: KVNamespace) {}

  async get<T>(key: string): Promise<T | null> {
    const value = await this.kv.get(key, 'json');
    return value as T | null;
  }

  async set<T>(key: string, value: T, ttl?: number): Promise<void> {
    await this.kv.put(key, JSON.stringify(value), { expirationTtl: ttl });
  }

  async delete(key: string): Promise<void> {
    await this.kv.delete(key);
  }

  async getBulk<T>(keys: string[]): Promise<Record<string, T | null>> {
    const values = await this.kv.get(keys, 'json');
    return Object.fromEntries(
      keys.map((key, index) => [key, values[index] as T | null])
    );
  }
}
```

### 7. Queue Processing (`src/queues/file-processor.ts`)

```typescript
import { Queue } from '@cloudflare/workers-types';

export interface FileProcessingJob {
  userId: string;
  fileKey: string;
  fileName: string;
  contentType: string;
}

export class FileProcessor {
  constructor(private queue: Queue) {}

  async enqueueJob(job: FileProcessingJob): Promise<void> {
    await this.queue.send(job);
  }

  async processJob(job: FileProcessingJob): Promise<void> {
    try {
      // Process the uploaded file (EPUB/PDF parsing)
      console.log(`Processing file: ${job.fileName} for user: ${job.userId}`);
      
      // TODO: Implement actual file processing logic
      // This could include:
      // - Extracting text content
      // - Generating thumbnails
      // - Creating search indexes
      
      console.log(`Completed processing: ${job.fileName}`);
    } catch (error) {
      console.error(`Failed to process file: ${job.fileName}`, error);
      throw error;
    }
  }
}
```

### 8. Complete Integration Example

Here's how all the services work together in your main application:

```typescript
import { Hono } from 'hono';
import { setupDatabase } from './db/index';
import { FileService } from './services/file-service';
import { CacheService } from './services/cache-service';
import { FileProcessor } from './queues/file-processor';

const app = new Hono();

// Setup database middleware
setupDatabase(app);

// Setup services
app.use('*', async (c: any, next: any) => {
  // Initialize services with Cloudflare bindings
  c.set('fileService', new FileService(c.env.R2));
  c.set('cacheService', new CacheService(c.env.KV));
  c.set('fileProcessor', new FileProcessor(c.env.QUEUE));
  await next();
});

// Example upload endpoint
app.post('/upload', async (c: any) => {
  const fileService = c.get('fileService');
  const cacheService = c.get('cacheService');
  const fileProcessor = c.get('fileProcessor');
  const db = c.get('db');
  
  const file = await c.req.parseBody();
  const userId = c.get('userId');
  
  // Upload file to R2
  const result = await fileService.uploadFile(file, userId, file.type);
  
  // Cache upload info
  await cacheService.set(`upload:${result.key}`, {
    userId,
    fileName: file.name,
    uploadedAt: new Date().toISOString()
  }, 3600); // Cache for 1 hour
  
  // Queue for processing
  await fileProcessor.enqueueJob({
    userId,
    fileKey: result.key,
    fileName: file.name,
    contentType: file.type
  });
  
  return c.json({ success: true, data: result });
});
```

## 🛠️ Cloudflare Resource Setup

### Prerequisites

1. **Install Wrangler CLI**:
   ```bash
   npm install -g @cloudflare/wrangler
   ```

2. **Login to Cloudflare**:
   ```bash
   wrangler login
   ```

3. **Set your Cloudflare Account ID**:
   ```bash
   export CLOUDFLARE_ACCOUNT_ID="your-account-id"
   ```

### 1. D1 Database Setup

#### Create D1 Database
```bash
# Create development database
wrangler d1 create readwise-dev

# Create production database
wrangler d1 create readwise-production
```

#### Apply Migrations
```bash
# Local development
bun run db:migrate

# Production
bun run db:migrate:prod
```

#### Verify D1 Setup
```bash
# Test database connection
wrangler d1 execute readwise-dev --command "SELECT sqlite_version();"
```

### 2. R2 Storage Setup

#### Create R2 Bucket
```bash
# Create development bucket
wrangler r2 bucket create readwise-content-dev

# Create production bucket
wrangler r2 bucket create readwise-content
```

#### Set up CORS for R2
```bash
# Configure CORS for file uploads
wrangler r2 bucket configure readwise-content-dev \
  --allowed-headers="*" \
  --allowed-methods="GET,PUT,DELETE,HEAD" \
  --allowed-origin="http://localhost:3000" \
  --max-age-secs=86400
```

### 3. KV Namespace Setup

#### Create KV Namespace
```bash
# Create development namespace
wrangler kv:namespace create "READWISE_CACHE_DEV"

# Create production namespace
wrangler kv:namespace create "READWISE_CACHE_PROD"
```

#### Update wrangler.toml with real IDs
After creating the namespace, Wrangler will output the binding and ID. Update your `wrangler.toml`:

```toml
[[env.development.kv_namespaces]]
binding = "READWISE_CACHE_DEV"
id = "actual-development-namespace-id"
preview_id = "actual-development-namespace-id"
```

### 4. Queue Setup

#### Create Queues
```bash
# Create development queue
wrangler queues create readwise-jobs

# Create production queue
wrangler queues create readwise-jobs-prod
```

#### Configure Queue Consumers
Update your `wrangler.toml` to add queue consumers:

```toml
[[env.development.queues.consumers]]
queue = "readwise-jobs"
max_batch_size = 10
max_batch_timeout = 30
dead_letter_queue = "readwise-jobs-dlq"
```

### 5. Environment Variables & Secrets

#### Set Environment Variables
```bash
# Development environment variables
wrangler vars set ENVIRONMENT --env development --value development
wrangler vars set FRONTEND_URL --env development --value "http://localhost:3000"
wrangler vars set CLOUDFLARE_R2_BUCKET --env development --value "readwise-content-dev"
```

#### Set Secrets (Never commit these to version control!)
```bash
# Authentication secrets
wrangler secret put JWT_SECRET
wrangler secret put JWT_REFRESH_SECRET

# Email API key (optional)
wrangler secret put RESEND_API_KEY

# Monitoring (optional)
wrangler secret put SENTRY_DSN

# Payments (optional)
wrangler secret put STRIPE_SECRET_KEY
wrangler secret put STRIPE_WEBHOOK_SECRET
```

### 6. Complete Setup Verification

Run the comprehensive verification script:

```bash
bun run verify:d1
```

This will check:
- ✅ All Cloudflare resources exist
- ✅ Environment variables are set
- ✅ Secrets are configured
- ✅ Database schema is valid
- ✅ TypeScript compilation passes
- ✅ All services can connect

## 🔄 Placeholder ID Replacement

### Step-by-Step Replacement Guide

After creating your Cloudflare resources, you MUST replace all placeholder IDs in [`wrangler.toml`](wrangler.toml):

#### 1. Get Your Resource IDs

```bash
# List D1 databases
wrangler d1 list

# List R2 buckets
wrangler r2 bucket list

# List KV namespaces
wrangler kv:namespace list

# List queues
wrangler queues list
```

#### 2. Update wrangler.toml

Replace these placeholders with real IDs:

```toml
# Development Environment
[[env.development.d1_databases]]
binding = "DB"
database_name = "readwise-dev"
database_id = "YOUR-DEV-D1-DATABASE-ID-HERE"  # ← Replace this

[[env.development.kv_namespaces]]
binding = "KV"
id = "YOUR-DEV-KV-NAMESPACE-ID-HERE"  # ← Replace this
preview_id = "YOUR-DEV-KV-NAMESPACE-ID-HERE"  # ← Replace this

[[env.development.r2_buckets]]
binding = "R2"
bucket_name = "readwise-content-dev"

[[env.development.queues.producers]]
binding = "QUEUE"
queue = "readwise-jobs"

# Production Environment
[[env.production.d1_databases]]
binding = "DB"
database_name = "readwise-production"
database_id = "YOUR-PROD-D1-DATABASE-ID-HERE"  # ← Replace this

[[env.production.kv_namespaces]]
binding = "KV"
id = "YOUR-PROD-KV-NAMESPACE-ID-HERE"  # ← Replace this
```

#### 3. Verify Replacements

```bash
# Check for remaining placeholders
grep -n "your-.*-id" wrangler.toml

# Should return no results if all placeholders are replaced
```

### Common Replacement Mistakes

❌ **Wrong**: Using the same ID for dev and production
✅ **Right**: Different IDs for each environment

❌ **Wrong**: Copying the wrong type of ID (e.g., using D1 ID for KV)
✅ **Right**: Using the correct ID for each resource type

❌ **Wrong**: Including extra spaces or quotes
✅ **Right**: Clean ID values without extra characters

## 📦 Dependencies

Ensure your `package.json` includes:

```json
{
  "dependencies": {
    "drizzle-orm": "^0.44.7"
  },
  "devDependencies": {
    "drizzle-kit": "^0.31.7",
    "@cloudflare/workers-types": "^4.20251128.0"
  },
  "scripts": {
    "verify:d1": "bun run scripts/verify-d1-setup.ts",
    "db:generate": "drizzle-kit generate",
    "db:migrate": "wrangler d1 migrations apply readwise-dev --local",
    "db:migrate:prod": "wrangler d1 migrations apply readwise-production --remote"
  }
}
```

## 🚀 Usage Examples

### Basic Database Operations

```typescript
import { drizzle } from 'drizzle-orm/d1';
import { users } from '../db/schema';
import { eq } from 'drizzle-orm';

// Create database instance
const db = drizzle(c.env.DB);

// Select all users
const allUsers = await db.select().from(users);

// Insert a new user
const [newUser] = await db.insert(users).values({
  email: 'user@example.com',
  name: 'John Doe'
}).returning();

// Update user
await db.update(users)
  .set({ name: 'Jane Doe' })
  .where(eq(users.id, userId));

// Delete user
await db.delete(users).where(eq(users.id, userId));
```

### Schema Definition

```typescript
import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';

export const users = sqliteTable('users', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  email: text('email').unique().notNull(),
  name: text('name'),
  createdAt: integer('created_at', { mode: 'timestamp' })
    .default(sql`(unixepoch())`).notNull(),
});
```

## 🧪 Testing

### Local Development

For local development, the configuration automatically uses `better-sqlite` driver with a local SQLite file:

```bash
# Generate migrations
bun run db:generate

# Run migrations locally
bun run db:migrate
```

### Production Deployment

For production, ensure environment variables are set:

```bash
export CLOUDFLARE_ACCOUNT_ID="your-account-id"
export CLOUDFLARE_D1_DATABASE_ID="your-database-id"
export CLOUDFLARE_API_TOKEN="your-api-token"
```

Then run production migrations:

```bash
bun run db:migrate:prod
```

## 🔄 Migration Workflow

1. **Create Schema Changes**: Modify `src/db/schema.ts`
2. **Generate Migrations**: `bun run db:generate`
3. **Review Migrations**: Check generated files in `src/db/migrations/`
4. **Apply Migrations**:
   - Local: `bun run db:migrate`
   - Production: `bun run db:migrate:prod`

## 🚨 Troubleshooting

### "Cannot find module 'drizzle-orm/d1'"

This error indicates corrupted package installation:

```bash
# Clean installation
bun pm cache rm
rm -rf node_modules bun.lockb
bun install --force

# Verify installation
ls node_modules/drizzle-orm/d1/
```

Expected output:

```text
index.d.ts  index.js  driver.d.ts  driver.js  migrator.d.ts  migrator.js
```

### TypeScript Compilation Errors

If you see TypeScript errors related to D1:

1. Ensure `@cloudflare/workers-types` is installed
2. Check `tsconfig.json` includes the correct types
3. Verify `skipLibCheck: false` to catch real type errors

### Migration Issues

If migrations fail:

1. Verify D1 database exists in Cloudflare dashboard
2. Check environment variables are set correctly
3. Ensure API token has D1 permissions
4. Run verification script: `bun run verify:d1`

### R2 Upload Failures

```bash
# Check R2 bucket exists
wrangler r2 bucket list

# Check CORS configuration
wrangler r2 bucket get-cors readwise-content-dev

# Test R2 access
wrangler dev --env development
```

### KV Cache Issues

```bash
# List KV namespaces
wrangler kv:namespace list

# Test KV access
wrangler kv:key put --binding KV test-key "test-value" --env development
wrangler kv:key get --binding KV test-key --env development
```

### Queue Processing Failures

```bash
# List queues
wrangler queues list

# Check queue configuration
wrangler queues get-config readwise-jobs

# Test queue connection
wrangler dev --env development
```

### Environment Variable Issues

```bash
# List environment variables
wrangler vars list --env development

# List secrets
wrangler secret list --env development

# Check for missing variables
bun run verify:d1
```

### Common Error Messages & Solutions

**Error**: `D1_ERROR: Database not found`
- **Solution**: Verify D1 database ID is correct and database exists

**Error**: `R2_ERROR: Bucket not found`
- **Solution**: Verify R2 bucket name is correct and bucket exists

**Error**: `KV_ERROR: Namespace not found`
- **Solution**: Verify KV namespace ID is correct and namespace exists

**Error**: `QUEUE_ERROR: Queue not found`
- **Solution**: Verify queue name is correct and queue exists

**Error**: `JWT_SECRET is required`
- **Solution**: Set JWT_SECRET using `wrangler secret put JWT_SECRET`

**Error**: `CLOUDFLARE_API_TOKEN is required`
- **Solution**: Set CLOUDFLARE_API_TOKEN environment variable or use wrangler login

**Error**: `CORS policy blocked request`
- **Solution**: Configure CORS in wrangler.toml and R2 bucket settings

**Error**: `Rate limit exceeded`
- **Solution**: Check rate limiting configuration and increase limits if needed

**Error**: `File too large`
- **Solution**: Check R2 upload size limits and adjust client-side validation

**Error**: `Queue processing failed`
- **Solution**: Check queue consumer configuration and error handling

## 🛡️ CI/CD Integration

The project includes a GitHub Actions workflow (`.github/workflows/verify-d1.yml`) that:

- ✅ Verifies D1 module installation
- ✅ Runs TypeScript compilation
- ✅ Executes tests
- ✅ Checks production environment setup
- ✅ Validates migration readiness

## 📚 Additional Resources

- [Drizzle ORM D1 Documentation](https://orm.drizzle.team/docs/sqlite/d1)
- [Cloudflare D1 Documentation](https://developers.cloudflare.com/d1/)
- [Cloudflare Workers TypeScript Setup](https://developers.cloudflare.com/workers/runtime-apis/typescript/)

## 🛠️ TypeScript Configuration & Validation

Based on resolving 169 TypeScript errors during development, here are critical configuration and validation steps to prevent similar issues:

### TypeScript Configuration Best Practices

#### 1. **Strict Type Checking**
```json
{
  "compilerOptions": {
    "strict": true,
    "skipLibCheck": false,
    "noImplicitAny": true,
    "noImplicitReturns": true,
    "noImplicitThis": true,
    "strictNullChecks": true,
    "strictFunctionTypes": true,
    "strictBindCallApply": true,
    "strictPropertyInitialization": true
  }
}
```

**Why:** These settings catch common type errors early and ensure type safety throughout your application.

#### 2. **Module Resolution**
```json
{
  "compilerOptions": {
    "module": "ESNext",
    "moduleResolution": "bundler",
    "target": "ESNext",
    "allowImportingTsExtensions": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true
  }
}
```

**Why:** Ensures proper module resolution for modern JavaScript and TypeScript features.

#### 3. **Path Mapping**
```json
{
  "compilerOptions": {
    "baseUrl": ".",
    "paths": {
      "@/*": ["src/*"],
      "@/lib/*": ["src/lib/*"],
      "@/db/*": ["src/db/*"],
      "@/types/*": ["src/types/*"]
    }
  }
}
```

**Why:** Cleaner imports and better maintainability.

### Validation Steps

#### 1. **Pre-commit Validation**
Add to your package.json:
```json
{
  "scripts": {
    "typecheck": "bun run tsc --noEmit",
    "validate:setup": "bun run verify:d1 && bun run typecheck",
    "pre-commit": "bun run validate:setup"
  }
}
```

#### 2. **CI/CD Validation**
```yaml
# .github/workflows/typecheck.yml
name: Type Checking
on: [push, pull_request]
jobs:
  typecheck:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: oven-sh/setup-bun@v1
      - run: bun install
      - run: bun run typecheck
      - run: bun run verify:d1
```

#### 3. **Development Workflow**
```bash
# Before starting development
bun run validate:setup

# During development (add to your editor)
bun run tsc --noEmit --watch

# Before committing
bun run pre-commit
```

### Common TypeScript Errors and Solutions

#### 1. **Module Not Found Errors**
```typescript
// ❌ Error: Cannot find module 'drizzle-orm/d1'
import { drizzle } from 'drizzle-orm/d1';

// ✅ Solution: Use correct import path
import { drizzle } from 'drizzle-orm/d1-http';
```

**Prevention:**
- Always verify package.json dependencies match import statements
- Use `bun run tsc --noEmit` regularly
- Check package structure with `ls node_modules/drizzle-orm/`

#### 2. **Type Definition Conflicts**
```typescript
// ❌ Error: Type 'SQL<unknown> | undefined' is not assignable
const whereClause = filters.rating ? sql`content.rating = ${filters.rating}` : undefined;

// ✅ Solution: Handle undefined properly
const whereClause = filters.rating ? sql`content.rating = ${filters.rating}` : undefined;
const query = db.select().from(content).where(whereClause ?? undefined);
```

**Prevention:**
- Use strict null checks
- Implement proper type guards
- Handle conditional queries carefully

#### 3. **Context Type Issues**
```typescript
// ❌ Error: Property 'db' does not exist on type 'Context'
const db = c.get('db');

// ✅ Solution: Extend Hono context types
declare module 'hono' {
  interface ContextVariableMap {
    db: ReturnType<typeof drizzle>;
  }
}
```

**Prevention:**
- Always extend framework types for custom context
- Use TypeScript module augmentation
- Define clear type interfaces

### Schema Validation

#### 1. **Keep Schema in Sync**
```bash
# Generate schema from database
bun run drizzle-kit generate

# Verify schema matches database
bun run db:validate
```

#### 2. **Type Safety Checks**
```typescript
// ✅ Validate schema types
import { InferSelectModel, InferInsertModel } from 'drizzle-orm';
import { users } from './schema';

type User = InferSelectModel<typeof users>;
type NewUser = InferInsertModel<typeof users>;

// Use these types in your services
export function createUser(userData: NewUser): Promise<User> {
  return db.insert(users).values(userData).returning().then(res => res[0]);
}
```

### Import Management

#### 1. **Consistent Import Patterns**
```typescript
// ✅ Use path aliases
import { users } from '@/db/schema';
import { Database } from '@/db/types';

// ❌ Avoid relative imports
import { users } from '../../../db/schema';
```

#### 2. **Dependency Validation**
```bash
# Check for unused dependencies
bun run depcheck

# Check for missing dependencies
bun run tsc --noEmit
```

### Error Prevention Checklist

- [ ] TypeScript strict mode enabled
- [ ] Module resolution configured correctly
- [ ] Path mapping set up
- [ ] Pre-commit hooks installed
- [ ] CI/CD validation configured
- [ ] Schema synchronized with database
- [ ] Import paths consistent
- [ ] Context types extended properly
- [ ] Type definitions validated

### Development Workflow Improvements

#### 1. **IDE Configuration**
```json
// .vscode/settings.json
{
  "typescript.preferences.includePackageJsonAutoImports": "on",
  "typescript.suggest.autoImports": true,
  "typescript.updateImportsOnFileMove.enabled": "always",
  "editor.codeActionsOnSave": {
    "source.fixAll.eslint": true
  }
}
```

#### 2. **Linting Integration**
```json
// .eslintrc.js
module.exports = {
  extends: [
    'eslint:recommended',
    '@typescript-eslint/recommended',
    '@typescript-eslint/recommended-requiring-type-checking'
  ],
  parser: '@typescript-eslint/parser',
  plugins: ['@typescript-eslint'],
  rules: {
    '@typescript-eslint/no-unused-vars': 'error',
    '@typescript-eslint/no-explicit-any': 'warn',
    '@typescript-eslint/explicit-function-return-type': 'warn'
  }
};
```

#### 3. **Regular Maintenance**
```bash
# Weekly maintenance
bun run typecheck
bun run lint
bun run test
bun run verify:d1

# Monthly dependency update
bun update
bun run typecheck  # Verify updates don't break types
```

## 🤝 Support

If you encounter issues:

1. Run the verification script: `bun run verify:d1`
2. Check the troubleshooting section above
3. Review Cloudflare D1 and Drizzle ORM documentation
4. Create an issue with the verification script output
5. **New**: Run TypeScript validation: `bun run typecheck`
6. **New**: Check import paths and type definitions
7. **New**: Verify schema synchronization
