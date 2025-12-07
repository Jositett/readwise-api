interface Bindings {
  DB: D1Database;
  JWT_SECRET: string;
  JWT_REFRESH_SECRET: string;
  JWT_ISSUER?: string;
  JWT_AUDIENCE?: string;
  ENVIRONMENT: string;
  FRONTEND_URL: string;
}

interface Env extends Bindings {
  JWT_SECRET: string;
  JWT_REFRESH_SECRET: string;
  JWT_ISSUER?: string;
  JWT_AUDIENCE?: string;
  ENVIRONMENT: string;
  FRONTEND_URL: string;
}

declare global {
  namespace NodeJS {
    interface ProcessEnv {
      npm_package_version: string;
      ENVIRONMENT: string;
    }
  }
}

export type { Env, Bindings };