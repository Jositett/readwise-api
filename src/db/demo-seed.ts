import { drizzle } from 'drizzle-orm/d1'
import * as schema from './schema.ts'
import { eq } from 'drizzle-orm';
import { HashService } from '../lib/hash'
import type { Database } from './index'
import type { D1Database } from '@cloudflare/workers-types'

/**
 * Demo seed script for creating test accounts with realistic data
 * This creates specific demo users for testing the readwise-web application
 */
async function seedDemoData(db: Database) {
  console.log('Starting demo data seed...')

  try {
    // Clear existing demo data first (optional - uncomment if needed)
    // await clearDemoData(db)

    // Create demo users
    console.log('Creating demo users...')
    const demoUsers = await createDemoUsers(db)

    // Create demo content
    console.log('Creating demo content...')
    const demoContent = await createDemoContent(db, demoUsers)

    // Create chapters for content
    console.log('Creating demo chapters...')
    await createDemoChapters(db, demoContent)

    // Create reading progress
    console.log('Creating reading progress...')
    await createDemoProgress(db, demoUsers, demoContent)

    // Create highlights
    console.log('Creating highlights...')
    await createDemoHighlights(db, demoUsers, demoContent)

    // Create bookmarks
    console.log('Creating bookmarks...')
    await createDemoBookmarks(db, demoUsers, demoContent)

    // Create ratings and reviews
    console.log('Creating ratings...')
    await createDemoRatings(db, demoUsers, demoContent)

    console.log('Demo data seeding completed successfully!')
    console.log('\nDemo Accounts Created:')
    console.log('======================')
    demoUsers.forEach(user => {
      if (user) {
        console.log(`- ${user.displayName} (${user.email}) - Password: demo123`)
        console.log(`  Role: ${user.role}, Tier: ${user.tier}`)
      }
    })

  } catch (error) {
    console.error('Error seeding demo data:', error)
    throw error
  }
}

/**
 * Create demo users with specific profiles
 */
async function createDemoUsers(db: Database) {
  const users = []

  // Admin User - Full access, extensive reading history
  const adminPassword = await HashService.hashPasswordWithSalt('demo123')
  const admin = await db.insert(schema.users).values({
    id: 'demo-admin-001',
    username: 'admin_demo',
    email: 'admin@readera-demo.com',
    passwordHash: adminPassword,
    displayName: 'Alex Administrator',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=admin',
    role: 'admin',
    isActive: true,
    isVerified: true,
    tier: 'enterprise',
    preferences: {
      theme: 'dark',
      language: 'en',
      notifications: {
        email: true,
        push: true,
        inApp: true
      },
      reading: {
        fontSize: 16,
        fontFamily: 'Georgia',
        lineHeight: 1.6,
        theme: 'sepia',
        autoSaveProgress: true
      },
      privacy: {
        profileVisibility: 'public',
        showReadingActivity: true,
        allowDataCollection: true
      }
    },
    createdAt: new Date('2024-01-15'),
    updatedAt: new Date(),
    lastLoginAt: new Date(),
    metadata: {
      bio: 'Platform administrator and avid reader. Testing all features extensively.',
      favoriteGenres: ['Science Fiction', 'Technology', 'Business'],
      readingGoal: 50,
      joinedFrom: 'demo'
    }
  }).returning()
  users.push(admin[0])

  // Regular User - Standard user with personal library
  const regularPassword = await HashService.hashPasswordWithSalt('demo123')
  const regular = await db.insert(schema.users).values({
    id: 'demo-user-001',
    username: 'reader_demo',
    email: 'reader@readwise-demo.com',
    passwordHash: regularPassword,
    displayName: 'Sarah Reader',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=sarah',
    role: 'user',
    isActive: true,
    isVerified: true,
    tier: 'premium',
    preferences: {
      theme: 'light',
      language: 'en',
      notifications: {
        email: true,
        push: false,
        inApp: true
      },
      reading: {
        fontSize: 14,
        fontFamily: 'Arial',
        lineHeight: 1.5,
        theme: 'default',
        autoSaveProgress: true
      },
      privacy: {
        profileVisibility: 'public',
        showReadingActivity: true,
        allowDataCollection: true
      }
    },
    createdAt: new Date('2024-03-20'),
    updatedAt: new Date(),
    lastLoginAt: new Date(),
    metadata: {
      bio: 'Book lover and technology enthusiast. Always reading something new.',
      favoriteGenres: ['Fiction', 'Biography', 'Self-Help'],
      readingGoal: 24,
      joinedFrom: 'demo'
    }
  }).returning()
  users.push(regular[0])

  // New User - Recently registered, minimal data
  const newUserPassword = await HashService.hashPasswordWithSalt('demo123')
  const newUser = await db.insert(schema.users).values({
    id: 'demo-new-001',
    username: 'newbie_demo',
    email: 'newbie@readwise-demo.com',
    passwordHash: newUserPassword,
    displayName: 'Jordan Newbie',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=jordan',
    role: 'user',
    isActive: true,
    isVerified: false,
    tier: 'free',
    preferences: {
      theme: 'system',
      language: 'en',
      notifications: {
        email: true,
        push: true,
        inApp: true
      },
      reading: {
        fontSize: 16,
        fontFamily: 'Times New Roman',
        lineHeight: 1.6,
        theme: 'default',
        autoSaveProgress: true
      },
      privacy: {
        profileVisibility: 'private',
        showReadingActivity: false,
        allowDataCollection: false
      }
    },
    createdAt: new Date(), // Just registered
    updatedAt: new Date(),
    lastLoginAt: new Date(),
    metadata: {
      bio: 'New to the platform, exploring different types of content.',
      favoriteGenres: ['Mystery', 'Adventure'],
      readingGoal: 12,
      joinedFrom: 'demo'
    }
  }).returning()
  users.push(newUser[0])

  return users
}

