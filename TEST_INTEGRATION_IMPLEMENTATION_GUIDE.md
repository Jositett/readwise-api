# Test Integration Implementation Guide

## Quick Start Debugging

### Immediate Issue Resolution

Based on the test output showing 404 errors for `/api/auth/register` while `/api/v1/auth/register` works, here's the immediate fix:

#### 1. Route Registration Debugging

Create a route introspection utility:

```typescript
// test/debug/route-introspection.ts
import { Hono } from 'hono';

export function inspectRoutes(app: Hono, path = ''): any {
  const routes: any[] = [];
  
  // Access Hono's internal router
  const router = (app as any).router;
  
  if (router && router.tree) {
    // Recursively inspect routes
    function traverse(node: any, currentPath: string) {
      if (node.method && node.handler) {
        routes.push({
          method: node.method,
          path: currentPath,
          handler: node.handler.name || 'anonymous'
        });
      }
      
      if (node.children) {
        for (const [key, child] of Object.entries(node.children)) {
          traverse(child, currentPath + '/' + key);
        }
      }
    }
    
    traverse(router.tree, '');
  }
  
  return routes;
}

export function logRegisteredRoutes(app: Hono, title = 'Registered Routes') {
  console.log(`\n=== ${title} ===`);
  const routes = inspectRoutes(app);
  
  routes.forEach(route => {
    console.log(`${route.method.padEnd(7)} ${route.path}`);
  });
  
  console.log(`Total routes: ${routes.length}\n`);
}
```

#### 2. Route Registration Verification

Create a comprehensive route verification system:

```typescript
// test/debug/route-verification.ts
import { Hono } from 'hono';

export interface RouteExpectation {
  method: string;
  path: string;
  expectedStatus?: number;
  description?: string;
}

export class RouteVerifier {
  private app: Hono;
  private expectations: RouteExpectation[] = [];

  constructor(app: Hono) {
    this.app = app;
  }

  addExpectation(expectation: RouteExpectation) {
    this.expectations.push(expectation);
    return this;
  }

  async verifyAll(): Promise<{ passed: number; failed: number; results: any[] }> {
    const results: any[] = [];
    let passed = 0;
    let failed = 0;

    for (const expectation of this.expectations) {
      const result = await this.verifyRoute(expectation);
      results.push(result);
      
      if (result.passed) {
        passed++;
      } else {
        failed++;
      }
    }

    return { passed, failed, results };
  }

  private async verifyRoute(expectation: RouteExpectation): Promise<any> {
    try {
      const response = await this.app.request(expectation.path, {
        method: expectation.method
      });

      const passed = response.status === expectation.expectedStatus;
      
      return {
        ...expectation,
        actualStatus: response.status,
        passed,
        message: passed 
          ? 'Route working correctly'
          : `Expected ${expectation.expectedStatus}, got ${response.status}`
      };
    } catch (error) {
      return {
        ...expectation,
        actualStatus: 0,
        passed: false,
        message: `Route verification failed: ${error.message}`
      };
    }
  }

  static createDefaultVerifier(app: Hono): RouteVerifier {
    return new RouteVerifier(app)
      .addExpectation({
        method: 'POST',
        path: '/api/auth/register',
        expectedStatus: 201,
        description: 'Auth registration endpoint'
      })
      .addExpectation({
        method: 'POST',
        path: '/api/auth/login',
        expectedStatus: 200,
        description: 'Auth login endpoint'
      })
      .addExpectation({
        method: 'GET',
        path: '/api/content',
        expectedStatus: 200,
        description: 'Content listing endpoint'
      });
  }
}
```

#### 3. Middleware Context Debugging

Create middleware debugging utilities:

```typescript
// test/debug/middleware-debug.ts
import { Context, Next } from 'hono';

export function debugMiddleware(name: string) {
  return async (c: Context, next: Next) => {
    console.log(`[MIDDLEWARE] ${name} - Starting`);
    
    const startTime = Date.now();
    
    try {
      await next();
      
      const duration = Date.now() - startTime;
      console.log(`[MIDDLEWARE] ${name} - Completed in ${duration}ms`);
      
      // Log context state
      console.log(`[CONTEXT] ${name} - Available variables:`, Object.keys(c.get('db') ? { db: 'present' } : {}));
      
    } catch (error) {
      const duration = Date.now() - startTime;
      console.error(`[MIDDLEWARE] ${name} - Failed after ${duration}ms:`, error.message);
      throw error;
    }
  };
}

export function logContextState(c: Context, label: string) {
  console.log(`[CONTEXT] ${label}:`);
  console.log(`  - db: ${c.get('db') ? 'present' : 'missing'}`);
  console.log(`  - user: ${c.get('user') ? 'present' : 'missing'}`);
  console.log(`  - auth: ${c.get('auth') ? 'present' : 'missing'}`);
}
```

