// Type declarations for Node.js globals used in Cloudflare Workers environment
// These are needed for compatibility with libraries that expect Node.js globals

declare global {
  // Process object for environment variables
  const process: {
    env: {
      [key: string]: string | undefined;
    };
  };

  // Module and require for CommonJS compatibility
  const module: {
    exports: any;
  };

  function require(id: string): any;
}

export {};