/**
 * Create demo content for different user types
 */
async function createDemoContent(db: Database, users: any[]) {
  const content = []
  const admin = users.find(u => u.role === 'admin')
  const regular = users.find(u => u.role === 'user' && u.tier === 'premium')
  const newUser = users.find(u => u.tier === 'free')

  // Admin's content - diverse collection
  const adminContent = [
    {
      title: 'The Phoenix Project',
      author: 'Gene Kim, Kevin Behr, George Spafford',
      type: 'book',
      genre: 'Technology',
      description: 'A novel about IT, DevOps, and helping your organization win.',
      isPublic: true,
      isPremium: false,
      createdBy: admin.id
    },
    {
      title: 'Clean Code',
      author: 'Robert C. Martin',
      type: 'book',
      genre: 'Technology',
      description: 'A handbook of agile software craftsmanship.',
      isPublic: true,
      isPremium: true,
      price: 29.99,
      createdBy: admin.id
    },
    {
      title: 'The Lean Startup',
      author: 'Eric Ries',
      type: 'book',
      genre: 'Business',
      description: 'How today\'s entrepreneurs use continuous innovation to create radically successful businesses.',
      isPublic: true,
      isPremium: false,
      createdBy: admin.id
    },
    {
      title: 'Weekly Tech Newsletter',
      author: 'TechCrunch',
      type: 'article',
      genre: 'Technology',
      description: 'Latest technology news and trends.',
      isPublic: true,
      isPremium: false,
      createdBy: admin.id
    }
  ]

  // Regular user's content
  const regularContent = [
    {
      title: 'Dune',
      author: 'Frank Herbert',
      type: 'book',
      genre: 'Science Fiction',
      description: 'A science fiction epic set in a distant future.',
      isPublic: true,
      isPremium: false,
      createdBy: regular.id
    },
    {
      title: 'Sapiens: A Brief History of Humankind',
      author: 'Yuval Noah Harari',
      type: 'book',
      genre: 'History',
      description: 'From animals to gods: a brief history of humankind.',
      isPublic: true,
      isPremium: false,
      createdBy: regular.id
    },
    {
      title: 'Atomic Habits',
      author: 'James Clear',
      type: 'book',
      genre: 'Self-Help',
      description: 'An easy and proven way to build good habits and break bad ones.',
      isPublic: true,
      isPremium: false,
      createdBy: regular.id
    }
  ]

  // New user's content (minimal)
  const newUserContent = [
    {
      title: 'The Great Gatsby',
      author: 'F. Scott Fitzgerald',
      type: 'book',
      genre: 'Fiction',
      description: 'A classic American novel set in the Jazz Age.',
      isPublic: true,
      isPremium: false,
      createdBy: newUser.id
    }
  ]

  const allContent = [...adminContent, ...regularContent, ...newUserContent]

  for (let i = 0; i < allContent.length; i++) {
    const item = allContent[i]
    if (!item) continue
    const contentItem = await db.insert(schema.content).values({
      id: `demo-content-${String(i + 1).padStart(3, '0')}`,
      title: item.title,
      description: item.description,
      author: item.author,
      language: 'en',
      genre: item.genre,
      tags: ['demo', item.genre.toLowerCase()],
      isPublic: item.isPublic,
      isPremium: item.isPremium,
      price: (item as any).price,
      coverImage: `https://picsum.photos/300/400?random=${i + 1}`,
      fileType: item.type === 'book' ? 'epub' : 'html',
      fileSize: Math.floor(Math.random() * 5000000) + 100000,
      pageCount: item.type === 'book' ? Math.floor(Math.random() * 400) + 50 : null,
      wordCount: Math.floor(Math.random() * 100000) + 10000,
      rating: Math.floor(Math.random() * 2) + 3 + Math.random(), // 3.0-5.0
      ratingsCount: Math.floor(Math.random() * 1000) + 10,
      downloadsCount: Math.floor(Math.random() * 5000),
      viewsCount: Math.floor(Math.random() * 10000) + 100,
      createdBy: item.createdBy,
      createdAt: new Date(Date.now() - Math.random() * 365 * 24 * 60 * 60 * 1000), // Random date in last year
      updatedAt: new Date(),
      publishedAt: new Date(),
      status: 'published',
      type: item.type as 'book' | 'article' | 'document',
      estimatedReadTime: item.type === 'book' ? Math.floor(Math.random() * 480) + 30 : 15,
      allowDownload: true,
      tierRequired: item.isPremium ? 'premium' : 'free',
      viewCount: Math.floor(Math.random() * 1000) + 50,
      downloadCount: Math.floor(Math.random() * 500),
      ratingCount: Math.floor(Math.random() * 100) + 5,
      metadata: {
        publisher: item.type === 'book' ? 'Demo Publisher' : 'Demo Media',
        publishedDate: new Date(Date.now() - Math.random() * 365 * 24 * 60 * 60 * 1000).toISOString(),
        isbn: item.type === 'book' ? `978-demo-${String(i + 1).padStart(6, '0')}` : null,
        format: item.type === 'book' ? 'epub' : 'html',
        version: '1.0',
        readingTime: item.type === 'book' ? Math.floor(Math.random() * 480) + 30 : 15,
        difficulty: ['Beginner', 'Intermediate', 'Advanced'][Math.floor(Math.random() * 3)],
        categories: [item.genre],
        keywords: [item.genre.toLowerCase(), 'demo'],
        contentWarnings: [],
        accessibility: {
          screenReaderCompatible: true,
          highContrast: true,
          resizableText: true,
          keyboardNavigation: true
        },
        fileDetails: {
          format: item.type === 'book' ? 'epub' : 'html',
          size: Math.floor(Math.random() * 5000000) + 100000,
          pages: item.type === 'book' ? Math.floor(Math.random() * 400) + 50 : null,
          chapters: item.type === 'book' ? Math.floor(Math.random() * 20) + 3 : null,
          images: Math.floor(Math.random() * 50),
          tables: Math.floor(Math.random() * 20),
          links: Math.floor(Math.random() * 100)
        }
      },
      searchContent: `${item.title} ${item.description} ${item.author}`.toLowerCase(),
      content: item.description
    }).returning()

    content.push(contentItem[0])
  }

  return content
}

