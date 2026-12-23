-- 0007 was applied to production before its foreign key action was corrected to
-- ON DELETE set null. Recreate the column so existing databases match fresh ones.
-- D1 cannot disable foreign keys during migrations, so avoid a table rebuild:
-- dropping the parent table would cascade-delete applications and saved jobs.
CREATE TABLE `__keep_job_employers` AS
SELECT `id`, `employer_user_id`
FROM `jobs`
WHERE `employer_user_id` IS NOT NULL;--> statement-breakpoint
DROP INDEX `jobs_employer_user_idx`;--> statement-breakpoint
ALTER TABLE `jobs` DROP COLUMN `employer_user_id`;--> statement-breakpoint
ALTER TABLE `jobs` ADD `employer_user_id` text REFERENCES `employer_users`(`id`) ON DELETE set null;--> statement-breakpoint
CREATE INDEX `jobs_employer_user_idx` ON `jobs` (`employer_user_id`);--> statement-breakpoint
UPDATE `jobs`
SET `employer_user_id` = (
	SELECT `keep`.`employer_user_id`
	FROM `__keep_job_employers` AS `keep`
	WHERE `keep`.`id` = `jobs`.`id`
)
WHERE `id` IN (SELECT `id` FROM `__keep_job_employers`);--> statement-breakpoint
DROP TABLE `__keep_job_employers`;
