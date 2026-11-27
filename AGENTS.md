# ZEXX STORE

This is an Indonesian storefront with a React/Vite client and a Hono API hosted by Netlify Server. Keep UI copy in Indonesian and format currency in IDR and timestamps in `Asia/Jakarta` with seconds.

- `src/main.jsx` owns navigation, the Google OAuth callback, and the buyer chat. `src/store.jsx` owns the storefront, checkout, and purchase history. `src/admin.jsx` owns merchant operations. Shared components and styles are in `src/shared.jsx` and `src/styles.css`.
- `netlify/server/index.ts` handles `/api/*`. Verify each protected action on the server; client account flags are for presentation only. `/admin` and `/riwayat` are static app entry points, but `/api/*` must never be captured by an SPA rewrite.
- `db/schema.ts` defines relational data; `db/index.ts` connects Drizzle to Netlify Database. Generate a migration whenever the schema changes. Keep screenshots and chat attachments in Blobs and store only descriptors in the database. Serve proof and chat attachments only after the corresponding authorization check.
- Only the confirmed Google sign-in for the proprietor can manage the store. Guest history uses a hashed, browser-bound cookie identifier. Never use a transaction number alone as proof of purchase ownership.
- A submitted screenshot does not prove that funds cleared. Checkout reserves stock with a database transaction after the proof is submitted; a rejection restores the stock in the same transaction. Do not enable real purchases with any bundled demo or placeholder QR image.
