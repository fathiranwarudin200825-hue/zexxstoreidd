import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { getStore } from '@netlify/blobs';
import { and, asc, desc, eq, gte, ilike, isNull, or, sql } from 'drizzle-orm';
import { Hono, type MiddlewareHandler } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { getCookie, setCookie } from 'hono/cookie';
import { HTTPException } from 'hono/http-exception';
import { db } from '../../db/index';
import { categories, messages, orders, products, settings, storefront, threads } from '../../db/schema';
import { deviceUnitPrice, maxDeviceName, maxDeviceOptions, maxOrderQuantity, maxUnitPrice, storefrontDefaults, storefrontSections } from '../../src/storefront';

type User = { id: string; email: string; name: string; admin: boolean };
type Attachment = { key: string; type: string; name: string };
type PlatformContext = { site?: { url?: string }; deploy?: { context?: string } };
type AppEnvironment = { Bindings: PlatformContext; Variables: { user: User | null } };
const app = new Hono<AppEnvironment>().basePath('/api');
const adminEmail = 'fathiranwarudin7@gmail.com';
const store = getStore({ name: 'zexx-media', consistency: 'strong' });
const maxUpload = 5 * 1024 * 1024;
const icons = ['gamepad', 'headphones', 'ticket', 'smartphone'];
const greeting = 'Hai! Aku Zexx Bot ⚡ Aku bisa bantu soal pembayaran QRIS, status transaksi, atau stok produk. Pilih “Hubungi Admin” untuk bicara dengan tim kami.';

function fail(status: 400 | 401 | 403 | 404 | 409 | 429 | 503, message: string): never {
  throw new HTTPException(status, { message });
}

function text(value: unknown, max: number, label = '', min = 0) {
  const result = typeof value === 'string' ? value.trim() : '';
  if (result.length < min || result.length > max) fail(400, `${label} harus berisi ${min}–${max} karakter.`);
  return result;
}

function integer(value: unknown, min: number, max: number, label: string) {
  const number = typeof value === 'number' || (typeof value === 'string' && /^\d+$/.test(value)) ? Number(value) : NaN;
  if (!Number.isSafeInteger(number) || number < min || number > max) fail(400, `${label} tidak valid.`);
  return number;
}

function deviceOptions(form: FormData) {
  const fields = form.getAll('device');
  if (fields.length > maxDeviceOptions) fail(400, `Maksimal ${maxDeviceOptions} pilihan perangkat.`);
  const devices = fields.map((field) => text(field, maxDeviceName, 'Nama perangkat', 1));
  if (new Set(devices.map((name) => name.toLowerCase())).size !== devices.length) fail(400, 'Nama pilihan perangkat tidak boleh sama.');
  return devices;
}

function devicePrices(form: FormData, names: string[]) {
  const fields = form.getAll('devicePrice');
  if (names.length !== fields.length) fail(400, 'Pilihan perangkat dan harga tidak sesuai.');
  return Object.fromEntries(names.flatMap((name, index) => {
    const field = fields[index];
    if (typeof field !== 'string') fail(400, `Harga untuk ${name} tidak valid.`);
    const value = field.trim();
    if (!value) return [];
    const rupiah = /^\d{1,3}(?:\.\d{3})+$/.test(value) ? value.replaceAll('.', '') : value;
    return [[name, integer(rupiah, 1, maxUnitPrice, `Harga untuk ${name}`)] as const];
  }));
}

function orderDevices(form: FormData, quantity: number) {
  const names = deviceOptions(form);
  const quantities = form.getAll('deviceQuantity');
  if (names.length !== quantities.length) fail(400, 'Pilihan dan jumlah perangkat tidak sesuai.');
  const devices = names.map((name, index) => ({ name, quantity: integer(quantities[index], 1, maxOrderQuantity, 'Jumlah perangkat') }));
  if (devices.length && devices.reduce((sum, device) => sum + device.quantity, 0) !== quantity) fail(400, 'Total perangkat tidak sesuai dengan jumlah pembelian.');
  return devices;
}

