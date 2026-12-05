CREATE TABLE "big_costs" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"kind" text DEFAULT 'custom' NOT NULL,
	"name" text NOT NULL,
	"amount_minor" bigint NOT NULL,
	"currency" text NOT NULL,
	"due_date" date NOT NULL,
	"yearly" boolean DEFAULT true NOT NULL,
	"saved_minor" bigint DEFAULT 0 NOT NULL,
	"archived" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "challenge_marks" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"challenge_id" integer NOT NULL,
	"n" integer NOT NULL,
	"amount_minor" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "checkups" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"answers" jsonb NOT NULL,
	"score" integer NOT NULL,
	"course_key" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "circle_messages" (
	"id" serial PRIMARY KEY NOT NULL,
	"circle_id" integer NOT NULL,
	"member_id" integer NOT NULL,
	"text" text NOT NULL,
	"reply_to" integer,
	"source" text DEFAULT 'app' NOT NULL,
	"edited_at" timestamp with time zone,
	"deleted_at" timestamp with time zone,
	"deleted_by" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "deposit_credits" (
	"id" serial PRIMARY KEY NOT NULL,
	"deposit_id" integer NOT NULL,
	"user_id" integer NOT NULL,
	"on_date" date NOT NULL,
	"kind" text DEFAULT 'interest' NOT NULL,
	"amount_minor" bigint NOT NULL,
	"operation_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "deposits" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"bank" text NOT NULL,
	"currency" text DEFAULT 'UZS' NOT NULL,
	"amount_minor" bigint NOT NULL,
	"rate_bp" integer NOT NULL,
	"term_months" integer NOT NULL,
	"start_date" date NOT NULL,
	"capitalization" text DEFAULT 'monthly' NOT NULL,
	"account_id" integer,
	"record_income" boolean DEFAULT false NOT NULL,
	"closed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "envelope_moves" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"envelope_id" integer NOT NULL,
	"amount_minor" bigint NOT NULL,
	"kind" text DEFAULT 'assign' NOT NULL,
	"month" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "envelopes" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"mode" text DEFAULT 'envelopes' NOT NULL,
	"name" text NOT NULL,
	"key" text,
	"icon" text DEFAULT 'wallet' NOT NULL,
	"color" text DEFAULT '#5AA9F0' NOT NULL,
	"category_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"pct" integer,
	"target_minor" bigint,
	"rollover" boolean DEFAULT true NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"archived" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "feedback" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"kind" text NOT NULL,
	"text" text NOT NULL,
	"source" text DEFAULT 'app' NOT NULL,
	"screen" text,
	"app_version" text,
	"platform" text,
	"tg_version" text,
	"lang" text,
	"has_image" boolean DEFAULT false NOT NULL,
	"status" text DEFAULT 'new' NOT NULL,
	"reply" text,
	"replied_at" timestamp with time zone,
	"archive_msg" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "gold_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"kind" text DEFAULT 'bar' NOT NULL,
	"name" text,
	"grams" text NOT NULL,
	"fineness" integer DEFAULT 999 NOT NULL,
	"paid_minor" bigint,
	"bought_on" date,
	"sold_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "learn_rewards" (
	"id" serial PRIMARY KEY NOT NULL,
	"circle_id" integer NOT NULL,
	"child_member" integer NOT NULL,
	"child_user_id" integer NOT NULL,
	"lesson_key" text NOT NULL,
	"amount_minor" bigint NOT NULL,
	"created_by" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"done_at" timestamp with time zone,
	"cancelled_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "lesson_progress" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"lesson_key" text NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"done_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "loan_payments" (
	"id" serial PRIMARY KEY NOT NULL,
	"loan_id" integer NOT NULL,
	"user_id" integer NOT NULL,
	"paid_on" date NOT NULL,
	"amount_minor" bigint NOT NULL,
	"principal_minor" bigint,
	"interest_minor" bigint,
	"fees_minor" bigint,
	"penalty_minor" bigint,
	"early" boolean DEFAULT false NOT NULL,
	"operation_id" integer,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "loans" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"kind" text DEFAULT 'bank' NOT NULL,
	"lender" text NOT NULL,
	"name" text,
	"currency" text DEFAULT 'UZS' NOT NULL,
	"cash_price_minor" bigint,
	"received_minor" bigint NOT NULL,
	"down_minor" bigint DEFAULT 0 NOT NULL,
	"advertised_bp" integer,
	"advertised_basis" text DEFAULT 'year' NOT NULL,
	"term_months" integer NOT NULL,
	"payment_type" text DEFAULT 'equal' NOT NULL,
	"first_due" date NOT NULL,
	"upfront_fees_minor" bigint DEFAULT 0 NOT NULL,
	"monthly_fees_minor" bigint DEFAULT 0 NOT NULL,
	"insurance_yearly_minor" bigint DEFAULT 0 NOT NULL,
	"contract_monthly_minor" bigint,
	"contract_total_minor" bigint,
	"schedule" jsonb,
	"account_id" integer,
	"closed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "meter_readings" (
	"id" serial PRIMARY KEY NOT NULL,
	"meter_id" integer NOT NULL,
	"user_id" integer NOT NULL,
	"month" text NOT NULL,
	"reading" text NOT NULL,
	"bill_minor" bigint,
	"currency" text DEFAULT 'UZS' NOT NULL,
	"operation_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "meters" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"kind" text DEFAULT 'electricity' NOT NULL,
	"name" text NOT NULL,
	"unit" text DEFAULT 'kWh' NOT NULL,
	"remind_day" integer,
	"archived" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "month_notes" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"month" text NOT NULL,
	"have_minor" bigint,
	"save_minor" bigint,
	"reflection" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "networth_snapshots" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"month" text NOT NULL,
	"assets_minor" bigint NOT NULL,
	"debts_minor" bigint NOT NULL,
	"parts" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "personal_challenges" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"kind" text NOT NULL,
	"start_date" date NOT NULL,
	"cfg" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"ended_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "subscription_marks" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"key" text NOT NULL,
	"status" text NOT NULL,
	"remind_on" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "valuables" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"kind" text DEFAULT 'other' NOT NULL,
	"name" text NOT NULL,
	"value_minor" bigint NOT NULL,
	"currency" text DEFAULT 'UZS' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"sold_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "wishes" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"name" text NOT NULL,
	"price_minor" bigint NOT NULL,
	"currency" text NOT NULL,
	"wait_days" integer DEFAULT 30 NOT NULL,
	"decide_on" date NOT NULL,
	"status" text DEFAULT 'waiting' NOT NULL,
	"decided_at" timestamp with time zone,
	"operation_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "allowances" ADD COLUMN "split" jsonb;--> statement-breakpoint
ALTER TABLE "categories" ADD COLUMN "need_group" text;--> statement-breakpoint
ALTER TABLE "categories" ADD COLUMN "kakeibo_group" text;--> statement-breakpoint
ALTER TABLE "circle_members" ADD COLUMN "chat_read_id" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "circle_members" ADD COLUMN "chat_muted" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "circle_members" ADD COLUMN "chat_notified_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "debts" ADD COLUMN "interest_bp" integer;--> statement-breakpoint
ALTER TABLE "debts" ADD COLUMN "min_payment_minor" bigint;--> statement-breakpoint
ALTER TABLE "operations" ADD COLUMN "unexpected" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "pocket_entries" ADD COLUMN "jar" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "early_tester" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "early_features" jsonb;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "budget_method" text DEFAULT 'safe' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "budget_cfg" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "home_widgets" jsonb;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "learn" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "pay_cfg" jsonb;--> statement-breakpoint
CREATE INDEX "big_costs_user_idx" ON "big_costs" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "challenge_marks_uq" ON "challenge_marks" USING btree ("challenge_id","n");--> statement-breakpoint
CREATE INDEX "checkups_user_idx" ON "checkups" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "circle_messages_circle_idx" ON "circle_messages" USING btree ("circle_id","id");--> statement-breakpoint
CREATE INDEX "deposit_credits_dep_idx" ON "deposit_credits" USING btree ("deposit_id");--> statement-breakpoint
CREATE INDEX "deposits_user_idx" ON "deposits" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "envelope_moves_user_idx" ON "envelope_moves" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "envelope_moves_env_idx" ON "envelope_moves" USING btree ("envelope_id");--> statement-breakpoint
CREATE INDEX "envelopes_user_idx" ON "envelopes" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "feedback_user_idx" ON "feedback" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "feedback_status_idx" ON "feedback" USING btree ("status");--> statement-breakpoint
CREATE INDEX "gold_items_user_idx" ON "gold_items" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "learn_rewards_child_idx" ON "learn_rewards" USING btree ("child_user_id");--> statement-breakpoint
CREATE INDEX "learn_rewards_circle_idx" ON "learn_rewards" USING btree ("circle_id");--> statement-breakpoint
CREATE UNIQUE INDEX "lesson_progress_uq" ON "lesson_progress" USING btree ("user_id","lesson_key");--> statement-breakpoint
CREATE INDEX "loan_payments_loan_idx" ON "loan_payments" USING btree ("loan_id");--> statement-breakpoint
CREATE INDEX "loans_user_idx" ON "loans" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "meter_readings_uq" ON "meter_readings" USING btree ("meter_id","month");--> statement-breakpoint
CREATE INDEX "meters_user_idx" ON "meters" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "month_notes_user_month_uq" ON "month_notes" USING btree ("user_id","month");--> statement-breakpoint
CREATE UNIQUE INDEX "networth_snapshots_uq" ON "networth_snapshots" USING btree ("user_id","month");--> statement-breakpoint
CREATE INDEX "personal_challenges_user_idx" ON "personal_challenges" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "subscription_marks_uq" ON "subscription_marks" USING btree ("user_id","key");--> statement-breakpoint
CREATE INDEX "valuables_user_idx" ON "valuables" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "wishes_user_idx" ON "wishes" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "wishes_decide_idx" ON "wishes" USING btree ("decide_on");