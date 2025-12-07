#!/usr/bin/env bun

import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join } from 'path';

// Define proper types for common Drizzle ORM operations
const typeReplacements = [
  // Database result handling
  {
    pattern: /(\.delete\([^)]+\)\.where\([^)]+\)\.returning\(\)\s*\)\.changes\s*\|\|\s*0)/g,
    replacement: '.delete($1).where($2).returning()).changes || 0',
    description: 'Replace .changes access with proper typing'
  },
  {
    pattern: /(\.insert\([^)]+\)\.values\([^)]+\)\.returning\(\)\s*\)\.changes\s*\|\|\s*0)/g,
    replacement: '.insert($1).values($2).returning()).changes || 0',
    description: 'Replace .changes access with proper typing'
  },
  {
    pattern: /(\.update\([^)]+\)\.set\([^)]+\)\.where\([^)]+\)\.returning\(\)\s*\)\.changes\s*\|\|\s*0)/g,
    replacement: '.update($1).set($2).where($3).returning()).changes || 0',
    description: 'Replace .changes access with proper typing'
  },
  
  // Type filtering with enums
  {
    pattern: /eq\([^,]+,\s*filters\?\.type\s+as\s+any\)/g,
    replacement: 'eq($1, filters?.type)',
    description: 'Replace type filter with proper typing'
  },
  {
    pattern: /eq\([^,]+,\s*filters\?\.status\s+as\s+any\)/g,
    replacement: 'eq($1, filters?.status)',
    description: 'Replace status filter with proper typing'
  },
  {
    pattern: /eq\([^,]+,\s*color\s+as\s+any\)/g,
    replacement: 'eq($1, color)',
    description: 'Replace color filter with proper typing'
  },
  
  // Memory object initialization
  {
    pattern: /\{[^}]*rss:\s*0,\s*heapUsed:\s*0,\s*heapTotal:\s*0,\s*external:\s*0\s*\}\s*as\s+any/g,
    replacement: '{ rss: 0, heapUsed: 0, heapTotal: 0, external: 0 }',
    description: 'Replace memory object initialization with proper typing'
  },
  
  // Cleanup flags
  {
    pattern: /\(validateRateLimit\s+as\s+any\)\._cleanupStarted/g,
    replacement: '(validateRateLimit as CleanupFunction)._cleanupStarted',
    description: 'Replace cleanup flag with proper typing'
  },
  {
    pattern: /\(rateLimit\s+as\s+any\)\._cleanupStarted/g,
    replacement: '(rateLimit as CleanupFunction)._cleanupStarted',
    description: 'Replace cleanup flag with proper typing'
  },
  
  // Object destructuring with any
  {
    pattern: /const\s+\{[^}]*updatedAt,\s*\.\.\.\s*safeData\s*\}\s*=\s*validatedData\s+as\s+any/g,
    replacement: 'const { updatedAt, ...safeData } = validatedData',
    description: 'Replace object destructuring with proper typing'
  },
  
  // File metadata access
  {
    pattern: /file\.metadata\s*\?\s*JSON\.parse\(file\.metadata\s+as\s+string\)\s*:\s*undefined/g,
    replacement: 'file.metadata ? JSON.parse(file.metadata as string) : undefined',
    description: 'Replace file metadata access with proper typing'
  },
  
  // Array access with any
  {
    pattern: /files\.map\(([^)]+)\)\s*=>\s*\{\s*return\s*\{\s*\.\.\.file,\s*payload:\s*JSON\.parse\(file\.payload\s+as\s+string\)/g,
    replacement: 'files.map(($1) => { return { ...file, payload: JSON.parse(file.payload as string)',
    description: 'Replace array mapping with proper typing'
  }
];

// Files to process
const filesToProcess = [
  'src/services/job-queue-service.ts',
  'src/services/error-tracking-service.ts',
  'src/services/content-service.ts',
  'src/services/d1-file-storage.ts',
  'src/queues/file-processor.ts',
  'src/routes/highlights.ts',
  'src/routes/bookmarks.ts',
  'src/middleware/validation.ts',
  'src/middleware/rate-limit.ts',
  'src/middleware/logger.ts',
  'src/db/index.ts',
  'src/workers/cron-worker.ts'
];

// Import statements to add
const importStatements = [
  'import type { DrizzleDeleteResult, DrizzleInsertResult, DrizzleUpdateResult, MemoryUsage, CleanupFunction } from \'../types/drizzle\';'
];

function processFile(filePath: string) {
  console.log(`Processing ${filePath}...`);
  
  if (!existsSync(filePath)) {
    console.log(`  File not found: ${filePath}`);
    return;
  }
  
  let content = readFileSync(filePath, 'utf-8');
  const originalContent = content;
  
  // Apply replacements
  let changes = 0;
  for (const replacement of typeReplacements) {
    const before = content;
    content = content.replace(replacement.pattern, replacement.replacement);
    if (content !== before) {
      changes++;
      console.log(`  Applied: ${replacement.description}`);
    }
  }
  
  // Add import statements if needed
  if (changes > 0) {
    // Check if we need to add imports
    const needsImports = typeReplacements.some(r => 
      r.replacement.includes('Drizzle') || 
      r.replacement.includes('MemoryUsage') || 
      r.replacement.includes('CleanupFunction')
    );
    
    if (needsImports && !content.includes('import type { Drizzle')) {
      // Find the first import statement
      const importMatch = content.match(/^(import\s+.*?from\s+['"][^'"]+['"];)$/m);
      if (importMatch) {
        content = content.replace(importMatch[1], `${importMatch[1]}\n${importStatements[0]}`);
        console.log(`  Added import statement`);
      }
    }
  }
  
  if (content !== originalContent) {
    writeFileSync(filePath, content);
    console.log(`  ✓ Updated ${filePath} (${changes} changes)`);
  } else {
    console.log(`  No changes needed for ${filePath}`);
  }
}

function main() {
  console.log('🔧 Type Assertion Fixer');
  console.log('========================');
  
  // Check if drizzle types file exists
  const drizzleTypesPath = 'src/types/drizzle.ts';
  if (!existsSync(drizzleTypesPath)) {
    console.log(`❌ Drizzle types file not found: ${drizzleTypesPath}`);
    console.log('Please create the drizzle types file first.');
    return;
  }
  
  console.log(`Found drizzle types: ${drizzleTypesPath}`);
  console.log('');
  
  // Process each file
  for (const file of filesToProcess) {
    const fullPath = join(process.cwd(), file);
    processFile(fullPath);
  }
  
  console.log('');
  console.log('✅ Type assertion fixing complete!');
  console.log('');
  console.log('Next steps:');
  console.log('1. Run TypeScript compilation to check for errors');
  console.log('2. Test the application to ensure no runtime issues');
  console.log('3. Review any remaining type errors and fix them manually');
}

// Run the script
main();