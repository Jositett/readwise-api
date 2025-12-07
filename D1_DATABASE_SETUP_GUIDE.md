# D1 Database Setup Guide

This guide explains how to properly configure and run the D1 database setup for the ReadWise backend.

## Problem Summary

The database setup was failing with "D1 database not found" because:

1. **Configuration Mismatch**: The `wrangler.toml` had incorrect D1 database configuration
2. **Environment Variables**: The `.env` file had inconsistent variable naming
3. **Script Requirements**: The setup script requires the D1 binding to be available through Cloudflare Workers environment

## Fixes Applied

### 1. Fixed wrangler.toml Configuration

**Removed root-level D1 configuration** that was causing conflicts:
```toml
# REMOVED: This was causing conflicts
[[d1_databases]]
binding = "DB"
database_name = "readwise-dev"
database_id = "33d08267-79f6-4d26-8256-8ac712fe007c"
migrations_dir = "./src/db/migrations"
```

**Kept environment-specific configurations** that work correctly:
```toml
[env.development]
workers_dev = true

[[env.development.d1_databases]]
binding = "DB"
database_name = "readwise-dev"
database_id = "33d08267-79f6-4d26-8256-8ac712fe007c"
migrations_dir = "./src/db/migrations"
```

### 2. Updated .env File

Added clear comments explaining the purpose of each variable:
```env
# Cloudflare Resources (replace with actual IDs from your Cloudflare dashboard)
# Note: DATABASE_ID is used for local development setup and migrations
DATABASE_ID=33d08267-79f6-4d26-8256-8ac712fe007c
DATABASE_NAME=readwise-dev
KV_NAMESPACE_ID=d4207a6444e94359b15fef06381c8dae
R2_BUCKET_NAME=readwise-content-dev
```

### 3. Enhanced Setup Script

Improved error messages to guide users on proper usage:
```typescript
// Before: Generic error message
console.error('❌ D1 database not found. Please ensure you have:')

// After: Specific guidance
console.error('❌ D1 database binding not found. Please ensure you have:')
console.error('1. D1 database created in Cloudflare dashboard')
console.error('2. Database ID configured in wrangler.toml')
console.error('3. Running with: bun run dev or wrangler dev')
console.error('4. Or set DATABASE_ID in .env for local development')
```

## How to Run Database Setup

### Prerequisites

1. **Install dependencies**:
   ```bash
   bun install
   ```

2. **Ensure D1 database exists** in your Cloudflare dashboard

3. **Verify wrangler.toml configuration**:
   - Database ID matches your Cloudflare D1 database
   - Binding name is "DB" (required by the application)

### Running the Setup

**Option 1: Using the dedicated script (Recommended)**
```bash
bun run setup:db
```

**Option 2: Through development server**
```bash
bun run dev
```
The setup will run automatically when the server starts.

**Option 3: Manual execution**
```bash
bun run scripts/setup-database.ts
```

### Expected Output

```
🚀 Starting database setup...
✅ Database connection established
✅ Database tables exist
🌱 Seeding demo data...
✅ Demo data seeded successfully

🎉 Database setup complete!

Demo Accounts:
==============
Admin: admin@readwise-demo.com / demo123
User:  reader@readwise-demo.com / demo123
New:   newbie@readwise-demo.com / demo123
```

## Troubleshooting

### Error: "D1 database binding not found"

**Cause**: The D1 binding is not available in the current environment.

**Solutions**:
1. Run with `bun run dev` or `wrangler dev` to start the Cloudflare Workers environment
2. Ensure `wrangler.toml` has correct D1 configuration
3. Verify the database ID matches your Cloudflare D1 database

### Error: "Database tables not found"

**Cause**: Migrations haven't been applied yet.

**Solution**:
```bash
bun run db:migrate
```

### Error: "Database ID not found"

**Cause**: Environment variables are missing or incorrect.

**Solution**:
1. Check `.env` file has correct `DATABASE_ID`
2. Verify `wrangler.toml` has matching database configuration
3. Ensure you're running from the correct directory (`readwise-api/`)

## Database Commands

| Command | Description |
|---------|-------------|
| `bun run db:generate` | Generate database schema |
| `bun run db:migrate` | Apply database migrations |
| `bun run db:studio` | Open Drizzle Studio |
| `bun run db:seed` | Seed database with sample data |
| `bun run setup:db` | Complete database setup with demo data |

## Configuration Reference

### wrangler.toml

```toml
[env.development]
workers_dev = true

[[env.development.d1_databases]]
binding = "DB"                    # Required: Must be "DB"
database_name = "readwise-dev"     # Your database name
database_id = "your-database-id"  # Your D1 database ID
migrations_dir = "./src/db/migrations"  # Migration files location
```

### .env

```env
# Database configuration
DATABASE_ID=your-d1-database-id
DATABASE_NAME=readwise-dev

# JWT secrets (for authentication)
JWT_SECRET=your-super-secret-jwt-key-minimum-32-characters
JWT_REFRESH_SECRET=your-refresh-token-secret-minimum-32-characters

# Frontend URL (for CORS)
FRONTEND_URL=http://localhost:8080
```

## Notes

- The `DB` binding is automatically provided by Cloudflare Workers when running with `wrangler dev` or deployed
- Local development requires the `--local` flag to use SQLite for local testing
- Demo accounts are only created during the initial setup
- Always backup your database before running migrations in production