# Test Suite Guide

## Overview
This document provides a comprehensive guide to the test suite structure, testing patterns, and best practices for the Readera API.

## Test Structure

### Test Organization
```
test/
├── setup.ts                    # Global test setup and mocks
├── simple-route.test.ts        # Basic route registration tests
├── route-verification.test.ts  # Comprehensive route testing
├── auth-api.test.ts           # Authentication API tests
├── content-api.test.ts        # Content API tests
├── debug/                     # Debug utilities and test helpers
│   ├── route-introspection.ts
│   ├── route-registration.ts
│   └── middleware-debug.ts
└── test-helpers.ts            # Shared test utilities
```

## Testing Patterns

### 1. Route Registration Testing

#### Basic Route Test
```typescript
import { describe, it, expect } from 'vitest'
import { Hono } from 'hono'
import { authRoutes } from '../src/routes/auth'

describe('Route Registration', () => {
  let app: Hono

  beforeEach(() => {
    app = new Hono()
    app.route('/api/auth', authRoutes)
  })

  it('should register auth routes', async () => {
    const response = await app.request('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'test@example.com',
        password: 'Password123!',
        username: 'testuser',
        fullName: 'Test User',
        acceptTerms: true
      })
    })
    
    // Should not be 404 - route should be registered
    expect(response.status).not.toBe(404)
  })
})
```

#### Comprehensive Route Verification
```typescript
import { RouteVerifier } from './debug/route-introspection'

describe('Route Verification', () => {
  it('should verify all expected routes', async () => {
    const verifier = RouteVerifier.createDefaultVerifier(app)
    const results = await verifier.verifyAll()
    
    console.log('Route verification results:', results)
    
    // Should have 0 failed routes
    expect(results.failed).toBe(0)
  })
})
```

### 2. Middleware Testing

#### Authentication Middleware Test
```typescript
describe('Authentication Middleware', () => {
  it('should handle valid authentication', async () => {
    const response = await app.request('/api/auth/profile/user-123', {
      method: 'GET',
      headers: { 'X-User-Id': 'user-123' }
    })
    
    expect(response.status).toBe(200)
  })

  it('should reject requests without authentication', async () => {
    const response = await app.request('/api/auth/profile/user-123', {
      method: 'GET'
    })
    
    expect(response.status).toBe(401)
  })
})
```

### 3. Service Integration Testing

#### Mock Service Setup
```typescript
import { getServiceMock, createTestAppWithServices } from './setup'

describe('Service Integration', () => {
  let mockAuthService: any

  beforeEach(() => {
    const app = createTestAppWithServices()
    mockAuthService = getServiceMock('authService')
    vi.clearAllMocks()
  })

  it('should call service methods correctly', async () => {
    const mockResult = { user: { id: 'user-123' }, tokens: {} }
    mockAuthService.register.mockResolvedValue(mockResult)

    const response = await app.request('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'test@example.com',
        password: 'Password123!',
        username: 'testuser',
        fullName: 'Test User',
        acceptTerms: true
      })
    })

    expect(response.status).toBe(201)
    expect(mockAuthService.register).toHaveBeenCalledWith({
      email: 'test@example.com',
      password: 'Password123!',
      username: 'testuser',
      fullName: 'Test User',
      acceptTerms: true
    })
  })
})
```

## Mock Setup Patterns

### 1. Database Mocking
```typescript
// In setup.ts
const mockDb = {
  select: vi.fn().mockImplementation(() => ({
    from: vi.fn().mockReturnValue({
      where: vi.fn().mockReturnValue({
        orderBy: vi.fn().mockReturnValue({
          limit: vi.fn().mockReturnValue({
            offset: vi.fn().mockResolvedValue([])
          })
        })
      })
    })
  })),
  insert: vi.fn().mockReturnValue({
    values: vi.fn().mockReturnValue({
      returning: vi.fn().mockResolvedValue([mockData])
    })
  }),
  update: vi.fn().mockReturnValue({
    set: vi.fn().mockReturnValue({
      where: vi.fn().mockResolvedValue([mockData])
    })
  }),
  delete: vi.fn().mockReturnValue({
    where: vi.fn().mockResolvedValue([])
  })
}
```

### 2. Service Mocking
```typescript
// Service mock factory
function createMockAuthService() {
  return {
    register: vi.fn(),
    login: vi.fn(),
    forgotPassword: vi.fn(),
    resetPassword: vi.fn(),
    changePassword: vi.fn(),
    updateProfile: vi.fn(),
    getUserProfile: vi.fn(),
    verifyEmail: vi.fn()
  }
}

// Usage in tests
const mockAuthService = createMockAuthService()
```

### 3. Environment Mocking
```typescript
// Mock environment variables
process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = 'test-jwt-secret-key-for-testing'
process.env.JWT_REFRESH_SECRET = 'test-jwt-refresh-secret-key-for-testing'
process.env.EMAIL_API_KEY = 'test-email-api-key'
process.env.RESEND_API_KEY = 'test-resend-api-key'

// Mock Cloudflare bindings
globalThis.DB = mockD1Database
globalThis.KV = mockKVNamespace
```

## Test Utilities

### 1. Test App Factory
```typescript
export function createTestApp() {
  const app = new Hono()
  
  // Add middleware
  app.use('*', async (c, next) => {
    c.set('db', mockDb)
    await next()
  })
  
  // Add routes
  app.route('/api/auth', authRoutes)
  app.route('/api/content', contentRoutes)
  
  return app
}
```

