// Debug script to test Cloudflare Workers global scope issues
// Run with: node debug-startup.js

import fs from 'fs';

console.log('🔍 Starting Cloudflare Workers Global Scope Debug...\n');

// Test 1: Check if module imports trigger global scope errors
console.log('Test 1: Testing module imports...');
try {
  console.log('  - Importing rate-limit middleware...');
  const rateLimit = await import('./src/middleware/rate-limit.ts');
  console.log('  ✅ Rate limit middleware imported successfully');
} catch (error) {
  console.log('  ❌ Rate limit middleware import failed:', error.message);
}

try {
  console.log('  - Importing validation middleware...');
  const validation = await import('./src/middleware/validation.ts');
  console.log('  ✅ Validation middleware imported successfully');
} catch (error) {
  console.log('  ❌ Validation middleware import failed:', error.message);
}

try {
  console.log('  - Importing JWT service...');
  const jwt = await import('./src/lib/jwt.ts');
  console.log('  ✅ JWT service imported successfully');
} catch (error) {
  console.log('  ❌ JWT service import failed:', error.message);
}

// Test 2: Check environment variables
console.log('\nTest 2: Checking environment variables...');
const requiredEnvVars = [
  'JWT_SECRET',
  'JWT_REFRESH_SECRET',
  'FRONTEND_URL'
];

requiredEnvVars.forEach(envVar => {
  const value = process.env[envVar];
  if (value) {
    console.log(`  ✅ ${envVar}: ${value.substring(0, 10)}...`);
  } else {
    console.log(`  ❌ ${envVar}: missing`);
  }
});

// Test 3: Check if setInterval is called at module level (excluding comments)
console.log('\nTest 3: Checking for global setInterval calls...');
const rateLimitContent = fs.readFileSync('./src/middleware/rate-limit.ts', 'utf8');
const validationContent = fs.readFileSync('./src/middleware/validation.ts', 'utf8');

// Remove comments and check for actual setInterval calls
const cleanCode = (code) => {
  return code
    .replace(/\/\/.*$/gm, '') // Remove single line comments
    .replace(/\/\*[\s\S]*?\*\//g, '') // Remove multi-line comments
    .replace(/\/\*\*[\s\S]*?\*\/\s*/g, ''); // Remove JSDoc comments
};

const rateLimitClean = cleanCode(rateLimitContent);
const validationClean = cleanCode(validationContent);

if (rateLimitClean.includes('setInterval')) {
  console.log('  ❌ rate-limit.ts contains setInterval at module level');
} else {
  console.log('  ✅ rate-limit.ts does not contain setInterval at module level');
}

if (validationClean.includes('setInterval')) {
  console.log('  ❌ validation.ts contains setInterval at module level');
} else {
  console.log('  ✅ validation.ts does not contain setInterval at module level');
}

console.log('\n🎯 Summary:');
console.log('  The main issue is likely setInterval() calls at module level in:');
console.log('  - src/middleware/rate-limit.ts (line ~32)');
console.log('  - src/middleware/validation.ts (line ~262)');
console.log('');
console.log('  Cloudflare Workers does not allow setInterval() in global scope.');
console.log('  These need to be moved to request handlers or use different approaches.');