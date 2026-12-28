import { boolean, integer, pgTable, text } from 'drizzle-orm/pg-core';

export const shopProducts = pgTable('shop_products', {
  slug: text('slug').primaryKey(),
  basePriceMinor: integer('base_price_minor').notNull(),
  priceMinor: integer('price_minor').notNull(),
  inStock: boolean('in_stock').notNull().default(true),
});
