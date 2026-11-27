import { boolean, index, integer, jsonb, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

type Attachment = { key: string; type: string; name: string };

export const settings = pgTable('settings', {
  id: text().primaryKey(),
  merchant: text().notNull(),
  qris: jsonb().$type<Attachment>().notNull(),
});

export const storefront = pgTable('storefront', {
  id: text().primaryKey(),
  copy: jsonb().$type<Record<string, string>>().notNull(),
  image: jsonb().$type<Attachment>(),
});

export const categories = pgTable('categories', {
  id: text().primaryKey(),
  name: text().notNull().unique(),
  icon: text().notNull().default('gamepad'),
  position: integer().notNull().default(0),
});

export const products = pgTable('products', {
  id: text().primaryKey(),
  categoryId: text('category_id').references(() => categories.id, { onDelete: 'set null' }),
  name: text().notNull(),
  description: text().notNull().default(''),
  price: integer().notNull(),
  stock: integer().notNull(),
  image: text(),
  asset: jsonb().$type<Attachment>(),
  active: boolean().notNull().default(true),
  demo: boolean().notNull().default(false),
  featured: boolean().notNull().default(false),
  archived: boolean().notNull().default(false),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  devices: text().array().notNull().default([]),
  devicePrices: jsonb('device_prices').$type<Record<string, number>>().notNull().default({}),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => [index('products_category_idx').on(table.categoryId)]);

export const orders = pgTable('orders', {
  id: text().primaryKey(),
  productId: text('product_id').notNull().references(() => products.id),
  productName: text('product_name').notNull(),
  buyer: text().notNull(),
  destination: text().notNull(),
  email: text(),
  userId: text('user_id'),
  guestHash: text('guest_hash'),
  quantity: integer().notNull(),
  devices: jsonb().$type<{ name: string; quantity: number; unitPrice?: number }[]>().notNull().default([]),
  unitPrice: integer('unit_price'),
  total: integer().notNull(),
  merchant: text().notNull(),
  proof: jsonb().$type<Attachment>().notNull(),
  status: text().notNull().default('pending'),
  note: text(),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => [index('orders_user_idx').on(table.userId), index('orders_guest_idx').on(table.guestHash), index('orders_created_idx').on(table.createdAt)]);

export const threads = pgTable('threads', {
  id: text().primaryKey(),
  name: text().notNull(),
  email: text().notNull(),
  status: text().notNull().default('bot'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => [index('threads_updated_idx').on(table.updatedAt)]);

export const messages = pgTable('messages', {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  threadId: text('thread_id').notNull().references(() => threads.id),
  author: text().notNull(),
  body: text().notNull().default(''),
  attachment: jsonb().$type<Attachment>(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => [index('messages_thread_idx').on(table.threadId, table.id)]);
