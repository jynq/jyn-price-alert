CREATE TABLE "price_alert"."alert_notifications" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "price_alert"."alert_notifications_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"product_id" uuid NOT NULL,
	"rule_type" text NOT NULL,
	"channel" text NOT NULL,
	"locale" text NOT NULL,
	"price_minor" integer,
	"currency" text,
	"price_type" text,
	"previous_price_minor" integer,
	"status" text DEFAULT 'pending' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"next_attempt_at" timestamp with time zone DEFAULT now() NOT NULL,
	"sent_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "price_alert"."alert_rules" (
	"product_id" uuid PRIMARY KEY NOT NULL,
	"type" text NOT NULL,
	"threshold_minor" integer,
	"drop_percent" integer,
	"reference_price_minor" integer,
	"currency" text,
	"channel" text NOT NULL,
	"locale" text NOT NULL,
	"is_armed" boolean NOT NULL
);
--> statement-breakpoint
ALTER TABLE "price_alert"."alert_notifications" ADD CONSTRAINT "alert_notifications_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "price_alert"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "price_alert"."alert_rules" ADD CONSTRAINT "alert_rules_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "price_alert"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "alert_notifications_product_index" ON "price_alert"."alert_notifications" USING btree ("product_id","created_at");--> statement-breakpoint
CREATE INDEX "alert_notifications_due_index" ON "price_alert"."alert_notifications" USING btree ("status","next_attempt_at");