CREATE SCHEMA IF NOT EXISTS "price_alert";
--> statement-breakpoint
CREATE TABLE "price_alert"."check_runs" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "price_alert"."check_runs_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"product_id" uuid NOT NULL,
	"status" text NOT NULL,
	"duration_milliseconds" integer NOT NULL,
	"checked_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "price_alert"."domain_slots" (
	"domain" text PRIMARY KEY NOT NULL,
	"next_allowed_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "price_alert"."price_history" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "price_alert"."price_history_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"product_id" uuid NOT NULL,
	"price_minor" integer,
	"currency" text,
	"price_type" text,
	"availability" text NOT NULL,
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "price_alert"."products" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"url" text NOT NULL,
	"name" text,
	"check_interval_minutes" integer DEFAULT 360 NOT NULL,
	"next_check_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_checked_at" timestamp with time zone,
	"last_status" text,
	"price_minor" integer,
	"currency" text,
	"price_type" text,
	"availability" text DEFAULT 'unknown' NOT NULL,
	"unconfirmed_price_minor" integer,
	CONSTRAINT "products_url_unique" UNIQUE("url")
);
--> statement-breakpoint
CREATE TABLE "price_alert"."shop_products" (
	"slug" text PRIMARY KEY NOT NULL,
	"base_price_minor" integer NOT NULL,
	"price_minor" integer NOT NULL,
	"in_stock" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
ALTER TABLE "price_alert"."check_runs" ADD CONSTRAINT "check_runs_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "price_alert"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "price_alert"."price_history" ADD CONSTRAINT "price_history_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "price_alert"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "check_runs_product_index" ON "price_alert"."check_runs" USING btree ("product_id","checked_at");--> statement-breakpoint
CREATE INDEX "price_history_product_index" ON "price_alert"."price_history" USING btree ("product_id","recorded_at");--> statement-breakpoint
CREATE INDEX "products_next_check_at_index" ON "price_alert"."products" USING btree ("next_check_at");