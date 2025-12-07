# Backend API Test Suite

This directory contains a comprehensive test suite for all backend API features of the Readera application.

## Test Structure

### Test Files

1. **Authentication API Tests** (`auth-api.test.ts`)
   - User registration, login, logout, refresh token
   - Password reset, email verification
   - Profile management
   - Input validation and error handling

2. **Content API Tests** (`content-api.test.ts`)
   - CRUD operations for content
   - Content search and filtering
   - Reading statistics (views, downloads)
   - User content management
   - Access control and permissions

3. **User API Tests** (`users-api.test.ts`)
   - User profile management
   - User statistics and analytics
   - Authentication and authorization
   - Profile updates and password changes

4. **Progress API Tests** (`progress-api.test.ts`)
   - Reading progress tracking
   - Progress statistics and analytics
   - Reading history and timeline
   - Progress completion and reset

5. **Highlights API Tests** (`highlights-api.test.ts`)
   - Highlight creation, update, deletion
   - Highlight search and filtering
   - Public/private highlights
   - Bulk operations and export
   - Color-based organization

6. **Bookmarks API Tests** (`bookmarks-api.test.ts`)
   - Bookmark management
   - Chapter and position bookmarks
   - Bookmark organization by color
   - Bulk operations and export
   - Bookmark statistics

7. **Chapters API Tests** (`chapters-api.test.ts`)
   - Chapter CRUD operations
   - Chapter content management
   - Chapter-specific highlights and bookmarks
   - Reading progress per chapter
   - Chapter ordering and levels

8. **Upload API Tests** (`upload-api.test.ts`)
   - File upload and processing
   - Presigned URL generation
   - File validation and limits
   - Upload progress tracking
   - File metadata management

9. **Admin API Tests** (`admin-api.test.ts`)
   - System statistics and monitoring
   - User management (CRUD operations)
   - Content moderation and management
   - System logs and audit trails
   - Data export functionality

10. **Search API Tests** (`search-api.test.ts`)
    - Content search functionality
    - Search suggestions and autocomplete
    - Advanced search with filters
    - Search result ranking and scoring
    - Index management

11. **Integration API Tests** (`integration-api.test.ts`)
    - End-to-end user workflows
    - Multi-service interactions
    - Real API call testing
    - Error handling across services
    - Performance under realistic loads

12. **Performance Benchmarks** (`performance-benchmarks.test.ts`)
    - Authentication performance
    - Content management performance
    - Reading progress tracking performance
    - Highlights and bookmarks performance
    - File upload performance
    - Admin operations performance
    - Concurrent load testing
    - Memory usage monitoring

## Test Configuration

### Vitest Configuration

