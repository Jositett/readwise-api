#!/usr/bin/env bun

import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join } from 'path';

interface TypeFix {
  file: string;
  line: number;
  original: string;
  replacement: string;
  description: string;
  category: string;
}

// Define all the type fixes to apply
const typeFixes: TypeFix[] = [
  // Database result handling fixes
  {
    file: 'src/services/job-queue-service.ts',
    line: 397,
    original: '(result as any).changes || 0',
    replacement: '(result as { changes?: number }).changes || 0',
    description: 'Replace database result .changes access with proper typing',
    category: 'Database Result'
  },
  {
    file: 'src/services/error-tracking-service.ts',
    line: 202,
    original: '(result as any).changes || 0',
    replacement: '(result as { changes?: number }).changes || 0',
    description: 'Replace database result .changes access with proper typing',
    category: 'Database Result'
  },
  {
    file: 'src/services/error-tracking-service.ts',
    line: 207,
    original: '(result as any).changes || 0',
    replacement: '(result as { changes?: number }).changes || 0',
    description: 'Replace database result .changes access with proper typing',
    category: 'Database Result'
  },
  {
    file: 'src/queues/file-processor.ts',
    line: 364,
    original: '(result as any).changes || 0',
    replacement: '(result as { changes?: number }).changes || 0',
    description: 'Replace database result .changes access with proper typing',
    category: 'Database Result'
  },
  
  // Enum filtering fixes
  {
    file: 'src/services/content-service.ts',
    line: 254,
    original: 'eq(content.type, filters.type as any)',
    replacement: 'eq(content.type, filters.type)',
    description: 'Remove unnecessary type assertion for enum filtering',
    category: 'Enum Filtering'
  },
  {
    file: 'src/services/content-service.ts',
    line: 255,
    original: 'eq(content.status, filters.status as any)',
    replacement: 'eq(content.status, filters.status)',
    description: 'Remove unnecessary type assertion for enum filtering',
    category: 'Enum Filtering'
  },
  {
    file: 'src/routes/highlights.ts',
    line: 276,
    original: 'eq(highlights.color, color as any)',
    replacement: 'eq(highlights.color, color)',
    description: 'Remove unnecessary type assertion for enum filtering',
    category: 'Enum Filtering'
  },
  {
    file: 'src/routes/bookmarks.ts',
    line: 212,
    original: 'eq(bookmarks.color, color as any)',
    replacement: 'eq(bookmarks.color, color)',
    description: 'Remove unnecessary type assertion for enum filtering',
    category: 'Enum Filtering'
  },
  
  // Function property fixes
  {
    file: 'src/middleware/validation.ts',
    line: 316,
    original: '(validateRateLimit as any)._cleanupStarted',
    replacement: '(validateRateLimit as { _cleanupStarted?: boolean })._cleanupStarted',
    description: 'Replace function property access with proper typing',
    category: 'Function Property'
  },
  {
    file: 'src/middleware/rate-limit.ts',
    line: 103,
    original: '(rateLimit as any)._cleanupStarted',
    replacement: '(rateLimit as { _cleanupStarted?: boolean })._cleanupStarted',
    description: 'Replace function property access with proper typing',
    category: 'Function Property'
  },
  
  // Memory object fixes
  {
    file: 'src/middleware/logger.ts',
    line: 276,
    original: '{ rss: 0, heapUsed: 0, heapTotal: 0, external: 0 } as any',
    replacement: '{ rss: 0, heapUsed: 0, heapTotal: 0, external: 0 }',
    description: 'Remove unnecessary type assertion for memory object',
    category: 'Memory Object'
  },
  {
    file: 'src/middleware/logger.ts',
    line: 281,
    original: '{ rss: 0, heapUsed: 0, heapTotal: 0, external: 0 } as any',
    replacement: '{ rss: 0, heapUsed: 0, heapTotal: 0, external: 0 }',
    description: 'Remove unnecessary type assertion for memory object',
    category: 'Memory Object'
  },
  {
    file: 'src/middleware/logger.ts',
    line: 306,
    original: '{ rss: 0, heapUsed: 0, heapTotal: 0, external: 0 } as any',
    replacement: '{ rss: 0, heapUsed: 0, heapTotal: 0, external: 0 }',
    description: 'Remove unnecessary type assertion for memory object',
    category: 'Memory Object'
  },
  
  // Object destructuring fix
  {
    file: 'src/services/content-service.ts',
    line: 518,
    original: 'const { updatedAt, ...safeData } = validatedData as any',
    replacement: 'const { updatedAt, ...safeData } = validatedData',
    description: 'Remove unnecessary type assertion for object destructuring',
    category: 'Object Destructuring'
  },
  
  // JSON serialization fix
  {
    file: 'src/services/d1-file-storage.ts',
    line: 300,
    original: 'chunks: JSON.stringify(chunksData) as any',
    replacement: 'chunks: JSON.stringify(chunksData)',
    description: 'Remove unnecessary type assertion for JSON serialization',
    category: 'JSON Serialization'
  },
  
  // Global object access fix
  {
    file: 'src/db/index.ts',
    line: 29,
    original: '(globalThis as any).DB',
    replacement: '(globalThis as { DB?: D1Database }).DB',
    description: 'Replace global object access with proper typing',
    category: 'Global Access'
  },
  
  // Internal service access fix
  {
    file: 'src/workers/cron-worker.ts',
    line: 35,
    original: 'const errorService = jobQueue as any',
    replacement: 'const errorService = jobQueue',
    description: 'Remove unnecessary type assertion for service access',
    category: 'Service Access'
  }
];