/**
 * Create chapters for demo content
 */
async function createDemoChapters(db: Database, content: any[]) {
  for (const contentItem of content) {
    if (contentItem.type !== 'book') continue

    const chapterCount = Math.floor(Math.random() * 15) + 5 // 5-20 chapters

    for (let i = 0; i < chapterCount; i++) {
      await db.insert(schema.chapters).values({
        id: `demo-chapter-${contentItem.id}-${String(i + 1).padStart(3, '0')}`,
        title: `Chapter ${i + 1}: ${['Introduction', 'The Beginning', 'Development', 'Climax', 'Resolution', 'Conclusion'][i % 6] || `Part ${i + 1}`}`,
        content: `This is the content for chapter ${i + 1} of "${contentItem.title}". It contains detailed information and narrative that advances the story or explains concepts in depth.`,
        order: i + 1,
        isFree: i === 0 || Math.random() > 0.3, // First chapter always free, 70% of others free
        startPosition: i * 10000,
        endPosition: (i + 1) * 10000,
        wordCount: Math.floor(Math.random() * 5000) + 1000,
        contentId: contentItem.id,
        createdAt: new Date(),
        updatedAt: new Date(),
        metadata: {
          readingTime: Math.floor(Math.random() * 30) + 5,
          difficulty: ['Easy', 'Medium', 'Hard'][Math.floor(Math.random() * 3)],
          keywords: ['chapter', `chapter-${i + 1}`],
          summary: `Chapter ${i + 1} summary`,
          objectives: ['Learn concept', 'Understand topic', 'Apply knowledge'][Math.floor(Math.random() * 3)],
          exercises: Math.floor(Math.random() * 5),
          quizzes: Math.floor(Math.random() * 3),
          images: Math.floor(Math.random() * 5),
          tables: Math.floor(Math.random() * 3),
          codeExamples: Math.floor(Math.random() * 10),
          references: Math.floor(Math.random() * 5)
        },
        html: `<h2>Chapter ${i + 1}</h2><p>This is chapter ${i + 1} content with <strong>formatted text</strong> and various elements.</p>`,
        htmlPath: `/content/${contentItem.id}/chapters/${i + 1}.html`,
        level: 1,
        estimatedReadTime: Math.floor(Math.random() * 30) + 5
      })
    }
  }
}

