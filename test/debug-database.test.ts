import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Hono } from 'hono';
import { setupDatabase } from '../src/db';
import { mockDb } from './setup';

describe('Database Debug Tests', () => {
  let app: Hono;

  beforeEach(() => {
    app = new Hono();
    setupDatabase(app);
  });

  it('should have working mock database select method', async () => {
    console.log('DEBUG: Testing mock database select method...');
    
    // Test the select method directly
    const selectResult = mockDb.select();
    console.log('DEBUG: Select result:', selectResult);
    
    expect(selectResult).toBeDefined();
    expect(typeof selectResult.from).toBe('function');
  });

  it('should have working mock database from method', async () => {
    console.log('DEBUG: Testing mock database from method...');
    
    const selectResult = mockDb.select();
    const fromResult = selectResult.from('users');
    console.log('DEBUG: From result:', fromResult);
    
    expect(fromResult).toBeDefined();
    expect(typeof fromResult.where).toBe('function');
  });

  it('should have working mock database where method', async () => {
    console.log('DEBUG: Testing mock database where method...');
    
    const selectResult = mockDb.select();
    const fromResult = selectResult.from('users');
    const whereResult = fromResult.where({ id: 'user-123' });
    console.log('DEBUG: Where result:', whereResult);
    
    expect(whereResult).toBeDefined();
    expect(typeof whereResult.all).toBe('function');
  });

  it('should have working mock database all method', async () => {
    console.log('DEBUG: Testing mock database all method...');
    
    const selectResult = mockDb.select();
    const fromResult = selectResult.from('users');
    const whereResult = fromResult.where({ id: 'user-123' });
    const allResult = await whereResult.all();
    console.log('DEBUG: All result:', allResult);
    
    expect(Array.isArray(allResult)).toBe(true);
  });

  it('should have working mock database orderBy method', async () => {
    console.log('DEBUG: Testing mock database orderBy method...');
    
    const selectResult = mockDb.select();
    const fromResult = selectResult.from('users');
    const whereResult = fromResult.where({ id: 'user-123' });
    const orderByResult = whereResult.orderBy({ createdAt: 'desc' });
    console.log('DEBUG: OrderBy result:', orderByResult);
    
    expect(orderByResult).toBeDefined();
    expect(typeof orderByResult.all).toBe('function');
  });

  it('should have working mock database query property', async () => {
    console.log('DEBUG: Testing mock database query property...');
    
    expect(mockDb.query).toBeDefined();
    expect(mockDb.query.users).toBeDefined();
    expect(typeof mockDb.query.users.findMany).toBe('function');
  });

  it('should have working Drizzle functions', async () => {
    console.log('DEBUG: Testing Drizzle functions...');
    
    expect(mockDb.eq).toBeDefined();
    expect(mockDb.and).toBeDefined();
    expect(mockDb.or).toBeDefined();
    expect(mockDb.desc).toBeDefined();
    expect(mockDb.asc).toBeDefined();
    expect(mockDb.gte).toBeDefined();
    expect(mockDb.lte).toBeDefined();
    expect(mockDb.gt).toBeDefined();
    expect(mockDb.lt).toBeDefined();
    expect(mockDb.like).toBeDefined();
  });

  it('should handle complex query chain', async () => {
    console.log('DEBUG: Testing complex query chain...');
    
    try {
      const result = await mockDb.select()
        .from('users')
        .where(mockDb.eq('id', 'user-123'))
        .orderBy(mockDb.desc('createdAt'))
        .all();
      
      console.log('DEBUG: Complex query result:', result);
      expect(Array.isArray(result)).toBe(true);
    } catch (error) {
      console.error('DEBUG: Complex query error:', error);
      throw error;
    }
  });

  it('should handle query with multiple conditions', async () => {
    console.log('DEBUG: Testing query with multiple conditions...');
    
    try {
      const result = await mockDb.select()
        .from('users')
        .where(mockDb.and(
          mockDb.eq('id', 'user-123'),
          mockDb.eq('isActive', true)
        ))
        .all();
      
      console.log('DEBUG: Multiple conditions result:', result);
      expect(Array.isArray(result)).toBe(true);
    } catch (error) {
      console.error('DEBUG: Multiple conditions error:', error);
      throw error;
    }
  });
});