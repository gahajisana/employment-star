CREATE TABLE `chapter_progress` (
	`user_id` text NOT NULL,
	`class_id` text NOT NULL,
	`chapter` integer NOT NULL,
	`completed_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `class_id`, `chapter`),
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
