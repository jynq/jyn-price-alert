CREATE TABLE "shop_products" (
	"slug" text PRIMARY KEY NOT NULL,
	"base_price_minor" integer NOT NULL,
	"price_minor" integer NOT NULL,
	"in_stock" boolean DEFAULT true NOT NULL
);
