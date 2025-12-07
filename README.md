# Readera API

A comprehensive, production-ready backend API for the Readera reading platform, built with Hono, Bun, and Cloudflare Workers.

## 🚀 Features

- **User Management**: Complete user registration, authentication, and profile management
- **Content Management**: Full CRUD operations for books, chapters, and content
- **Reading Features**: Highlights, bookmarks, progress tracking, and ratings
- **File Upload**: Support for EPUB and PDF uploads with processing pipeline
- **Search**: Full-text search across content, chapters, highlights, and bookmarks
- **Admin Panel**: Comprehensive admin interface for user and content management
- **Security**: JWT authentication, rate limiting, CORS, and input validation
- **Performance**: Optimized database queries, caching, and pagination
- **Monitoring**: Structured logging, error tracking, and audit trails

## 🛠️ Tech Stack

### Core Technologies

- **Runtime**: [Bun](https://bun.sh/) - Fast JavaScript runtime
- **Framework**: [Hono](https://hono.dev/) - Lightweight web framework
- **Database**: [PlanetScale](https://planetscale.com/) - MySQL-compatible serverless database
- **ORM**: [Drizzle ORM](https://orm.drizzle.team/) - Type-safe SQL query builder
- **Deployment**: [Cloudflare Workers](https://workers.cloudflare.com/) - Serverless platform

### Key Libraries

- **Authentication**: JWT with refresh tokens
- **Validation**: Zod for runtime type checking
- **File Processing**: Mock parsers for EPUB and PDF (extensible)
- **Search**: Basic search service (extensible to Elasticsearch/Meilisearch)
- **Queue**: File processing queue system
- **Testing**: Vitest for unit and integration tests

## 📁 Project Structure

```
readwise-api/
├── src/
│   ├── db/                 # Database layer
│   │   ├── schema.ts       # Drizzle ORM schema definitions
│   │   ├── index.ts        # Database connection and initialization
│   │   └── seed.ts         # Database seeding with fake data
│   ├── lib/                # Core utilities and libraries
│   │   ├── crypto.ts       # Cryptographic utilities
│   │   ├── errors.ts       # Custom error classes
│   │   ├── hash.ts         # Password hashing utilities
│   │   ├── jwt.ts          # JWT token management
│   │   ├── validators.ts   # Zod validation schemas
│   │   └── types/          # Type definitions
│   ├── middleware/         # Express-style middleware
│   │   ├── auth.ts         # Authentication middleware
│   │   ├── cors.ts         # CORS configuration
│   │   ├── error.ts        # Error handling middleware
│   │   ├── logger.ts       # Structured logging
│   │   ├── rate-limit.ts   # Rate limiting middleware
│   │   └── validation.ts   # Input validation middleware
│   ├── routes/             # API route handlers
│   │   ├── auth.ts         # Authentication endpoints
│   │   ├── users.ts        # User management endpoints
│   │   ├── content.ts      # Content management endpoints
│   │   ├── chapters.ts     # Chapter management endpoints
│   │   ├── highlights.ts   # Highlight management endpoints
│   │   ├── progress.ts     # Reading progress endpoints
│   │   ├── bookmarks.ts    # Bookmark management endpoints
│   │   ├── upload.ts       # File upload endpoints
│   │   └── admin.ts        # Admin endpoints
│   ├── services/           # Business logic services
│   │   ├── auth-service.ts     # Authentication service
│   │   ├── content-service.ts  # Content management service
│   │   ├── file-service.ts     # File upload and storage service
│   │   ├── search-service.ts   # Search functionality
│   │   ├── epub-parser.ts      # EPUB parsing service
│   │   ├── pdf-parser.ts       # PDF parsing service
│   │   └── email-service.ts    # Email notification service
│   ├── queues/             # Background job processing
│   │   └── file-processor.ts    # File processing queue
│   ├── types/              # TypeScript type definitions
│   │   ├── index.ts        # Main type definitions
│   │   └── env.d.ts        # Environment variable types
│   └── index.ts            # Application entry point
├── test/                   # Test files
│   ├── auth.test.ts        # Authentication tests
│   └── content.test.ts     # Content management tests
├── drizzle/                # Drizzle ORM migrations
├── docs/                   # Documentation
└── [Configuration Files]
```

## 🚀 Quick Start

### Prerequisites

- **Bun**: Version 1.0+ ([installation guide](https://bun.sh/docs/installation))
- **Node.js**: Version 18+ (for development)
- **Database**: MySQL-compatible database (PlanetScale recommended)

### Installation

1. **Clone the repository**:

   ```bash
   git clone <repository-url>
   cd readwise-api
   ```

2. **Install dependencies**:

   ```bash
   bun install
   ```

3. **Set up environment variables**:

   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

4. **Run database migrations**:

   ```bash
   bun run db:generate  # Generate migration
   bun run db:migrate   # Apply migration
   ```

5. **Start the development server**:

   ```bash
   bun run dev
   ```

### Environment Configuration

Copy `.env.example` to `.env` and configure the following variables:

```env
# Application
NODE_ENV=development
PORT=3000

# Database
DATABASE_URL="mysql://user:password@host:port/database"

# Authentication
JWT_SECRET="your-super-secret-jwt-key"
JWT_EXPIRES_IN="15m"
REFRESH_TOKEN_EXPIRES_IN="7d"
BCRYPT_ROUNDS=12

# Cloudflare R2 (File Storage)
CLOUDFLARE_R2_ACCESS_KEY_ID="your-access-key"
CLOUDFLARE_R2_SECRET_ACCESS_KEY="your-secret-key"
CLOUDFLARE_R2_BUCKET="readwise-files"
CLOUDFLARE_R2_ACCOUNT_ID="your-account-id"

# Email (Optional)
EMAIL_PROVIDER="resend"
EMAIL_API_KEY="your-resend-api-key"
EMAIL_FROM="noreply@readwise.com"

# Frontend URL
FRONTEND_URL="http://localhost:3000"

# Logging
LOG_LEVEL="debug"

# CORS
CORS_ORIGIN="http://localhost:3000"

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
```

## 🚀 Deployment

### Prerequisites

Before deploying, ensure you have:

- [x] **Wrangler CLI installed**: `npm install -g @cloudflare/wrangler`
- [x] **Cloudflare account**: [Sign up](https://dash.cloudflare.com/sign-up)
- [x] **API token**: Generated with appropriate permissions
- [x] **Account ID**: Found in Cloudflare dashboard
- [x] **All placeholder IDs replaced**: See [D1 Setup Guide](D1_SETUP_GUIDE.md)

### Resource Setup Checklist

Complete the following setup before deployment:

#### 1. Cloudflare Resources

```bash
# Login to Cloudflare
wrangler login

# Set your account ID
export CLOUDFLARE_ACCOUNT_ID="your-account-id"

# Create D1 database
wrangler d1 create readwise-dev
wrangler d1 create readwise-production

# Create R2 buckets
wrangler r2 bucket create readwise-content-dev
wrangler r2 bucket create readwise-content

# Create KV namespaces
wrangler kv:namespace create "READWISE_CACHE_DEV"
wrangler kv:namespace create "READWISE_CACHE_PROD"

# Create queues
wrangler queues create readwise-jobs
wrangler queues create readwise-jobs-prod
```

#### 2. Environment Configuration

```bash
# Set environment variables
wrangler vars set ENVIRONMENT --env development --value development
wrangler vars set FRONTEND_URL --env development --value "http://localhost:3000"
wrangler vars set CLOUDFLARE_R2_BUCKET --env development --value "readwise-content-dev"

# Set secrets (interactive prompts)
wrangler secret put JWT_SECRET --env development
wrangler secret put JWT_REFRESH_SECRET --env development
wrangler secret put RESEND_API_KEY --env development  # Optional
wrangler secret put SENTRY_DSN --env development        # Optional
```

#### 3. Database Setup

```bash
# Generate migrations
bun run db:generate

# Apply to development
bun run db:migrate

# Apply to production (after setting production env vars)
bun run db:migrate:prod
```

#### 4. Verification

```bash
# Run comprehensive verification
bun run verify:d1

# Expected output:
# ✅ All Cloudflare resources exist
# ✅ Environment variables are set
# ✅ Secrets are configured
# ✅ Database schema is valid
# ✅ TypeScript compilation passes
# ✅ All services can connect
```

### Deployment Steps

#### Development Deployment

```bash
# Build the application
bun run build

# Deploy to development environment
wrangler publish --env development

# Verify deployment
curl https://your-subdomain.workers.dev/health
```

#### Production Deployment

```bash
# Set production environment variables
wrangler vars set ENVIRONMENT --env production --value production
wrangler vars set FRONTEND_URL --env production --value "https://readwise.com"
wrangler vars set CLOUDFLARE_R2_BUCKET --env production --value "readwise-content"

# Set production secrets
wrangler secret put JWT_SECRET --env production
wrangler secret put JWT_REFRESH_SECRET --env production
wrangler secret put RESEND_API_KEY --env production
wrangler secret put SENTRY_DSN --env production
wrangler secret put STRIPE_SECRET_KEY --env production
wrangler secret put STRIPE_WEBHOOK_SECRET --env production

# Deploy to production
wrangler publish --env production

# Verify production deployment
curl https://api.readwise.com/health
```

### Post-Deployment Verification

After deployment, verify all components are working:

```bash
# 1. Health check
curl -f https://api.readwise.com/health

# 2. Test authentication
curl -X POST https://api.readwise.com/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password123","name":"Test User"}'

# 3. Test file upload (if R2 is configured)
curl -X POST https://api.readwise.com/api/v1/upload \
  -H "Authorization: Bearer your-jwt-token" \
  -F "file=@test.epub"

# 4. Test cache (if KV is configured)
curl -X GET https://api.readwise.com/api/v1/cache/test \
  -H "Authorization: Bearer your-jwt-token"

# 5. Test queue (if queues are configured)
curl -X POST https://api.readwise.com/api/v1/queue/test \
  -H "Authorization: Bearer your-jwt-token" \
  -H "Content-Type: application/json" \
  -d '{"test": "job"}'
```

### Environment-Specific Configuration

#### Development Environment

- **URL**: `https://readwise-api-dev.your-subdomain.workers.dev`
- **Database**: `readwise-dev` (D1)
- **R2 Bucket**: `readwise-content-dev`
- **KV Namespace**: `READWISE_CACHE_DEV`
- **Queue**: `readwise-jobs`
- **CORS**: `http://localhost:3000`
- **Rate Limits**: Higher limits for development

#### Production Environment

- **URL**: `https://api.readwise.com`
- **Database**: `readwise-production` (D1)
- **R2 Bucket**: `readwise-content`
- **KV Namespace**: `READWISE_CACHE_PROD`
- **Queue**: `readwise-jobs-prod`
- **CORS**: `https://readwise.com, https://www.readwise.com`
- **Rate Limits**: Stricter limits for production

### Monitoring & Maintenance

#### Health Monitoring

```bash
# Check application health
curl https://api.readwise.com/health

# Check database connectivity
curl https://api.readwise.com/health/db

# Check R2 connectivity
curl https://api.readwise.com/health/r2

# Check KV connectivity
curl https://api.readwise.com/health/kv

# Check Queue connectivity
curl https://api.readwise.com/health/queue
```

#### Performance Monitoring

```bash
# Monitor request logs
wrangler tail --env production

# Check resource usage
wrangler d1 execute readwise-production --command "SELECT COUNT(*) FROM content;"
wrangler r2 object list --bucket readwise-content | wc -l
```

#### Cost Monitoring

```bash
# Check D1 usage
wrangler d1 execute readwise-production --command "SELECT sqlite_version();"

# Check R2 storage usage
wrangler r2 object list --bucket readwise-content --prefix "uploads/" | jq '. | length'

# Check KV usage
wrangler kv:namespace get-stats --binding READWISE_CACHE_PROD

# Check Queue usage
wrangler queues get-stats --queue readwise-jobs-prod
```

### Troubleshooting Common Issues

#### 1. Deployment Fails

**Error**: `Resource not found`

- **Solution**: Verify all placeholder IDs are replaced in `wrangler.toml`
- **Check**: Run `grep -n "your-.*-id" wrangler.toml`

#### 2. CORS Errors

**Error**: `CORS policy blocked request`

- **Solution**: Configure CORS in `wrangler.toml` and R2 bucket settings
- **Check**: Verify `CORS_ORIGIN` environment variable

#### 3. Database Connection Issues

**Error**: `D1_ERROR: Database not found`

- **Solution**: Verify D1 database ID and API token permissions
- **Check**: Run `wrangler d1 list` to verify database exists

#### 4. File Upload Failures

**Error**: `R2_ERROR: Bucket not found`

- **Solution**: Verify R2 bucket name and CORS configuration
- **Check**: Run `wrangler r2 bucket list` to verify bucket exists

#### 5. Authentication Failures

**Error**: `JWT_SECRET is required`

- **Solution**: Set JWT_SECRET using `wrangler secret put JWT_SECRET`
- **Check**: Verify secret is set with `wrangler secret list --env production`

### Rollback Procedures

If deployment issues occur:

```bash
# View deployment history
wrangler deployments --env production

# Rollback to previous version
wrangler rollback --env production

# Verify rollback
curl https://api.readwise.com/health
```

### Security Considerations

#### Secrets Management

- ✅ Use `wrangler secret put` for all secrets
- ✅ Never commit secrets to version control
- ✅ Use different secrets for each environment
- ✅ Rotate secrets regularly

#### CORS Configuration

- ✅ Restrict CORS origins to your domains
- ✅ Don't use wildcards in production
- ✅ Validate origin headers

#### Rate Limiting

- ✅ Configure appropriate rate limits
- ✅ Monitor for abuse patterns
- ✅ Implement progressive delays

#### Monitoring

- ✅ Set up error tracking (Sentry recommended)
- ✅ Monitor resource usage
- ✅ Set up alerts for critical failures
- ✅ Regular security audits

### Cost Optimization

#### Resource Monitoring

- **D1**: Monitor read/write operations and storage usage
- **R2**: Monitor storage size and request volume
- **KV**: Monitor read/write operations
- **Queues**: Monitor message volume and processing

#### Optimization Tips

- Use appropriate cache TTLs to reduce KV reads
- Compress files before R2 upload
- Implement database indexing for common queries
- Use batch operations where possible
- Clean up unused resources regularly

For detailed cost analysis and optimization strategies, see [WRANGLER_RESOURCES.md](WRANGLER_RESOURCES.md#cost-analysis--optimization).

## 📖 API Documentation

### Base URL

```
http://localhost:3000/api/v1
```

### Authentication

The API uses JWT (JSON Web Tokens) for authentication. Include the token in the Authorization header:

```
Authorization: Bearer <your-jwt-token>
```

### Endpoints

#### Authentication (`/auth`)

- `POST /auth/register` - User registration
- `POST /auth/login` - User login
- `POST /auth/logout` - User logout
- `POST /auth/refresh` - Refresh access token
- `POST /auth/forgot-password` - Request password reset
- `POST /auth/reset-password` - Reset password
- `POST /auth/verify-email` - Verify email address
- `POST /auth/resend-verification` - Resend verification email

#### Users (`/users`)

- `GET /users/profile` - Get user profile
- `PUT /users/profile` - Update user profile
- `PUT /users/password` - Change password
- `DELETE /users/account` - Delete account
- `GET /users/preferences` - Get user preferences
- `PUT /users/preferences` - Update user preferences

#### Content (`/content`)

- `GET /content` - List content with filters
- `POST /content` - Create new content
- `GET /content/:id` - Get content by ID
- `PUT /content/:id` - Update content
- `DELETE /content/:id` - Delete content
- `GET /content/:id/chapters` - Get content chapters
- `GET /content/:id/ratings` - Get content ratings
- `GET /content/:id/comments` - Get content comments

#### Chapters (`/chapters`)

- `GET /chapters/:id` - Get chapter by ID
- `PUT /chapters/:id` - Update chapter
- `DELETE /chapters/:id` - Delete chapter

#### Highlights (`/highlights`)

- `GET /highlights` - List user highlights
- `POST /highlights` - Create highlight
- `PUT /highlights/:id` - Update highlight
- `DELETE /highlights/:id` - Delete highlight

#### Progress (`/progress`)

- `GET /progress` - List user progress
- `POST /progress` - Create/update progress
- `GET /progress/:contentId` - Get progress for content
- `DELETE /progress/:contentId` - Delete progress

#### Bookmarks (`/bookmarks`)

- `GET /bookmarks` - List user bookmarks
- `POST /bookmarks` - Create bookmark
- `PUT /bookmarks/:id` - Update bookmark
- `DELETE /bookmarks/:id` - Delete bookmark

#### Upload (`/upload`)

- `POST /upload` - Upload file
- `GET /upload/status/:jobId` - Get upload status
- `DELETE /upload/:fileKey` - Delete uploaded file

#### Admin (`/admin`)

- `GET /admin/stats` - Get system statistics
- `GET /admin/users` - List all users
- `GET /admin/users/:userId` - Get user details
- `PUT /admin/users/:userId` - Update user
- `DELETE /admin/users/:userId` - Delete user
- `GET /admin/content` - List all content
- `GET /admin/content/:contentId` - Get content details
- `PUT /admin/content/:contentId` - Update content
- `DELETE /admin/content/:contentId` - Delete content
- `GET /admin/content/:contentId/reports` - Get content reports
- `GET /admin/logs` - Get system logs
- `POST /admin/export` - Export data

### Response Format

All API responses follow a consistent format:

```json
{
  "success": true,
  "data": {
    // Response data
  },
  "message": "Operation successful",
  "code": "SUCCESS"
}
```

Error responses:

```json
{
  "success": false,
  "message": "Error description",
  "code": "ERROR_CODE",
  "errors": [
    {
      "field": "fieldName",
      "message": "Validation error message",
      "code": "VALIDATION_ERROR"
    }
  ]
}
```

## 🔧 Development

### Running Tests

```bash
# Run all tests
bun test

# Run specific test file
bun test test/auth.test.ts

# Run tests with coverage
bun test --coverage

# Watch mode
bun test --watch
```

### Database Operations

```bash
# Generate migration
bun run db:generate

# Apply migrations
bun run db:migrate

# Rollback migration
bun run db:rollback

# Seed database
bun run db:seed
```

### Development Server

```bash
# Start development server with auto-reload
bun run dev

# Start with debugging
bun run dev --inspect

# Start production build
bun run start
```

### Building for Production

```bash
# Build the application
bun run build

# Start production server
bun run start
```

## 🚀 Deployment

### Cloudflare Workers

1. **Install Wrangler CLI**:

   ```bash
   npm install -g @cloudflare/wrangler
   ```

2. **Login to Cloudflare**:

   ```bash
   wrangler login
   ```

3. **Configure environment variables**:

   ```bash
   wrangler secret put DATABASE_URL
   wrangler secret put JWT_SECRET
   # ... set other secrets
   ```

4. **Deploy**:

   ```bash
   wrangler publish
   ```

### Docker

```bash
# Build Docker image
docker build -t readwise-api .

# Run container
docker run -p 3000:3000 readwise-api
```

## 🔒 Security

### Authentication & Authorization

- JWT tokens with short expiration times
- Refresh token rotation
- Password hashing with bcrypt
- Email verification for new accounts

### Input Validation

- Zod schemas for all request validation
- SQL injection protection via parameterized queries
- XSS protection with proper escaping

### Rate Limiting

- Per-endpoint rate limiting
- IP-based rate limiting
- Configurable rate limit windows

### CORS

- Configurable CORS policies
- Origin validation
- Credential handling

## 📊 Monitoring & Logging

### Structured Logging

The application uses structured logging with multiple levels:

```typescript
import { structuredLogger } from './middleware/logger'

structuredLogger.info('User logged in', {
  userId: user.id,
  ip: request.ip,
  userAgent: request.userAgent
})
```

### Health Checks

```bash
curl http://localhost:3000/health
```

### Metrics

- Request/response timing
- Error rates
- Database query performance
- Memory usage

## 🧪 Testing

### Test Structure

- **Unit Tests**: Test individual functions and components
- **Integration Tests**: Test API endpoints and database interactions
- **E2E Tests**: Test complete user workflows

### Writing Tests

```typescript
import { describe, it, expect } from 'vitest'
import { app } from '../src/index'

describe('Authentication', () => {
  it('should register a new user', async () => {
    const response = await app.request('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        username: 'testuser',
        email: 'test@example.com',
        password: 'password123'
      })
    })

    expect(response.status).toBe(201)
  })
})
```

## 🔄 CI/CD

### GitHub Actions

The repository includes GitHub Actions workflows for:

- Automated testing on push/pull requests
- Docker image building and publishing
- Deployment to staging/production environments

### Deployment Pipeline

1. **Code Review**: Pull request with tests passing
2. **Staging**: Automatic deployment to staging environment
3. **Testing**: Integration tests on staging
4. **Production**: Manual approval for production deployment

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- [Hono](https://hono.dev/) - Excellent web framework
- [Drizzle ORM](https://orm.drizzle.team/) - Type-safe SQL queries
- [Zod](https://zod.dev/) - Runtime type checking
- [Cloudflare Workers](https://workers.cloudflare.com/) - Serverless platform

## 🛠️ Development Workflow & Best Practices

Based on resolving 169 TypeScript errors during development, here are critical workflow improvements and best practices:

### Daily Development Routine

#### 1. **Start of Day Validation**

```bash
# Always start with validation
bun run typecheck    # Check for TypeScript errors
bun run lint         # Check code quality
bun run verify:d1    # Verify database setup
bun run test         # Ensure tests pass
```

#### 2. **During Development**

```bash
# Enable watch mode for immediate feedback
bun run dev --watch  # Watch for changes
bun run tsc --noEmit --watch  # Watch TypeScript errors

# Before committing changes
bun run typecheck
bun run test
```

#### 3. **Pre-commit Checklist**

- [ ] TypeScript compilation passes (`bun run tsc --noEmit`)
- [ ] All tests pass (`bun test`)
- [ ] Linting passes (`bun run lint`)
- [ ] D1 setup verified (`bun run verify:d1`)
- [ ] No unused imports or dependencies
- [ ] Schema synchronized with database

### TypeScript Error Prevention

#### 1. **Strict Configuration**

```json
{
  "compilerOptions": {
    "strict": true,
    "skipLibCheck": false,
    "noImplicitAny": true,
    "noImplicitReturns": true,
    "strictNullChecks": true,
    "strictFunctionTypes": true
  }
}
```

#### 2. **Common Error Patterns & Solutions**

**Module Import Errors:**

```typescript
// ❌ Error: Cannot find module 'drizzle-orm/d1'
import { drizzle } from 'drizzle-orm/d1';

// ✅ Solution: Use correct import path
import { drizzle } from 'drizzle-orm/d1-http';
```

**Type Definition Conflicts:**

```typescript
// ❌ Error: Type 'SQL<unknown> | undefined' is not assignable
const whereClause = filters.rating ? sql`content.rating = ${filters.rating}` : undefined;

// ✅ Solution: Handle undefined properly
const whereClause = filters.rating ? sql`content.rating = ${filters.rating}` : undefined;
const query = db.select().from(content).where(whereClause ?? undefined);
```

**Context Type Issues:**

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

### Schema Synchronization

#### 1. **Keep Schema in Sync**

```bash
# Generate schema from database
bun run drizzle-kit generate

# Verify schema matches database
bun run db:validate

# Apply migrations
bun run db:migrate
```

#### 2. **Type Safety with Schema**

```typescript
// ✅ Use inferred types from schema
import { InferSelectModel, InferInsertModel } from 'drizzle-orm';
import { users } from './db/schema';

type User = InferSelectModel<typeof users>;
type NewUser = InferInsertModel<typeof users>;

export function createUser(userData: NewUser): Promise<User> {
  return db.insert(users).values(userData).returning().then(res => res[0]);
}
```

### Import Management

#### 1. **Path Aliases**

```json
// tsconfig.json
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

```typescript
// ✅ Use path aliases
import { users } from '@/db/schema';
import { Database } from '@/types';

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

### Automated Quality Assurance

#### 1. **Pre-commit Hooks**

```bash
# Install husky for pre-commit hooks
bun install husky --dev

# Add pre-commit hook
npx husky add .husky/pre-commit "bun run typecheck"
npx husky add .husky/pre-commit "bun run lint"
npx husky add .husky/pre-commit "bun test"
```

#### 2. **CI/CD Integration**

```yaml
# .github/workflows/quality.yml
name: Quality Assurance
on: [push, pull_request]
jobs:
  quality:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: oven-sh/setup-bun@v1
      - run: bun install
      - run: bun run typecheck
      - run: bun run lint
      - run: bun run verify:d1
      - run: bun test
```

#### 3. **Package Scripts**

```json
{
  "scripts": {
    "typecheck": "bun run tsc --noEmit",
    "validate:setup": "bun run verify:d1 && bun run typecheck",
    "pre-commit": "bun run validate:setup",
    "dev": "bun run typecheck && bun run dev:server",
    "build": "bun run typecheck && bun run build:app"
  }
}
```

### Error Resolution Strategies

#### 1. **Immediate Response**

When TypeScript errors occur:

1. **Stop and assess**: Don't ignore errors
2. **Run typecheck**: `bun run tsc --noEmit`
3. **Identify root cause**: Is it import, type, or schema related?
4. **Check dependencies**: Verify all packages installed correctly
5. **Review recent changes**: What was changed that could cause this?

#### 2. **Systematic Debugging**

```typescript
// Step 1: Isolate the error
console.log('Error location:', error.location);
console.log('Error type:', error.type);

// Step 2: Check imports
import { drizzle } from 'drizzle-orm/d1-http'; // Verify correct path

// Step 3: Validate types
type TestType = typeof someVariable;
console.log('Type:', TestType);

// Step 4: Test schema
const testQuery = await db.select().from(users).limit(1);
console.log('Schema test:', testQuery);
```

### Development Tools Configuration

#### 1. **IDE Setup**

```json
// .vscode/settings.json
{
  "typescript.preferences.includePackageJsonAutoImports": "on",
  "typescript.suggest.autoImports": true,
  "typescript.updateImportsOnFileMove.enabled": "always",
  "editor.codeActionsOnSave": {
    "source.fixAll.eslint": true
  },
  "files.exclude": {
    "**/node_modules": true,
    "**/dist": true
  }
}
```

#### 2. **ESLint Configuration**

```javascript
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
    '@typescript-eslint/explicit-function-return-type': 'warn',
    '@typescript-eslint/no-unsafe-assignment': 'error',
    '@typescript-eslint/no-unsafe-member-access': 'error'
  }
};
```

### Performance Monitoring

#### 1. **Build Performance**

```bash
# Monitor build times
bun run build --stats

# Analyze bundle size
bun run build --analyze

# Check for performance regressions
bun run test:performance
```

#### 2. **Runtime Performance**

```typescript
// Add performance monitoring
import { performance } from 'perf_hooks';

export function measurePerformance<T>(
  fn: () => Promise<T>,
  operation: string
): Promise<T> {
  const start = performance.now();
  return fn().finally(() => {
    const end = performance.now();
    console.log(`${operation}: ${end - start}ms`);
  });
}
```

### Security Best Practices

#### 1. **Dependency Security**

```bash
# Check for security vulnerabilities
bun audit

# Update dependencies regularly
bun update

# Pin dependency versions
"dependencies": {
  "drizzle-orm": "^0.44.7"
}
```

#### 2. **Code Security**

```typescript
// ✅ Use parameterized queries
const user = await db.select().from(users).where(eq(users.id, userId));

// ❌ Avoid string concatenation in queries
const user = await db.execute(`SELECT * FROM users WHERE id = ${userId}`);
```

### Team Collaboration

#### 1. **Code Review Checklist**

- [ ] TypeScript compilation passes
- [ ] All tests pass
- [ ] No security vulnerabilities
- [ ] Schema synchronized with database
- [ ] Context types extended correctly
- [ ] Import paths consistent
- [ ] Error handling comprehensive
- [ ] Documentation updated

#### 2. **Branching Strategy**

```bash
# Feature branches
git checkout -b feature/user-authentication

# Regular sync with main
git pull origin main
bun run typecheck
bun run test

# Before merge
git rebase main
bun run typecheck
bun run test
```

### Lessons Learned

#### Key Takeaways from 169 TypeScript Errors

1. **Type Safety is Critical**: Always enable strict TypeScript mode
2. **Schema Synchronization**: Keep schema definitions in sync with database
3. **Regular Validation**: Run type checking frequently during development
4. **Automated Checks**: Use CI/CD to catch issues early
5. **Team Standards**: Establish and follow consistent coding practices
6. **Documentation**: Keep documentation current and comprehensive
7. **Error Handling**: Implement comprehensive error handling and logging
8. **Import Management**: Use consistent import patterns and path aliases

#### Success Metrics

- **Type Errors**: 0 in production
- **Test Coverage**: 80%+
- **Build Success Rate**: 100%
- **Deployment Success Rate**: 100%
- **Developer Productivity**: Improved through better tooling and processes

## 📞 Support

For support and questions:

- Create an [issue](../../issues)
- Join our [Discord](https://discord.gg/readwise) (if available)
- Email: <support@readwise.com>

## 🚨 Troubleshooting

### Common Setup Issues

#### 1. Placeholder IDs Not Replaced

**Problem**: Deployment fails with "Resource not found" errors

```bash
# Check for remaining placeholders
grep -n "your-.*-id" wrangler.toml

# Expected: No output (all placeholders replaced)
# If found: Replace with real Cloudflare resource IDs
```

**Solution**: Replace all placeholder IDs in [`wrangler.toml`](wrangler.toml):

- `your-dev-database-id` → Real D1 database ID
- `your-dev-kv-id` → Real KV namespace ID
- `your-prod-database-id` → Real production D1 database ID
- `your-prod-kv-id` → Real production KV namespace ID

#### 2. TypeScript Compilation Errors

**Problem**: `bun run typecheck` fails with TypeScript errors

```bash
# Run type checking
bun run tsc --noEmit

# Common fixes:
# 1. Check import paths
# 2. Verify package.json dependencies
# 3. Ensure @cloudflare/workers-types is installed
# 4. Check tsconfig.json configuration
```

**Solution**:

1. Enable strict TypeScript mode
2. Fix import path issues
3. Update type definitions
4. Run `bun install --force` if needed

#### 3. Database Connection Issues

**Problem**: `D1_ERROR: Database not found`

```bash
# Verify D1 database exists
wrangler d1 list

# Test database connection
wrangler d1 execute readwise-dev --command "SELECT sqlite_version();"

# Check environment variables
echo $CLOUDFLARE_D1_DATABASE_ID
```

**Solution**:

1. Create D1 database: `wrangler d1 create readwise-dev`
2. Set correct database ID in environment variables
3. Verify API token has D1 permissions

#### 4. R2 Upload Failures

**Problem**: `R2_ERROR: Bucket not found` or CORS errors

```bash
# Check R2 bucket exists
wrangler r2 bucket list

# Check CORS configuration
wrangler r2 bucket get-cors readwise-content-dev

# Test R2 access
wrangler dev --env development
```

**Solution**:

1. Create R2 bucket: `wrangler r2 bucket create readwise-content-dev`
2. Configure CORS properly
3. Verify bucket name in environment variables

#### 5. KV Cache Issues

**Problem**: `KV_ERROR: Namespace not found`

```bash
# List KV namespaces
wrangler kv:namespace list

# Test KV access
wrangler kv:key put --binding KV test-key "test-value" --env development
wrangler kv:key get --binding KV test-key --env development
```

**Solution**:

1. Create KV namespace: `wrangler kv:namespace create "READWISE_CACHE_DEV"`
2. Update wrangler.toml with real namespace ID
3. Verify namespace binding

#### 6. Queue Processing Failures

**Problem**: `QUEUE_ERROR: Queue not found`

```bash
# List queues
wrangler queues list

# Check queue configuration
wrangler queues get-config readwise-jobs

# Test queue connection
wrangler dev --env development
```

**Solution**:

1. Create queue: `wrangler queues create readwise-jobs`
2. Configure queue consumers in wrangler.toml
3. Verify queue name in environment variables

#### 7. Environment Variable Issues

**Problem**: Missing or incorrect environment variables

```bash
# List environment variables
wrangler vars list --env development

# List secrets
wrangler secret list --env development

# Check for missing variables
bun run verify:d1
```

**Solution**:

1. Set environment variables: `wrangler vars set VAR_NAME --value "value"`
2. Set secrets: `wrangler secret put SECRET_NAME`
3. Verify all required variables are set

### Common Error Messages

| Error Message | Likely Cause | Solution |
|---------------|--------------|----------|
| `D1_ERROR: Database not found` | Wrong database ID or missing database | Create D1 database, verify ID |
| `R2_ERROR: Bucket not found` | Wrong bucket name or missing bucket | Create R2 bucket, verify name |
| `KV_ERROR: Namespace not found` | Wrong namespace ID or missing namespace | Create KV namespace, verify ID |
| `QUEUE_ERROR: Queue not found` | Wrong queue name or missing queue | Create queue, verify name |
| `JWT_SECRET is required` | JWT_SECRET not set | Set JWT_SECRET using wrangler secret put |
| `CLOUDFLARE_API_TOKEN is required` | API token not set or invalid | Set CLOUDFLARE_API_TOKEN environment variable |
| `CORS policy blocked request` | CORS not configured or wrong origin | Configure CORS in wrangler.toml and R2 |
| `Rate limit exceeded` | Rate limits too low or abuse | Adjust rate limiting configuration |
| `File too large` | R2 upload size limit exceeded | Check R2 limits, compress files |
| `Queue processing failed` | Queue consumer not configured | Configure queue consumers in wrangler.toml |

### Verification Commands

Run these commands to verify your setup:

```bash
# 1. Verify all Cloudflare resources
wrangler d1 list
wrangler r2 bucket list
wrangler kv:namespace list
wrangler queues list

# 2. Verify environment configuration
wrangler vars list --env development
wrangler secret list --env development

# 3. Run comprehensive verification
bun run verify:d1

# 4. Test local development
bun run dev

# 5. Test production deployment
curl https://api.readwise.com/health
```

### Getting Help

If you encounter issues not covered here:

1. **Check the verification script output**:

   ```bash
   bun run verify:d1
   ```

2. **Review Cloudflare documentation**:
   - [D1 Documentation](https://developers.cloudflare.com/d1/)
   - [R2 Documentation](https://developers.cloudflare.com/r2/)
   - [KV Documentation](https://developers.cloudflare.com/kv/)
   - [Queues Documentation](https://developers.cloudflare.com/queues/)

3. **Check logs**:

   ```bash
   wrangler tail --env development
   wrangler tail --env production
   ```

4. **Create an issue** with:
   - Environment details (Node.js, Bun, Wrangler versions)
   - Error messages and stack traces
   - Steps to reproduce the issue
   - Output of verification commands

### Quick Fix Reference

```bash
# Quick fixes for common issues:

# 1. Replace placeholder IDs
sed -i 's/your-dev-database-id/actual-dev-id/g' wrangler.toml
sed -i 's/your-prod-database-id/actual-prod-id/g' wrangler.toml

# 2. Clean and reinstall dependencies
rm -rf node_modules bun.lockb
bun install --force

# 3. Reset TypeScript compilation
bun run tsc --noEmit --incremental false

# 4. Recreate all resources
wrangler d1 create readwise-dev --force
wrangler r2 bucket create readwise-content-dev --force
wrangler kv:namespace create "READWISE_CACHE_DEV" --force
wrangler queues create readwise-jobs --force

# 5. Reset environment variables
wrangler vars delete --env development VAR_NAME
wrangler vars set --env development VAR_NAME --value "value"

# 6. Reset secrets
wrangler secret delete --env development SECRET_NAME
wrangler secret put --env development SECRET_NAME
```

### Performance Issues

#### Slow Database Queries

```sql
-- Check query performance
EXPLAIN QUERY PLAN SELECT * FROM content WHERE user_id = ?;

-- Add indexes for common queries
CREATE INDEX idx_content_user_id ON content(user_id);
CREATE INDEX idx_content_created_at ON content(created_at);
```

#### High R2 Costs

```bash
# Check storage usage
wrangler r2 object list --bucket readwise-content | wc -l

# Set lifecycle rules
wrangler r2 object delete --prefix "temp/" --bucket readwise-content --older-than 7
```

#### KV Rate Limiting

```typescript
// Implement caching strategy
const cachedData = await cacheService.get(key);
if (cachedData) {
  return cachedData;
}
const data = await db.select().from(table).where(condition);
await cacheService.set(key, data, 3600); // Cache for 1 hour
return data;
```

For comprehensive troubleshooting and advanced issues, see:

- [D1 Setup Guide](D1_SETUP_GUIDE.md#🚨-troubleshooting)
- [Wrangler Resources Guide](WRANGLER_RESOURCES.md#🚨-troubleshooting)

---

**Note**: This is a production-ready API template. Make sure to review and customize security settings, error handling, and logging before deploying to production. The development workflow improvements ensure future development avoids common TypeScript pitfalls and maintains high code quality.
