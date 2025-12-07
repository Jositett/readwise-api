CREATE TABLE `audit_log` (
	`id` text PRIMARY KEY NOT NULL,
	`action` text NOT NULL,
	`resource_type` text NOT NULL,
	`resource_id` text NOT NULL,
	`user_id` text,
	`old_values` text,
	`new_values` text,
	`ip_address` text,
	`user_agent` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`metadata` text
);
--> statement-breakpoint
CREATE INDEX `audit_user_idx` ON `audit_log` (`user_id`);--> statement-breakpoint
CREATE INDEX `audit_action_idx` ON `audit_log` (`action`);--> statement-breakpoint
CREATE INDEX `audit_resource_type_idx` ON `audit_log` (`resource_type`);--> statement-breakpoint
CREATE INDEX `audit_created_idx` ON `audit_log` (`created_at`);--> statement-breakpoint
CREATE TABLE `bookmarks` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`note` text,
	`page` integer,
	`position` integer NOT NULL,
	`user_id` text NOT NULL,
	`content_id` text NOT NULL,
	`chapter_id` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	`deleted_at` integer,
	`metadata` text,
	`color` text DEFAULT 'yellow' NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`content_id`) REFERENCES `content`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`chapter_id`) REFERENCES `chapters`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `bookmark_content_user_idx` ON `bookmarks` (`content_id`,`user_id`);--> statement-breakpoint
CREATE INDEX `bookmark_user_idx` ON `bookmarks` (`user_id`);--> statement-breakpoint
CREATE INDEX `bookmark_content_idx` ON `bookmarks` (`content_id`);--> statement-breakpoint
CREATE INDEX `bookmark_created_idx` ON `bookmarks` (`created_at`);--> statement-breakpoint
CREATE TABLE `chapters` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`content` text,
	`order` integer NOT NULL,
	`is_free` integer DEFAULT false NOT NULL,
	`start_position` integer,
	`end_position` integer,
	`word_count` integer,
	`content_id` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	`deleted_at` integer,
	`metadata` text,
	`html` text,
	`html_path` text,
	`level` integer DEFAULT 1 NOT NULL,
	`estimated_read_time` integer,
	FOREIGN KEY (`content_id`) REFERENCES `content`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `chapter_content_order_idx` ON `chapters` (`content_id`,`order`);--> statement-breakpoint
CREATE INDEX `chapter_content_idx` ON `chapters` (`content_id`);--> statement-breakpoint
CREATE TABLE `content` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`description` text,
	`author` text,
	`language` text DEFAULT 'en',
	`genre` text,
	`tags` text,
	`is_public` integer DEFAULT false NOT NULL,
	`is_premium` integer DEFAULT false NOT NULL,
	`price` integer,
	`cover_image` text,
	`file_url` text,
	`file_type` text,
	`file_size` integer,
	`page_count` integer,
	`word_count` integer,
	`rating` real,
	`ratings_count` integer DEFAULT 0 NOT NULL,
	`downloads_count` integer DEFAULT 0 NOT NULL,
	`views_count` integer DEFAULT 0 NOT NULL,
	`created_by` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	`published_at` integer,
	`deleted_at` integer,
	`metadata` text,
	`search_content` text,
	`content` text,
	`slug` text,
	`status` text DEFAULT 'draft' NOT NULL,
	`type` text DEFAULT 'book' NOT NULL,
	`estimated_read_time` integer,
	`allow_download` integer DEFAULT true NOT NULL,
	`tier_required` text DEFAULT 'free' NOT NULL,
	`view_count` integer DEFAULT 0 NOT NULL,
	`download_count` integer DEFAULT 0 NOT NULL,
	`rating_count` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `content_slug_unique` ON `content` (`slug`);--> statement-breakpoint
