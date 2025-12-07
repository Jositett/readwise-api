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

export function findRouteConflicts(app: Hono): string[] {
  const routes = inspectRoutes(app);
  const conflicts: string[] = [];
  const routeMap = new Map<string, string[]>();
  
  routes.forEach(route => {
    const key = `${route.method}:${route.path}`;
    if (!routeMap.has(key)) {
      routeMap.set(key, []);
    }
    routeMap.get(key)!.push(route.handler);
  });
  
  routeMap.forEach((handlers, routeKey) => {
    if (handlers.length > 1) {
      conflicts.push(`Route conflict: ${routeKey} has ${handlers.length} handlers`);
    }
  });
  
  return conflicts;
}