import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createMockTestApp, createMockRequest } from './test-helpers';
import { mockDb } from './setup';

describe('Comprehensive Debug Tests', () => {
  let app: any;

  beforeEach(() => {
    app = createMockTestApp();
  });

  it('should have working database middleware with mocked environment', async () => {
    console.log('DEBUG: Testing database middleware with mocked environment...');
    
    // Create a request that will trigger the database middleware
    const response = await app.request('/api/v1/auth/profile/user-123');
    console.log('DEBUG: Database middleware response status:', response.status);
    
    expect(response.status).toBe(200);
  });

  it('should have working auth routes with mocked environment', async () => {
    console.log('DEBUG: Testing auth routes with mocked environment...');
    
    const response = await app.request('/api/v1/auth/profile/user-123', {
      headers: { 'X-User-Id': 'user-123' }
    });
    console.log('DEBUG: Auth routes response status:', response.status);
    
    expect(response.status).toBe(200);
  });

  it('should have working user routes with mocked environment', async () => {
    console.log('DEBUG: Testing user routes with mocked environment...');
    
    const response = await app.request('/api/v1/users/user-123', {
      headers: { 'X-User-Id': 'user-123' }
    });
    console.log('DEBUG: User routes response status:', response.status);
    
    expect(response.status).toBe(200);
  });

  it('should have working content routes with mocked environment', async () => {
    console.log('DEBUG: Testing content routes with mocked environment...');
    
    const response = await app.request('/api/v1/content/content-123', {
      headers: { 'X-User-Id': 'user-123' }
    });
    console.log('DEBUG: Content routes response status:', response.status);
    
    expect(response.status).toBe(200);
  });

  it('should handle database operations correctly', async () => {
    console.log('DEBUG: Testing database operations...');
    
    try {
      const result = await mockDb.select()
        .from('users')
        .where(mockDb.eq('id', 'user-123'))
        .all();
      
      console.log('DEBUG: Database operation result:', result);
      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBeGreaterThan(0);
    } catch (error) {
      console.error('DEBUG: Database operation error:', error);
      throw error;
    }
  });
});