## Root Cause Analysis

### Route Registration Issues

#### Problem 1: Inconsistent Route Mounting

The test output shows:
- `/api/v1/auth/register` returns 400 (working)
- `/api/auth/register` returns 404 (broken)

This indicates two different route mounting systems:

```typescript
// Current problematic setup
app.route('/api/v1/auth', authRoutes);  // Working
app.route('/api/auth', authRoutes);     // Broken
```

#### Solution: Standardized Route Mounting

```typescript
// src/app.ts - Standardized route mounting
import { Hono } from 'hono';
import { authRoutes } from './routes/auth';
import { contentRoutes } from './routes/content';

const app = new Hono();

// Standardize on /api/v1/ prefix
app.route('/api/v1/auth', authRoutes);
app.route('/api/v1/content', contentRoutes);

// Optional: Add backward compatibility
app.route('/api/auth', authRoutes);
app.route('/api/content', contentRoutes);

export default app;
```

### Middleware Integration Issues

#### Problem 2: Database Context Not Available

Tests show routes are registered but middleware context is missing:

```typescript
// test/setup.ts - Current middleware setup
app.use('*', async (c, next) => {
  console.log('DEBUG: Setting up mock database in context');
  c.set('db', mockDb);
  await next();
});
```

#### Solution: Enhanced Middleware Context Setup

```typescript
// test/setup.ts - Enhanced middleware setup
export function setupTestMiddleware(app: Hono) {
  // Database middleware
  app.use('*', async (c, next) => {
    console.log('[MIDDLEWARE] Database - Setting up mock database');
    c.set('db', mockDb);
    
    // Verify database is set
    const db = c.get('db');
    if (!db) {
      console.error('[MIDDLEWARE] Database - Failed to set database context');
      throw new Error('Database context not set');
    }
    
    await next();
  });

  // Authentication middleware (optional for tests)
  app.use('*', async (c, next) => {
    const userId = c.req.header('X-User-Id');
    if (userId) {
      console.log(`[MIDDLEWARE] Auth - Setting user context: ${userId}`);
      c.set('user', {
        id: userId,
        email: 'test@example.com',
        role: 'user',
        isActive: true,
        isVerified: true,
        lastActivity: new Date()
      });
    }
    await next();
  });

  return app;
}
```

### Service Mock Injection Issues

#### Problem 3: Service Mocks Not Being Called

The issue is that services are instantiated in routes but mocks aren't injected:

```typescript
// src/routes/auth.ts - Current service instantiation
app.post('/register', async (c) => {
  const db = c.get('db');
  const authService = new AuthService(db, c.env as Env); // Instantiated here
  // ...
});
```

#### Solution: Service Mock Injection System

```typescript
// test/setup.ts - Service mock injection
let testLevelServices: {
  authService?: any;
  contentService?: any;
  fileService?: any;
} = {};

export function setTestLevelServices(services: any) {
  testLevelServices = { ...testLevelServices, ...services };
}

export function injectServiceMocks(app: Hono) {
  // Mock the service constructors
  const originalRequire = require;
  
  app.use('*', async (c, next) => {
    // Inject test-level service mocks
    if (testLevelServices.authService) {
      console.log('[INJECTION] Using test-level AuthService mock');
      // Override the service instantiation
      c.set('authService', testLevelServices.authService);
    }
    
    await next();
  });
  
  return app;
}
```

## Implementation Steps

### Phase 1: Immediate Fixes (Day 1)

#### Step 1: Create Route Verification Tests

```typescript
// test/route-verification.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import { Hono } from 'hono';
import { RouteVerifier } from './debug/route-verification';
import { authRoutes } from '../src/routes/auth';
import { contentRoutes } from '../src/routes/content';
import { setupTestMiddleware } from './setup';

describe('Route Registration Verification', () => {
  let app: Hono;

  beforeEach(() => {
    app = new Hono();
    setupTestMiddleware(app);
    
    // Mount routes
    app.route('/api/auth', authRoutes);
    app.route('/api/content', contentRoutes);
  });

  it('should register all expected routes', async () => {
    const verifier = RouteVerifier.createDefaultVerifier(app);
    const results = await verifier.verifyAll();
    
    console.log('Route verification results:', results);
    
    expect(results.failed).toBe(0);
    expect(results.passed).toBeGreaterThan(0);
  });

  it('should have working auth routes', async () => {
    const response = await app.request('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'test@example.com',
        password: 'Password123!',
        username: 'testuser'
      })
    });

    console.log('Auth route response:', response.status);
    expect(response.status).toBe(201);
  });
});
```

