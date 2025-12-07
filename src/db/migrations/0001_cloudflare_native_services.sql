-- CreateTable
CREATE TABLE IF NOT EXISTS `error_logs` (
    `id` TEXT PRIMARY KEY NOT NULL,
    `message` TEXT NOT NULL,
    `level` TEXT NOT NULL DEFAULT 'error',
    `stack` TEXT,
    `context` TEXT,
    `userId` TEXT,
    `url` TEXT,
    `userAgent` TEXT,
    `ipAddress` TEXT,
    `environment` TEXT NOT NULL DEFAULT 'development',
    `tags` TEXT,
    `createdAt` INTEGER NOT NULL,
    `metadata` TEXT,
    FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE IF NOT EXISTS `job_queue` (
    `id` TEXT PRIMARY KEY NOT NULL,
    `jobType` TEXT NOT NULL,
    `payload` TEXT NOT NULL,
    `status` TEXT NOT NULL DEFAULT 'pending',
    `priority` INTEGER NOT NULL DEFAULT 0,
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `maxAttempts` INTEGER NOT NULL DEFAULT 3,
    `error` TEXT,
    `scheduledAt` INTEGER NOT NULL,
    `startedAt` INTEGER,
    `completedAt` INTEGER,
    `createdAt` INTEGER NOT NULL,
    `updatedAt` INTEGER NOT NULL,
    `metadata` TEXT,
    `userId` TEXT,
    FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE IF NOT EXISTS `file_storage` (
    `id` TEXT PRIMARY KEY NOT NULL,
    `fileKey` TEXT NOT NULL UNIQUE,
    `fileName` TEXT NOT NULL,
    `fileType` TEXT NOT NULL,
    `fileSize` INTEGER NOT NULL,
    `content` TEXT,
    `chunks` TEXT,
    `chunkCount` INTEGER NOT NULL DEFAULT 1,
    `uploadedBy` TEXT,
    `createdAt` INTEGER NOT NULL,
    `updatedAt` INTEGER NOT NULL,
    `metadata` TEXT,
    FOREIGN KEY (`uploadedBy`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS `idx_error_logs_user_id` ON `error_logs`(`userId`);
CREATE INDEX IF NOT EXISTS `idx_error_logs_level` ON `error_logs`(`level`);
CREATE INDEX IF NOT EXISTS `idx_error_logs_environment` ON `error_logs`(`environment`);
CREATE INDEX IF NOT EXISTS `idx_error_logs_created_at` ON `error_logs`(`createdAt`);

-- CreateIndex
CREATE INDEX IF NOT EXISTS `idx_job_queue_status` ON `job_queue`(`status`);
CREATE INDEX IF NOT EXISTS `idx_job_queue_type` ON `job_queue`(`jobType`);
CREATE INDEX IF NOT EXISTS `idx_job_queue_priority` ON `job_queue`(`priority`);
CREATE INDEX IF NOT EXISTS `idx_job_queue_scheduled_at` ON `job_queue`(`scheduledAt`);
CREATE INDEX IF NOT EXISTS `idx_job_queue_user_id` ON `job_queue`(`userId`);

-- CreateIndex
CREATE INDEX IF NOT EXISTS `idx_file_storage_file_key` ON `file_storage`(`fileKey`);
CREATE INDEX IF NOT EXISTS `idx_file_storage_file_type` ON `file_storage`(`fileType`);
CREATE INDEX IF NOT EXISTS `idx_file_storage_uploaded_by` ON `file_storage`(`uploadedBy`);
CREATE INDEX IF NOT EXISTS `idx_file_storage_created_at` ON `file_storage`(`createdAt`);