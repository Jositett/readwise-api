// API Response Types
export interface ApiResponse<T = any> {
  success: boolean
  data?: T
  message?: string
  code?: string
  errors?: ValidationError[]
}

export interface ValidationError {
  field: string
  message: string
  code?: string
  value?: any
}

export interface PaginationOptions {
  limit?: number
  offset?: number
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
}

export interface PaginationResult<T> {
  items: T[]
  total: number
  limit: number
  offset: number
  totalPages?: number
  currentPage?: number
}

// User Types
export interface User {
  id: string
  username: string
  email: string
  displayName?: string
  avatar?: string
  role: 'user' | 'admin'
  isActive: boolean
  isVerified: boolean
  tier: 'free' | 'premium' | 'enterprise'
  preferences: UserPreferences
  createdAt: Date
  updatedAt: Date
  lastLoginAt?: Date
  deletedAt?: Date
}

export interface UserPreferences {
  theme: 'light' | 'dark' | 'system'
  language: string
  notifications: {
    email: boolean
    push: boolean
    inApp: boolean
  }
  reading: {
    fontSize: number
    fontFamily: string
    lineHeight: number
    theme: string
    autoSaveProgress: boolean
  }
  privacy: {
    profileVisibility: 'public' | 'private' | 'friends'
    showReadingActivity: boolean
    allowDataCollection: boolean
  }
}

export interface CreateUserRequest {
  username: string
  email: string
  password: string
  displayName?: string
  preferences?: Partial<UserPreferences>
}

export interface UpdateUserRequest {
  username?: string
  email?: string
  displayName?: string
  avatar?: string
  preferences?: Partial<UserPreferences>
}

export interface ChangePasswordRequest {
  currentPassword: string
  newPassword: string
  confirmPassword: string
}

// Content Types
export interface Content {
  id: string
  title: string
  description?: string
  author?: string
  language?: string
  genre?: string
  tags?: string[]
  isPublic: boolean
  isPremium: boolean
  price?: number
  coverImage?: string
  fileUrl?: string
  fileType?: string
  fileSize?: number
  pageCount?: number
  wordCount?: number
  rating?: number
  ratingsCount?: number
  downloadsCount?: number
  viewsCount?: number
  createdBy: string
  createdAt: Date
  updatedAt: Date
  publishedAt?: Date
  deletedAt?: Date
  metadata?: any
  searchContent?: string
  content?: string
  
  // New fields from updated schema
  slug?: string
  status: 'draft' | 'published' | 'archived' | 'deleted'
  type: 'book' | 'article' | 'document'
  estimatedReadTime?: number
  allowDownload: boolean
  tierRequired: 'free' | 'premium' | 'enterprise'
  viewCount: number
  downloadCount: number
  ratingCount: number
}

export interface CreateContentRequest {
  title: string
  description?: string
  author?: string
  language?: string
  genre?: string
  tags?: string[]
  isPublic: boolean
  isPremium: boolean
  price?: number
  coverImage?: string
  fileUrl?: string
  fileType?: string
  metadata?: any
  
  // New fields from updated schema
  slug?: string
  status?: 'draft' | 'published' | 'archived' | 'deleted'
  type?: 'book' | 'article' | 'document'
  estimatedReadTime?: number
  allowDownload?: boolean
  tierRequired?: 'free' | 'premium' | 'enterprise'
}

export interface UpdateContentRequest extends Partial<CreateContentRequest> {}

export interface ContentFilter {
  search?: string
  genre?: string
  tags?: string[]
  language?: string
  isPublic?: boolean
  isPremium?: boolean
  author?: string
  minPrice?: number
  maxPrice?: number
  minRating?: number
  maxRating?: number
  createdBy?: string
  dateFrom?: Date
  dateTo?: Date
}

// Chapter Types
export interface Chapter {
  id: string
  title: string
  content: string
  order: number
  isFree: boolean
  startPosition: number
  endPosition: number
  wordCount: number
  contentId: string
  createdAt: Date
  updatedAt: Date
  deletedAt?: Date
  metadata?: any
  html?: string
  htmlPath?: string
  
  // New fields from updated schema
  level: number
  estimatedReadTime?: number
}

export interface CreateChapterRequest {
  title: string
  content: string
  order: number
  isFree: boolean
  startPosition?: number
  endPosition?: number
  wordCount?: number
  contentId: string
  metadata?: any
  html?: string
  htmlPath?: string
  
  // New fields from updated schema
  level?: number
  estimatedReadTime?: number
}

export interface UpdateChapterRequest extends Partial<CreateChapterRequest> {}

// Highlight Types
export interface Highlight {
  id: string
  text: string
  color: 'yellow' | 'green' | 'blue' | 'pink' | 'orange'
  startPosition: number
  endPosition: number
  context?: string
  note?: string
  userId: string
  contentId: string
  chapterId?: string
  createdAt: Date
  updatedAt: Date
  deletedAt?: Date
  metadata?: any
  
