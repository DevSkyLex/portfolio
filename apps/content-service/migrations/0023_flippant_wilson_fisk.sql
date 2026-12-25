CREATE TABLE "content"."article_list" (
	"id" integer PRIMARY KEY NOT NULL,
	"version" integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "content"."site_settings" ADD COLUMN "cv" jsonb DEFAULT '{"fr":null,"en":null}'::jsonb NOT NULL;