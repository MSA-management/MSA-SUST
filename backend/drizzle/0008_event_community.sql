CREATE TABLE "event_comment" (
	"id" serial PRIMARY KEY NOT NULL,
	"event_id" integer NOT NULL,
	"parent_id" integer,
	"user_id" integer NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "event_feedback" (
	"id" serial PRIMARY KEY NOT NULL,
	"event_id" integer NOT NULL,
	"user_id" integer NOT NULL,
	"rating" integer NOT NULL,
	"comment" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "event_feedback_rating_range" CHECK ("event_feedback"."rating" between 1 and 5)
);
--> statement-breakpoint
CREATE TABLE "event_segment" (
	"id" serial PRIMARY KEY NOT NULL,
	"event_id" integer NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"budget" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "event_segment_budget_positive" CHECK ("event_segment"."budget" is null or "event_segment"."budget" >= 0)
);
--> statement-breakpoint
CREATE TABLE "event_volunteer" (
	"id" serial PRIMARY KEY NOT NULL,
	"event_id" integer NOT NULL,
	"segment_id" integer NOT NULL,
	"user_id" integer NOT NULL,
	"status" "approval_status" DEFAULT 'pending' NOT NULL,
	"is_head" boolean DEFAULT false NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "event_budget_item" ADD COLUMN "planned" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "event_budget_item" ADD COLUMN "segment_id" integer;--> statement-breakpoint
ALTER TABLE "event_budget_item" ADD COLUMN "note" text;--> statement-breakpoint
ALTER TABLE "event" ADD COLUMN "feedback_requested_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "event" ADD COLUMN "recap" text;--> statement-breakpoint
ALTER TABLE "event" ADD COLUMN "recap_photos" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "event_comment" ADD CONSTRAINT "event_comment_event_id_event_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."event"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_comment" ADD CONSTRAINT "event_comment_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_comment" ADD CONSTRAINT "event_comment_parent_id_event_comment_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."event_comment"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_feedback" ADD CONSTRAINT "event_feedback_event_id_event_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."event"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_feedback" ADD CONSTRAINT "event_feedback_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_segment" ADD CONSTRAINT "event_segment_event_id_event_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."event"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_volunteer" ADD CONSTRAINT "event_volunteer_event_id_event_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."event"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_volunteer" ADD CONSTRAINT "event_volunteer_segment_id_event_segment_id_fk" FOREIGN KEY ("segment_id") REFERENCES "public"."event_segment"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_volunteer" ADD CONSTRAINT "event_volunteer_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "event_comment_event_idx" ON "event_comment" USING btree ("event_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "event_feedback_event_user_idx" ON "event_feedback" USING btree ("event_id","user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "event_segment_event_name_idx" ON "event_segment" USING btree ("event_id",lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX "event_volunteer_event_user_idx" ON "event_volunteer" USING btree ("event_id","user_id");--> statement-breakpoint
CREATE INDEX "event_volunteer_segment_idx" ON "event_volunteer" USING btree ("segment_id");--> statement-breakpoint
ALTER TABLE "event_budget_item" ADD CONSTRAINT "event_budget_item_segment_id_event_segment_id_fk" FOREIGN KEY ("segment_id") REFERENCES "public"."event_segment"("id") ON DELETE set null ON UPDATE no action;