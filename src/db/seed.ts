import { drizzle } from 'drizzle-orm/d1'
import * as schema from './schema'
import { eq } from 'drizzle-orm';
import { HashService } from '../lib/hash'
import { faker } from '@faker-js/faker'
import type { Database } from './index'
import type { D1Database } from '@cloudflare/workers-types'

async function seed(db: Database) {
  console.log('Starting database seed...')

  try {
    // Seed users
    console.log('Seeding users...')
    const users = await seedUsers(db)

    // Seed content
    console.log('Seeding content...')
    const content = await seedContent(db, users)

    // Seed chapters
    console.log('Seeding chapters...')
    await seedChapters(db, content)

    // Seed highlights
    console.log('Seeding highlights...')
    await seedHighlights(db, users, content)

    // Seed bookmarks
    console.log('Seeding bookmarks...')
    await seedBookmarks(db, users, content)

    // Seed progress
    console.log('Seeding progress...')
    await seedProgress(db, users, content)

    // Seed ratings
    console.log('Seeding ratings...')
    await seedRatings(db, users, content)

    // Seed comments
    console.log('Seeding comments...')
    await seedComments(db, users, content)

    console.log('Database seeding completed successfully!')
  } catch (error) {
    console.error('Error seeding database:', error)
    throw error
  }
}

async function seedUsers(db: Database) {
  const users = []

  // Create admin user
  const adminPassword = await HashService.hashPassword('admin123')
  const admin = await db.insert(schema.users).values({
    id: crypto.randomUUID(),
    username: 'admin',
    email: 'admin@readwise.com',
    passwordHash: adminPassword.hash,
    displayName: 'Administrator',
    role: 'user',
    isActive: true,
    isVerified: true,
    tier: 'enterprise',
    preferences: JSON.stringify({
      theme: 'dark',
      language: 'en',
      notifications: {
        email: true,
        push: true,
        inApp: true
      },
      reading: {
        fontSize: 16,
        fontFamily: 'Arial',
        lineHeight: 1.6,
        theme: 'default',
        autoSaveProgress: true
      },
      privacy: {
        profileVisibility: 'public',
        showReadingActivity: true,
        allowDataCollection: true
      }
    }),
    createdAt: new Date(),
    updatedAt: new Date(),
    lastLoginAt: faker.date.recent({ days: 30 })
  }).returning()

  users.push(admin[0])

  // Create regular users
  for (let i = 0; i < 10; i++) {
    const password = await HashService.hashPassword('user123')
    const user = await db.insert(schema.users).values({
      id: crypto.randomUUID(),
      username: faker.internet.userName(),
      email: faker.internet.email(),
      passwordHash: password.hash,
      displayName: faker.person.fullName(),
      role: 'user',
      isActive: true,
      isVerified: faker.datatype.boolean(),
      tier: faker.helpers.arrayElement(['free', 'premium', 'enterprise']),
      preferences: JSON.stringify({
        theme: faker.helpers.arrayElement(['light', 'dark', 'system']),
        language: 'en',
        notifications: {
          email: faker.datatype.boolean(),
          push: faker.datatype.boolean(),
          inApp: faker.datatype.boolean()
        },
        reading: {
          fontSize: faker.number.int({ min: 12, max: 20 }),
          fontFamily: faker.helpers.arrayElement(['Arial', 'Times New Roman', 'Georgia', 'Verdana']),
          lineHeight: faker.helpers.arrayElement([1.4, 1.6, 1.8, 2]),
          theme: faker.helpers.arrayElement(['default', 'sepia', 'night']),
          autoSaveProgress: faker.datatype.boolean()
        },
        privacy: {
          profileVisibility: faker.helpers.arrayElement(['public', 'private', 'friends']),
          showReadingActivity: faker.datatype.boolean(),
          allowDataCollection: faker.datatype.boolean()
        }
      }),
      createdAt: faker.date.between({ from: '2024-01-01', to: '2024-12-31' }),
      updatedAt: new Date(),
      lastLoginAt: faker.date.recent({ days: 30 })
    }).returning()

    users.push(user[0])
  }

  return users
}

