# Readera API - D1/SQLite Architecture Guide

## 🎯 Architecture Overview

This API is now unified to use **Cloudflare Workers + D1 SQLite** throughout the entire stack, resolving the previous triple mismatch between:

- ✅ **Schema**: SQLite (`sqliteTable`)
- ✅ **Database**: D1 (`drizzle-orm/d1-http`)
- ✅ **Configuration**: Cloudflare Workers (`wrangler.toml`)

## 🏗️ Stack Components

### Core Technologies

- **Runtime**: Cloudflare Workers (Bun-compatible)
- **Framework**: Hono.js
- **Database**: Cloudflare D1 (SQLite-compatible)
- **ORM**: Drizzle ORM with D1 adapter
- **Deployment**: Cloudflare Workers

### File Structure

```
readwise-api/
├── src/db/
│   ├── index.ts          # D1 connection setup
│   ├── schema.ts         # SQLite schema definitions
│   └── seed.ts           # Database seeding
├── wrangler.toml         # Cloudflare Workers configuration
├── drizzle.config.ts     # Drizzle ORM configuration
└── package.json          # Dependencies (D1-compatible)
```

## 🔧 Database Configuration

### 1. D1 Connection (`src/db/index.ts`)

```typescript
import { drizzle } from 'drizzle-orm/d1-http'
import { Hono } from 'hono'

export function setupDatabase(app: Hono) {
  app.use('*', async (c: any, next: any) => {
    // Use D1 binding for Cloudflare Workers
    const db = drizzle(c.env.DB)
    c.set('db', db)
    await next()
  })
}
```

**Key Points:**

- Uses `drizzle-orm/d1-http` adapter
- Accesses D1 via `c.env.DB` binding
- Sets database instance in Hono context
- Works in both development and production

### 2. Schema Definition (`src/db/schema.ts`)

```typescript
import { sqliteTable, text, integer, real, index } from 'drizzle-orm/sqlite-core'

export const users = sqliteTable('users', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  email: text('email').unique().notNull(),
  // ... other fields
})
```

**Key Points:**

- Uses `sqliteTable` for SQLite compatibility
- All field types are SQLite-compatible
- Includes proper indexing for performance

### 3. Environment Configuration (`wrangler.toml`)

```toml
# D1 Database
[[env.development.d1_databases]]
binding = "DB"
database_name = "readwise-dev"
database_id = "your-dev-database-id"

[[env.production.d1_databases]]
binding = "DB"
database_name = "readwise-production"
database_id = "your-prod-database-id"
```

## 🚀 Development Setup

### Prerequisites

1. **Bun**: Latest version
2. **Wrangler CLI**: `npm install -g @cloudflare/wrangler`
3. **Cloudflare Account**: For D1 database

### Installation

```bash
# Install dependencies
bun install

# Login to Cloudflare
wrangler login

# Create D1 database
wrangler d1 create readwise-dev
```

### Local Development

```bash
# Start development server with D1
wrangler dev --local --persist

# Or with environment variables
wrangler dev --local --env development
```

### Database Operations

#### Generate Migrations

```bash
bun run drizzle-kit generate
```

#### Apply Migrations

```bash
# Local development
wrangler d1 migrations apply readwise-dev --local

# Production
wrangler d1 migrations apply readwise-production
```

#### Seed Database

```bash
bun run tsx src/db/seed.ts
```

## 📦 Dependencies

### Required Dependencies

```json
{
  "dependencies": {
    "drizzle-orm": "^0.33.0",
    "hono": "^4.5.9",
    "zod": "^3.23.8"
  },
  "devDependencies": {
    "@cloudflare/workers-types": "^4.20241122.0",
    "drizzle-kit": "^0.23.0",
    "typescript": "^5.4.5",
    "vitest": "^2.0.5"
  }
}
```

### Removed Dependencies (PostgreSQL)

- ❌ `pg` (PostgreSQL driver)
- ❌ `drizzle-orm/node-postgres`

## 🌐 Environment Variables

### Development

```env
NODE_ENV=development
# D1 is configured via wrangler.toml bindings
```

### Production

```env
NODE_ENV=production
# D1 is configured via wrangler.toml bindings
```

## 🔄 Migration from PostgreSQL

If you have existing PostgreSQL data:

### 1. Export from PostgreSQL

```bash
pg_dump --data-only --inserts your_db > data.sql
```

### 2. Convert to SQLite

```bash
# Use a conversion tool or manual process
# Ensure data types are SQLite-compatible
```

### 3. Import to D1

```bash
wrangler d1 execute readwise-dev --local --file=./data.sql
```

## 🧪 Testing

### Unit Tests

```bash
bun test
```

### Integration Tests

```bash
# With local D1
wrangler dev --local --persist
bun test --coverage
```

### Test Database Setup

