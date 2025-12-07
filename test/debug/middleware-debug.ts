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
      console.log(`[CONTEXT] ${name} - Available variables:`, Object.keys(c.get('db') ? { db: 'present', user: c.get('user') ? 'present' : 'missing', auth: c.get('auth') ? 'present' : 'missing' } : {}));
      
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
  console.log(`  - userId: ${c.req.header('X-User-Id') || 'not set'}`);
}

export class MiddlewareOrderValidator {
  private expectedOrder = [
    'cors',
    'security-headers',
    'db',
    'auth',
    'rate-limit',
    'validation'
  ];
  
  private actualOrder: string[] = [];
  
  trackMiddleware(name: string) {
    this.actualOrder.push(name);
    console.log(`[MIDDLEWARE] ${name} executed at position ${this.actualOrder.length}`);
  }
  
  validateOrder(): { valid: boolean; issues: string[] } {
    const issues: string[] = [];
    
    // Check if all expected middleware are present
    this.expectedOrder.forEach(middleware => {
      if (!this.actualOrder.includes(middleware)) {
        issues.push(`Missing middleware: ${middleware}`);
      }
    });
    
    // Check execution order
    let lastPosition = -1;
    this.expectedOrder.forEach(middleware => {
      const position = this.actualOrder.indexOf(middleware);
      if (position !== -1 && position < lastPosition) {
        issues.push(`Wrong order: ${middleware} executed after dependent middleware`);
      }
      if (position !== -1) lastPosition = position;
    });
    
    return { valid: issues.length === 0, issues };
  }
  
  getExecutionOrder(): string[] {
    return [...this.actualOrder];
  }
}

export function healthCheckMiddleware() {
  return async (c: Context, next: Next) => {
    const startTime = Date.now();
    const middlewareName = 'health-check';
    
    try {
      await next();
      
      const duration = Date.now() - startTime;
      
      // Log health metrics
      console.log(`[HEALTH] ${middlewareName} - OK (${duration}ms)`);
      
      // Check for context issues
      if (!c.get('db')) {
        console.warn('[HEALTH] Database context missing');
      }
      
    } catch (error) {
      const duration = Date.now() - startTime;
      console.error(`[HEALTH] ${middlewareName} - FAILED (${duration}ms):`, error.message);
      throw error;
    }
  };
}