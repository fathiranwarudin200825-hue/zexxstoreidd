CREATE TABLE "categories" (
	"id" text PRIMARY KEY,
	"name" text NOT NULL UNIQUE,
	"icon" text DEFAULT 'gamepad' NOT NULL,
	"position" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "messages" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "messages_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"thread_id" text NOT NULL,
	"author" text NOT NULL,
	"body" text DEFAULT '' NOT NULL,
	"attachment" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"id" text PRIMARY KEY,
	"product_id" text NOT NULL,
	"product_name" text NOT NULL,
	"buyer" text NOT NULL,
	"destination" text NOT NULL,
	"email" text,
	"user_id" text,
	"guest_hash" text,
	"quantity" integer NOT NULL,
	"unit_price" integer NOT NULL,
	"total" integer NOT NULL,
	"merchant" text NOT NULL,
	"proof" jsonb NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"note" text,
	"reviewed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" text PRIMARY KEY,
	"category_id" text NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"price" integer NOT NULL,
	"stock" integer NOT NULL,
	"image" text,
	"asset" jsonb,
	"active" boolean DEFAULT true NOT NULL,
	"demo" boolean DEFAULT false NOT NULL,
	"featured" boolean DEFAULT false NOT NULL,
	"archived" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"id" text PRIMARY KEY,
	"merchant" text NOT NULL,
	"qris" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "threads" (
	"id" text PRIMARY KEY,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"status" text DEFAULT 'bot' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "messages_thread_idx" ON "messages" ("thread_id","id");--> statement-breakpoint
CREATE INDEX "orders_user_idx" ON "orders" ("user_id");--> statement-breakpoint
CREATE INDEX "orders_guest_idx" ON "orders" ("guest_hash");--> statement-breakpoint
CREATE INDEX "orders_created_idx" ON "orders" ("created_at");--> statement-breakpoint
CREATE INDEX "products_category_idx" ON "products" ("category_id");--> statement-breakpoint
CREATE INDEX "threads_updated_idx" ON "threads" ("updated_at");--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_thread_id_threads_id_fkey" FOREIGN KEY ("thread_id") REFERENCES "threads"("id");--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_product_id_products_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id");--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_category_id_categories_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id");
--> statement-breakpoint
INSERT INTO categories (id, name, icon, position) VALUES
  ('game', 'Top Up Game', 'gamepad', 1),
  ('voucher', 'Voucher Digital', 'ticket', 2),
  ('premium', 'Aplikasi Premium', 'headphones', 3),
  ('pulsa', 'Pulsa & Data', 'smartphone', 4);
--> statement-breakpoint
INSERT INTO products (id, category_id, name, description, price, stock, image, demo, featured) VALUES
  ('mobile-legends', 'game', 'Mobile Legends', 'Top up Diamonds Mobile Legends. Siapkan User ID dan Zone ID.', 20000, 36, '/img/catalog-0.webp', true, true),
  ('free-fire', 'game', 'Free Fire', 'Top up Diamonds Free Fire. Masukkan Player ID yang benar.', 10000, 52, '/img/catalog-1.webp', true, true),
  ('valorant', 'voucher', 'Valorant', 'Voucher Valorant Points untuk akun Riot kamu.', 15000, 24, '/img/catalog-2.webp', true, true),
  ('spotify', 'premium', 'Spotify Premium', 'Dengarkan musik favorit tanpa iklan dengan paket Premium.', 25000, 18, '/img/catalog-3.webp', true, true);
