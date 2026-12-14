CREATE TYPE "public"."event_type" AS ENUM('food', 'cultural', 'sports', 'tour', 'seminar', 'other');--> statement-breakpoint
CREATE TABLE "event_convener" (
	"id" serial PRIMARY KEY NOT NULL,
	"event_id" integer NOT NULL,
	"user_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "event_match" (
	"id" serial PRIMARY KEY NOT NULL,
	"event_id" integer NOT NULL,
	"round" text,
	"home_team_id" integer NOT NULL,
	"away_team_id" integer NOT NULL,
	"starts_at" timestamp with time zone,
	"place" text,
	"home_score" integer,
	"away_score" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "event_match_two_teams" CHECK ("event_match"."home_team_id" <> "event_match"."away_team_id"),
	CONSTRAINT "event_match_scores" CHECK (("event_match"."home_score" is null) = ("event_match"."away_score" is null) and coalesce("event_match"."home_score", 0) >= 0 and coalesce("event_match"."away_score", 0) >= 0)
);
--> statement-breakpoint
CREATE TABLE "event_sport_player" (
	"id" serial PRIMARY KEY NOT NULL,
	"event_id" integer NOT NULL,
	"team_id" integer NOT NULL,
	"user_id" integer,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "event_sport_team" (
	"id" serial PRIMARY KEY NOT NULL,
	"event_id" integer NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "event" ADD COLUMN "type" "event_type" DEFAULT 'other' NOT NULL;--> statement-breakpoint
ALTER TABLE "event_convener" ADD CONSTRAINT "event_convener_event_id_event_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."event"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_convener" ADD CONSTRAINT "event_convener_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_match" ADD CONSTRAINT "event_match_event_id_event_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."event"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_match" ADD CONSTRAINT "event_match_home_team_id_event_sport_team_id_fk" FOREIGN KEY ("home_team_id") REFERENCES "public"."event_sport_team"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_match" ADD CONSTRAINT "event_match_away_team_id_event_sport_team_id_fk" FOREIGN KEY ("away_team_id") REFERENCES "public"."event_sport_team"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_sport_player" ADD CONSTRAINT "event_sport_player_event_id_event_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."event"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_sport_player" ADD CONSTRAINT "event_sport_player_team_id_event_sport_team_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."event_sport_team"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_sport_player" ADD CONSTRAINT "event_sport_player_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_sport_team" ADD CONSTRAINT "event_sport_team_event_id_event_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."event"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "event_convener_event_user_idx" ON "event_convener" USING btree ("event_id","user_id");--> statement-breakpoint
CREATE INDEX "event_match_event_idx" ON "event_match" USING btree ("event_id");--> statement-breakpoint
CREATE INDEX "event_sport_player_team_idx" ON "event_sport_player" USING btree ("team_id");--> statement-breakpoint
CREATE UNIQUE INDEX "event_sport_player_event_user_idx" ON "event_sport_player" USING btree ("event_id","user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "event_sport_team_event_name_idx" ON "event_sport_team" USING btree ("event_id",lower("name"));