  // New fields from updated schema
  isPublic: boolean
  tags?: string[]
}

export interface CreateHighlightRequest {
  text: string
  color: 'yellow' | 'green' | 'blue' | 'pink' | 'orange'
  startPosition: number
  endPosition: number
  context?: string
  note?: string
  contentId: string
  chapterId?: string
  metadata?: any
  
  // New fields from updated schema
  isPublic?: boolean
  tags?: string[]
}

export interface UpdateHighlightRequest extends Partial<CreateHighlightRequest> {}

// Bookmark Types
export interface Bookmark {
  id: string
  title: string
  note?: string
  page: number
  position: number
  userId: string
  contentId: string
  chapterId?: string
  createdAt: Date
  updatedAt: Date
  deletedAt?: Date
  metadata?: any
  
  // New fields from updated schema
  color: 'yellow' | 'green' | 'blue' | 'pink' | 'orange'
}

export interface CreateBookmarkRequest {
  title: string
  note?: string
  page: number
  position: number
  contentId: string
  chapterId?: string
  metadata?: any
  
  // New fields from updated schema
  color?: 'yellow' | 'green' | 'blue' | 'pink' | 'orange'
}

export interface UpdateBookmarkRequest extends Partial<CreateBookmarkRequest> {}

// Progress Types
export interface Progress {
  id: string
  userId: string
  contentId: string
  chapterId?: string
  page: number
  position: number
  percentage: number
  lastReadAt: Date
  createdAt: Date
  updatedAt: Date
  metadata?: any
  
  // New fields from updated schema
  isCompleted: boolean
  timeSpent: number
  wordsRead: number
  completed: boolean
  startedAt?: Date
  completedAt?: Date
}

export interface CreateProgressRequest {
  contentId: string
  chapterId?: string
  page: number
  position: number
  percentage: number
  metadata?: any
  
  // New fields from updated schema
  isCompleted?: boolean
  timeSpent?: number
  wordsRead?: number
  completed?: boolean
  startedAt?: Date
  completedAt?: Date
}

export interface UpdateProgressRequest extends Partial<CreateProgressRequest> {}

// Rating Types
export interface Rating {
  id: string
  rating: number
  review?: string
  userId: string
  contentId: string
  createdAt: Date
  updatedAt: Date
  deletedAt?: Date
  metadata?: any
}

export interface CreateRatingRequest {
  rating: number
  review?: string
  contentId: string
  metadata?: any
}

export interface UpdateRatingRequest extends Partial<CreateRatingRequest> {}

// Comment Types
export interface Comment {
  id: string
  content: string
  userId: string
  contentId: string
  chapterId?: string
  parentId?: string
  likesCount: number
  repliesCount: number
  createdAt: Date
  updatedAt: Date
  deletedAt?: Date
  metadata?: any
  
  // New fields from updated schema
  isPublic: boolean
}

export interface CreateCommentRequest {
  content: string
  contentId: string
  chapterId?: string
  parentId?: string
  metadata?: any
}

export interface UpdateCommentRequest extends Partial<CreateCommentRequest> {}

// Search Types
export interface SearchQuery {
  query: string
  type?: 'content' | 'chapter' | 'highlight' | 'bookmark' | 'all'
  userId?: string
  contentId?: string
  limit?: number
  offset?: number
  sortBy?: 'relevance' | 'date' | 'title'
  sortOrder?: 'asc' | 'desc'
}

export interface SearchResult {
  id: string
  title: string
  author?: string
  type: 'content' | 'chapter' | 'highlight' | 'bookmark'
  content?: string
  excerpt?: string
  score: number
  metadata: {
    contentId?: string
    chapterId?: string
    userId?: string
    createdAt: Date
  }
}

// File Upload Types
export interface FileUploadRequest {
  file: File
  fileName?: string
  contentType?: string
  metadata?: any
}

export interface FileUploadResponse {
  fileKey: string
  fileName: string
  contentType: string
  size: number
  url: string
  metadata?: any
}

export interface FileProcessingJob {
  id: string
  fileKey: string
  contentId?: string
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED'
  error?: string
  metadata?: any
  startedAt?: Date
  completedAt?: Date
  createdAt: Date
  updatedAt: Date
}

// Auth Types
export interface LoginRequest {
  email: string
  password: string
  rememberMe?: boolean
}

export interface LoginResponse {
  accessToken: string
  refreshToken: string
  user: User
  expiresAt: Date
}

export interface RegisterRequest {
  username: string
  email: string
  password: string
  displayName?: string
}

export interface RefreshTokenRequest {
  refreshToken: string
}

export interface ForgotPasswordRequest {
  email: string
}

export interface ResetPasswordRequest {
  token: string
  password: string
  confirmPassword: string
}

export interface VerifyEmailRequest {
  token: string
}

// Admin Types
export interface AdminStats {
  users: {
    total: number
    active: number
    verified: number
    premium: number
  }
  content: {
    total: number
    published: number
    drafts: number
    public: number
  }
  files: {
    total: number
    totalSize: number
  }
  activity: {
    today: number
    thisMonth: number
  }
}