### 2. Mock Data Factory
```typescript
export function createMockUser(overrides = {}) {
  return {
    id: 'user-123',
    username: 'testuser',
    email: 'test@example.com',
    passwordHash: 'hashed-password',
    role: 'user',
    isActive: true,
    isVerified: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides
  }
}

export function createMockContent(overrides = {}) {
  return {
    id: 'content-123',
    title: 'Test Content',
    description: 'Test Description',
    author: 'Test Author',
    isPublic: true,
    isPremium: false,
    createdBy: 'user-123',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides
  }
}
```

### 3. Error Creators
```typescript
export const createValidationError = (errors: string[]) => {
  const error = new Error('Validation error')
  error.name = 'ValidationError'
  error.errors = errors
  return error
}

export const createNotFoundError = (message: string) => {
  const error = new Error(message)
  error.name = 'NotFoundError'
  return error
}

export const createForbiddenError = (message: string) => {
  const error = new Error(message)
  error.name = 'ForbiddenError'
  return error
}
```

## Debug Utilities

### 1. Route Introspection
```typescript
import { inspectRoutes } from './debug/route-introspection'

// Get all registered routes
const routes = inspectRoutes(app)
console.log('Registered routes:', routes)

// Check for route conflicts
const conflicts = getRouteConflicts()
console.log('Route conflicts:', conflicts)
```

### 2. Middleware Debugging
```typescript
// Add debug logging to middleware
app.use('*', async (c, next) => {
  console.log('Middleware called for:', c.req.path)
  console.log('Headers:', c.req.header())
  await next()
})
```

### 3. Service Call Tracking
```typescript
// Track service calls
mockAuthService.register.mockImplementation((data) => {
  console.log('AuthService.register called with:', data)
  return Promise.resolve(mockResult)
})
```

## Best Practices

### 1. Test Isolation
- Always reset mocks between tests: `vi.clearAllMocks()`
- Create fresh test apps for each test suite
- Use unique test data to avoid conflicts

### 2. Mock Management
- Use factory functions for creating mocks
- Store mocks in test context for easy access
- Verify mock calls with proper assertions

### 3. Error Testing
- Test both success and failure scenarios
- Mock different error types (ValidationError, NotFoundError, etc.)
- Verify proper HTTP status codes

### 4. Integration Testing
- Test complete request/response cycles
- Verify middleware integration
- Test service layer integration

### 5. Performance Testing
- Add timing assertions for critical paths
- Monitor memory usage in long-running tests
- Test with realistic data volumes

## Common Test Scenarios

### 1. Authentication Flow
```typescript
describe('Authentication Flow', () => {
  it('should register and login user', async () => {
    // Register user
    const registerResponse = await app.request('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'test@example.com',
        password: 'Password123!',
        username: 'testuser',
        fullName: 'Test User',
        acceptTerms: true
      })
    })
    
    expect(registerResponse.status).toBe(201)
    
    // Login user
    const loginResponse = await app.request('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'test@example.com',
        password: 'Password123!',
        rememberMe: true
      })
    })
    
    expect(loginResponse.status).toBe(200)
  })
})
```

### 2. Content Management
```typescript
describe('Content Management', () => {
  it('should create and retrieve content', async () => {
    // Create content
    const createResponse = await app.request('/api/content', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-User-Id': 'user-123'
      },
      body: JSON.stringify({
        title: 'Test Content',
        description: 'Test Description',
        author: 'Test Author'
      })
    })
    
    expect(createResponse.status).toBe(201)
    
    // Retrieve content
    const getResponse = await app.request('/api/content/content-123', {
      method: 'GET',
      headers: { 'X-User-Id': 'user-123' }
    })
    
    expect(getResponse.status).toBe(200)
  })
})
```

## Running Tests

### Basic Test Run
```bash
cd readwise-api
npm test
```

### Run Specific Test File
```bash
npm test -- auth-api.test.ts
```

### Run Tests with Coverage
```bash
npm test -- --coverage
```

### Run Tests in Watch Mode
```bash
npm test -- --watch
```

## Troubleshooting

### Common Issues

1. **404 Errors**: Check route registration and middleware order
2. **500 Errors**: Verify service mocks and database connections
3. **Authentication Failures**: Check middleware setup and user context
4. **Mock Not Called**: Verify mock setup and service injection

### Debug Commands

```typescript
// Check registered routes
console.log('Routes:', inspectRoutes(app))

// Check middleware calls
app.use('*', (c, next) => {
  console.log('Request:', c.req.method, c.req.path)
  return next()
})

// Check service calls
console.log('Mock calls:', mockService.method.mock.calls)
```

## Test Metrics

### Success Criteria
- ✅ All route registration tests pass
- ✅ All middleware tests pass
- ✅ All service integration tests pass
- ✅ No 404 errors for registered routes
- ✅ Proper error handling for invalid requests

### Performance Targets
- Route registration: < 100ms
- Middleware execution: < 50ms
- Service calls: < 200ms
- Full request cycle: < 500ms

### Coverage Goals
- Route coverage: 100%
- Middleware coverage: 100%
- Service coverage: 90%+
- Error handling coverage: 100%