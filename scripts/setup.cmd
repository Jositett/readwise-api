@echo off
echo 🚀 Setting up ReadWise Backend Development Environment...

REM Check if submodules are initialized
if not exist "src\db\schema.ts" (
    echo ❌ Schema file not found. Please ensure you're in the correct directory.
    exit /b 1
)

echo ✅ Schema file found

REM Install dependencies
echo 📦 Installing dependencies...
bun install

REM Check if dependencies installed
if not exist "node_modules\drizzle-orm" (
    echo ❌ Dependencies not installed properly
    exit /b 1
)

echo ✅ Dependencies installed

REM Generate database schema
echo 🗄️  Generating database schema...
bun run db:generate

REM Check if migrations were generated
if not exist "src\db\migrations\0000_*.sql" (
    echo ⚠️  No migrations found - this is expected for initial setup
)

echo ✅ Database schema generated

REM Create environment file if it doesn't exist
if not exist ".env" (
    echo 📝 Creating .env file...
    echo # Database > .env
    echo DATABASE_ID=your-d1-database-id >> .env
    echo DATABASE_NAME=readwise-dev >> .env
    echo > .env
    echo KV_NAMESPACE_ID=your-kv-id >> .env
    echo R2_BUCKET_NAME=readwise-content >> .env
    echo > .env
    echo # Secrets (use wrangler secret put for production) > .env
    echo JWT_SECRET=your-super-secret-jwt-key-minimum-32-characters >> .env
    echo JWT_REFRESH_SECRET=your-refresh-token-secret-minimum-32-characters >> .env
    echo > .env
    echo # External Services > .env
    echo RESEND_API_KEY=your-resend-api-key >> .env
    echo SENTRY_DSN=your-sentry-dsn >> .env
    echo STRIPE_SECRET_KEY=your-stripe-secret-key >> .env
    echo STRIPE_WEBHOOK_SECRET=your-stripe-webhook-secret >> .env
    echo > .env
    echo # Frontend URL (for CORS) > .env
    echo FRONTEND_URL=http://localhost:3000 >> .env
    echo ✅ Created .env file (please configure with your values)
)

REM Verify Cloudflare setup
echo 🔍 Checking Cloudflare setup...
wrangler --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ⚠️  Wrangler CLI not found. Install with: bun install -g wrangler
) else (
    echo ✅ Wrangler CLI found
)

echo.
echo 🎉 Setup complete!
echo.
echo Next steps:
echo 1. Configure .env file with your Cloudflare settings
echo 2. Update wrangler.toml with your resource IDs
echo 3. Run 'bun run db:migrate' to apply database migrations
echo 4. Run 'bun run dev' to start development server
echo.
echo Useful commands:
echo   bun run dev          - Start development server
echo   bun run db:generate  - Generate database schema
echo   bun run db:migrate   - Apply database migrations
echo   bun run db:studio    - Open Drizzle Studio
echo   bun test             - Run tests
