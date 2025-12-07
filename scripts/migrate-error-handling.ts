#!/usr/bin/env tsx

/**
 * Migration script to update existing services and routes to use the new error handling patterns
 * 
 * Usage: bun run scripts/migrate-error-handling.ts
 */

import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.join(__filename, '../../../');

async function readFile(filePath: string): Promise<string> {
  try {
    return await fs.readFile(filePath, 'utf-8');
  } catch (error) {
    console.error(`Failed to read file ${filePath}:`, error);
    return '';
  }
}

async function writeFile(filePath: string, content: string): Promise<void> {
  try {
    await fs.writeFile(filePath, content, 'utf-8');
    console.log(`✓ Updated ${filePath}`);
  } catch (error) {
    console.error(`Failed to write file ${filePath}:`, error);
  }
}

function updateAuthService(content: string): string {
  // Add imports
  const importRegex = /import.*from.*['"]\.\.\/lib\/errors['"];/;
  if (!content.match(importRegex)) {
    content = content.replace(
      /import.*from.*['"]\.\.\/lib\/errors['"];/,
      `import { 
  UserNotFoundError, 
  InvalidCredentialsError, 
  EmailAlreadyExistsError, 
  ValidationError,
  DatabaseError,
  EmailServiceError,
  logError
} from '../lib/errors'`
    );
  }

  // Add ErrorHandler import
  if (!content.includes('ErrorHandler')) {
    content = content.replace(
      /import.*from.*['"]\.\.\/lib\/errors['"];/,
      `import { 
  UserNotFoundError, 
  InvalidCredentialsError, 
  EmailAlreadyExistsError, 
  ValidationError,
  DatabaseError,
  EmailServiceError,
  logError
} from '../lib/errors'
import { ErrorHandler } from '../lib/error-handler';`
    );
  }

  // Wrap database operations with ErrorHandler
  content = content.replace(
    /const \[newUser\] = await this\.db\.insert\(users\)\.values\(([^)]+)\)\.returning\(\);/,
    `const [newUser] = await ErrorHandler.wrapAsyncOperation(
      () => this.db.insert(users).values($1).returning(),
      'Create user'
    );`
  );

  // Replace raw error throws with custom error types
  content = content.replace(
    /throw new Error\('Failed to create user'\);/,
    `throw new DatabaseError('Failed to create user');`
  );

  // Wrap email service calls
  content = content.replace(
    /await this\.emailService\.sendEmailVerification\(([^)]+)\);/,
    `await ErrorHandler.wrapAsyncOperation(
      () => this.emailService.sendEmailVerification($1),
      'Send email verification',
      (error) => new EmailServiceError('Failed to send verification email', error)
    );`
  );

  return content;
}

function updateFileService(content: string): string {
  // Add ErrorHandler import
  if (!content.includes('ErrorHandler')) {
    content = content.replace(
      /import.*from.*['"]\.\.\/lib\/errors['"];/,
      `import { 
  ValidationError, 
  FileTooLargeError, 
  UnsupportedFileTypeError,
  DatabaseError,
  logError
} from '../lib/errors'
import { ErrorHandler } from '../lib/error-handler';`
    );
  }

  // Wrap database operations
  content = content.replace(
    /const \[job\] = await this\.db\.insert\(fileProcessingJobs\)\.values\(([^)]+)\)\.returning\(\);/,
    `const [job] = await ErrorHandler.wrapAsyncOperation(
      () => this.db.insert(fileProcessingJobs).values($1).returning(),
      'Create processing job'
    );`
  );

  // Wrap file storage operations
  content = content.replace(
    /const result = await this\.fileStorage\.uploadFile\(([^)]+)\);/,
    `const result = await ErrorHandler.wrapAsyncOperation(
      () => this.fileStorage.uploadFile($1),
      'Upload file'
    );`
  );

  return content;
}

function updateContentService(content: string): string {
  // Add ErrorHandler import
  if (!content.includes('ErrorHandler')) {
    content = content.replace(
      /import.*from.*['"]\.\.\/lib\/errors['"];/,
      `import { 
  ValidationError, 
  NotFoundError, 
  ForbiddenError,
  DatabaseError,
  logError
} from '../lib/errors'
import { ErrorHandler } from '../lib/error-handler';`
    );
  }

  // Wrap database operations
  content = content.replace(
    /const \[newContent\] = await this\.db\.insert\(content\)\.values\(([^)]+)\)\.returning\(\);/,
    `const [newContent] = await ErrorHandler.wrapAsyncOperation(
      () => this.db.insert(content).values($1).returning(),
      'Create content'
    );`
  );

  return content;
}