function applyFixes() {
  console.log('🔧 Applying Type Assertion Fixes');
  console.log('================================');
  
  const stats = {
    total: typeFixes.length,
    applied: 0,
    skipped: 0,
    failed: 0
  };
  
  const categoryStats: Record<string, number> = {};
  
  for (const fix of typeFixes) {
    console.log(`\n📁 Processing: ${fix.file}`);
    console.log(`   Line ${fix.line}: ${fix.description}`);
    
    const filePath = join(process.cwd(), fix.file);
    
    if (!existsSync(filePath)) {
      console.log(`   ❌ File not found`);
      stats.failed++;
      continue;
    }
    
    let content = readFileSync(filePath, 'utf-8');
    const lines = content.split('\n');
    
    if (lines.length < fix.line) {
      console.log(`   ❌ Line ${fix.line} does not exist (file has ${lines.length} lines)`);
      stats.failed++;
      continue;
    }
    
    const currentLine = lines[fix.line - 1];
    
    if (!currentLine.includes(fix.original)) {
      console.log(`   ⚠️  Original text not found on line ${fix.line}`);
      console.log(`      Expected: ${fix.original}`);
      console.log(`      Actual:   ${currentLine.trim()}`);
      stats.skipped++;
      continue;
    }
    
    // Apply the fix
    const newLine = currentLine.replace(fix.original, fix.replacement);
    lines[fix.line - 1] = newLine;
    content = lines.join('\n');
    
    writeFileSync(filePath, content);
    
    console.log(`   ✅ Applied fix`);
    console.log(`      ${currentLine.trim()}`);
    console.log(`      ↓`);
    console.log(`      ${newLine.trim()}`);
    
    stats.applied++;
    
    // Track category stats
    categoryStats[fix.category] = (categoryStats[fix.category] || 0) + 1;
  }
  
  // Summary
  console.log('\n📊 Summary');
  console.log('===========');
  console.log(`Total fixes: ${stats.total}`);
  console.log(`Applied: ${stats.applied} ✅`);
  console.log(`Skipped: ${stats.skipped} ⚠️`);
  console.log(`Failed: ${stats.failed} ❌`);
  
  console.log('\n📈 By Category:');
  for (const [category, count] of Object.entries(categoryStats)) {
    console.log(`  ${category}: ${count}`);
  }
  
  // Next steps
  console.log('\n🚀 Next Steps:');
  console.log('1. Run TypeScript compilation: bun run tsc --noEmit');
  console.log('2. Run tests to ensure no regressions');
  console.log('3. Review any remaining type errors');
  
  if (stats.applied > 0) {
    console.log('\n✅ Type assertion fixes applied successfully!');
  } else {
    console.log('\n❌ No fixes were applied. Please check the file paths and line numbers.');
  }
}

// Run the script
applyFixes();