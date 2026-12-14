CREATE TYPE "public"."budget_type" AS ENUM('income', 'expense');--> statement-breakpoint
CREATE TABLE "event_budget_item" (
	"id" serial PRIMARY KEY NOT NULL,
	"event_id" integer NOT NULL,
	"type" "budget_type" NOT NULL,
	"category" text NOT NULL,
	"amount" integer NOT NULL,
	"created_by" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "event_budget_amount_positive" CHECK ("event_budget_item"."amount" > 0)
);
--> statement-breakpoint
ALTER TABLE "event_budget_item" ADD CONSTRAINT "event_budget_item_event_id_event_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."event"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_budget_item" ADD CONSTRAINT "event_budget_item_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "event_budget_item_event_idx" ON "event_budget_item" USING btree ("event_id");