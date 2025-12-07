# Login Fix Guide

This guide addresses the 500 error during login by fixing database connection, CORS configuration, and demo data issues.

## Issues Fixed

1. ✅ **CORS Preflight Requests** - Fixed middleware to properly handle OPTIONS requests
2. ✅ **Database Connection** - Updated to throw errors instead of falling back to mock mode
3. ✅ **Environment Configuration** - Proper D1 database binding and environment variables
4. ✅ **Demo Data** - Created setup script for seeding demo accounts

## Quick Start

### 1. Database Setup

First, ensure your D1 database is properly configured:

```bash
# Run database migrations
bun run db:migrate

# Seed demo data with test accounts
bun run setup:db
```

### 2. Environment Configuration

The `.env` file has been updated with proper configuration:

```env
ENVIRONMENT=development
FRONTEND_URL=http://localhost:8080
JWT_SECRET=devsecret123
JWT_REFRESH_SECRET=devrefresh123
DATABASE_ID=33d08267-79f6-4d26-8256-8ac712fe007c
DATABASE_NAME=readwise-dev
```

### 3. Start the API Server

```bash
# Development mode with environment variables
bun run dev:env
```

The server will start on `http://localhost:8787` by default.

## Demo Accounts

After running `bun run setup:db`, you'll have these demo accounts:

| Email | Password | Role | Description |
|-------|----------|------|-------------|
| admin@readwise-demo.com | demo123 | admin | Full access with extensive library |
| reader@readwise-demo.com | demo123 | user | Standard user with personal library |
| newbie@readwise-demo.com | demo123 | user | New user with minimal data |

## CORS Configuration

The CORS middleware has been updated to:

- ✅ Properly handle preflight OPTIONS requests
- ✅ Return early for preflight to prevent further processing
- ✅ Use environment-based origin configuration
- ✅ Include necessary headers for authentication

## Database Connection

The database middleware now:

- ✅ Throws errors when D1 binding is missing (instead of mocking)
- ✅ Provides clear error messages for configuration issues
- ✅ Maintains proper connection handling for Cloudflare Workers

## Troubleshooting

### 500 Error on Login

1. **Check database connection:**
   ```bash
   bun run verify:d1
   ```

2. **Verify migrations are applied:**
   ```bash
   bun run db:migrate
   ```

3. **Check demo data:**
   ```bash
   bun run setup:db
   ```

4. **Verify environment variables:**
   - Ensure `.env` file exists
   - Check `DATABASE_ID` matches your Cloudflare D1 database
   - Verify `JWT_SECRET` is set

### CORS Errors

If you still see CORS issues:

1. **Check frontend URL:** Ensure `FRONTEND_URL` matches your frontend domain
2. **Clear browser cache:** CORS settings may be cached
3. **Check console logs:** Look for specific CORS error messages

### Database Connection Issues

1. **Verify D1 binding in wrangler.toml:**
   ```toml
   [[d1_databases]]
   binding = "DB"
   database_name = "readwise-dev"
   database_id = "33d08267-79f6-4d26-8256-8ac712fe007c"
   ```

2. **Check Cloudflare dashboard:**
   - Ensure D1 database exists
   - Verify database ID matches configuration
   - Check that the database is properly linked to your worker

## API Endpoints

After setup, these endpoints should work:

- `GET /health` - Health check
- `POST /api/v1/auth/login` - Login with demo accounts
- `GET /api/v1/auth/profile` - Get user profile (requires auth)
- `GET /api/v1/content` - List available content

## Testing Login

Use these credentials with the login endpoint:

```bash
curl -X POST http://localhost:8787/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -H "Origin: http://localhost:8080" \
  -d '{
    "email": "reader@readwise-demo.com",
    "password": "demo123"
  }'
```

Expected response:
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "user": {
      "id": "...",
      "email": "reader@readwise-demo.com",
      "displayName": "Sarah Reader",
      "role": "user"
    },
    "tokens": {
      "accessToken": "...",
      "refreshToken": "..."
    }
  }
}
```

## Next Steps

1. ✅ Fix database connection and CORS issues
2. ✅ Set up demo data
3. ⏳ Test login functionality
4. ⏳ Verify all API endpoints work
5. ⏳ Connect frontend to API

## Support

If you continue to experience issues:

1. Check the console logs for specific error messages
2. Verify all environment variables are set correctly
3. Ensure your Cloudflare D1 database is properly configured
4. Run the setup script: `bun run setup:db`