/**
 * Create reading progress for demo users
 */
async function createDemoProgress(db: Database, users: any[], content: any[]) {
  const admin = users.find(u => u.role === 'admin')
  const regular = users.find(u => u.role === 'user' && u.tier === 'premium')
  const newUser = users.find(u => u.tier === 'free')

  // Admin has extensive reading history
  const adminContent = content.filter(c => c.createdBy === admin.id || Math.random() > 0.5)
  for (const contentItem of adminContent) {
    const percentage = Math.random() > 0.2 ? Math.floor(Math.random() * 100) + 1 : 0 // 80% have progress
    if (percentage === 0) continue

    const chapters = await db.query.chapters.findMany({
      where: eq(schema.chapters.contentId, contentItem.id)
    })

    const chapter = chapters.length > 0 ? chapters[Math.floor(Math.random() * chapters.length)] : null

    await db.insert(schema.progress).values({
      id: `demo-progress-admin-${contentItem.id}`,
      userId: admin.id,
      contentId: contentItem.id,
      chapterId: chapter?.id || null,
      page: Math.floor((percentage / 100) * (contentItem.pageCount || 100)),
      position: Math.floor((percentage / 100) * 100000),
      percentage: percentage,
      isCompleted: percentage === 100,
      completed: percentage === 100,
      lastReadAt: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000), // Last 30 days
      createdAt: new Date(Date.now() - Math.random() * 60 * 24 * 60 * 60 * 1000), // Last 60 days
      updatedAt: new Date(),
      timeSpent: Math.floor(Math.random() * 3600) + 300, // 5min to 1hr
      wordsRead: Math.floor((percentage / 100) * (contentItem.wordCount || 50000)),
      startedAt: new Date(Date.now() - Math.random() * 60 * 24 * 60 * 60 * 1000),
      completedAt: percentage === 100 ? new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000) : null,
      metadata: {
        readingSpeed: Math.floor(Math.random() * 300) + 200, // WPM
        timeSpent: Math.floor(Math.random() * 3600) + 300,
        device: ['web', 'mobile', 'desktop'][Math.floor(Math.random() * 3)],
        platform: ['chrome', 'firefox', 'safari', 'edge'][Math.floor(Math.random() * 4)],
        sessionCount: Math.floor(Math.random() * 20) + 1,
        lastChapter: chapter?.order || null,
        estimatedCompletion: percentage < 100 ? new Date(Date.now() + Math.random() * 30 * 24 * 60 * 60 * 1000).toISOString() : null,
        readingHistory: Array.from({ length: Math.floor(Math.random() * 10) + 1 }, () => ({
          date: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000).toISOString(),
          pages: Math.floor(Math.random() * 20) + 1,
          time: Math.floor(Math.random() * 1800) + 300
        }))
      }
    })
  }

  // Regular user has moderate reading history
  const regularContent = content.filter(c => c.createdBy === regular.id || Math.random() > 0.6)
  for (const contentItem of regularContent) {
    const percentage = Math.random() > 0.3 ? Math.floor(Math.random() * 80) + 20 : 0 // 70% have 20-100% progress
    if (percentage === 0) continue

    const chapters = await db.query.chapters.findMany({
      where: eq(schema.chapters.contentId, contentItem.id)
    })

    const chapter = chapters.length > 0 ? chapters[Math.floor(Math.random() * chapters.length)] : null

    await db.insert(schema.progress).values({
      id: `demo-progress-regular-${contentItem.id}`,
      userId: regular.id,
      contentId: contentItem.id,
      chapterId: chapter?.id || null,
      page: Math.floor((percentage / 100) * (contentItem.pageCount || 100)),
      position: Math.floor((percentage / 100) * 100000),
      percentage: percentage,
      isCompleted: percentage === 100,
      completed: percentage === 100,
      lastReadAt: new Date(Date.now() - Math.random() * 14 * 24 * 60 * 60 * 1000), // Last 14 days
      createdAt: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000), // Last 30 days
      updatedAt: new Date(),
      timeSpent: Math.floor(Math.random() * 1800) + 600, // 10min to 30min
      wordsRead: Math.floor((percentage / 100) * (contentItem.wordCount || 50000)),
      startedAt: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000),
      completedAt: percentage === 100 ? new Date(Date.now() - Math.random() * 3 * 24 * 60 * 60 * 1000) : null,
      metadata: {
        readingSpeed: Math.floor(Math.random() * 250) + 150,
        timeSpent: Math.floor(Math.random() * 1800) + 600,
        device: ['web', 'mobile'][Math.floor(Math.random() * 2)],
        platform: ['chrome', 'safari', 'ios'][Math.floor(Math.random() * 3)],
        sessionCount: Math.floor(Math.random() * 10) + 1,
        lastChapter: chapter?.order || null,
        estimatedCompletion: percentage < 100 ? new Date(Date.now() + Math.random() * 14 * 24 * 60 * 60 * 1000).toISOString() : null,
        readingHistory: Array.from({ length: Math.floor(Math.random() * 5) + 1 }, () => ({
          date: new Date(Date.now() - Math.random() * 14 * 24 * 60 * 60 * 1000).toISOString(),
          pages: Math.floor(Math.random() * 10) + 1,
          time: Math.floor(Math.random() * 900) + 300
        }))
      }
    })
  }

  // New user has minimal progress
  const newUserContent = content.filter(c => c.createdBy === newUser.id)
  for (const contentItem of newUserContent) {
    const percentage = Math.floor(Math.random() * 30) + 10 // 10-40% progress

    await db.insert(schema.progress).values({
      id: `demo-progress-new-${contentItem.id}`,
      userId: newUser.id,
      contentId: contentItem.id,
      chapterId: null,
      page: Math.floor((percentage / 100) * (contentItem.pageCount || 100)),
      position: Math.floor((percentage / 100) * 100000),
      percentage: percentage,
      isCompleted: false,
      completed: false,
      lastReadAt: new Date(Date.now() - Math.random() * 2 * 24 * 60 * 60 * 1000), // Last 2 days
      createdAt: new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000), // Last week
      updatedAt: new Date(),
      timeSpent: Math.floor(Math.random() * 600) + 300, // 5-15 minutes
      wordsRead: Math.floor((percentage / 100) * (contentItem.wordCount || 50000)),
      startedAt: new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000),
      completedAt: null,
      metadata: {
        readingSpeed: Math.floor(Math.random() * 200) + 100,
        timeSpent: Math.floor(Math.random() * 600) + 300,
        device: 'web',
        platform: 'chrome',
        sessionCount: 1,
        lastChapter: null,
        estimatedCompletion: new Date(Date.now() + Math.random() * 7 * 24 * 60 * 60 * 1000).toISOString(),
        readingHistory: [{
          date: new Date().toISOString(),
          pages: Math.floor((percentage / 100) * (contentItem.pageCount || 100)),
          time: Math.floor(Math.random() * 600) + 300
        }]
      }
    })
  }
}