async function seedContent(db: Database, users: any[]) {
  const content = []

  for (let i = 0; i < 20; i++) {
    const authorUser = faker.helpers.arrayElement(users.filter(u => u.role === 'user'))
    const isPublic = faker.datatype.boolean()
    const isPremium = isPublic && faker.datatype.boolean(0.3) // 30% of public content is premium

    const contentItem = await db.insert(schema.content).values({
      id: crypto.randomUUID(),
      title: faker.lorem.words({ min: 3, max: 7 }),
      description: faker.lorem.paragraphs(faker.number.int({ min: 2, max: 5 })),
      author: faker.person.fullName(),
      language: faker.helpers.arrayElement(['en', 'es', 'fr', 'de', 'it']),
      genre: faker.helpers.arrayElement(['Fiction', 'Non-Fiction', 'Science', 'Technology', 'History', 'Biography', 'Mystery', 'Romance']),
      tags: faker.helpers.arrayElements(['Adventure', 'Fantasy', 'Sci-Fi', 'Drama', 'Comedy', 'Thriller'], faker.number.int({ min: 1, max: 4 })),
      isPublic: isPublic,
      isPremium: isPremium,
      price: isPremium ? faker.number.float({ min: 4.99, max: 29.99, precision: 0.01 }) : null,
      coverImage: faker.image.url({ width: 300, height: 400 }),
      fileType: faker.helpers.arrayElement(['epub', 'pdf']),
      fileSize: faker.number.int({ min: 100000, max: 5000000 }),
      pageCount: faker.number.int({ min: 50, max: 500 }),
      wordCount: faker.number.int({ min: 10000, max: 200000 }),
      rating: faker.number.float({ min: 2, max: 5, precision: 0.1 }),
      ratingsCount: faker.number.int({ min: 0, max: 1000 }),
      downloadsCount: faker.number.int({ min: 0, max: 5000 }),
      viewsCount: faker.number.int({ min: 0, max: 10000 }),
      createdBy: authorUser.id,
      createdAt: faker.date.between({ from: '2024-01-01', to: '2024-12-31' }),
      updatedAt: new Date(),
      publishedAt: faker.date.past({ refDate: '2024-12-31' }),
      metadata: JSON.stringify({
        publisher: faker.company.name(),
        publishedDate: faker.date.past({ refDate: '2024-12-31' }).toISOString(),
        isbn: faker.string.alphanumeric(13).toUpperCase(),
        format: faker.helpers.arrayElement(['ebook', 'audiobook', 'pdf']),
        version: faker.number.float({ min: 1, max: 3, precision: 0.1 }),
        language: faker.helpers.arrayElement(['en', 'es', 'fr', 'de', 'it']),
        readingTime: faker.number.int({ min: 30, max: 480 }),
        difficulty: faker.helpers.arrayElement(['Beginner', 'Intermediate', 'Advanced']),
        categories: faker.helpers.arrayElements(['Education', 'Entertainment', 'Business', 'Technology', 'Science', 'Art'], faker.number.int({ min: 1, max: 3 })),
        keywords: faker.helpers.arrayElements(['learning', 'development', 'innovation', 'creativity', 'productivity', 'success', 'leadership'], faker.number.int({ min: 2, max: 6 })),
        contentWarnings: faker.helpers.arrayElements(['Violence', 'Language', 'Adult Themes', 'Sensitive Content'], faker.number.int({ min: 0, max: 2 })),
        accessibility: {
          screenReaderCompatible: faker.datatype.boolean(),
          highContrast: faker.datatype.boolean(),
          resizableText: faker.datatype.boolean(),
          keyboardNavigation: faker.datatype.boolean()
        },
        fileDetails: {
          format: faker.helpers.arrayElement(['epub', 'pdf']),
          size: faker.number.int({ min: 100, max: 5000 }),
          pages: faker.number.int({ min: 50, max: 500 }),
          chapters: faker.number.int({ min: 3, max: 20 }),
          images: faker.number.int({ min: 0, max: 50 }),
          tables: faker.number.int({ min: 0, max: 20 }),
          links: faker.number.int({ min: 0, max: 100 })
        }
      }),
      searchContent: faker.lorem.paragraphs(faker.number.int({ min: 5, max: 20 })),
      content: faker.lorem.paragraphs(faker.number.int({ min: 10, max: 50 }))
    }).returning()

    content.push(contentItem[0])
  }

  return content
}

