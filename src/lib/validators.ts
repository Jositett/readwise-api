import { z } from 'zod'

export const emailSchema = z
  .string()
  .email('Invalid email format')
  .max(255, 'Email must be less than 255 characters')

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be less than 128 characters')
  .regex(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
    'Password must contain at least one uppercase letter, one lowercase letter, and one number'
  )

export const usernameSchema = z
  .string()
  .min(3, 'Username must be at least 3 characters')
  .max(50, 'Username must be less than 50 characters')
  .regex(/^[a-zA-Z0-9_]+$/, 'Username can only contain letters, numbers, and underscores')

export const refreshTokenSchema = z.string().min(1, 'Refresh token is required')

export const userIdSchema = z.string().uuid('Invalid user ID format')

export const contentIdSchema = z.string().uuid('Invalid content ID format')

export const chapterIdSchema = z.string().uuid('Invalid chapter ID format')

export const bookmarkIdSchema = z.string().uuid('Invalid bookmark ID format')

export const highlightIdSchema = z.string().uuid('Invalid highlight ID format')

export const progressIdSchema = z.string().uuid('Invalid progress ID format')

export const roleSchema = z.enum(['user', 'admin'])

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  username: usernameSchema,
  fullName: z.string().min(2, 'Full name must be at least 2 characters').max(100, 'Full name must be less than 100 characters'),
  acceptTerms: z.boolean().refine(val => val === true, {
    message: 'You must accept the terms and conditions'
  })
})

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().optional().default(false)
})

export const refreshTokenSchemaObj = z.object({
  refreshToken: refreshTokenSchema
})

export const forgotPasswordSchema = z.object({
  email: emailSchema
})

export const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Reset token is required'),
  password: passwordSchema
})

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: passwordSchema
})

export const updateProfileSchema = z.object({
  fullName: z.string().min(2, 'Full name must be at least 2 characters').max(100, 'Full name must be less than 100 characters').optional(),
  username: usernameSchema.optional(),
  email: emailSchema.optional(),
  bio: z.string().max(500, 'Bio must be less than 500 characters').optional(),
  avatar: z.string().url('Invalid avatar URL').optional()
})

export const contentCreateSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200, 'Title must be less than 200 characters'),
  description: z.string().max(2000, 'Description must be less than 2000 characters').optional(),
  author: z.string().max(100, 'Author name must be less than 100 characters').optional(),
  language: z.string().length(2, 'Language must be a 2-letter code').optional(),
  genre: z.string().max(50, 'Genre must be less than 50 characters').optional(),
  tags: z.array(z.string().max(50)).max(10, 'Maximum 10 tags allowed').optional(),
  isPublic: z.boolean().default(false),
  isPremium: z.boolean().default(false),
  price: z.number().min(0).max(1000).optional(),
  coverImage: z.string().url('Invalid cover image URL').optional(),
  
  // New fields from updated schema
  slug: z.string().optional(),
  status: z.enum(['draft', 'published', 'archived', 'deleted']).default('draft'),
  type: z.enum(['book', 'article', 'document']).default('book'),
  estimatedReadTime: z.number().int().min(0).optional(),
  allowDownload: z.boolean().default(true),
  tierRequired: z.enum(['free', 'premium', 'enterprise']).default('free')
})

export const contentUpdateSchema = contentCreateSchema.partial()

export const chapterCreateSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200, 'Title must be less than 200 characters'),
  content: z.string().min(1, 'Content is required'),
  order: z.number().int().min(1, 'Order must be a positive integer'),
  isFree: z.boolean().default(false),
  contentId: contentIdSchema,
  
  // New fields from updated schema
  level: z.number().int().min(1, 'Level must be a positive integer').default(1),
  estimatedReadTime: z.number().int().min(0).optional()
})

export const chapterUpdateSchema = chapterCreateSchema.partial().extend({
  id: chapterIdSchema
})