/**
 * Create highlights for demo users
 */
async function createDemoHighlights(db: Database, users: any[], content: any[]) {
  const admin = users.find(u => u.role === 'admin')
  const regular = users.find(u => u.role === 'user' && u.tier === 'premium')

  // Admin has many highlights
  const adminHighlights = [
    { contentId: content.find(c => c.title === 'The Phoenix Project')?.id, text: "DevOps is not a technology problem, it's a business problem", color: 'yellow', note: 'Key insight about DevOps culture' },
    { contentId: content.find(c => c.title === 'Clean Code')?.id, text: "Clean code always looks like it was written by someone who cares", color: 'green', note: 'Professionalism in coding' },
    { contentId: content.find(c => c.title === 'The Lean Startup')?.id, text: "The only way to win is to learn faster than anyone else", color: 'blue', note: 'Innovation principle' }
  ]

  for (let i = 0; i < adminHighlights.length; i++) {
    const highlight = adminHighlights[i]
    if (!highlight || !highlight.contentId) continue

    await db.insert(schema.highlights).values({
      id: `demo-highlight-admin-${i + 1}`,
      text: highlight.text,
      color: highlight.color as 'yellow' | 'green' | 'blue' | 'pink' | 'orange',
      startPosition: Math.floor(Math.random() * 50000) + 1000,
      endPosition: Math.floor(Math.random() * 50000) + 2000,
      context: `Context around "${highlight.text}" that provides additional meaning.`,
      note: highlight.note,
      userId: admin.id,
      contentId: highlight.contentId!,
      chapterId: null,
      createdAt: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000),
      updatedAt: new Date(),
      isPublic: Math.random() > 0.7,
      tags: ['demo', 'important'],
      metadata: {
        type: 'text',
        importance: 'high',
        category: 'key_point',
        tags: ['demo', 'important'],
        source: 'manual',
        device: 'web',
        platform: 'chrome'
      }
    })
  }

  // Regular user has some highlights
  const regularHighlights = [
    { contentId: content.find(c => c.title === 'Dune')?.id, text: "The mystery of life isn't a problem to solve, but a reality to experience", color: 'yellow' },
    { contentId: content.find(c => c.title === 'Sapiens')?.id, text: "How did Homo sapiens manage to cross this critical threshold, eventually founding cities comprising tens of thousands of inhabitants", color: 'green', note: 'Interesting question about human development' }
  ]

  for (let i = 0; i < regularHighlights.length; i++) {
    const highlight = regularHighlights[i]
    if (!highlight || !highlight.contentId) continue

    await db.insert(schema.highlights).values({
      id: `demo-highlight-regular-${i + 1}`,
      text: highlight.text,
      color: highlight.color as 'yellow' | 'green' | 'blue' | 'pink' | 'orange',
      startPosition: Math.floor(Math.random() * 30000) + 1000,
      endPosition: Math.floor(Math.random() * 30000) + 2000,
      context: `Context around "${highlight.text}" that provides additional meaning.`,
      note: highlight.note || null,
      userId: regular.id,
      contentId: highlight.contentId!,
      chapterId: null,
      createdAt: new Date(Date.now() - Math.random() * 14 * 24 * 60 * 60 * 1000),
      updatedAt: new Date(),
      isPublic: false,
      tags: ['demo'],
      metadata: {
        type: 'text',
        importance: 'medium',
        category: 'quote',
        tags: ['demo'],
        source: 'manual',
        device: 'mobile',
        platform: 'ios'
      }
    })
  }
}

