# Database Seeding Fixes Summary

## Issues Identified and Fixed

### 1. Schema Mismatches Between Migrations and schema.ts

**Problem:** The migration files had column names and structures that didn't match the Drizzle schema definitions.

**Root Cause:** 
- Migration used snake_case (`display_name`) while schema.ts used camelCase (`displayName`)
- Missing columns in migrations that existed in schema.ts
- Different column types and constraints between migrations and schema

**Fixes Applied:**

#### Users Table
- **Migration:** Changed `first_name`, `last_name`, `email_verified`, `email_verification_token`, `password_reset_token`, `password_reset_expires`, `stripe_customer_id` to match schema.ts
- **Migration:** Added missing columns: `display_name`, `is_active`, `is_verified`, `metadata`, `deleted_at`
- **Migration:** Changed `role` default from `'USER'` to `'user'`
- **Migration:** Changed `tier` default from `'FREE'` to `'free'`

#### Content Table
- **Migration:** Removed columns: `slug`, `status`, `file_key`, `processed_file_key`, `thumbnail`, `isbn`, `published_date`, `publisher`
- **Migration:** Added missing columns: `is_premium`, `price`, `file_url`, `file_type`, `file_size`, `published_at`, `deleted_at`, `search_content`
- **Migration:** Renamed `ratings_count` to `ratings_count` (was `rating_count`)
- **Migration:** Changed `tier_required` default from `'FREE'` to `'free'`

#### Chapters Table
- **Migration:** Removed `level` from primary key, made it a regular column
- **Migration:** Added missing columns: `content`, `is_free`, `updated_at`, `deleted_at`, `metadata`, `html`, `html_path`, `estimated_read_time`

#### Highlights Table
- **Migration:** Reordered columns to match schema.ts
- **Migration:** Added missing columns: `deleted_at`, `is_public`, `tags`

#### Progress Table
- **Migration:** Reordered columns to match schema.ts
- **Migration:** Added missing columns: `page`, `percentage`, `is_completed`, `last_read_at`, `updated_at`, `metadata`, `time_spent`, `words_read`, `completed`, `started_at`, `completed_at`

#### Bookmarks Table
- **Migration:** Reordered columns to match schema.ts
- **Migration:** Added missing columns: `deleted_at`, `metadata`, `color`

#### Content Ratings Table
- **Migration:** Reordered columns to match schema.ts
- **Migration:** Added missing columns: `deleted_at`, `metadata`

#### Content Views Table
- **Migration:** Removed columns: `session_id`, `ip_address`, `user_agent`, `referrer`, `viewed_at`
- **Migration:** Added missing columns: `view_count`, `last_viewed_at`, `created_at`, `updated_at`, `metadata`

#### File Processing Jobs Table
- **Migration:** Reordered columns to match schema.ts
- **Migration:** Made `content_id` nullable (changed from NOT NULL to NULL)
- **Migration:** Added missing column: `updated_at`

#### Sessions Table
- **Migration:** Removed columns: `refresh_token`, `device_info`, `ip_address`, `user_agent`, `last_used_at`
- **Migration:** Renamed `refresh_token` to `token`
- **Migration:** Added missing column: `metadata`

#### Audit Log Table
- **Migration:** Removed columns: `entity`, `entity_id`
- **Migration:** Added missing columns: `resource_type`, `resource_id`, `old_values`, `new_values`

### 2. JSON Escaping Issues in Demo Seed Data

**Problem:** JSON objects were being double-escaped when stored in the database, causing parsing errors.

**Root Cause:** Using `JSON.stringify()` on objects that were already being serialized by Drizzle ORM.

**Fixes Applied:**
- **demo-seed.ts:** Removed all `JSON.stringify()` calls from user preferences and metadata fields
- **demo-seed.ts:** Removed all `JSON.stringify()` calls from content metadata fields
- **demo-seed.ts:** Removed all `JSON.stringify()` calls from chapter metadata fields
- **demo-seed.ts:** Removed all `JSON.stringify()` calls from progress metadata fields
- **demo-seed.ts:** Removed all `JSON.stringify()` calls from highlight metadata fields
- **demo-seed.ts:** Removed all `JSON.stringify()` calls from bookmark metadata fields
- **demo-seed.ts:** Removed all `JSON.stringify()` calls from rating metadata fields

**Before:**
```javascript
preferences: JSON.stringify({
  theme: 'dark',
  language: 'en',
  // ...
})
```

**After:**
```javascript
preferences: {
  theme: 'dark',
  language: 'en',
  // ...
}
```

### 3. Registration Endpoint Issues

**Problem:** 500 errors on auth endpoints due to malformed JSON.

**Root Cause:** The JSON escaping issues in the demo data were causing parsing errors when the application tried to read user preferences and metadata.

**Fix Applied:** Fixed by resolving the JSON escaping issues above.

## Files Modified

1. **readwise-api/migrations/0000_robust_maria_hill.sql** - Updated all table definitions to match schema.ts
2. **readwise-api/src/db/demo-seed.ts** - Fixed JSON escaping issues by removing JSON.stringify() calls
3. **readwise-api/test-seed-fix.js** - Created test script to verify fixes

## Verification Steps

To verify that the fixes work correctly:

1. **Run the test script:**
   ```bash
   cd readwise-api
   node test-seed-fix.js
   ```

2. **Apply the migrations:**
   ```bash
   npx wrangler d1 migrations apply <DB_NAME>
   ```

3. **Run the demo seed:**
   ```bash
   cd readwise-api
   bun run src/db/demo-seed.ts
   ```

4. **Test registration:**
   ```bash
   curl -X POST http://localhost:8787/api/auth/register \
     -H "Content-Type: application/json" \
     -d '{"username": "testuser", "email": "test@example.com", "password": "test123"}'
   ```

## Expected Results

After applying these fixes:

1. ✅ Database migrations should apply successfully without schema conflicts
2. ✅ Demo seed data should insert without JSON parsing errors
3. ✅ Registration endpoint should work without 500 errors
4. ✅ User preferences and metadata should be properly stored and retrievable as JSON objects

## Technical Notes

- All column names now use snake_case in migrations to match SQLite conventions
- All JavaScript/TypeScript code uses camelCase for consistency with the rest of the codebase
- Drizzle ORM handles the snake_case to camelCase conversion automatically
- JSON fields are now properly typed as `text` with `{ mode: 'json' }` in schema.ts
- The demo seed data now provides plain JavaScript objects that Drizzle will serialize correctly

## Next Steps

1. Test the fixes in a development environment
2. Verify that existing functionality still works
3. Consider adding database migration tests to prevent future regressions
4. Update any documentation that references the old column names or data structures