async function seedChapters(db: Database, content: any[]) {
  for (const contentItem of content) {
    const chapterCount = faker.number.int({ min: 5, max: 15 })

    for (let i = 0; i < chapterCount; i++) {
      await db.insert(schema.chapters).values({
        id: crypto.randomUUID(),
        title: `${faker.lorem.words({ min: 2, max: 4 })} - Chapter ${i + 1}`,
        content: faker.lorem.paragraphs(faker.number.int({ min: 3, max: 10 })),
        order: i + 1,
        isFree: i === 0 || faker.datatype.boolean(0.7), // First chapter and 70% of others are free
        startPosition: faker.number.int({ min: 0, max: 10000 }),
        endPosition: faker.number.int({ min: 10001, max: 50000 }),
        wordCount: faker.number.int({ min: 1000, max: 10000 }),
        contentId: contentItem.id,
        createdAt: new Date(),
        updatedAt: new Date(),
        metadata: JSON.stringify({
          readingTime: faker.number.int({ min: 5, max: 60 }),
          difficulty: faker.helpers.arrayElement(['Easy', 'Medium', 'Hard']),
          keywords: faker.helpers.arrayElements(['main', 'secondary', 'tertiary', 'conclusion'], faker.number.int({ min: 1, max: 3 })),
          summary: faker.lorem.sentence(),
          objectives: faker.helpers.arrayElements(['Learn', 'Understand', 'Apply', 'Analyze', 'Evaluate', 'Create'], faker.number.int({ min: 1, max: 3 })),
          exercises: faker.number.int({ min: 0, max: 10 }),
          quizzes: faker.number.int({ min: 0, max: 5 }),
          images: faker.number.int({ min: 0, max: 10 }),
          tables: faker.number.int({ min: 0, max: 5 }),
          codeExamples: faker.number.int({ min: 0, max: 20 }),
          references: faker.number.int({ min: 0, max: 15 })
        }),
        html: `<h${Math.min(3, i + 1)}>${faker.lorem.words({ min: 2, max: 4 })}</h${Math.min(3, i + 1)}>
<p>${faker.lorem.paragraphs(faker.number.int({ min: 2, max: 6 }))}</p>`,
        htmlPath: `/content/${contentItem.id}/chapters/${i + 1}.html`
      })
    }
  }
}

async function seedHighlights(db: Database, users: any[], content: any[]) {
  for (let i = 0; i < 50; i++) {
    const user = faker.helpers.arrayElement(users.filter(u => u.role === 'user'))
    const contentItem = faker.helpers.arrayElement(content)
    const chapter = Math.random() > 0.5 ? await getRandomChapter(db, contentItem.id) : null

    await db.insert(schema.highlights).values({
      id: crypto.randomUUID(),
      text: faker.lorem.sentence(),
      color: faker.helpers.arrayElement(['yellow', 'green', 'blue', 'pink', 'orange']),
      startPosition: faker.number.int({ min: 0, max: 1000 }),
      endPosition: faker.number.int({ min: 1001, max: 2000 }),
      context: faker.lorem.sentence(),
      note: Math.random() > 0.5 ? faker.lorem.sentence() : null,
      userId: user.id,
      contentId: contentItem.id,
      chapterId: chapter?.id || null,
      createdAt: faker.date.between({ from: '2024-01-01', to: '2024-12-31' }),
      updatedAt: new Date(),
      metadata: JSON.stringify({
        type: faker.helpers.arrayElement(['text', 'paragraph', 'section']),
        importance: faker.helpers.arrayElement(['low', 'medium', 'high']),
        category: faker.helpers.arrayElement(['key_point', 'example', 'definition', 'quote', 'note']),
        tags: faker.helpers.arrayElements(['important', 'reference', 'review', 'study'], faker.number.int({ min: 0, max: 3 })),
        source: faker.helpers.arrayElement(['manual', 'auto']),
        device: faker.helpers.arrayElement(['web', 'mobile', 'desktop']),
        platform: faker.helpers.arrayElement(['chrome', 'firefox', 'safari', 'edge', 'ios', 'android'])
      })
    })
  }
}

