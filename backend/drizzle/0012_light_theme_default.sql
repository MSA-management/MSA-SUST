ALTER TABLE "user" ALTER COLUMN "theme" SET DEFAULT 'light';--> statement-breakpoint
-- Everyone who never picked a theme starts in light mode.
UPDATE "user" SET "theme" = 'light' WHERE "theme" = 'system';
