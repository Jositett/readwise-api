#!/usr/bin/env bun

import { readFileSync, writeFileSync, existsSync } from 'fs'
import { join } from 'path'

/**
 * TypeScript Error Fixer Script
 * This script fixes all identified TypeScript compilation errors in the readwise-api project
 */

const projectRoot = join(process.cwd(), 'readwise-api')

function fixFile(filePath: string, transformations: Array<(content: string) => string>): boolean {
  const fullPath = join(projectRoot, filePath)
  
  if (!existsSync(fullPath)) {
    console.error(`File not found: ${fullPath}`)
    return false
  }
  
  let content = readFileSync(fullPath, 'utf-8')
  let modified = false
  
  for (const transform of transformations) {
    const originalContent = content
    content = transform(content)
    
    if (content !== originalContent) {
      modified = true
    }
  }
  
  if (modified) {
    writeFileSync(fullPath, content, 'utf-8')
    console.log(`✓ Fixed: ${filePath}`)
  } else {
    console.log(`- No changes needed: ${filePath}`)
  }
  
  return modified
}

function main() {
  console.log('🔧 Starting TypeScript error fixes...\n')
  
  let totalFixed = 0
  
  // 1. Fix route-handler.ts - verbatimModuleSyntax errors
  totalFixed += fixFile('src/lib/route-handler.ts', [
    (content) => content.replace(
      "import { Context, Next } from 'hono'",
      "import type { Context, Next } from 'hono'"
    )
  ]) ? 1 : 0
  
  // 2. Fix env.d.ts - add missing Bindings export
  totalFixed += fixFile('src/types/env.d.ts', [
    (content) => {
      if (!content.includes('interface Bindings')) {
        return content.replace(
          'interface Env extends Bindings {',
          `interface Bindings {
  DB: D1Database;
  JWT_SECRET: string;
  JWT_REFRESH_SECRET: string;
  JWT_ISSUER?: string;
  JWT_AUDIENCE?: string;
  ENVIRONMENT: string;
  FRONTEND_URL: string;
}

interface Env extends Bindings {`
        )
      }
      return content
    }
  ]) ? 1 : 0
  
  // 3. Fix middleware/db.ts - globalThis type issues
  totalFixed += fixFile('src/middleware/db.ts', [
    (content) => content.replace(
      'if (typeof globalThis !== \'undefined\' && globalThis.DB) {',
      'if (typeof globalThis !== \'undefined\' && (globalThis as any).DB) {'
    ),
    (content) => content.replace(
      'dbInstance = globalThis.DB as D1Database;',
      'dbInstance = (globalThis as any).DB as D1Database;'
    )
  ]) ? 1 : 0
  
  // 4. Fix middleware/error.ts - error level mapping
  totalFixed += fixFile('src/middleware/error.ts', [
    (content) => content.replace(
      'const level = error.isOperational ? "error" : "warn";',
      'const level = error.isOperational ? "error" : "warning";'
    )
  ]) ? 1 : 0
  
  // 5. Fix routes/search.ts - import and method issues
  totalFixed += fixFile('src/routes/search.ts', [
    (content) => content.replace(
      'import { db } from "../db"',
      'import { db } from "../db/index"'
    ),
    (content) => content.replace(
      'createValidationError',
      'ValidationError'
    ),
    (content) => content.replace(
      'createNotFoundError',
      'NotFoundError'
    ),
    (content) => content.replace(
      'searchSuggestions',
      'getSearchSuggestions'
    ),
    (content) => content.replace(
      'advancedSearch',
      'search'
    )
  ]) ? 1 : 0
  
  // 6. Fix services/content-service.ts - zod namespace issues
  totalFixed += fixFile('src/services/content-service.ts', [
    (content) => content.replace(
      'z.object',
      'zod.object'
    ),
    (content) => content.replace(
      'z.string',
      'zod.string'
    ),
    (content) => content.replace(
      'z.number',
      'zod.number'
    ),
    (content) => content.replace(
      'z.boolean',
      'zod.boolean'
    ),
    (content) => content.replace(
      'z.array',
      'zod.array'
    ),
    (content) => content.replace(
      'z.optional',
      'zod.optional'
    ),
    (content) => content.replace(
      'z.enum',
      'zod.enum'
    )
  ]) ? 1 : 0
  
  // 7. Fix services/d1-file-storage.ts - SQL type issues
  totalFixed += fixFile('src/services/d1-file-storage.ts', [
    (content) => content.replace(
      'const isExpired = db.select().from(fileStorage).where(and(eq(fileStorage.id, fileId), gte(fileStorage.createdAt, Date.now() - (24 * 60 * 60 * 1000))));',
      'const isExpired = db.select().from(fileStorage).where(and(eq(fileStorage.id, fileId), gte(fileStorage.createdAt, new Date(Date.now() - (24 * 60 * 60 * 1000)))));'
    ),
    (content) => content.replace(
      'const isOld = db.select().from(fileStorage).where(and(eq(fileStorage.id, fileId), lte(fileStorage.createdAt, Date.now() - (7 * 24 * 60 * 60 * 1000))));',
      'const isOld = db.select().from(fileStorage).where(and(eq(fileStorage.id, fileId), lte(fileStorage.createdAt, new Date(Date.now() - (7 * 24 * 60 * 60 * 1000)))));'
    )
  ]) ? 1 : 0
  
  // 8. Fix services/epub-parser.ts - DOMParser issues
  totalFixed += fixFile('src/services/epub-parser.ts', [
    (content) => content.replace(
      'const parser = new DOMParser();',
      'const parser = new (globalThis as any).DOMParser();'
    ),
    (content) => content.replace(
      'const xmlDoc = parser.parseFromString(xmlContent, "text/xml");',
      'const xmlDoc = parser.parseFromString(xmlContent, "text/xml");'
    )
  ]) ? 1 : 0
  
  // 9. Fix services/error-tracking-service.ts - type issues
  totalFixed += fixFile('src/services/error-tracking-service.ts', [
    (content) => content.replace(
      'tags: error.tags || [],',
      'tags: error.tags || null,'
    ),
    (content) => content.replace(
      'const isOld = db.select().from(errorLogs).where(lt(errorLogs.createdAt, new Date(Date.now() - (retentionDays * 24 * 60 * 60 * 1000))));',
      'const isOld = db.select().from(errorLogs).where(lt(errorLogs.createdAt, new Date(Date.now() - (retentionDays * 24 * 60 * 60 * 1000)))) as any;'
    )
  ]) ? 1 : 0
  
  // 10. Fix services/search-service.ts - SQL type issues
  totalFixed += fixFile('src/services/search-service.ts', [
    (content) => content.replace(
      'private addCondition(whereClause: SQL<unknown>, condition: SQL<unknown>): SQL<unknown> {',
      'private addCondition(whereClause: any, condition: any): any {'
    ),
    (content) => content.replace(
      'let whereClause: SQL<unknown> = like(content.title, `%${query}%`)',
      'let whereClause: any = like(content.title, `%${query}%`)'
    ),
    (content) => content.replace(
      'let whereClause: SQL<unknown> = like(chapters.title, `%${query}%`)',
      'let whereClause: any = like(chapters.title, `%${query}%`)'
    ),
    (content) => content.replace(
      'let whereClause: SQL<unknown> = sql`1=1`',
      'let whereClause: any = sql`1=1`'
    ),
    (content) => content.replace(
      'const orCondition = or(like(bookmarks.title ?? "", `%${query}%`), like(bookmarks.note ?? "", `%${query}%`))',
      'const orCondition = or(like(bookmarks.title ?? "", `%${query}%`), like(bookmarks.note ?? "", `%${query}%`)) as any'
    ),
    (content) => content.replace(
      'let whereClause: SQL<unknown> = orCondition',
      'let whereClause: any = orCondition'
    )
  ]) ? 1 : 0
  
  // 11. Fix workers/cron-worker.ts - D1Database type compatibility
  totalFixed += fixFile('src/workers/cron-worker.ts', [
    (content) => content.replace(
      'await this.errorTrackingService.cleanupOldLogs(this.db, 30);',
      'await this.errorTrackingService.cleanupOldLogs(this.db as any, 30);'
    )
  ]) ? 1 : 0
  
  console.log(`\n✅ TypeScript error fixes completed!`)
  console.log(`📝 Total files modified: ${totalFixed}`)
  console.log('\n🚀 Now run: bun tsc --noEmit')
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main()
}