async function seedBookmarks(db: Database, users: any[], content: any[]) {
  for (let i = 0; i < 30; i++) {
    const user = faker.helpers.arrayElement(users.filter(u => u.role === 'user'))
    const contentItem = faker.helpers.arrayElement(content)
    const chapter = Math.random() > 0.5 ? await getRandomChapter(db, contentItem.id) : null

    await db.insert(schema.bookmarks).values({
      id: crypto.randomUUID(),
      title: faker.lorem.words({ min: 2, max: 5 }),
      note: Math.random() > 0.5 ? faker.lorem.sentence() : null,
      page: faker.number.int({ min: 1, max: 500 }),
      position: faker.number.int({ min: 0, max: 10000 }),
      userId: user.id,
      contentId: contentItem.id,
      chapterId: chapter?.id || null,
      createdAt: faker.date.between({ from: '2024-01-01', to: '2024-12-31' }),
      updatedAt: new Date(),
      metadata: JSON.stringify({
        type: faker.helpers.arrayElement(['page', 'position', 'chapter']),
        importance: faker.helpers.arrayElement(['low', 'medium', 'high']),
        category: faker.helpers.arrayElement(['bookmark', 'reference', 'review', 'important']),
        tags: faker.helpers.arrayElements(['important', 'reference', 'review', 'study'], faker.number.int({ min: 0, max: 3 })),
        source: faker.helpers.arrayElement(['manual', 'auto']),
        device: faker.helpers.arrayElement(['web', 'mobile', 'desktop']),
        platform: faker.helpers.arrayElement(['chrome', 'firefox', 'safari', 'edge', 'ios', 'android'])
      })
    })
  }
}

async function seedProgress(db: Database, users: any[], content: any[]) {
  for (const user of users.filter(u => u.role === 'user')) {
    const userContent = faker.helpers.arrayElements(content, faker.number.int({ min: 1, max: 10 }))

    for (const contentItem of userContent) {
      const percentage = faker.number.int({ min: 0, max: 100 })
      const chapter = percentage > 0 ? await getRandomChapter(db, contentItem.id) : null

      await db.insert(schema.progress).values({
        id: crypto.randomUUID(),
        userId: user.id,
        contentId: contentItem.id,
        chapterId: chapter?.id || null,
        page: faker.number.int({ min: 1, max: 500 }),
        position: faker.number.int({ min: 0, max: 10000 }),
        percentage: percentage,
        lastReadAt: faker.date.between({ from: '2024-01-01', to: '2024-12-31' }),
        createdAt: faker.date.between({ from: '2024-01-01', to: '2024-12-31' }),
        updatedAt: new Date(),
        metadata: JSON.stringify({
          readingSpeed: faker.number.int({ min: 100, max: 500 }),
          timeSpent: faker.number.int({ min: 1, max: 120 }),
          device: faker.helpers.arrayElement(['web', 'mobile', 'desktop']),
          platform: faker.helpers.arrayElement(['chrome', 'firefox', 'safari', 'edge', 'ios', 'android']),
          sessionCount: faker.number.int({ min: 1, max: 50 }),
          lastChapter: chapter?.order || null,
          estimatedCompletion: faker.date.future({ refDate: '2024-12-31' }).toISOString(),
          readingHistory: faker.helpers.arrayElements([
            { date: faker.date.recent().toISOString(), pages: faker.number.int({ min: 1, max: 50 }), time: faker.number.int({ min: 10, max: 120 }) }
          ], faker.number.int({ min: 1, max: 10 }))
        })
      })
    }
  }
}

