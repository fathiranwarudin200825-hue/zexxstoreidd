ALTER TABLE "products" ADD COLUMN "device_prices" jsonb DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "unit_price" DROP NOT NULL;