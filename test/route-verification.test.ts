import { describe, it, expect, beforeEach } from 'vitest';
import { Hono } from 'hono';
import { RouteVerifier, RouteRegistrationManager } from './debug/route-verification';
import { authRoutes } from '../src/routes/auth';
import { contentRoutes } from '../src/routes/content';
import { createTestApp, mountRoutes } from './setup';

describe('Route Registration Verification', () => {
  let app: Hono;
  let routeManager: RouteRegistrationManager;

  beforeEach(() => {
    app = createTestApp();
    mountRoutes(app);
    routeManager = new RouteRegistrationManager();
  });

  it('should register all expected routes', async () => {
    const verifier = RouteVerifier.createDefaultVerifier(app);
    const results = await verifier.verifyAll();
    
    console.log('Route verification results:', results);
    
    expect(results.failed).toBe(0);
    expect(results.passed).toBeGreaterThan(0);
    
    // Log detailed results
    results.results.forEach(result => {
      console.log(`Route: ${result.method} ${result.path} - ${result.passed ? 'PASS' : 'FAIL'} (Expected: ${result.expectedStatus}, Got: ${result.actualStatus})`);
    });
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

  it('should have working content routes', async () => {
    const response = await app.request('/api/content', {
      method: 'GET'
    });

    console.log('Content route response:', response.status);
    expect(response.status).toBe(200);
  });

  it('should handle auth login route', async () => {
    const response = await app.request('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'test@example.com',
        password: 'Password123!'
      })
    });

    console.log('Auth login route response:', response.status);
    expect(response.status).toBe(200);
  });

  it('should handle user profile route', async () => {
    const response = await app.request('/api/auth/profile/user-123', {
      method: 'GET',
      headers: { 'X-User-Id': 'user-123' }
    });

    console.log('User profile route response:', response.status);
    expect(response.status).toBe(200);
  });

  it('should handle content detail route', async () => {
    const response = await app.request('/api/content/content-123', {
      method: 'GET',
      headers: { 'X-User-Id': 'user-123' }
    });

    console.log('Content detail route response:', response.status);
    expect(response.status).toBe(200);
  });

  it('should detect route conflicts', () => {
    // Register a route that might conflict
    app.get('/api/auth/register', (c) => c.json({ test: true }));
    
    const conflicts = routeManager.getRouteConflicts();
    expect(conflicts.length).toBeGreaterThan(0);
  });

  it('should have proper route introspection', () => {
    const { inspectRoutes } = require('./debug/route-introspection');
    const routes = inspectRoutes(app);
    
    expect(routes).toBeDefined();
    expect(Array.isArray(routes)).toBe(true);
    expect(routes.length).toBeGreaterThan(0);
    
    // Check that we have the expected routes
    const routePaths = routes.map(r => r.path);
    expect(routePaths).toContain('/api/auth/register');
    expect(routePaths).toContain('/api/auth/login');
    expect(routePaths).toContain('/api/content');
  });

  it('should handle backward compatibility', async () => {
    // Test both old and new route patterns if they exist
    const oldResponse = await app.request('/api/auth/register');
    const newResponse = await app.request('/api/v1/auth/register').catch(() => ({ status: 404 }));
    
    // At least one should work
    expect(oldResponse.status === 201 || newResponse.status === 201).toBe(true);
  });

  it('should handle CORS preflight requests', async () => {
    const response = await app.request('/api/auth/register', {
      method: 'OPTIONS'
    });

    expect(response.status).toBe(200);
  });

  it('should handle 404 for non-existent routes', async () => {
    const response = await app.request('/api/non-existent', {
      method: 'GET'
    });

    expect(response.status).toBe(404);
  });

  it('should handle route parameters correctly', async () => {
    const response = await app.request('/api/auth/profile/user-123', {
      method: 'GET'
    });

    expect(response.status).toBe(200);
  });

  it('should handle different HTTP methods', async () => {
    // Test GET
    const getResponse = await app.request('/api/content', { method: 'GET' });
    expect(getResponse.status).toBe(200);

    // Test POST
    const postResponse = await app.request('/api/content', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Test' })
    });
    expect(postResponse.status).toBe(201);
  });
});