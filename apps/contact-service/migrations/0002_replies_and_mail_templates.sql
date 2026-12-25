CREATE TABLE "contact"."mail_templates" (
	"id" text PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"name" text NOT NULL,
	"enabled" boolean NOT NULL,
	"subject_fr" text NOT NULL,
	"subject_en" text,
	"body_fr" text NOT NULL,
	"body_en" text,
	"position" integer NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"version" integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contact"."replies" (
	"id" text PRIMARY KEY NOT NULL,
	"message_id" text NOT NULL,
	"subject" text NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "contact"."messages" ADD COLUMN "answered_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "contact"."notification_jobs" ADD COLUMN "kind" text DEFAULT 'notification' NOT NULL;--> statement-breakpoint
ALTER TABLE "contact"."notification_jobs" ADD COLUMN "reply_id" text;--> statement-breakpoint
ALTER TABLE "contact"."notification_jobs" ADD COLUMN "mail" jsonb;--> statement-breakpoint
ALTER TABLE "contact"."notification_jobs" ADD COLUMN "provider_id" text;--> statement-breakpoint
ALTER TABLE "contact"."replies" ADD CONSTRAINT "replies_message_id_messages_id_fk" FOREIGN KEY ("message_id") REFERENCES "contact"."messages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "mail_templates_single_kind_idx" ON "contact"."mail_templates" USING btree ("kind") WHERE "contact"."mail_templates"."kind" <> 'reply';--> statement-breakpoint
CREATE INDEX "replies_message_idx" ON "contact"."replies" USING btree ("message_id","created_at");--> statement-breakpoint
ALTER TABLE "contact"."notification_jobs" ADD CONSTRAINT "notification_jobs_reply_id_replies_id_fk" FOREIGN KEY ("reply_id") REFERENCES "contact"."replies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "notification_jobs_reply_idx" ON "contact"."notification_jobs" USING btree ("reply_id");