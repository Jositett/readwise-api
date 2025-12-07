import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createMockTestApp } from './test-helpers';

describe('Route Registration Debug Tests', () => {
  let app: any;

  beforeEach(() => {
    app = createMockTestApp();
  });

  it('should have auth routes registered', async () => {
    console.log('DEBUG: Testing auth routes registration...');
    
    // Test auth register endpoint
    const registerResponse = await app.request('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'testuser',
        email: 'test@example.com',
        password: 'password123'
      })
    });
    
    console.log('DEBUG: Auth register response status:', registerResponse.status);
    
    // Should not be 404 if route is registered
    expect(registerResponse.status).not.toBe(404);
  });

  it('should have user routes registered', async () => {
    console.log('DEBUG: Testing user routes registration...');
    
    // Test user profile endpoint
    const profileResponse = await app.request('/api/v1/users/user-123', {
      method: 'GET'
    });
    
    console.log('DEBUG: User profile response status:', profileResponse.status);
    
    // Should not be 404 if route is registered
    expect(profileResponse.status).not.toBe(404);
  });

  it('should have content routes registered', async () => {
    console.log('DEBUG: Testing content routes registration...');
    
    // Test content list endpoint
    const listResponse = await app.request('/api/v1/content', {
      method: 'GET'
    });
    
    console.log('DEBUG: Content list response status:', listResponse.status);
    
    // Should not be 404 if route is registered
    expect(listResponse.status).not.toBe(404);
  });

  it('should have health endpoint registered', async () => {
    console.log('DEBUG: Testing health endpoint registration...');
    
    // Test health endpoint
    const healthResponse = await app.request('/health', {
      method: 'GET'
    });
    
    console.log('DEBUG: Health endpoint response status:', healthResponse.status);
    
    // Should not be 404 if route is registered
    expect(healthResponse.status).not.toBe(404);
  });
});