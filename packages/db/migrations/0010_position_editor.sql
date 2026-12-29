CREATE TABLE `employer_quotas` (
	`employer_user_id` text PRIMARY KEY NOT NULL,
	`publishes` integer NOT NULL,
	FOREIGN KEY (`employer_user_id`) REFERENCES `employer_users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "employer_quotas_publishes" CHECK("employer_quotas"."publishes" >= 0)
);
--> statement-breakpoint
ALTER TABLE `jobs` ADD `description` text;--> statement-breakpoint
ALTER TABLE `jobs` ADD `deadline` text;--> statement-breakpoint
ALTER TABLE `jobs` ADD `updated_at` integer;