CREATE INDEX `content_slug_idx` ON `content` (`slug`);--> statement-breakpoint
CREATE INDEX `content_type_idx` ON `content` (`type`);--> statement-breakpoint
CREATE INDEX `content_status_idx` ON `content` (`status`);--> statement-breakpoint
CREATE INDEX `content_author_idx` ON `content` (`author`);--> statement-breakpoint
CREATE INDEX `content_genre_idx` ON `content` (`genre`);--> statement-breakpoint
CREATE INDEX `content_public_idx` ON `content` (`is_public`);--> statement-breakpoint
CREATE INDEX `content_tier_idx` ON `content` (`tier_required`);--> statement-breakpoint
CREATE INDEX `content_created_by_idx` ON `content` (`created_by`);--> statement-breakpoint
CREATE INDEX `content_created_idx` ON `content` (`created_at`);--> statement-breakpoint
CREATE TABLE `content_ratings` (
	`id` text PRIMARY KEY NOT NULL,
	`rating` integer NOT NULL,
	`review` text,
	`content_id` text NOT NULL,
	`user_id` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	`deleted_at` integer,
	`metadata` text,
	FOREIGN KEY (`content_id`) REFERENCES `content`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `rating_content_user_idx` ON `content_ratings` (`content_id`,`user_id`);--> statement-breakpoint
CREATE INDEX `rating_content_idx` ON `content_ratings` (`content_id`);--> statement-breakpoint
CREATE INDEX `rating_user_idx` ON `content_ratings` (`user_id`);--> statement-breakpoint
CREATE TABLE `content_views` (
	`id` text PRIMARY KEY NOT NULL,
	`content_id` text NOT NULL,
	`user_id` text,
	`view_count` integer DEFAULT 1 NOT NULL,
	`last_viewed_at` integer DEFAULT (unixepoch()) NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	`metadata` text,
	FOREIGN KEY (`content_id`) REFERENCES `content`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `view_content_idx` ON `content_views` (`content_id`);--> statement-breakpoint
CREATE INDEX `view_user_idx` ON `content_views` (`user_id`);--> statement-breakpoint
CREATE INDEX `view_last_viewed_idx` ON `content_views` (`last_viewed_at`);--> statement-breakpoint
CREATE TABLE `file_processing_jobs` (
	`id` text PRIMARY KEY NOT NULL,
	`file_key` text NOT NULL,
	`content_id` text,
	`status` text DEFAULT 'PENDING' NOT NULL,
	`error` text,
	`metadata` text,
	`started_at` integer,
	`completed_at` integer,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`content_id`) REFERENCES `content`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `file_job_content_idx` ON `file_processing_jobs` (`content_id`);--> statement-breakpoint
CREATE INDEX `file_job_status_idx` ON `file_processing_jobs` (`status`);--> statement-breakpoint
CREATE INDEX `file_job_created_idx` ON `file_processing_jobs` (`created_at`);--> statement-breakpoint
CREATE TABLE `highlights` (
	`id` text PRIMARY KEY NOT NULL,
	`text` text NOT NULL,
	`color` text DEFAULT 'yellow' NOT NULL,
	`start_position` integer NOT NULL,
	`end_position` integer NOT NULL,
	`context` text,
	`note` text,
	`user_id` text NOT NULL,
	`content_id` text NOT NULL,
	`chapter_id` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	`deleted_at` integer,
	`metadata` text,
	`is_public` integer DEFAULT false NOT NULL,
	`tags` text,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`content_id`) REFERENCES `content`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`chapter_id`) REFERENCES `chapters`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `highlight_content_user_idx` ON `highlights` (`content_id`,`user_id`);--> statement-breakpoint
CREATE INDEX `highlight_user_idx` ON `highlights` (`user_id`);--> statement-breakpoint
CREATE INDEX `highlight_content_idx` ON `highlights` (`content_id`);--> statement-breakpoint
CREATE INDEX `highlight_chapter_idx` ON `highlights` (`chapter_id`);--> statement-breakpoint
CREATE INDEX `highlight_public_idx` ON `highlights` (`is_public`);--> statement-breakpoint
CREATE INDEX `highlight_created_idx` ON `highlights` (`created_at`);--> statement-breakpoint
CREATE TABLE `progress` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`content_id` text NOT NULL,
	`chapter_id` text,
	`page` integer,
	`position` integer,
	`percentage` integer DEFAULT 0 NOT NULL,
	`is_completed` integer DEFAULT false NOT NULL,
	`last_read_at` integer DEFAULT (unixepoch()) NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	`metadata` text,
	`time_spent` integer DEFAULT 0 NOT NULL,
	`words_read` integer DEFAULT 0 NOT NULL,
	`completed` integer DEFAULT false NOT NULL,
	`started_at` integer,
	`completed_at` integer,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`content_id`) REFERENCES `content`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`chapter_id`) REFERENCES `chapters`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `progress_content_user_idx` ON `progress` (`content_id`,`user_id`);--> statement-breakpoint
CREATE INDEX `progress_user_idx` ON `progress` (`user_id`);--> statement-breakpoint
CREATE INDEX `progress_content_idx` ON `progress` (`content_id`);--> statement-breakpoint
CREATE INDEX `progress_completed_idx` ON `progress` (`completed`);--> statement-breakpoint
CREATE INDEX `progress_last_read_idx` ON `progress` (`last_read_at`);--> statement-breakpoint
CREATE TABLE `rate_limits` (
	`identifier` text PRIMARY KEY NOT NULL,
	`endpoint` text NOT NULL,
	`attempt_count` integer DEFAULT 0 NOT NULL,
	`last_attempt` integer DEFAULT (unixepoch()) NOT NULL,
	`reset_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`token` text NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`metadata` text,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `session_user_idx` ON `sessions` (`user_id`);--> statement-breakpoint
CREATE INDEX `session_expires_idx` ON `sessions` (`expires_at`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`username` text NOT NULL,
	`password_hash` text NOT NULL,
	`display_name` text,
	`avatar` text,
	`role` text DEFAULT 'user' NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`is_verified` integer DEFAULT false NOT NULL,
	`tier` text DEFAULT 'free' NOT NULL,
	`preferences` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	`last_login_at` integer,
	`deleted_at` integer,
	`metadata` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);--> statement-breakpoint
CREATE UNIQUE INDEX `users_username_unique` ON `users` (`username`);--> statement-breakpoint
CREATE INDEX `user_email_idx` ON `users` (`email`);--> statement-breakpoint
CREATE INDEX `user_username_idx` ON `users` (`username`);--> statement-breakpoint
CREATE INDEX `user_created_idx` ON `users` (`created_at`);