/**
 * Create bookmarks for demo users
 */
async function createDemoBookmarks(db: Database, users: any[], content: any[]) {
  const admin = users.find(u => u.role === 'admin')
  const regular = users.find(u => u.role === 'user' && u.tier === 'premium')

  // Admin bookmarks
  const adminBookmarks = [
    { contentId: content.find(c => c.title === 'The Phoenix Project')?.id, title: 'DevOps Culture Chapter', note: 'Important section on organizational change' },
    { contentId: content.find(c => c.title === 'Clean Code')?.id, title: 'Naming Conventions', note: 'Reference for variable naming' },
    { contentId: content.find(c => c.title === 'The Lean Startup')?.id, title: 'Build-Measure-Learn', note: 'Core concept to revisit' }
  ]

  for (let i = 0; i < adminBookmarks.length; i++) {
    const bookmark = adminBookmarks[i]
    if (!bookmark || !bookmark.contentId) continue

    await db.insert(schema.bookmarks).values({
      id: `demo-bookmark-admin-${i + 1}`,
      title: bookmark.title,
      note: bookmark.note,
      page: Math.floor(Math.random() * 200) + 1,
      position: Math.floor(Math.random() * 100000) + 10000,
      userId: admin.id,
      contentId: bookmark.contentId!,
      chapterId: null,
      createdAt: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000),
      updatedAt: new Date(),
      color: 'yellow' as 'yellow' | 'green' | 'blue' | 'pink' | 'orange',
      metadata: {
        type: 'page',
        importance: 'high',
        category: 'reference',
        tags: ['demo', 'important'],
        source: 'manual',
        device: 'web',
        platform: 'chrome'
      }
    })
  }

  // Regular user bookmarks
  const regularBookmarks = [
    { contentId: content.find(c => c.title === 'Dune')?.id, title: 'Key Plot Point', note: 'Important turning point in the story' },
    { contentId: content.find(c => c.title === 'Atomic Habits')?.id, title: 'Habit Stacking', note: 'Technique for building new habits' }
  ]

  for (let i = 0; i < regularBookmarks.length; i++) {
    const bookmark = regularBookmarks[i]
    if (!bookmark || !bookmark.contentId) continue

    await db.insert(schema.bookmarks).values({
      id: `demo-bookmark-regular-${i + 1}`,
      title: bookmark.title,
      note: bookmark.note,
      page: Math.floor(Math.random() * 150) + 1,
      position: Math.floor(Math.random() * 80000) + 10000,
      userId: regular.id,
      contentId: bookmark.contentId!,
      chapterId: null,
      createdAt: new Date(Date.now() - Math.random() * 14 * 24 * 60 * 60 * 1000),
      updatedAt: new Date(),
      color: 'blue' as 'yellow' | 'green' | 'blue' | 'pink' | 'orange',
      metadata: {
        type: 'position',
        importance: 'medium',
        category: 'bookmark',
        tags: ['demo'],
        source: 'manual',
        device: 'mobile',
        platform: 'android'
      }
    })
  }
}