#### Step 2: Fix Route Mounting

```typescript
// src/main.ts - Fixed route mounting
import { Hono } from 'hono';
import { authRoutes } from './routes/auth';
import { contentRoutes } from './routes/content';
import { dbMiddleware } from './middleware/db';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';

const app = new Hono();

// Global middleware
app.use('*', dbMiddleware());
app.use('*', cors());
app.use('*', logger());

// Route mounting - standardized on /api/v1/
app.route('/api/v1/auth', authRoutes);
app.route('/api/v1/content', contentRoutes);

// Health check endpoint
app.get('/health', (c) => {
  return c.json({ status: 'ok', timestamp: new Date().toISOString() });
});

export default app;
```

#### Step 3: Enhanced Test Setup

```typescript
// test/setup.ts - Enhanced setup
import { vi } from 'vitest';
import { Hono } from 'hono';
import { setupTestMiddleware, injectServiceMocks } from './debug/test-setup';

// Enhanced test setup function
export function createTestApp() {
  const app = new Hono();
  
  // Setup middleware
  setupTestMiddleware(app);
  
  // Inject service mocks
  injectServiceMocks(app);
  
  return app;
}

// Route mounting helper
export function mountRoutes(app: Hono) {
  const { authRoutes } = require('../src/routes/auth');
  const { contentRoutes } = require('../src/routes/content');
  
  app.route('/api/auth', authRoutes);
  app.route('/api/content', contentRoutes);
  
  return app;
}
```

### Phase 2: Middleware Fixes (Day 2-3)

#### Step 4: Database Middleware Enhancement

```typescript
// src/middleware/db.ts - Enhanced database middleware
import { drizzle } from 'drizzle-orm/d1';
import * as schema from '../db/schema';

export function dbMiddleware() {
  return async (c: any, next: Next) => {
    try {
      console.log('[MIDDLEWARE] Database - Initializing');
      
      let dbInstance;
      
      if (c.env && c.env.DB) {
        dbInstance = c.env.DB;
      } else if (typeof globalThis !== 'undefined' && (globalThis as any).DB) {
        dbInstance = (globalThis as any).DB;
      } else {
        throw new Error('No database instance available');
      }
      
      const db = drizzle(dbInstance, {
        logger: process.env.NODE_ENV === 'development',
        schema
      });
      
      c.set('db', db);
      console.log('[MIDDLEWARE] Database - Successfully set context');
      
      await next();
    } catch (error) {
      console.error('[MIDDLEWARE] Database - Failed to initialize:', error);
      throw error;
    }
  };
}
```

#### Step 5: Authentication Middleware Enhancement

```typescript
// src/middleware/auth.ts - Enhanced auth middleware
export function authMiddleware(options: AuthOptions = {}) {
  return async (c: any, next: any) => {
    try {
      console.log('[MIDDLEWARE] Auth - Starting authentication');
      
      const db = c.get('db');
      if (!db) {
        throw new Error('Database context not available');
      }
      
      const authHeader = c.req.header('Authorization');
      const userId = c.req.header('X-User-Id');
      
      if (options.required && !authHeader && !userId) {
        return c.json({
          success: false,
          message: 'Authentication required'
        }, 401);
      }
      
      if (userId) {
        // Use X-User-Id header for testing
        console.log(`[MIDDLEWARE] Auth - Using test user ID: ${userId}`);
        c.set('user', {
          id: userId,
          email: 'test@example.com',
          role: 'user',
          isActive: true,
          isVerified: true,
          lastActivity: new Date()
        });
      } else if (authHeader) {
        // Use JWT token for production
        const token = authHeader.split(' ')[1];
        // JWT verification logic here
      }
      
      console.log('[MIDDLEWARE] Auth - Authentication completed');
      await next();
    } catch (error) {
      console.error('[MIDDLEWARE] Auth - Authentication failed:', error);
      return c.json({
        success: false,
        message: 'Authentication failed'
      }, 500);
    }
  };
}
```

### Phase 3: Service Mock System (Day 4-5)

#### Step 6: Service Mock Factory

