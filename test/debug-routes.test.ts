import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Hono } from 'hono';
import { setupDatabase } from '../src/db';
import { authRoutes } from '../src/routes/auth';
import { userRoutes } from '../src/routes/users';
import { contentRoutes } from '../src/routes/content';
import { mockDb } from './setup';

describe('Route Debug Tests', () => {
  let app: Hono;

  beforeEach(() => {
    app = new Hono();
    setupDatabase(app);
    
    // Add routes
    app.route('/api/auth', authRoutes);
    app.route('/api/users', userRoutes);
    app.route('/api/content', contentRoutes);
  });

  it('should have working auth routes', async () => {
    console.log('DEBUG: Testing auth routes...');
    
    const response = await app.request('/api/auth/profile/user-123');
    console.log('DEBUG: Auth route response status:', response.status);
    
    expect(response.status).toBe(200);
  });

  it('should have working user routes', async () => {
    console.log('DEBUG: Testing user routes...');
    
    const response = await app.request('/api/users/user-123');
    console.log('DEBUG: User route response status:', response.status);
    
    expect(response.status).toBe(200);
  });

  it('should have working content routes', async () => {
    console.log('DEBUG: Testing content routes...');
    
    const response = await app.request('/api/content/content-123');
    console.log('DEBUG: Content route response status:', response.status);
    
    expect(response.status).toBe(200);
  });

  it('should handle auth routes with proper headers', async () => {
    console.log('DEBUG: Testing auth routes with headers...');
    
    const response = await app.request('/api/auth/profile/user-123', {
      headers: { 'X-User-Id': 'user-123' }
    });
    console.log('DEBUG: Auth route with headers response status:', response.status);
    
    expect(response.status).toBe(200);
  });

  it('should handle user routes with proper headers', async () => {
    console.log('DEBUG: Testing user routes with headers...');
    
    const response = await app.request('/api/users/user-123', {
      headers: { 'X-User-Id': 'user-123' }
    });
    console.log('DEBUG: User route with headers response status:', response.status);
    
    expect(response.status).toBe(200);
  });

  it('should handle content routes with proper headers', async () => {
    console.log('DEBUG: Testing content routes with headers...');
    
    const response = await app.request('/api/content/content-123', {
      headers: { 'X-User-Id': 'user-123' }
    });
    console.log('DEBUG: Content route with headers response status:', response.status);
    
    expect(response.status).toBe(200);
  });
});