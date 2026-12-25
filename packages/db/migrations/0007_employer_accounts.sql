CREATE TABLE `employer_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`employer_user_id` text NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`revoked_at` integer,
	FOREIGN KEY (`employer_user_id`) REFERENCES `employer_users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `employer_sessions_user_id_idx` ON `employer_sessions` (`employer_user_id`);--> statement-breakpoint
CREATE TABLE `employer_users` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `employer_users_email_unique` ON `employer_users` (`email`);--> statement-breakpoint
ALTER TABLE `jobs` ADD `origin` text DEFAULT 'seed' NOT NULL;--> statement-breakpoint
ALTER TABLE `jobs` ADD `employer_user_id` text REFERENCES employer_users(id) ON DELETE set null;--> statement-breakpoint
CREATE INDEX `jobs_employer_user_idx` ON `jobs` (`employer_user_id`);