function guestHash(value?: string) {
  return value && /^[a-f0-9]{64}$/.test(value) ? createHash('sha256').update(value).digest('hex') : null;
}

async function readAttachment(value: unknown, allowPdf = false) {
  if (!(value instanceof File) || !value.size) return null;
  if (value.size > maxUpload) fail(400, 'Ukuran file maksimal 5 MB.');
  const data = await value.arrayBuffer();
  const header = Buffer.from(data, 0, Math.min(data.byteLength, 12));
  const type = header.length >= 8 && header.subarray(0, 8).equals(Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10)) ? 'image/png'
    : header[0] === 255 && header[1] === 216 && header[2] === 255 ? 'image/jpeg'
      : header.subarray(0, 4).toString() === 'RIFF' && header.subarray(8, 12).toString() === 'WEBP' ? 'image/webp'
        : allowPdf && header.subarray(0, 5).toString() === '%PDF-' ? 'application/pdf' : null;
  if (!type) fail(400, allowPdf ? 'Pilih gambar JPG, PNG, WebP, atau file PDF.' : 'Pilih gambar JPG, PNG, atau WebP.');
  const name = value.name.replace(/[\p{C}]/gu, '').slice(0, 100) || 'Lampiran';
  return { data, type, name };
}

async function saveFile(file: NonNullable<Awaited<ReturnType<typeof readAttachment>>>): Promise<Attachment> {
  const key = randomUUID();
  await store.set(key, file.data);
  return { key, type: file.type, name: file.name };
}

async function sendFile(file: Attachment | null | undefined, publicFile = false) {
  if (!file) fail(404, 'File tidak ditemukan.');
  const data = await store.get(file.key, { type: 'arrayBuffer' });
  if (!data) fail(404, 'File tidak ditemukan.');
  const download = file.type === 'application/pdf';
  return new Response(data, { headers: {
    'Content-Type': file.type,
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; sandbox",
    'Cache-Control': publicFile ? 'public, max-age=120' : 'private, no-store',
    ...(download ? { 'Content-Disposition': "attachment; filename=lampiran.pdf" } : {}),
  } });
}

function requireUser(user: User | null | undefined) {
  if (!user) fail(401, 'Masuk dengan Google untuk melanjutkan.');
  return user;
}