export interface AdminUserUpdateRequest {
  role: 'user' | 'admin'
  isActive: boolean
  isVerified: boolean
}

export interface AdminContentUpdateRequest extends Partial<CreateContentRequest> {}

// Audit Types
export interface AuditLog {
  id: string
  action: string
  entity: string
  entityId?: string
  userId?: string
  ipAddress?: string
  userAgent?: string
  metadata?: any
  createdAt: Date
}

// Error Types
export interface AppError {
  name: string
  message: string
  code: string
  statusCode: number
  details?: any
}

// Queue Types
export interface QueueJob {
  id: string
  type: string
  data: any
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED'
  attempts: number
  maxAttempts: number
  error?: string
  metadata?: any
  createdAt: Date
  startedAt?: Date
  completedAt?: Date
  failedAt?: Date
}

// Notification Types
export interface Notification {
  id: string
  type: string
  title: string
  message: string
  userId: string
  readAt?: Date
  createdAt: Date
  metadata?: any
}

export interface EmailNotification {
  to: string
  subject: string
  template: string
  data: any
  priority?: 'low' | 'normal' | 'high'
}

// Configuration Types
export interface AppConfig {
  app: {
    name: string
    version: string
    environment: string
    baseUrl: string
  }
  database: {
    host: string
    port: number
    name: string
    ssl: boolean
  }
  auth: {
    jwtSecret: string
    jwtExpiresIn: string
    refreshTokenExpiresIn: string
    bcryptRounds: number
  }
  storage: {
    provider: 'local' | 's3' | 'r2'
    bucket: string
    region: string
    accessKeyId: string
    secretAccessKey: string
  }
  email: {
    provider: string
    apiKey: string
    from: string
    templates: Record<string, string>
  }
  search: {
    provider: 'sqlite' | 'elasticsearch' | 'meilisearch'
    host: string
    apiKey: string
  }
  queue: {
    provider: 'bullmq' | 'beequeue' | 'custom'
    redisUrl: string
  }
  rateLimit: {
    windowMs: number
    maxRequests: number
  }
  cors: {
    origin: string | string[]
    credentials: boolean
  }
  logging: {
    level: 'debug' | 'info' | 'warn' | 'error'
    format: 'json' | 'text'
  }
}

// Environment Types
export interface EnvironmentVariables {
  NODE_ENV: 'development' | 'production' | 'test'
  PORT: number
  DATABASE_URL: string
  JWT_SECRET: string
  JWT_EXPIRES_IN: string
  REFRESH_TOKEN_EXPIRES_IN: string
  BCRYPT_ROUNDS: number
  FRONTEND_URL: string
  CLOUDFLARE_R2_ACCESS_KEY_ID: string
  CLOUDFLARE_R2_SECRET_ACCESS_KEY: string
  CLOUDFLARE_R2_BUCKET: string
  CLOUDFLARE_R2_ACCOUNT_ID: string
  EMAIL_PROVIDER: string
  EMAIL_API_KEY: string
  EMAIL_FROM: string
  LOG_LEVEL: string
  CORS_ORIGIN: string
  RATE_LIMIT_WINDOW_MS: number
  RATE_LIMIT_MAX_REQUESTS: number
}

// Utility Types
export type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>
export type RequiredFields<T, K extends keyof T> = T & Required<Pick<T, K>>
export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P]
}
export type DeepRequired<T> = {
  [P in keyof T]-?: T[P] extends object ? DeepRequired<T[P]> : T[P]
}

// API Route Types
export type RouteHandler<TRequest = any, TResponse = any> = (
  request: TRequest,
  context: any
) => Promise<TResponse> | TResponse

export type MiddlewareHandler = (
  request: any,
  context: any,
  next: () => Promise<any>
) => Promise<any>

// File Types
export interface FileInfo {
  name: string
  size: number
  type: string
  lastModified: number
}

export interface UploadedFile {
  fieldname: string
  originalname: string
  encoding: string
  mimetype: string
  size: number
  buffer: Buffer
  stream: any
  destination: string
  filename: string
  path: string
  metadata?: any
}

// Cache Types
export interface CacheEntry<T = any> {
  key: string
  value: T
  ttl: number
  createdAt: number
  expiresAt: number
}

// Metrics Types
export interface Metrics {
  requests: number
  errors: number
  responseTime: number
  memoryUsage: NodeJS.MemoryUsage
  cpuUsage: NodeJS.CpuUsage
  uptime: number
}

// Health Check Types
export interface HealthCheck {
  status: 'healthy' | 'unhealthy' | 'degraded'
  timestamp: Date
  uptime: number
  version: string
  services: Record<string, ServiceHealth>
  metrics: Metrics
}

export interface ServiceHealth {
  status: 'healthy' | 'unhealthy' | 'degraded'
  responseTime?: number
  errorRate?: number
  lastCheck: Date
  details?: any
}