export const bookmarkCreateSchema = z.object({
  contentId: contentIdSchema,
  chapterId: chapterIdSchema.optional(),
  page: z.number().int().min(1, 'Page must be a positive integer').optional(),
  position: z.string().min(1, 'Position is required'),
  title: z.string().min(1, 'Title is required').max(200, 'Title must be less than 200 characters'),
  note: z.string().max(500, 'Note must be less than 500 characters').optional(),
  
  // New fields from updated schema
  color: z.enum(['yellow', 'green', 'blue', 'pink', 'orange']).default('yellow')
})

export const highlightCreateSchema = z.object({
  contentId: contentIdSchema,
  chapterId: chapterIdSchema,
  text: z.string().min(1, 'Highlighted text is required').max(1000, 'Highlighted text must be less than 1000 characters'),
  startPosition: z.number().int().min(0, 'Start position must be a non-negative integer'),
  endPosition: z.number().int().min(0, 'End position must be a non-negative integer'),
  color: z.enum(['yellow', 'green', 'blue', 'pink', 'orange']).default('yellow'),
  note: z.string().max(500, 'Note must be less than 500 characters').optional(),
  
  // New fields from updated schema
  isPublic: z.boolean().default(false),
  tags: z.array(z.string().max(50)).max(10, 'Maximum 10 tags allowed').optional()
})

export const highlightUpdateSchema = z.object({
  id: highlightIdSchema,
  note: z.string().max(500, 'Note must be less than 500 characters').optional(),
  color: z.enum(['yellow', 'green', 'blue', 'pink', 'orange']).optional(),
  isPublic: z.boolean().optional(),
  tags: z.array(z.string().max(50)).max(10, 'Maximum 10 tags allowed').optional()
})

export const progressUpdateSchema = z.object({
  contentId: contentIdSchema,
  chapterId: chapterIdSchema.optional(),
  page: z.number().int().min(0, 'Page must be a non-negative integer').optional(),
  position: z.string().optional(),
  percentage: z.number().min(0).max(100, 'Percentage must be between 0 and 100').optional(),
  
  // New fields from updated schema
  isCompleted: z.boolean().default(false),
  timeSpent: z.number().int().min(0, 'Time spent must be a non-negative integer').default(0),
  wordsRead: z.number().int().min(0, 'Words read must be a non-negative integer').default(0),
  completed: z.boolean().default(false),
  startedAt: z.date().optional(),
  completedAt: z.date().optional()
})

export const searchSchema = z.object({
  query: z.string().min(1, 'Search query is required').max(200, 'Search query must be less than 200 characters'),
  type: z.enum(['all', 'books', 'chapters']).default('all'),
  limit: z.number().int().min(1).max(50).default(20),
  offset: z.number().int().min(0).default(0)
})

export const uploadSchema = z.object({
  fileName: z.string().min(1, 'File name is required'),
  fileType: z.enum(['epub', 'pdf']),
  fileSize: z.number().int().min(1, 'File size is required'),
  contentId: contentIdSchema.optional()
})

export const adminUserUpdateSchema = z.object({
  id: userIdSchema,
  role: roleSchema,
  isActive: z.boolean(),
  isVerified: z.boolean()
})

export const adminContentUpdateSchema = z.object({
  id: contentIdSchema,
  isPublic: z.boolean(),
  isPremium: z.boolean(),
  price: z.number().min(0).max(1000).optional()
})

export const paginationSchema = z.object({
  limit: z.number().int().min(1).max(100).default(20),
  offset: z.number().int().min(0).default(0),
  sortBy: z.enum(['createdAt', 'updatedAt', 'title', 'author']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc')
})

export const idParamSchema = z.object({
  id: z.string().uuid('Invalid ID format')
})

export const contentIdParamSchema = z.object({
  contentId: contentIdSchema
})

export const chapterIdParamSchema = z.object({
  chapterId: chapterIdSchema
})

export const highlightIdParamSchema = z.object({
  highlightId: highlightIdSchema
})

export const bookmarkIdParamSchema = z.object({
  bookmarkId: bookmarkIdSchema
})

export const progressIdParamSchema = z.object({
  progressId: progressIdSchema
})