```typescript
// test/setup.ts
import { drizzle } from 'drizzle-orm/d1-http'

export function createTestDb() {
  // Use in-memory SQLite for tests
  return drizzle({
    // Test configuration
  })
}
```

## 📊 Performance Considerations

### D1 Limitations

- **Max DB size**: 10GB per database
- **No full-text search**: Use SQLite FTS5 or external search service
- **No native GIS**: Consider alternative for geospatial data

### Optimization Strategies

1. **Indexing**: Use appropriate indexes on frequently queried columns
2. **Query optimization**: Leverage Drizzle ORM's query optimization
3. **Caching**: Implement Redis or KV for frequently accessed data
4. **Edge caching**: Use Cloudflare CDN for static assets

### Monitoring

```typescript
// src/middleware/performance.ts
export function performanceMiddleware() {
  return async (c: any, next: any) => {
    const start = Date.now()
    await next()
    const duration = Date.now() - start
    
    console.log(`Request took ${duration}ms`)
  }
}
```

## 🚀 Deployment

### 1. Build Application

```bash
bun run build
```

### 2. Deploy to Cloudflare

```bash
# Deploy to development
wrangler publish --env development

# Deploy to production
wrangler publish --env production
```

### 3. Verify Deployment

```bash
curl https://your-worker.workers.dev/health
```

## 🔧 Troubleshooting

### Common Issues

1. **Module not found: drizzle-orm/d1-http**

   ```bash
   bun install drizzle-orm
   ```

2. **D1 binding not found**
   - Check `wrangler.toml` configuration
   - Verify D1 database ID
   - Ensure proper permissions

3. **Migration errors**
   - Check SQLite compatibility
   - Verify schema syntax
   - Ensure proper field types

### Debug Commands

```bash
# Check D1 status
wrangler d1 info readwise-dev

# Execute SQL query
wrangler d1 execute readwise-dev --command="SELECT * FROM users LIMIT 5"

# Check logs
wrangler tail
```

## 📚 Additional Resources

