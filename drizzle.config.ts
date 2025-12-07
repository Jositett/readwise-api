import type { Config } from 'drizzle-kit';

export default {
  schema: './src/db/schema.ts',
  out: './src/db/migrations',
  dialect: 'sqlite',
  driver: 'd1-http',
  dbCredentials: {
    // For production Cloudflare D1
    // These will be set via environment variables when running migrations
    accountId: '',
    databaseId: '',
    token: '',
  },
} satisfies Config;