async function seedRatings(db: Database, users: any[], content: any[]) {
  for (let i = 0; i < 40; i++) {
    const user = faker.helpers.arrayElement(users.filter(u => u.role === 'user'))
    const contentItem = faker.helpers.arrayElement(content)

    await db.insert(schema.contentRatings).values({
      id: crypto.randomUUID(),
      rating: faker.number.int({ min: 1, max: 5 }),
      review: Math.random() > 0.5 ? faker.lorem.sentences(faker.number.int({ min: 1, max: 5 })) : null,
      userId: user.id,
      contentId: contentItem.id,
      createdAt: faker.date.between({ from: '2024-01-01', to: '2024-12-31' }),
      updatedAt: new Date(),
      metadata: JSON.stringify({
        helpful: faker.number.int({ min: 0, max: 100 }),
        unhelpful: faker.number.int({ min: 0, max: 50 }),
        reported: faker.datatype.boolean(0.05),
        verifiedPurchase: faker.datatype.boolean(0.3),
        reviewLength: faker.number.int({ min: 10, max: 500 }),
        ratingBreakdown: {
          1: faker.number.int({ min: 0, max: 10 }),
          2: faker.number.int({ min: 0, max: 20 }),
          3: faker.number.int({ min: 0, max: 30 }),
          4: faker.number.int({ min: 0, max: 40 }),
          5: faker.number.int({ min: 0, max: 50 })
        }
      })
    })
  }
}

async function seedComments(db: Database, users: any[], content: any[]) {
  for (let i = 0; i < 60; i++) {
    const user = faker.helpers.arrayElement(users.filter(u => u.role === 'user'))
    const contentItem = faker.helpers.arrayElement(content)
    const chapter = Math.random() > 0.5 ? await getRandomChapter(db, contentItem.id) : null
    const parent = Math.random() > 0.7 ? await getRandomComment(db) : null

    await db.insert(schema.comments).values({
      id: crypto.randomUUID(),
      content: faker.lorem.sentences(faker.number.int({ min: 1, max: 10 })),
      userId: user.id,
      contentId: contentItem.id,
      chapterId: chapter?.id || null,
      parentId: parent ?? null,
      likesCount: faker.number.int({ min: 0, max: 100 }),
      repliesCount: faker.number.int({ min: 0, max: 20 }),
      createdAt: faker.date.between({ from: '2024-01-01', to: '2024-12-31' }),
      updatedAt: new Date(),
      metadata: JSON.stringify({
        type: faker.helpers.arrayElement(['question', 'comment', 'discussion', 'feedback']),
        sentiment: faker.helpers.arrayElement(['positive', 'neutral', 'negative']),
        flagged: faker.datatype.boolean(0.05),
        edited: faker.datatype.boolean(0.1),
        device: faker.helpers.arrayElement(['web', 'mobile', 'desktop']),
        platform: faker.helpers.arrayElement(['chrome', 'firefox', 'safari', 'edge', 'ios', 'android']),
        mentions: faker.helpers.arrayElements(users.map(u => u.username), faker.number.int({ min: 0, max: 3 })),
        tags: faker.helpers.arrayElements(['spoiler', 'helpful', 'insightful', 'question'], faker.number.int({ min: 0, max: 2 }))
      })
    })
  }
}

async function getRandomChapter(db: Database, contentId: string) {
  const chapters = await db.query.chapters.findMany({
    where: eq(schema.chapters.contentId, contentId)
  })

  return chapters.length > 0 ? faker.helpers.arrayElement(chapters) : null
}

async function getRandomComment(db: Database) {
  // Skip comment seeding for now due to schema issues
  return null
}

// For local testing with Bun
if (import.meta.main) {
  // Get D1 binding from environment
  const db = drizzle(process.env.DB as unknown as D1Database, { schema })
  try {
    await seed(db)
  } catch (error) {
    console.error(error)
  }
}

export { seed };