The test suite uses [Vitest](https://vitest.dev/) as the testing framework. Configuration is located in `vitest.config.ts`:

```typescript
import { defineConfig } from 'vitest/config'
import path from 'path'

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['./test/setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: [
        'node_modules/',
        'test/',
        '**/*.d.ts',
        '**/*.config.*',
        '**/dist/**'
      ]
    }
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src')
    }
  }
})
```

### Test Utilities

The `setup.ts` file provides:

- Mock database instances
- Mock services and utilities
- Test data generators
- Global test configuration
- Environment variable mocking

## Running Tests

### Prerequisites

Ensure you have the required dependencies installed:

```bash
bun install
```

### Running All Tests

```bash
# Run all tests
bun test

# Run tests with coverage
bun test --coverage

# Run tests in watch mode
bun test --watch

# Run tests with verbose output
bun test --reporter=verbose
```

### Running Specific Test Files

```bash
# Run authentication tests
bun test test/auth-api.test.ts

# Run content tests
bun test test/content-api.test.ts

# Run integration tests
bun test test/integration-api.test.ts

# Run performance benchmarks
bun test test/performance-benchmarks.test.ts
```

### Running Specific Test Suites

```bash
# Run only authentication tests
bun test -t "Authentication API"

# Run only CRUD operation tests
bun test -t "CRUD operations"

# Run only error handling tests
bun test -t "Error Handling"
```

## Test Categories

### Unit Tests

Unit tests focus on individual components and functions:

- **Service Layer Tests**: Test business logic in isolation
- **Utility Function Tests**: Test helper functions and utilities
- **Validation Tests**: Test input validation and error handling

### Integration Tests

Integration tests verify component interactions:

- **API Endpoint Tests**: Test HTTP endpoints with mock dependencies
- **Database Integration**: Test database operations
- **Service Integration**: Test service-to-service communication

### End-to-End Tests

E2E tests simulate real user workflows:

- **User Registration Flow**: Complete registration process
- **Content Management Flow**: Create, read, update, delete content
- **Reading Experience**: Progress tracking, highlights, bookmarks
- **Admin Operations**: User management, content moderation

### Performance Tests

Performance tests ensure system responsiveness:

- **Response Time Tests**: Verify API response times
- **Concurrent Load Tests**: Test system under load
- **Memory Usage Tests**: Monitor memory consumption
- **Scalability Tests**: Test with large datasets

## Test Data

### Mock Data

The test suite uses mock data generators:

```typescript
// Create mock user
const user = createMockUser({
  username: 'testuser',
  email: 'test@example.com'
});

// Create mock content
const content = createMockContent({
  title: 'Test Content',
  author: 'Test Author'
});

// Create mock progress
const progress = createMockProgress({
  percentage: 50,
  timeSpent: 600
});
```

### Test Fixtures

Test fixtures provide consistent test data:

- **Users**: Predefined user accounts for testing
- **Content**: Sample content items
- **Progress**: Reading progress records
- **Highlights**: Highlight annotations
- **Bookmarks**: Bookmark entries

## Test Patterns

### Mocking

The test suite uses extensive mocking:

```typescript
// Mock database
const mockDb = {
  select: vi.fn().mockReturnValue({
    from: vi.fn().mockReturnValue({
      where: vi.fn().mockReturnValue([])
    })
  })
};

// Mock services
const mockAuthService = {
  register: vi.fn(),
  login: vi.fn()
};
```

### Test Isolation

Each test is isolated with:

- Fresh mock instances
- Clean database state
- Reset global state
- Independent test data

### Error Testing

Comprehensive error testing includes:

- **Validation Errors**: Invalid input handling
- **Business Logic Errors**: Domain-specific errors
- **System Errors**: Database, network, and infrastructure errors
- **Edge Cases**: Boundary conditions and unusual scenarios

## Performance Benchmarks

### Benchmark Categories

1. **Authentication Performance**
   - User registration: < 500ms average
   - User login: < 300ms average
   - Token refresh: < 200ms average

2. **Content Management Performance**
   - Content creation: < 400ms average
   - Content retrieval: < 150ms average
   - Content search: < 300ms average
   - Content listing: < 250ms average

3. **Reading Progress Performance**
   - Progress creation: < 300ms average
   - Progress updates: < 250ms average
   - Progress retrieval: < 200ms average

4. **Highlights and Bookmarks Performance**
   - Highlight creation: < 350ms average
   - Bookmark creation: < 300ms average
   - Bulk operations: < 800ms average for 5 items

5. **File Upload Performance**
   - Presigned URL generation: < 200ms average

6. **Admin Operations Performance**
   - User listing: < 400ms average
   - Statistics generation: < 500ms average

### Load Testing

The test suite includes concurrent load testing:

- **Concurrent Requests**: 100 simultaneous requests
- **Success Rate**: > 80% success rate required
- **Response Time**: < 10 seconds total completion time
- **Memory Usage**: < 50MB memory increase for 100 operations

## Coverage Requirements

### Minimum Coverage Targets

- **Overall Coverage**: > 85%
- **Critical Path Coverage**: > 95%
- **Error Handling Coverage**: > 90%
- **API Endpoint Coverage**: > 90%

### Coverage Reporting

Generate coverage reports:

```bash
# Generate HTML coverage report
bun test --coverage

# View coverage in browser
open coverage/html/index.html
```

## Best Practices

### Test Naming

Use descriptive test names:

```typescript
describe('Authentication API', () => {
  it('should register user with valid data', async () => {
    // Test implementation
  });

  it('should return 400 for invalid email format', async () => {
    // Test implementation
  });
});
```

### Test Structure

Follow the AAA pattern (Arrange, Act, Assert):

```typescript
it('should create content successfully', async () => {
  // Arrange - Set up test data and mocks
  const contentData = { title: 'Test Content' };
  mockContentService.createContent.mockResolvedValue(mockContent);

  // Act - Execute the operation
  const response = await app.request('/api/content', {
    method: 'POST',
    body: JSON.stringify(contentData)
  });

  // Assert - Verify the results
  expect(response.status).toBe(201);
  expect(mockContentService.createContent).toHaveBeenCalledWith(contentData);
});
```

### Error Testing

Test error conditions thoroughly:

```typescript
it('should return 400 for invalid input', async () => {
  const invalidData = { title: '' };
  
  const response = await app.request('/api/content', {
    method: 'POST',
    body: JSON.stringify(invalidData)
  });

  expect(response.status).toBe(400);
  const data = await response.json();
  expect(data.success).toBe(false);
  expect(data.errors).toBeDefined();
});
```

### Performance Testing

Include performance assertions:

```typescript
it('should handle concurrent requests efficiently', async () => {
  const startTime = performance.now();
  
  const promises = Array.from({ length: 100 }, () =>
    app.request('/api/content/search?q=test')
  );

  await Promise.all(promises);
  
  const endTime = performance.now();
  const totalTime = endTime - startTime;
  
  expect(totalTime).toBeLessThan(5000); // Should complete in under 5 seconds
});
```

## Continuous Integration

### GitHub Actions

The test suite integrates with GitHub Actions:

```yaml
name: Test Suite
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: oven-sh/setup-bun@v1
      - run: bun install
      - run: bun test --coverage
      - name: Upload coverage to Codecov
        uses: codecov/codecov-action@v3
```

### Pre-commit Hooks

Run tests before commits:

```bash
# Install husky for git hooks
bun add -D husky

# Add pre-commit hook
npx husky add .husky/pre-commit "bun test"
```

## Troubleshooting

### Common Issues

1. **Mock Errors**
   - Ensure all mocks are properly reset
   - Check mock function calls and return values
   - Verify mock implementation matches actual usage

2. **Database Issues**
   - Check database connection in tests
   - Verify mock database setup
   - Ensure proper cleanup between tests

3. **Performance Test Failures**
   - Check system resources
   - Verify test environment setup
   - Review performance thresholds

4. **Coverage Issues**
   - Check for untested code paths
   - Add tests for edge cases
   - Verify mock coverage

### Debugging Tips

1. **Enable Verbose Logging**
   ```bash
   bun test --reporter=verbose
   ```

2. **Run Single Test**
   ```bash
   bun test -t "specific test name"
   ```

3. **Check Mock Calls**
   ```typescript
   expect(mockFunction).toHaveBeenCalledWith(expectedArgs);
   expect(mockFunction).toHaveBeenCalledTimes(1);
   ```

4. **Performance Profiling**
   ```typescript
   const start = performance.now();
   // Test code
   const end = performance.now();
   console.log(`Test took ${end - start}ms`);
   ```

## Contributing

### Adding New Tests

1. **Choose Appropriate Test File**
   - Unit tests: Test individual functions
   - Integration tests: Test API endpoints
   - E2E tests: Test complete workflows

2. **Follow Existing Patterns**
   - Use established naming conventions
   - Follow AAA pattern
   - Use appropriate mocks and fixtures

3. **Include Error Cases**
   - Test invalid inputs
   - Test error conditions
   - Test edge cases

4. **Add Performance Tests**
   - Include response time assertions
   - Test concurrent operations
   - Monitor resource usage

### Test Review Checklist

- [ ] Tests follow established patterns
- [ ] Error cases are covered
- [ ] Performance requirements are met
- [ ] Mocks are properly configured
- [ ] Tests are isolated and independent
- [ ] Documentation is updated
- [ ] Coverage targets are met

## Resources

- [Vitest Documentation](https://vitest.dev/)
- [Hono Testing Guide](https://hono.dev/guides/testing)
- [Drizzle ORM Testing](https://orm.drizzle.team/docs/testing)
- [Cloudflare Workers Testing](https://developers.cloudflare.com/workers/testing/)