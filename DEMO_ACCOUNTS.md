# Demo Accounts for Readera Testing

This document describes the demo accounts created for testing the Readera application. These accounts contain realistic sample data to demonstrate all application features.

## Overview

The demo seed script creates three types of user accounts with different levels of data and usage patterns:

1. **Admin User** - Full access with extensive reading history
2. **Regular User** - Standard user with personal library
3. **New User** - Minimal data, recently registered account

## Demo Accounts

### Admin User
- **Email**: `admin@readwise-demo.com`
- **Password**: `demo123`
- **Role**: Admin
- **Tier**: Enterprise
- **Description**: Platform administrator with comprehensive data for testing all features

**Data Includes**:
- Multiple books, articles, and documents
- Extensive reading progress across various content
- Highlights and bookmarks with notes
- Ratings and reviews
- Full reading history with detailed metadata

### Regular User
- **Email**: `reader@readwise-demo.com`
- **Password**: `demo123`
- **Role**: User
- **Tier**: Premium
- **Description**: Standard user with personal library and moderate reading activity

**Data Includes**:
- Personal collection of books and articles
- Reading progress on multiple items
- Some highlights and bookmarks
- A few ratings and reviews
- Realistic reading patterns

### New User
- **Email**: `newbie@readwise-demo.com`
- **Password**: `demo123`
- **Role**: User
- **Tier**: Free
- **Description**: Recently registered user with minimal activity

**Data Includes**:
- One book with partial reading progress
- Basic profile information
- Minimal interaction history

## Sample Content

The demo accounts include various types of content:

### Books
- **The Phoenix Project** (Technology/DevOps)
- **Clean Code** (Technology/Programming)
- **The Lean Startup** (Business/Innovation)
- **Dune** (Science Fiction)
- **Sapiens** (History/Anthropology)
- **Atomic Habits** (Self-Help/Personal Development)
- **The Great Gatsby** (Fiction/Literature)

### Articles & Documents
- **Weekly Tech Newsletter** (Technology/News)
- Various blog posts and technical articles

## Features Demonstrated

### Reading Features
- **Progress Tracking**: Different completion levels (0-100%)
- **Reading Sessions**: Time spent, pages read, device tracking
- **Bookmarks**: Saved locations with notes and categories
- **Highlights**: Text selections with colors and personal notes

### Content Management
- **Multiple Content Types**: Books, articles, documents
- **Content Metadata**: Authors, genres, ratings, descriptions
- **User Libraries**: Personal collections and reading lists

### Social Features
- **Ratings & Reviews**: User feedback and ratings
- **Comments**: Discussion threads (if implemented)
- **Public/Private Content**: Access control demonstrations

## How to Use Demo Data

### Seeding the Database

To populate your database with demo data:

```bash
# Start the development server
bun run dev

# In another terminal, seed demo data
curl -X POST http://localhost:8787/api/v1/seed/demo \
  -H "Content-Type: application/json"
```

Or using the npm script (if configured):
```bash
bun run db:seed:demo
```

### Testing Scenarios

#### Admin Testing
1. Login as admin user
2. Test all admin features
3. Verify content management
4. Check user analytics
5. Test system-wide features

#### User Experience Testing
1. Login as regular user
2. Test reading interface
3. Add highlights and bookmarks
4. Rate and review content
5. Check progress tracking

#### New User Onboarding
1. Login as new user
2. Experience initial setup
3. Test basic reading features
4. Verify upgrade prompts

## Data Structure

### Users Table
- Profile information, preferences, reading goals
- Authentication data (hashed passwords)
- Role and tier assignments

### Content Table
- Books, articles, documents with metadata
- File information, ratings, view counts
- Author and genre classifications

### Reading Progress
- Current position, percentage complete
- Time spent, words/pages read
- Reading sessions and history

### Highlights & Bookmarks
- Text selections with context
- Personal notes and categories
- Color coding and organization

### Ratings & Reviews
- Star ratings (1-5)
- Written reviews and feedback
- User engagement metrics

## Security Notes

- All passwords are set to `demo123` for easy testing
- Demo accounts are clearly marked with `@readwise-demo.com` emails
- Data is designed for testing only - not for production use
- Seeding is restricted to development environment only

## Customization

To modify demo data:

1. Edit `src/db/demo-seed.ts`
2. Update user profiles, content, or reading data
3. Re-run the seed script to refresh data

## Cleanup

To remove demo data:

```sql
-- Delete demo users and related data
DELETE FROM users WHERE email LIKE '%@readwise-demo.com';
-- Related data will be cascade deleted due to foreign keys
```

## Support

For questions about demo data or testing scenarios, refer to the main application documentation or create an issue in the project repository.