async function googleUser(token: string | undefined, siteUrl: string | undefined): Promise<User | null> {
  if (!token || !siteUrl || token.length > 4096 || !/^[\w.-]+$/.test(token)) return null;
  const url = new URL('/.netlify/identity/user', siteUrl);
  url.protocol = 'https:';
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` }, redirect: 'error', signal: AbortSignal.timeout(4500),
  }).catch(() => null);
  if (!response || response.status >= 500) fail(503, 'Layanan login sedang tidak tersedia. Coba lagi sebentar.');
  if (!response.ok) return null;
  const account = await response.json();
  if (account.app_metadata?.provider !== 'google' || !account.confirmed_at || typeof account.email !== 'string' || typeof account.id !== 'string') return null;
  const email = account.email.trim().toLowerCase();
  const name = typeof account.user_metadata?.full_name === 'string' ? account.user_metadata.full_name.trim().slice(0, 100) : '';
  return { id: account.id, email, name: name || email.split('@')[0], admin: email === adminEmail };
}

app.use('*', async (context, next) => {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(context.req.method)) {
    const origin = context.req.header('origin');
    if (context.req.header('sec-fetch-site') === 'cross-site' || (origin && origin !== new URL(context.req.url).origin)) fail(403, 'Permintaan lintas situs ditolak.');
  }
  await next();
  if (!context.res.headers.has('Cache-Control')) context.header('Cache-Control', 'private, no-store');
  context.header('X-Content-Type-Options', 'nosniff');
});
app.use('*', bodyLimit({ maxSize: maxUpload + 32768, onError: (context) => context.json({ error: 'Ukuran file maksimal 5 MB.' }, 413) }));

const authenticate: MiddlewareHandler<AppEnvironment> = async (context, next) => {
  const siteUrl = context.env?.site?.url || process.env.URL || 'https://zexx-store-payment-9bb374.netlify.app';
  context.set('user', await googleUser(getCookie(context, 'nf_jwt'), siteUrl));
  await next();
};

function productView(product: typeof products.$inferSelect) {
  const { asset, deletedAt: _deleted, ...fields } = product;
  return { ...fields, image: asset ? `/api/product-image/${product.id}/${asset.key}` : product.image };
}

function storefrontView(rows: (typeof storefront.$inferSelect)[]) {
  return Object.fromEntries(Object.entries(storefrontDefaults).map(([id, defaults]) => {
    const row = rows.find((entry) => entry.id === id);
    return [id, { ...defaults, ...row?.copy, image: row?.image ? `/api/storefront-image/${id}/${row.image.key}` : defaults.image }];
  }));
}

function orderView(order: typeof orders.$inferSelect, admin = false) {
  const { guestHash: _guest, userId: _user, proof, email, ...fields } = order;
  return { ...fields, ...(admin ? { email, proofUrl: `/api/admin/orders/${order.id}/proof`, proofName: proof.name } : {}) };
}

function messageView(message: typeof messages.$inferSelect) {
  const { attachment, ...fields } = message;
  return { ...fields, attachment: attachment ? { name: attachment.name, type: attachment.type, url: `/api/chat/attachment/${message.id}` } : null };
}

app.get('/catalog', async (context) => {
  const [groups, items, [payment], content] = await Promise.all([
    db.select().from(categories).orderBy(asc(categories.position), asc(categories.name)),
    db.select().from(products).where(and(eq(products.active, true), eq(products.archived, false), isNull(products.deletedAt))).orderBy(desc(products.featured), asc(products.createdAt), asc(products.name)),
    db.select().from(settings).where(eq(settings.id, 'payment')),
    db.select().from(storefront),
  ]);
  return context.json({ categories: groups, products: items.map(productView), storefront: storefrontView(content), payment: payment ? { merchant: payment.merchant, ref: payment.qris.key, url: `/api/qris/${payment.qris.key}` } : null });
});

app.get('/product-image/:id/:key', async (context) => {
  const [product] = await db.select().from(products).where(and(eq(products.id, context.req.param('id')), isNull(products.deletedAt)));
  return sendFile(product?.asset?.key === context.req.param('key') ? product.asset : null, true);
});

app.get('/storefront-image/:id/:key', async (context) => {
  const [section] = await db.select().from(storefront).where(eq(storefront.id, context.req.param('id')));
  return sendFile(section?.image?.key === context.req.param('key') ? section.image : null, true);
});

app.get('/qris/:key', async (context) => {
  const [payment] = await db.select().from(settings).where(eq(settings.id, 'payment'));
  return sendFile(payment?.qris.key === context.req.param('key') ? payment.qris : null);
});

app.get('/session', authenticate, (context) => context.json({ user: context.get('user') }));

app.get('/orders', authenticate, async (context) => {
  const user = context.get('user');
  const guest = guestHash(getCookie(context, '__Host-zexx_guest'));
  if (!user && !guest) return context.json({ orders: [], more: false });
  const page = integer(context.req.query('page') || '0', 0, 10000, 'Halaman');
  const rows = await db.select().from(orders).where(or(user ? eq(orders.userId, user.id) : undefined, guest ? eq(orders.guestHash, guest) : undefined))
    .orderBy(desc(orders.createdAt), desc(orders.id)).limit(31).offset(page * 30);
  return context.json({ orders: rows.slice(0, 30).map((order) => orderView(order)), more: rows.length > 30 });
});

app.post('/orders/guest-session', (context) => {
  if (!guestHash(getCookie(context, '__Host-zexx_guest'))) setCookie(context, '__Host-zexx_guest', randomBytes(32).toString('hex'), { path: '/', sameSite: 'Lax', secure: true, httpOnly: true, maxAge: 60 * 60 * 24 * 365 });
  return context.json({ ok: true });
});

app.post('/orders', authenticate, async (context) => {
  const form = await context.req.formData();
  const productId = text(form.get('productId'), 80, 'Produk', 1);
  const buyer = text(form.get('buyer'), 100, 'Nama pembeli', 2);
  const destination = text(form.get('destination'), 180, 'ID akun / tujuan', 3);
  const quantity = integer(form.get('quantity'), 1, maxOrderQuantity, 'Jumlah');
  const devices = orderDevices(form, quantity);
  const total = integer(form.get('total'), 1, maxUnitPrice * maxOrderQuantity, 'Total');
  const paymentRef = text(form.get('paymentRef'), 80, 'Referensi pembayaran', 1);
  const requestId = text(form.get('requestId'), 36, 'ID permintaan', 36);
  if (!/^[a-f0-9-]{36}$/.test(requestId)) fail(400, 'ID permintaan tidak valid.');
  const orderId = `ZEXX-${requestId.toUpperCase().replaceAll('-', '')}`;
  const user = context.get('user');
  const guest = user ? null : guestHash(getCookie(context, '__Host-zexx_guest'));
  if (!user && !guest) fail(409, 'Sesi checkout tidak tersedia. Aktifkan cookie dan kembali ke detail produk; jangan bayar ulang jika sudah membayar.');
  const ownOrder = (order: typeof orders.$inferSelect) => user ? order.userId === user.id : order.guestHash === guest;
  const [existing] = await db.select().from(orders).where(eq(orders.id, orderId));
  if (existing) {
    if (!ownOrder(existing)) fail(409, 'Permintaan sudah digunakan.');
    return context.json({ order: orderView(existing) });
  }
  const file = await readAttachment(form.get('proof'));
  if (!file) fail(400, 'Unggah screenshot bukti pembayaran terlebih dahulu.');
  const proof = await saveFile(file);
  let usedProof = false;
  try {
    const order = await db.transaction(async (transaction) => {
      await transaction.execute(sql`select pg_advisory_xact_lock(hashtext(${orderId}))`);
      const [current] = await transaction.select().from(orders).where(eq(orders.id, orderId));
      if (current) {
        if (!ownOrder(current)) fail(409, 'Permintaan sudah digunakan.');
        return current;
      }
      const [payment] = await transaction.select().from(settings).where(eq(settings.id, 'payment')).for('share');
      if (!payment || payment.qris.key !== paymentRef) fail(409, 'QRIS berubah atau belum aktif. Jangan bayar ulang; hubungi CS jika sudah membayar.');
      const [product] = await transaction.select().from(products).where(eq(products.id, productId)).for('update');
      if (!product || !product.active || product.archived || product.deletedAt || product.demo || product.stock < quantity) fail(409, 'Produk atau stok tidak tersedia. Hubungi CS jika sudah membayar.');
      if (Boolean(product.devices.length) !== Boolean(devices.length) || devices.some(({ name }) => !product.devices.includes(name))) fail(409, 'Pilihan perangkat tidak tersedia atau telah berubah. Hubungi CS jika sudah membayar.');
      const pricedDevices = devices.map((device) => ({ ...device, unitPrice: deviceUnitPrice(product, device.name) }));
      const purchaseTotal = pricedDevices.length ? pricedDevices.reduce((sum, device) => sum + device.quantity * device.unitPrice, 0) : product.price * quantity;
      if (purchaseTotal !== total) fail(409, 'Harga berubah. Hubungi CS jika sudah membayar.');
      const firstPrice = pricedDevices[0]?.unitPrice ?? product.price;
      const unitPrice = pricedDevices.every((device) => device.unitPrice === firstPrice) ? firstPrice : null;
      await transaction.update(products).set({ stock: sql`${products.stock} - ${quantity}` }).where(eq(products.id, productId));
      const [created] = await transaction.insert(orders).values({ id: orderId, productId, productName: product.name, buyer, destination, email: user?.email, userId: user?.id, guestHash: guest, quantity, devices: pricedDevices, unitPrice, total: purchaseTotal, proof, merchant: payment.merchant }).returning();
      return created;
    });
    usedProof = order.proof.key === proof.key;
    if (!usedProof) await store.delete(proof.key).catch(() => {});
    return context.json({ order: orderView(order) }, 201);
  } catch (error) {
    if (!usedProof && error instanceof HTTPException) await store.delete(proof.key).catch(() => {});
    throw error;
  }
});

app.use('/admin/*', authenticate, async (context, next) => {
  if (!requireUser(context.get('user')).admin) fail(403, 'Halaman ini hanya untuk admin ZEXX STORE.');
  await next();
});

app.get('/admin/storefront', async (context) => context.json({ storefront: storefrontView(await db.select().from(storefront)) }));

app.put('/admin/storefront/:id', async (context) => {
  const id = context.req.param('id');
  if (!Object.hasOwn(storefrontSections, id)) fail(404, 'Bagian tampilan tidak ditemukan.');
  const section = storefrontSections[id as keyof typeof storefrontSections];
  const form = await context.req.formData();
  const copy = Object.fromEntries(section.fields.map((field) => [field.key, text(form.get(field.key), field.max, field.label, 'required' in field ? 1 : 0)]));
  const file = 'image' in section ? await readAttachment(form.get('image')) : null;
  const image = file ? await saveFile(file) : 'image' in section && form.get('resetImage') === 'on' ? null : undefined;
  const rows = await db.insert(storefront).values({ id, copy, image }).onConflictDoUpdate({ target: storefront.id, set: { copy, image } }).returning();
  return context.json({ section: storefrontView(rows)[id] });
});

app.get('/admin/catalog', async (context) => {
  const [groups, items, [payment]] = await Promise.all([
    db.select().from(categories).orderBy(asc(categories.position), asc(categories.name)),
    db.select().from(products).where(isNull(products.deletedAt)).orderBy(asc(products.archived), desc(products.createdAt)),
    db.select().from(settings).where(eq(settings.id, 'payment')),
  ]);
  return context.json({ categories: groups, products: items.map(productView), payment: payment ? { merchant: payment.merchant, url: `/api/qris/${payment.qris.key}` } : null });
});

app.put('/admin/payment', async (context) => {
  const form = await context.req.formData();
  const merchant = text(form.get('merchant'), 100, 'Nama merchant', 2);
  const file = await readAttachment(form.get('qr'));
  if (!file) fail(400, 'Unggah gambar QRIS merchant resmi.');
  const asset = await saveFile(file);
  await db.insert(settings).values({ id: 'payment', merchant, qris: asset }).onConflictDoUpdate({ target: settings.id, set: { merchant, qris: asset } });
  return context.json({ ok: true });
});

app.delete('/admin/payment', async (context) => {
  await db.delete(settings).where(eq(settings.id, 'payment'));
  return context.json({ ok: true });
});

app.post('/admin/categories', async (context) => {
  const body = await context.req.json();
  const id = text(body.id, 80, 'Kategori');
  const name = text(body.name, 60, 'Nama kategori', 2);
  const icon = icons.includes(body.icon) ? body.icon : 'gamepad';
  const position = integer(body.position ?? 0, 0, 9999, 'Urutan');
  if (id) {
    const [updated] = await db.update(categories).set({ name, icon, position }).where(eq(categories.id, id)).returning();
    if (!updated) fail(404, 'Kategori tidak ditemukan.');
  } else {
    await db.insert(categories).values({ id: randomUUID(), name, icon, position });
  }
  return context.json({ ok: true });
});

app.delete('/admin/categories/:id', async (context) => {
  const [group] = await db.delete(categories).where(eq(categories.id, context.req.param('id'))).returning({ id: categories.id });
  if (!group) fail(404, 'Kategori tidak ditemukan.');
  return context.json({ ok: true });
});

app.post('/admin/products', async (context) => {
  const form = await context.req.formData();
  const id = text(form.get('id'), 80, 'Produk');
  const name = text(form.get('name'), 100, 'Nama produk', 2);
  const description = text(form.get('description'), 800, 'Deskripsi');
  const categoryId = text(form.get('categoryId'), 80, 'Kategori') || null;
  const categoryName = text(form.get('categoryName'), 60, 'Nama kategori', categoryId === 'new' ? 2 : 0);
  const devices = deviceOptions(form);
  const prices = devicePrices(form, devices);
  const price = integer(form.get('price'), 1, maxUnitPrice, 'Harga dasar');
  const stock = integer(form.get('stock'), 0, 1000000, 'Stok');
  const expectedStock = id ? integer(form.get('expectedStock'), 0, 2147483647, 'Stok awal') : stock;
  const file = await readAttachment(form.get('image'));
  const asset = file ? await saveFile(file) : undefined;
  await db.transaction(async (transaction) => {
    let groupId = categoryId;
    if (groupId === 'new') {
      const [group] = await transaction.insert(categories).values({ id: randomUUID(), name: categoryName }).onConflictDoNothing({ target: categories.name }).returning({ id: categories.id });
      if (!group) fail(409, 'Nama kategori sudah dipakai. Pilih kategori yang sudah ada.');
      groupId = group.id;
    } else if (groupId) {
      const [group] = await transaction.select({ id: categories.id }).from(categories).where(eq(categories.id, groupId)).for('key share');
      if (!group) fail(400, 'Pilih kategori yang tersedia.');
    }
    const values = { name, description, categoryId: groupId, devices, devicePrices: prices, price, asset, active: form.get('active') === 'on', demo: form.get('demo') === 'on', featured: form.get('featured') === 'on' };
    if (id) {
      const changeStock = stock !== expectedStock;
      const [updated] = await transaction.update(products).set({ ...values, ...(changeStock ? { stock } : {}) }).where(and(eq(products.id, id), isNull(products.deletedAt), changeStock ? eq(products.stock, expectedStock) : undefined)).returning();
      if (!updated) fail(409, 'Produk atau stok berubah. Tutup editor dan buka kembali sebelum menyimpan.');
    } else {
      await transaction.insert(products).values({ ...values, stock, id: randomUUID() });
    }
  });
  return context.json({ ok: true });
});

app.patch('/admin/products/:id/archive', async (context) => {
  const body = await context.req.json();
  if (typeof body.archived !== 'boolean') fail(400, 'Status arsip tidak valid.');
  const [product] = await db.update(products).set({ archived: body.archived }).where(and(eq(products.id, context.req.param('id')), isNull(products.deletedAt))).returning();
  if (!product) fail(404, 'Produk tidak ditemukan.');
  return context.json({ ok: true });
});

app.delete('/admin/products/:id', async (context) => {
  const [product] = await db.update(products).set({ deletedAt: new Date(), active: false }).where(and(eq(products.id, context.req.param('id')), isNull(products.deletedAt))).returning({ id: products.id });
  if (!product) fail(404, 'Produk tidak ditemukan.');
  return context.json({ ok: true });
});

app.get('/admin/orders', async (context) => {
  const page = integer(context.req.query('page') || '0', 0, 10000, 'Halaman');
  const status = context.req.query('status');
  const query = text(context.req.query('q'), 110, 'Pencarian');
  const rows = await db.select().from(orders).where(and(
    ['pending', 'approved', 'rejected'].includes(status || '') ? eq(orders.status, status!) : undefined,
    query ? or(ilike(orders.id, `%${query}%`), ilike(orders.buyer, `%${query}%`), ilike(orders.productName, `%${query}%`)) : undefined,
  )).orderBy(desc(orders.createdAt), desc(orders.id)).limit(31).offset(page * 30);
  return context.json({ orders: rows.slice(0, 30).map((order) => orderView(order, true)), more: rows.length > 30 });
});

app.get('/admin/orders/:id/proof', async (context) => {
  const [order] = await db.select().from(orders).where(eq(orders.id, context.req.param('id')));
  return sendFile(order?.proof);
});

app.patch('/admin/orders/:id', async (context) => {
  const { status, ...body } = await context.req.json();
  if (status !== 'approved' && status !== 'rejected') fail(400, 'Pilih status verifikasi yang valid.');
  if (status === 'approved' && body.fundsConfirmed !== true) fail(400, 'Konfirmasi bahwa dana telah diperiksa.');
  const note = text(body.note, 500, 'Catatan', status === 'rejected' ? 3 : 0);
  const id = context.req.param('id');
  await db.transaction(async (transaction) => {
    const [order] = await transaction.select().from(orders).where(eq(orders.id, id)).for('update');
    if (!order) fail(404, 'Transaksi tidak ditemukan.');
    if (order.status !== 'pending') fail(409, 'Transaksi ini sudah diperiksa.');
    if (status === 'rejected') await transaction.update(products).set({ stock: sql`${products.stock} + ${order.quantity}` }).where(eq(products.id, order.productId));
    await transaction.update(orders).set({ status, note, reviewedAt: new Date() }).where(eq(orders.id, id));
  });
  return context.json({ ok: true });
});

function botReply(body: string) {
  if (/proses|status|riwayat|transaksi/i.test(body)) return 'Buka “Riwayat” untuk melihat status. “Menunggu verifikasi” berarti admin belum memeriksa bukti. Kamu bisa kirim nomor transaksi ke admin jika perlu bantuan.';
  if (/qris|bayar|bukti|transfer|cara beli/i.test(body)) return 'Pilih produk, periksa nama merchant dan nominal, lalu bayar melalui aplikasi bank atau dompet digital yang mendukung QRIS. Simpan screenshot sukses untuk diunggah saat checkout.';
  if (/stok|habis|produk/i.test(body)) return 'Jumlah stok ditampilkan pada kartu produk. Jika habis, gunakan tombol “Hubungi Admin” untuk menanyakan ketersediaan.';
  return 'Aku bisa bantu soal QRIS, stok, atau riwayat transaksi. Untuk pertanyaan lainnya, pilih “Hubungi Admin”.';
}

async function chatView(id: string) {
  const [[thread], rows] = await Promise.all([
    db.select().from(threads).where(eq(threads.id, id)),
    db.select().from(messages).where(eq(messages.threadId, id)).orderBy(desc(messages.id)).limit(100),
  ]);
  return { thread: thread || null, messages: rows.reverse().map(messageView), greeting };
}

app.use('/chat/*', authenticate);
app.get('/chat/thread', async (context) => context.json(await chatView(requireUser(context.get('user')).id)));

app.post('/chat/thread', async (context) => {
  const user = requireUser(context.get('user'));
  const form = await context.req.formData();
  const handoff = form.get('handoff') === 'true';
  const body = text(form.get('body'), 1500, 'Pesan');
  const file = await readAttachment(form.get('attachment'), true);
  if (!handoff && !body && !file) fail(400, 'Tulis pesan atau pilih lampiran.');
  const attachment = file ? await saveFile(file) : undefined;
  try {
    await db.transaction(async (transaction) => {
      await transaction.insert(threads).values({ id: user.id, name: user.name, email: user.email }).onConflictDoNothing();
      const [thread] = await transaction.select().from(threads).where(eq(threads.id, user.id)).for('update');
      if (handoff && thread.status !== 'bot') return;
      const [{ count }] = await transaction.select({ count: sql<number>`count(*)::int` }).from(messages).where(and(eq(messages.threadId, user.id), eq(messages.author, 'buyer'), gte(messages.createdAt, new Date(Date.now() - 60000))));
      if (count >= 12) fail(429, 'Terlalu banyak pesan. Tunggu sebentar.');
      await transaction.insert(messages).values({ threadId: user.id, author: 'buyer', body: handoff ? 'Halo Admin, saya ingin berbicara langsung.' : body, attachment });
      if (thread.status === 'bot') await transaction.insert(messages).values({ threadId: user.id, author: 'bot', body: handoff ? 'Pesanmu sudah masuk ke antrean admin. Balasan akan muncul di sini saat admin tersedia.' : file ? 'Lampiran diterima. Pilih “Hubungi Admin” agar tim kami dapat meninjaunya.' : botReply(body) });
      await transaction.update(threads).set({ status: handoff ? 'waiting' : thread.status, name: user.name, email: user.email, updatedAt: new Date() }).where(eq(threads.id, user.id));
    });
  } catch (error) {
    if (attachment && error instanceof HTTPException) await store.delete(attachment.key).catch(() => {});
    throw error;
  }
  return context.json(await chatView(user.id));
});

app.get('/chat/attachment/:id', async (context) => {
  const user = requireUser(context.get('user'));
  const id = integer(context.req.param('id'), 1, 2147483647, 'Lampiran');
  const [message] = await db.select().from(messages).where(and(eq(messages.id, id), user.admin ? undefined : eq(messages.threadId, user.id)));
  return sendFile(message?.attachment);
});

app.get('/admin/threads', async (context) => {
  const page = integer(context.req.query('page') || '0', 0, 10000, 'Halaman');
  const rows = await db.select().from(threads).orderBy(sql`case when ${threads.status} = 'waiting' then 0 when ${threads.status} = 'live' then 1 else 2 end`, desc(threads.updatedAt), asc(threads.id)).limit(41).offset(page * 40);
  return context.json({ threads: rows.slice(0, 40), more: rows.length > 40 });
});

app.get('/admin/threads/:id', async (context) => context.json(await chatView(context.req.param('id'))));
app.post('/admin/threads/:id', async (context) => {
  const id = context.req.param('id');
  const form = await context.req.formData();
  const body = text(form.get('body'), 1500, 'Pesan');
  const file = await readAttachment(form.get('attachment'), true);
  if (!body && !file) fail(400, 'Tulis pesan atau pilih lampiran.');
  const [existing] = await db.select().from(threads).where(eq(threads.id, id));
  if (!existing) fail(404, 'Percakapan tidak ditemukan.');
  const attachment = file ? await saveFile(file) : undefined;
  await db.transaction(async (transaction) => {
    await transaction.update(threads).set({ status: 'live', updatedAt: new Date() }).where(eq(threads.id, id));
    await transaction.insert(messages).values({ threadId: id, author: 'admin', body, attachment });
  });
  return context.json(await chatView(id));
});

app.notFound((context) => context.json({ error: 'Halaman tidak ditemukan.' }, 404));
app.onError((error, context) => {
  context.header('Cache-Control', 'private, no-store');
  context.header('X-Content-Type-Options', 'nosniff');
  if (error instanceof HTTPException) return context.json({ error: error.message }, error.status);
  if (error instanceof SyntaxError || error instanceof TypeError && /formdata|multipart/i.test(error.message)) return context.json({ error: 'Format permintaan tidak valid.' }, 400);
  const code = (error as { code?: string; cause?: { code?: string } }).cause?.code || (error as { code?: string }).code;
  if (code === '23503') return context.json({ error: 'Data terkait sudah berubah. Muat ulang dan coba lagi.' }, 409);
  if (code === '23505') return context.json({ error: 'Nama atau data tersebut sudah digunakan.' }, 409);
  console.error('Store request failed:', code || error.name);
  return context.json({ error: 'Terjadi kendala. Coba lagi sebentar.' }, 500);
});

export default app;