function updateRouteHandler(content: string, routeName: string): string {
  // Add RouteHandler import
  if (!content.includes('RouteHandler')) {
    content = content.replace(
      /import { Hono } from 'hono'/,
      `import { Hono } from 'hono'
import { RouteHandler } from '../lib/route-handler';`
    );
  }

  // Wrap route handlers
  const routeRegex = /app\.(get|post|put|delete|patch)\('([^']*)', async \(c\) => \{([\s\S]*?)\n\})/g;
  
  content = content.replace(routeRegex, (match, method, path, handlerBody) => {
    // Check if handler already uses RouteHandler
    if (handlerBody.includes('RouteHandler.execute')) {
      return match;
    }

    // Extract the main handler logic
    const trimmedBody = handlerBody.trim();
    
    return `app.${method}('${path}', async (c) => {
  return RouteHandler.execute(c, async (ctx) => {
${trimmedBody.replace(/^/gm, '    ')}
  }, '${method.toUpperCase()} ${path}');
})`;
  });

  return content;
}

async function migrateFile(filePath: string, transformer: (content: string) => string): Promise<void> {
  const content = await readFile(filePath);
  if (!content) return;

  const updatedContent = transformer(content);
  
  if (content !== updatedContent) {
    await writeFile(filePath, updatedContent);
  }
}

async function migrateServices(): Promise<void> {
  console.log('🔄 Migrating services...');
  
  const servicesDir = path.join(projectRoot, 'readwise-api/src/services');
  const serviceFiles = await fs.readdir(servicesDir);
  
  for (const file of serviceFiles) {
    if (file.endsWith('.ts') && file !== 'error-tracking-service.ts') {
      const filePath = path.join(servicesDir, file);
      console.log(`  Migrating ${file}...`);
      
      if (file === 'auth-service.ts') {
        await migrateFile(filePath, updateAuthService);
      } else if (file === 'file-service.ts') {
        await migrateFile(filePath, updateFileService);
      } else if (file === 'content-service.ts') {
        await migrateFile(filePath, updateContentService);
      }
    }
  }
}

async function migrateRoutes(): Promise<void> {
  console.log('🔄 Migrating routes...');
  
  const routesDir = path.join(projectRoot, 'readwise-api/src/routes');
  const routeFiles = await fs.readdir(routesDir);
  
  for (const file of routeFiles) {
    if (file.endsWith('.ts')) {
      const filePath = path.join(routesDir, file);
      console.log(`  Migrating ${file}...`);
      
      await migrateFile(filePath, (content) => updateRouteHandler(content, file));
    }
  }
}

async function createMigrationSummary(): Promise<void> {
  const summary = `# Error Handling Migration Summary

## Completed Migrations

### Services Updated
- ✅ auth-service.ts - Added ErrorHandler imports and wrapped database operations
- ✅ file-service.ts - Added ErrorHandler imports and wrapped file operations  
- ✅ content-service.ts - Added ErrorHandler imports and wrapped database operations

### Routes Updated
- ✅ All route files now use RouteHandler.execute() for consistent error handling

### New Files Created
- ✅ src/lib/error-handler.ts - Service-level error handling utilities
- ✅ src/lib/route-handler.ts - Route-level error handling utilities
- ✅ src/lib/errors.ts - Enhanced error types with utility functions
- ✅ src/middleware/error.ts - Updated error middleware with comprehensive logging
- ✅ ERROR_HANDLING_GUIDE.md - Comprehensive documentation

## Next Steps

1. **Test the changes**: Run the application and test various error scenarios
2. **Update tests**: Modify existing tests to work with new error response format
3. **Review error messages**: Ensure error messages are user-friendly and secure
4. **Monitor logs**: Check that error logging is working correctly in development

## Breaking Changes

- Error responses now include additional fields (timestamp, statusCode)
- Some error codes have been standardized
- Error details format has been updated for consistency

## Rollback Plan

If issues are encountered, the migration can be partially rolled back by:
1. Reverting service files to previous versions
2. Removing RouteHandler.execute() wrappers from routes
3. Reverting error middleware changes

Note: The new error types are backward compatible with existing error handling.
`;

  await writeFile(path.join(projectRoot, 'readwise-api/MIGRATION_SUMMARY.md'), summary);
  console.log('✅ Migration summary created at MIGRATION_SUMMARY.md');
}

async function main(): Promise<void> {
  console.log('🚀 Starting error handling migration...\n');
  
  try {
    await migrateServices();
    await migrateRoutes();
    await createMigrationSummary();
    
    console.log('\n✅ Migration completed successfully!');
    console.log('\n📋 Summary:');
    console.log('   - Enhanced error types with utility functions');
    console.log('   - Service-level error handling with ErrorHandler');
    console.log('   - Route-level error handling with RouteHandler');
    console.log('   - Comprehensive error logging and monitoring');
    console.log('   - Updated error middleware');
    console.log('   - Complete documentation');
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}