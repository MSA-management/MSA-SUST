CREATE TABLE "event_team_application" (
	"id" serial PRIMARY KEY NOT NULL,
	"event_id" integer NOT NULL,
	"user_id" integer NOT NULL,
	"team_name" text NOT NULL,
	"note" text,
	"status" "approval_status" DEFAULT 'pending' NOT NULL,
	"reason" text,
	"team_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "event_sport_team" ADD COLUMN "captain_id" integer;--> statement-breakpoint
ALTER TABLE "event" ADD COLUMN "registration_closed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "event_team_application" ADD CONSTRAINT "event_team_application_event_id_event_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."event"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_team_application" ADD CONSTRAINT "event_team_application_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_team_application" ADD CONSTRAINT "event_team_application_team_id_event_sport_team_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."event_sport_team"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "event_team_application_event_user_idx" ON "event_team_application" USING btree ("event_id","user_id");--> statement-breakpoint
ALTER TABLE "event_sport_team" ADD CONSTRAINT "event_sport_team_captain_id_user_id_fk" FOREIGN KEY ("captain_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;