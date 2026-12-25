CREATE TABLE `contact_unlocks` (
	`company_id` text NOT NULL,
	`user_id` text NOT NULL,
	`request_id` text NOT NULL,
	`cost` integer NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`company_id`, `user_id`),
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `employer_points` (
	`employer_user_id` text PRIMARY KEY NOT NULL,
	`balance` integer NOT NULL,
	FOREIGN KEY (`employer_user_id`) REFERENCES `employer_users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `interviews` (
	`application_id` text PRIMARY KEY NOT NULL,
	`scheduled_at` integer NOT NULL,
	`zone` text NOT NULL,
	`format` text NOT NULL,
	`meeting_link` text,
	`address` text,
	`contact_note` text,
	`message` text,
	`state` text DEFAULT 'scheduled' NOT NULL,
	`result` text DEFAULT 'pending' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`application_id`) REFERENCES `applications`(`id`) ON UPDATE no action ON DELETE cascade
);
