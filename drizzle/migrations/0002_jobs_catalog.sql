CREATE TABLE `companies` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`industry` text NOT NULL,
	`size` text,
	`province` text NOT NULL,
	`city` text NOT NULL,
	`logo_key` text,
	`description_id` text,
	`description_en` text,
	`website_url` text,
	`source_url` text NOT NULL,
	`collected_on` text NOT NULL,
	`collector` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `jobs` (
	`id` text PRIMARY KEY NOT NULL,
	`company_id` text NOT NULL,
	`title_id` text NOT NULL,
	`title_en` text,
	`responsibilities_id` text NOT NULL,
	`responsibilities_en` text,
	`requirements_id` text NOT NULL,
	`requirements_en` text,
	`province` text NOT NULL,
	`city` text NOT NULL,
	`work_address` text,
	`job_type` text NOT NULL,
	`work_type` text NOT NULL,
	`education_levels` text DEFAULT '[]' NOT NULL,
	`language_requirements` text DEFAULT '[]' NOT NULL,
	`experience_min_years` integer,
	`experience_max_years` integer,
	`headcount` integer,
	`salary_min_idr` integer,
	`salary_max_idr` integer,
	`salary_period` text,
	`posted_at` text,
	`status` text,
	`source_url` text NOT NULL,
	`collected_on` text NOT NULL,
	`collector` text NOT NULL,
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "jobs_salary_bounds" CHECK(("jobs"."salary_min_idr" IS NULL OR "jobs"."salary_min_idr" > 0)
        AND ("jobs"."salary_max_idr" IS NULL OR "jobs"."salary_max_idr" > 0)
        AND ("jobs"."salary_min_idr" IS NULL OR "jobs"."salary_max_idr" IS NULL OR "jobs"."salary_min_idr" <= "jobs"."salary_max_idr")),
	CONSTRAINT "jobs_experience_bounds" CHECK(("jobs"."experience_min_years" IS NULL AND "jobs"."experience_max_years" IS NULL)
        OR ("jobs"."experience_min_years" IS NOT NULL AND "jobs"."experience_max_years" IS NOT NULL
          AND "jobs"."experience_min_years" >= 0 AND "jobs"."experience_min_years" <= "jobs"."experience_max_years"))
);
--> statement-breakpoint
CREATE INDEX `jobs_company_idx` ON `jobs` (`company_id`);--> statement-breakpoint
CREATE INDEX `jobs_region_idx` ON `jobs` (`province`,`city`);--> statement-breakpoint
CREATE INDEX `jobs_type_idx` ON `jobs` (`job_type`);--> statement-breakpoint
CREATE INDEX `jobs_posted_idx` ON `jobs` (`posted_at`,`collected_on`,`id`);