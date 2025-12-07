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
      })
      .addExpectation({
        method: 'GET',
        path: '/api/auth/profile/user-123',
        expectedStatus: 200,
        description: 'User profile endpoint'
      })
      .addExpectation({
        method: 'GET',
        path: '/api/content/content-123',
        expectedStatus: 200,
        description: 'Content detail endpoint'
      });
  }
}

export class RouteRegistrationManager {
  private registeredRoutes: Set<string> = new Set();
  private routeHistory: Array<{path: string, method: string, timestamp: Date}> = [];

  registerRoute(method: string, path: string, handler: any) {
    const routeKey = `${method}:${path}`;
    
    // Check for conflicts
    if (this.registeredRoutes.has(routeKey)) {
      console.warn(`[RISK] Route conflict detected: ${routeKey}`);
      throw new Error(`Route ${routeKey} already registered`);
    }
    
    // Log registration
    this.registeredRoutes.add(routeKey);
    this.routeHistory.push({
      path, method, timestamp: new Date()
    });
    
    console.log(`[ROUTE] Registered: ${method} ${path}`);
  }

  getRouteConflicts(): string[] {
    const conflicts: string[] = [];
    const routeCounts = new Map<string, number>();
    
    this.routeHistory.forEach(route => {
      const key = `${route.method}:${route.path}`;
      routeCounts.set(key, (routeCounts.get(key) || 0) + 1);
    });
    
    routeCounts.forEach((count, route) => {
      if (count > 1) {
        conflicts.push(`Duplicate route: ${route} (${count} times)`);
      }
    });
    
    return conflicts;
  }

  getRegisteredRoutes(): string[] {
    return Array.from(this.registeredRoutes);
  }
}