/**
 * Create ratings and reviews for demo content
 */
async function createDemoRatings(db: Database, users: any[], content: any[]) {
  const admin = users.find(u => u.role === 'admin')
  const regular = users.find(u => u.role === 'user' && u.tier === 'premium')

  // Admin ratings
  const adminRatings = [
    { contentId: content.find(c => c.title === 'The Phoenix Project')?.id, rating: 5, review: 'Excellent book on DevOps culture and practices. Highly recommended for anyone in IT management.' },
    { contentId: content.find(c => c.title === 'Clean Code')?.id, rating: 5, review: 'Essential reading for any software developer. Timeless principles.' },
    { contentId: content.find(c => c.title === 'The Lean Startup')?.id, rating: 4, review: 'Great insights on startup methodology, though some concepts feel dated now.' }
  ]

  for (let i = 0; i < adminRatings.length; i++) {
    const rating = adminRatings[i]
    if (!rating || !rating.contentId) continue

    await db.insert(schema.contentRatings).values({
      id: `demo-rating-admin-${i + 1}`,
      rating: rating.rating,
      review: rating.review,
      contentId: rating.contentId!,
      userId: admin.id,
      createdAt: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000),
      updatedAt: new Date(),
      metadata: {
        helpful: Math.floor(Math.random() * 50) + 10,
        unhelpful: Math.floor(Math.random() * 5),
        verifiedPurchase: true,
        reviewLength: rating.review.length,
        ratingBreakdown: {
          1: 0, 2: 0, 3: 0, 4: 0, 5: 1
        }
      }
    })
  }

  // Regular user ratings
  const regularRatings = [
    { contentId: content.find(c => c.title === 'Dune')?.id, rating: 5, review: 'Masterpiece of science fiction. Complex world-building and compelling characters.' },
    { contentId: content.find(c => c.title === 'Sapiens')?.id, rating: 4, review: 'Fascinating overview of human history, though quite dense at times.' }
  ]

  for (let i = 0; i < regularRatings.length; i++) {
    const rating = regularRatings[i]
    if (!rating || !rating.contentId) continue

    await db.insert(schema.contentRatings).values({
      id: `demo-rating-regular-${i + 1}`,
      rating: rating.rating,
      review: rating.review,
      contentId: rating.contentId!,
      userId: regular.id,
      createdAt: new Date(Date.now() - Math.random() * 14 * 24 * 60 * 60 * 1000),
      updatedAt: new Date(),
      metadata: {
        helpful: Math.floor(Math.random() * 20) + 5,
        unhelpful: Math.floor(Math.random() * 3),
        verifiedPurchase: false,
        reviewLength: rating.review.length,
        ratingBreakdown: {
          1: 0, 2: 0, 3: 0, 4: 0, 5: 1
        }
      }
    })
  }
}

/**
 * Clear existing demo data (optional utility function)
 */
async function clearDemoData(db: Database) {
  console.log('Clearing existing demo data...')

  // Delete in reverse dependency order
  await db.delete(schema.contentRatings)
  await db.delete(schema.comments)
  await db.delete(schema.bookmarks)
  await db.delete(schema.highlights)
  await db.delete(schema.progress)
  await db.delete(schema.chapters)
  await db.delete(schema.content)
  await db.delete(schema.users).where(eq(schema.users.metadata, JSON.stringify({ joinedFrom: 'demo' })))

  console.log('Demo data cleared.')
}

// For local testing with Bun
if (import.meta.main) {
  // Get D1 binding from environment
  const db = drizzle(process.env.DB as unknown as D1Database, { schema })
  try {
    await seedDemoData(db)
  } catch (error) {
    console.error(error)
  }
}

export { seedDemoData };