```typescript
// test/mocks/service-mocks.ts
import { vi } from 'vitest';

export class ServiceMockFactory {
  static createAuthService() {
    return {
      register: vi.fn(),
      login: vi.fn(),
      forgotPassword: vi.fn(),
      resetPassword: vi.fn(),
      changePassword: vi.fn(),
      updateProfile: vi.fn(),
      getUserProfile: vi.fn(),
      verifyEmail: vi.fn(),
    };
  }

  static createContentService() {
    return {
      createContent: vi.fn(),
      getContentById: vi.fn(),
      updateContent: vi.fn(),
      deleteContent: vi.fn(),
      listContent: vi.fn(),
      searchContent: vi.fn(),
      listChapters: vi.fn(),
      incrementViewCount: vi.fn(),
      incrementDownloadCount: vi.fn(),
    };
  }

  static createFileService() {
    return {
      getPresignedUploadUrl: vi.fn(),
      uploadFile: vi.fn(),
      processFile: vi.fn(),
      getProcessingStatus: vi.fn(),
      getFileMetadata: vi.fn(),
      deleteFile: vi.fn(),
      getDownloadUrl: vi.fn(),
      getUserFiles: vi.fn(),
      validateFile: vi.fn(),
    };
  }

  static resetAllMocks(...services: any[]) {
    services.forEach(service => {
      Object.values(service).forEach(method => {
        if (typeof method === 'function' && method.mockReset) {
          method.mockReset();
        }
      });
    });
  }
}
```

#### Step 7: Service Injection System

```typescript
// test/setup.ts - Service injection system
import { ServiceMockFactory } from './mocks/service-mocks';

let globalServiceMocks = {
  authService: ServiceMockFactory.createAuthService(),
  contentService: ServiceMockFactory.createContentService(),
  fileService: ServiceMockFactory.createFileService(),
};

export function resetServiceMocks() {
  ServiceMockFactory.resetAllMocks(
    globalServiceMocks.authService,
    globalServiceMocks.contentService,
    globalServiceMocks.fileService
  );
}

export function setServiceMock(type: string, mock: any) {
  globalServiceMocks[type] = mock;
}

export function getServiceMock(type: string) {
  return globalServiceMocks[type];
}

// Enhanced app setup with service injection
export function createTestAppWithServices() {
  const app = createTestApp();
  
  // Inject service mocks into context
  app.use('*', async (c, next) => {
    c.set('authService', globalServiceMocks.authService);
    c.set('contentService', globalServiceMocks.contentService);
    c.set('fileService', globalServiceMocks.fileService);
    await next();
  });
  
  return app;
}
```

#### Step 8: Route Testing with Service Injection

```typescript
// test/auth-api.test.ts - Updated with service injection
import { describe, it, expect, beforeEach } from 'vitest';
import { Hono } from 'hono';
import { createTestAppWithServices, mountRoutes, getServiceMock } from './setup';
import { ServiceMockFactory } from './mocks/service-mocks';

describe('Authentication API', () => {
  let app: Hono;
  let mockAuthService: any;

  beforeEach(() => {
    app = createTestAppWithServices();
    mountRoutes(app);
    
    // Get service mock
    mockAuthService = getServiceMock('authService');
    ServiceMockFactory.resetAllMocks(mockAuthService);
  });

  describe('POST /api/auth/register', () => {
    it('should register a new user successfully', async () => {
      const userData = {
        email: 'test@example.com',
        password: 'Password123!',
        username: 'testuser'
      };

      const mockResult = {
        user: { id: 'user-123', email: 'test@example.com' },
        tokens: { accessToken: 'token', refreshToken: 'refresh' }
      };

      mockAuthService.register.mockResolvedValue(mockResult);

      const response = await app.request('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData)
      });

      expect(response.status).toBe(201);
      const data = await response.json();
      expect(data.success).toBe(true);
      expect(mockAuthService.register).toHaveBeenCalledWith(userData);
    });
  });
});
```

## Debugging Utilities

### Route Debugging CLI

```typescript
// scripts/debug-routes.ts
import { Hono } from 'hono';
import { authRoutes } from '../src/routes/auth';
import { contentRoutes } from '../src/routes/content';
import { setupTestMiddleware } from '../test/setup';

const app = new Hono();
setupTestMiddleware(app);
app.route('/api/auth', authRoutes);
app.route('/api/content', contentRoutes);

// Log all registered routes
console.log('=== Registered Routes ===');
const routes = (app as any).router?.tree;
if (routes) {
  function traverse(node: any, path: string = '') {
    if (node.method) {
      console.log(`${node.method.padEnd(7)} ${path}`);
    }
    if (node.children) {
      for (const [key, child] of Object.entries(node.children)) {
        traverse(child, path + '/' + key);
      }
    }
  }
  traverse(routes);
} else {
  console.log('No routes found');
}
```

### Middleware Debugging