- [Cloudflare D1 Documentation](https://developers.cloudflare.com/d1/)
- [Drizzle ORM D1 Guide](https://orm.drizzle.team/docs/d1-http)
- [Hono.js Documentation](https://hono.dev/)
- [Wrangler CLI Reference](https://developers.cloudflare.com/workers/wrangler/commands/)

## 🛠️ TypeScript Error Prevention & Lessons Learned

Based on resolving 169 TypeScript errors during development, here are critical lessons to prevent similar issues:

### Common TypeScript Errors and Prevention

#### 1. **Module Import Errors**
```typescript
// ❌ Error: Cannot find module 'drizzle-orm/d1'
import { drizzle } from 'drizzle-orm/d1';

// ✅ Solution: Use correct import path
import { drizzle } from 'drizzle-orm/d1-http';
```

**Prevention:**
- Always verify import paths match the actual package structure
- Use `bun run tsc --noEmit` regularly to catch import errors early
- Check package.json dependencies match import statements

#### 2. **Type Definition Conflicts**
```typescript
// ❌ Error: Type 'SQL<unknown> | undefined' is not assignable to type 'SQL<unknown>'
const whereClause = filters.rating ? sql`content.rating = ${filters.rating}` : undefined;

// ✅ Solution: Use proper type guards or filter undefined values
const whereClause = filters.rating ? sql`content.rating = ${filters.rating}` : undefined;
const query = db.select().from(content).where(whereClause ?? undefined);
```

**Prevention:**
- Always handle `undefined` values in conditional queries
- Use TypeScript's strict null checks (`strict: true`)
- Implement proper type guards for optional parameters

#### 3. **Schema Synchronization Issues**
```typescript
// ❌ Error: Schema definition doesn't match database structure
export const users = pgTable('users', {
  id: text('id').primaryKey(),
  email: text('email').unique().notNull(),
  // Missing fields cause runtime errors
});

// ✅ Solution: Keep schema in sync with actual database
export const users = pgTable('users', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  email: text('email').unique().notNull(),
  name: text('name'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().$onUpdate(() => new Date()),
});
```

**Prevention:**
- Generate schema from database: `bun run drizzle-kit generate:pg`
- Keep schema definitions as single source of truth
- Use database migrations for schema changes

#### 4. **Drizzle ORM Type Inference**
```typescript
// ❌ Error: No overload matches this call
const result = await db.insert(users).values({
  email: 'user@example.com',
  name: 'John Doe'
}).returning();

// ✅ Solution: Use proper type definitions
const result = await db.insert(users).values({
  email: 'user@example.com',
  name: 'John Doe'
}).returning().then(res => res[0]);
```

**Prevention:**
- Use unified database type definitions across all files
- Import types from schema: `import { users } from './schema'`
- Leverage Drizzle ORM's type inference properly

#### 5. **Context Type Issues**
```typescript
// ❌ Error: Property 'db' does not exist on type 'Context'
const db = c.get('db');

// ✅ Solution: Extend Hono context types
declare module 'hono' {
  interface ContextVariableMap {
    db: Database;
  }
}
```

**Prevention:**
- Always extend framework types for custom context
- Use TypeScript module augmentation
- Define clear type interfaces for middleware

### Schema Design Best Practices

#### 1. **Unified Type Definitions**
- Create single source of truth for database types
- Use Drizzle ORM schema for all type definitions
- Avoid duplicating type definitions across files

#### 2. **Proper Field Types**
```typescript
// ✅ Use appropriate field types
export const content = pgTable('content', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  title: text('title').notNull(),
  rating: integer('rating').default(0), // Use integer for ratings
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().$onUpdate(() => new Date()),
});
```

#### 3. **Indexing Strategy**
```typescript
// ✅ Add proper indexes for performance
export const users = pgTable('users', {
  id: text('id').primaryKey(),
  email: text('email').unique().notNull(),
  username: text('username').unique().notNull(),
}, (table) => {
  return {
    emailIdx: index('email_idx').on(table.email),
    usernameIdx: index('username_idx').on(table.username),
  };
});
```

### Development Workflow Improvements

#### 1. **Regular Type Checking**
```bash
# Add to package.json scripts
"scripts": {
  "typecheck": "bun run tsc --noEmit",
  "dev": "bun run typecheck && bun run dev:server",
  "build": "bun run typecheck && bun run build:app"
}
```

#### 2. **Pre-commit Hooks**
```bash
# Install husky for pre-commit hooks
bun install husky --dev

# Add pre-commit hook
npx husky add .husky/pre-commit "bun run typecheck"
npx husky add .husky/pre-commit "bun run lint"
```

#### 3. **Error Resolution Strategies**
1. **Immediate Action**: Run `bun run tsc --noEmit` when errors occur
2. **Dependency Check**: Verify all imports are properly installed
3. **Type Definition**: Check for missing or incorrect type definitions
4. **Schema Sync**: Ensure schema matches database structure
5. **Context Types**: Verify framework context type extensions

#### 4. **Import Management**
```typescript
// ✅ Use path aliases for cleaner imports
import { users } from '@/db/schema';
import { Database } from '@/db/types';

// ❌ Avoid relative imports when possible
import { users } from '../../../db/schema';
```

### Drizzle ORM Best Practices

#### 1. **Query Builder Usage**
```typescript
// ✅ Use query builder methods
const query = db.select()
  .from(content)
  .leftJoin(users, eq(content.userId, users.id))
  .where(and(
    eq(content.status, 'published'),
    filters.rating ? eq(content.rating, filters.rating) : undefined
  ))
  .limit(limit)
  .offset(offset);
```

#### 2. **Transaction Handling**
```typescript
// ✅ Use transactions for multiple operations
await db.transaction(async (tx) => {
  const [newUser] = await tx.insert(users).values(userData).returning();
  await tx.insert(profiles).values({ userId: newUser.id, ...profileData });
  return newUser;
});
```

#### 3. **Error Handling**
```typescript
// ✅ Proper error handling with typed errors
try {
  const result = await db.select().from(users).where(eq(users.id, userId));
  return result[0];
} catch (error) {
  if (error instanceof DrizzleError) {
    throw new DatabaseError('Failed to fetch user', error);
  }
  throw error;
}
```

### Validation Alignment

#### 1. **Zod Schema Synchronization**
```typescript
// ✅ Keep Zod schemas in sync with TypeScript interfaces
import { z } from 'zod';

export const UserSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  name: z.string().min(2),
  createdAt: z.date(),
});

export type User = z.infer<typeof UserSchema>;
```

#### 2. **Runtime Validation**
```typescript
// ✅ Use Zod for runtime validation
export function validateUser(data: unknown): User {
  return UserSchema.parse(data);
}

export function safeValidateUser(data: unknown): User | null {
  const result = UserSchema.safeParse(data);
  return result.success ? result.data : null;
}
```

## ✅ Checklist

- [x] Database connection uses D1 adapter
- [x] Schema is SQLite-compatible
- [x] Wrangler configuration is correct
- [x] Dependencies are updated
- [x] Development setup is documented
- [x] Migration path is clear
- [x] Testing strategy is defined
- [x] Deployment process is documented
- [x] TypeScript error prevention documented
- [x] Schema design best practices included
- [x] Development workflow improvements added
- [x] Drizzle ORM best practices documented

---

**Note**: This architecture provides a unified, serverless backend that leverages Cloudflare's edge network for optimal performance and scalability. The lessons learned section ensures future development avoids common TypeScript pitfalls.
