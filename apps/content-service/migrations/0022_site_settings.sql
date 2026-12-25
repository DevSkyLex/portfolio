CREATE TABLE "content"."site_settings" (
	"id" integer PRIMARY KEY NOT NULL,
	"sections" jsonb NOT NULL,
	"copy" jsonb NOT NULL,
	"hero_techs" jsonb NOT NULL,
	"social_image" uuid,
	"availability" jsonb,
	"version" integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "content"."skill_list" (
	"id" integer PRIMARY KEY NOT NULL,
	"version" integer DEFAULT 1 NOT NULL
);