```typescript
// scripts/debug-middleware.ts
import { Hono } from 'hono';
import { authRoutes } from '../src/routes/auth';
import { setupTestMiddleware } from '../test/setup';

const app = new Hono();
setupTestMiddleware(app);
app.route('/api/auth', authRoutes);

// Test middleware chain
async function testMiddlewareChain() {
  console.log('=== Testing Middleware Chain ===');
  
  const response = await app.request('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'test@example.com',
      password: 'Password123!',
      username: 'testuser'
    })
  });
  
  console.log('Response status:', response.status);
  console.log('Response body:', await response.json());
}

testMiddlewareChain().catch(console.error);
```

## Testing Strategy

### Test Categories

1. **Unit Tests**: Individual components (services, middleware)
2. **Integration Tests**: Route + middleware + service interaction
3. **End-to-End Tests**: Full request flow
4. **Debug Tests**: Specific debugging scenarios

### Test Execution Order

```typescript
// test/integration-suite.test.ts
import { describe, beforeAll, afterAll } from 'vitest';

describe('Integration Test Suite', () => {
  beforeAll(async () => {
    console.log('=== Starting Integration Test Suite ===');
  });

  afterAll(async () => {
    console.log('=== Integration Test Suite Complete ===');
  });

  // Import test files to run them
  require('./route-verification.test');
  require('./auth-api.test');
  require('./content-api.test');
  require('./middleware-integration.test');
});
```

## Performance Considerations

### Test Optimization

```typescript
// vitest.config.ts - Performance optimizations
export default defineConfig({
  test: {
    // Parallel execution
    threads: true,
    
    // Test isolation
    isolate: true,
    
    // Timeout settings
    testTimeout: 10000,
    hookTimeout: 10000,
    
    // Coverage settings
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: [
        'test/**',
        'scripts/**',
        '**/*.d.ts'
      ]
    }
  }
});
```

### Memory Management

```typescript
// test/setup.ts - Memory management
import { vi } from 'vitest';

// Cleanup after each test
afterEach(() => {
  vi.clearAllMocks();
  vi.resetAllMocks();
});

// Cleanup after all tests
afterAll(() => {
  vi.restoreAllMocks();
});
```

## Monitoring and Metrics

### Test Metrics Collection

```typescript
// test/metrics.ts
interface TestMetrics {
  testName: string;
  duration: number;
  status: 'pass' | 'fail';
  timestamp: Date;
}

class TestMetricsCollector {
  private metrics: TestMetrics[] = [];

  record(testName: string, duration: number, status: 'pass' | 'fail') {
    this.metrics.push({
      testName,
      duration,
      status,
      timestamp: new Date()
    });
  }

  getSummary() {
    const total = this.metrics.length;
    const passed = this.metrics.filter(m => m.status === 'pass').length;
    const failed = this.metrics.filter(m => m.status === 'fail').length;
    const avgDuration = this.metrics.reduce((sum, m) => sum + m.duration, 0) / total;

    return {
      total,
      passed,
      failed,
      successRate: (passed / total) * 100,
      avgDuration
    };
  }

  export() {
    return this.metrics;
  }
}

export const metricsCollector = new TestMetricsCollector();
```

## Troubleshooting Guide

### Common Issues and Solutions

#### Issue 1: Routes returning 404
**Symptoms**: Routes not found despite being defined
**Causes**: 
- Route mounting order issues
- Middleware blocking requests
- Path prefix mismatches

**Solutions**:
1. Use route introspection to verify registration
2. Check middleware execution order
3. Verify path prefixes match

#### Issue 2: Database context missing
**Symptoms**: Tests fail with "db is undefined"
**Causes**:
- Middleware not applied
- Context not set properly
- Race conditions in async middleware

**Solutions**:
1. Add middleware debugging logs
2. Verify middleware application order
3. Add context verification in tests

#### Issue 3: Service mocks not called
**Symptoms**: Tests pass but mocks show 0 calls
**Causes**:
- Service instantiation bypassing mocks
- Dependency injection not working
- Mock setup timing issues

**Solutions**:
1. Verify service injection system
2. Add mock call verification
3. Check service instantiation points

### Debug Commands

```bash
# Run route verification tests
npm test -- route-verification.test.ts

# Run with verbose logging
npm test -- --verbose

# Run specific test with debugging
npm test -- auth-api.test.ts --reporter=verbose

# Generate coverage report
npm test -- --coverage

# Run integration tests only
npm test -- integration-suite.test.ts
```

This comprehensive implementation guide provides the technical details and code examples needed to systematically resolve the test integration issues. The approach focuses on immediate fixes while building a robust foundation for future testing.