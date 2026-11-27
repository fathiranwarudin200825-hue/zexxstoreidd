import React, { useMemo, useRef, useState } from 'react';
import { ArrowDownRight, ArrowLeft, ArrowRight, ArrowUpRight, Check, CircleHelp, ClipboardList, Clock3, Gamepad2, Headset, LayoutGrid, Package, QrCode, Search, ShieldCheck, ShoppingBag, UploadCloud, Zap } from 'lucide-react';
import { api, categoryIcons, deviceSummary, Empty, ErrorNote, imageAccept, Loading, Media, Modal, money, Pager, Status, time, usePoll } from './shared';
import { deviceUnitPrice, maxOrderQuantity, storefrontDefaults } from './storefront';

const sampleCategories = [
  { id: 'game', name: 'Top Up Game', icon: 'gamepad' }, { id: 'voucher', name: 'Voucher Digital', icon: 'ticket' },
  { id: 'premium', name: 'Aplikasi Premium', icon: 'headphones' }, { id: 'pulsa', name: 'Pulsa & Data', icon: 'smartphone' },
];
const sampleProducts = [
  ['mobile-legends', 'game', 'Mobile Legends', 20000, 36], ['free-fire', 'game', 'Free Fire', 10000, 52],
  ['valorant', 'voucher', 'Valorant', 15000, 24], ['spotify', 'premium', 'Spotify Premium', 25000, 18],
].map(([id, categoryId, name, price, stock], index) => ({ id, categoryId, name, price, stock, image: `/img/catalog-${index}.webp`, demo: true, featured: true }));

const features = [
  { icon: ShieldCheck, name: 'Pembayaran QRIS', copy: 'Bayar dari bank atau e-wallet' },
  { icon: Zap, name: 'Belanja Praktis', copy: 'Checkout tanpa wajib login' },
  { icon: ClipboardList, name: 'Transaksi Terlacak', copy: 'Pantau status pesananmu' },
  { icon: Headset, name: 'CS Center Live', copy: 'Bantuan langsung saat tersedia' },
];

export function Store({ openChat, user, navigate, catalog, onCatalogRefresh, focusSearch }) {
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);
  const [order, setOrder] = useState(null);
  const search = useRef(null);
  const { brand, hero, catalog: copy } = catalog.data?.storefront || storefrontDefaults;
  const groups = catalog.data?.categories || sampleCategories;
  const products = catalog.data?.products || sampleProducts;
  const active = groups.find((item) => item.id === category);
  const visible = useMemo(() => products.filter((product) => (!active || product.categoryId === active.id) && product.name.toLowerCase().includes(query.trim().toLowerCase())), [products, active, query]);

  function choose(id) {
    setCategory(id);
    setQuery('');
  }

  return <main id="main" className="container store">
    <section className="hero" aria-labelledby="hero-heading">
      <Media className="hero-art" source={hero.image} width={1440} alt="" fetchPriority="high" />
      <div className="hero-wash" />
      <div className="hero-content">
        {hero.eyebrow && <p className="eyebrow hero-kicker"><Zap size={13} fill="currentColor" /> {hero.eyebrow}</p>}
        <h1 id="hero-heading">{hero.title}{hero.accent && <><br /><em>{hero.accent}</em></>}</h1>
        {hero.description && <p className="hero-description managed-copy">{hero.description}</p>}
        <div className="hero-actions"><a className="button primary" href="#produk" onClick={() => choose('all')}><ShoppingBag size={18} /> {hero.shopButton} <ArrowRight className="button-tail" size={17} /></a><button className="button hero-secondary" onClick={openChat}><Headset size={17} /> {hero.chatButton}</button></div>
      </div>
      {hero.tag && <div className="hero-tag"><span>01</span><i /> {hero.tag}</div>}
      <a className="hero-corner" href="#produk" aria-label="Gulir ke katalog"><ArrowDownRight size={23} /></a>
    </section>

    <section className="features" aria-label={`Keunggulan ${[brand.name, brand.accent].filter(Boolean).join(' ')}`}>
      {features.map(({ icon: Icon, name, copy }) => <div className="feature" key={name}><span className="feature-icon"><Icon size={22} /></span><div><strong>{name}</strong><small>{copy}</small></div></div>)}
    </section>

    <section className="catalog" id="produk" aria-labelledby="products-heading">
      <div className="section-heading"><div>{copy.eyebrow && <p className="eyebrow section-kicker"><span /> {copy.eyebrow}</p>}<h2 id="products-heading">{copy.title}{!/[.!?]$/.test(copy.title) && <span>.</span>}</h2>{copy.description && <p className="managed-copy">{copy.description}</p>}</div>
        <label className="search-field"><Search size={18} /><input aria-label="Cari produk" type="search" placeholder="Cari produk..." value={query} ref={(field) => { search.current = field; if (focusSearch) focusSearch.current = field; }} onChange={(event) => setQuery(event.target.value)} /></label>
      </div>
      <div className="filters" aria-label="Kategori produk">
        <button className={`filter ${!active ? 'chosen' : ''}`} aria-pressed={!active} onClick={() => choose('all')}><LayoutGrid size={16} /> Semua Produk</button>
        {groups.map((item) => { const Icon = categoryIcons[item.icon] || Gamepad2; return <button className={`filter ${category === item.id ? 'chosen' : ''}`} aria-pressed={category === item.id} key={item.id} onClick={() => choose(item.id)}><Icon size={17} /> {item.name}</button>; })}
      </div>
      <ErrorNote message={catalog.error && 'Katalog belum bisa dimuat. Produk yang tampil di bawah hanya contoh.'} />
      <div className="product-heading"><h3>{query ? 'Hasil Pencarian' : active?.name || 'Produk Pilihan'}</h3><span>{visible.length} PRODUK</span></div>
      {visible.length ? <div className="product-grid">
        {visible.map((product) => <Product key={product.id} product={product} category={groups.find((group) => group.id === product.categoryId)} onPick={() => { setOrder(null); setSelected(product); }} />)}
      </div> : <Empty icon={Package} title="Produk tidak ditemukan">Coba kata kunci lain atau pilih kategori berbeda.</Empty>}
    </section>

    <section className="help-strip"><div className="feature-icon"><CircleHelp size={24} /></div><div><h3>Butuh bantuan?</h3><p>Tanya Zexx Bot atau lanjutkan langsung dengan admin.</p></div><button className="button subtle" onClick={openChat}>Buka CS Center <ArrowUpRight size={16} /></button></section>
    {selected && <Checkout key={selected.id} user={user} product={selected} payment={catalog.data?.payment} order={order} onOrder={(next) => { setOrder(next); onCatalogRefresh(); }} close={() => setSelected(null)} openChat={() => { setSelected(null); openChat(); }} history={() => { setSelected(null); navigate('/riwayat'); }} />}
  </main>;
}

function catalogPrice(product) {
  const prices = product.devices?.map((name) => deviceUnitPrice(product, name));
  if (!prices?.length) return { price: product.price, varies: false };
  const price = Math.min(...prices);
  return { price, varies: prices.some((value) => value !== price) };
}

function Product({ product, category, onPick }) {
  const { price, varies } = catalogPrice(product);
  return <article className="product-card">
    <button className="product-art" onClick={onPick} aria-label={`Lihat ${product.name}`}>
      {product.image ? <Media source={product.image} width={520} alt="" loading="lazy" /> : <span className="art-placeholder"><Gamepad2 size={42} /></span>}
      <span className="art-shade" />{product.featured && <span className="product-badge"><Zap size={11} fill="currentColor" /> PILIHAN</span>}
    </button>
    <div className="product-info">{category && <p className="product-category">{category.name}</p>}<h4>{product.name}</h4><div className="product-row"><div><span className="price-label">{varies ? 'Mulai dari' : 'Harga'}</span><b>{money(price)}</b></div><span className={`stock ${product.stock ? '' : 'out'}`}><i />{product.stock ? `Stok ${product.stock}` : 'Stok habis'}</span></div><button className="button buy" onClick={onPick}>{product.demo ? 'Lihat Produk' : 'Beli Sekarang'} <ArrowRight size={16} /></button></div>
  </article>;
}

function Checkout({ user, product, payment, order, onOrder, close, openChat, history }) {
  const [amount, setAmount] = useState(1);
  const [deviceAmounts, setDeviceAmounts] = useState({});
  const [stage, setStage] = useState(0);
  const [frozenPayment, setFrozenPayment] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fileName, setFileName] = useState('');
  const [buyer, setBuyer] = useState(user?.name || '');
  const [destination, setDestination] = useState('');
  const requestId = useRef(null);
  const enabled = payment && !product.demo && product.stock > 0;
  const { price, varies } = catalogPrice(product);
  const deviceOptions = (product.devices || []).map((name) => ({ name, unitPrice: deviceUnitPrice(product, name) }));
  const devices = deviceOptions.map((device) => ({ ...device, quantity: Object.hasOwn(deviceAmounts, device.name) ? Number(deviceAmounts[device.name]) : 0 })).filter(({ quantity }) => quantity > 0);
  const quantity = deviceOptions.length ? devices.reduce((sum, device) => sum + device.quantity, 0) : Number(amount);
  const maxQuantity = Math.min(maxOrderQuantity, product.stock);
  const total = deviceOptions.length ? devices.reduce((sum, device) => sum + device.quantity * device.unitPrice, 0) : product.price * quantity;
  async function toPayment(event) {
    event.preventDefault();
    if (busy || !enabled) return;
    if (quantity < 1 || quantity > maxQuantity) { setError(`Pilih jumlah pembelian antara 1 dan ${maxQuantity} item.`); return; }
    setBusy(true); setError('');
    try {
      if (!user) await api('/orders/guest-session', { method: 'POST' });
      setFrozenPayment(payment);
      setStage(1);
    } catch (problem) { setError(problem.message); }
    finally { setBusy(false); }
  }
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError('');
    const form = new FormData(event.currentTarget);
    if (!requestId.current) requestId.current = crypto.randomUUID();
    for (const [key, value] of Object.entries({ productId: product.id, buyer, destination, quantity, total, paymentRef: frozenPayment.ref, requestId: requestId.current })) form.set(key, value);
    for (const device of devices) { form.append('device', device.name); form.append('deviceQuantity', device.quantity); }
    try { const result = await api('/orders', { method: 'POST', body: form }); onOrder(result.order); }
    catch (problem) { setError(problem.message); }
    finally { setBusy(false); }
  }
  async function copyNumber() {
    try { await navigator.clipboard.writeText(order.id); setFileName('Nomor disalin'); } catch { setFileName('Pilih nomor transaksi untuk menyalin.'); }
  }
  return <Modal title={order ? 'Bukti Pembayaran Terkirim' : stage ? 'Bayar dengan QRIS' : 'Detail Produk'} onClose={() => { if (!busy) close(); }}>
    {order ? <div className="checkout-success"><span className="success-icon"><Check size={26} /></span><h3>{order.productName}</h3><Status value={order.status} /><p>Admin memeriksa bukti secara manual. Simpan nomor transaksi ini dan cek pembaruan di Riwayat.</p><div className="receipt-number"><span>Nomor transaksi</span><strong>{order.id}</strong><button className="button subtle small" onClick={copyNumber}>Salin Nomor</button></div><small>{fileName === 'Nomor disalin' || fileName === 'Pilih nomor transaksi untuk menyalin.' ? fileName : time(order.createdAt)}</small><button className="button primary full" onClick={history}>Lihat Riwayat Transaksi <ArrowRight size={17} /></button></div> : <>
      <div className="checkout-product"><div className="checkout-thumb">{product.image ? <Media source={product.image} width={200} alt="" /> : <Gamepad2 />}</div><div><h3>{product.name}</h3><p>{varies ? `Mulai dari ${money(price)}` : `${money(price)} / item`} {product.stock > 0 && `· ${product.stock} tersedia`}</p></div></div>
      {!stage && <p className="muted">{product.description || 'Produk digital dari ZEXX STORE.'}</p>}
      {!enabled && !stage ? <><ErrorNote message={product.demo ? 'Ini produk contoh dan belum dapat dibeli.' : !product.stock ? 'Stok produk habis.' : 'Pembayaran belum dibuka. Tanyakan ketersediaan QRIS ke CS.'} /><button className="button subtle full" onClick={openChat}><Headset size={17} /> Hubungi CS</button></> : !stage ? <form className="stack" onSubmit={toPayment}>
        {!user && <div className="inline-note"><ShieldCheck size={17} /> Checkout sebagai tamu. Riwayat tersimpan di browser ini.</div>}
        <label>Nama pembeli<input required minLength="2" maxLength="100" value={buyer} onChange={(event) => setBuyer(event.target.value)} placeholder="Nama lengkap" /></label>
        <label>ID akun / tujuan pengiriman<input required minLength="3" maxLength="180" value={destination} onChange={(event) => setDestination(event.target.value)} placeholder="ID game, email, atau nomor tujuan" /></label>
        {deviceOptions.length ? <fieldset className="device-fields"><legend>Pilihan perangkat</legend><p className="muted">Isi jumlah untuk setiap pilihan yang ingin dibeli. Maks. {maxQuantity} item seluruhnya.</p>{deviceOptions.map(({ name, unitPrice }) => <label className="device-quantity" key={name}><span>{name}<small className="device-option-price">{money(unitPrice)} / item</small></span><input type="number" min="0" max={maxQuantity} value={Object.hasOwn(deviceAmounts, name) ? deviceAmounts[name] : 0} onChange={(event) => { setDeviceAmounts({ ...deviceAmounts, [name]: event.target.value }); setError(''); }} /></label>)}</fieldset> : <label>Jumlah<input required type="number" min="1" max={maxQuantity} value={amount} onChange={(event) => setAmount(event.target.value)} /></label>}
        <div className="total-row"><span>Total pembayaran · {quantity} item</span><strong>{money(total)}</strong></div>
        <ErrorNote message={error} /><button className="button primary full" type="submit" disabled={busy}><QrCode size={18} /> Lanjut ke QRIS <ArrowRight size={16} /></button>
      </form> : <form className="stack" onSubmit={submit}>
        <div className="qr-panel"><img src={frozenPayment.url} alt={`Kode QRIS ${frozenPayment.merchant}`} /><div><strong>{frozenPayment.merchant}</strong><a href={frozenPayment.url} target="_blank" rel="noreferrer">Buka gambar QRIS</a></div></div>
        {devices.length > 0 && <p className="muted managed-copy">Perangkat: {deviceSummary(devices)}</p>}
        <div className="total-row"><span>Bayar tepat</span><strong>{money(total)}</strong></div>
        <p className="muted">Cocokkan nama merchant sebelum membayar. Jika sudah membayar, jangan bayar ulang. Unggah screenshot pembayaran sukses untuk diperiksa admin.</p>
        <label className="upload-label"><UploadCloud size={22} /><span>{fileName || 'Unggah screenshot transaksi'}<small>JPG, PNG, atau WebP · maks. 5 MB</small></span><input required name="proof" type="file" accept={imageAccept} onChange={(event) => setFileName(event.target.files[0]?.name || '')} /></label>
        <ErrorNote message={error} />
        <div className="form-actions"><button type="button" className="button subtle" disabled={busy} onClick={() => { setStage(0); setError(''); setFileName(''); }}><ArrowLeft size={16} /> Kembali</button><button type="submit" className="button primary" disabled={busy}>{busy ? 'Mengirim…' : 'Kirim Bukti Pembayaran'}</button></div>
      </form>}
    </>}
  </Modal>;
}

export function History({ user, login, goShop }) {
  const [page, setPage] = useState(0);
  const result = usePoll(`/orders?page=${page}`, 9000);
  return <main id="main" className="container inside-page">
    <div className="page-heading"><p className="eyebrow section-kicker"><span /> PESANAN SAYA</p><h1>Riwayat Transaksi<span>.</span></h1><p>Pantau nomor transaksi, waktu pembelian, dan hasil verifikasi pembayaran.</p></div>
    {!user && <div className="inline-note history-note"><ShieldCheck size={20} /><span>Riwayat tamu hanya bisa dibuka di browser yang digunakan saat memesan. Masuk untuk melihat transaksi yang dibuat dengan akun Google.</span><button className="button subtle small" onClick={login}>Masuk dengan Google</button></div>}
    <ErrorNote message={result.error} />
    {!result.data && !result.error && <Loading />}
    {result.data && (result.data.orders.length ? <div className="order-list">{result.data.orders.map((order) => <article className="order-card" key={order.id}><div className="order-top"><div><span className="order-id">{order.id}</span><h3>{order.productName}</h3></div><Status value={order.status} /></div><div className="order-meta"><span><Clock3 size={15} /> {time(order.createdAt)}</span><span>{order.quantity} item</span><b>{money(order.total)}</b></div>{order.devices?.length > 0 && <p className="muted managed-copy">Perangkat: {deviceSummary(order.devices)}</p>}{order.note && <p className="inline-note">Catatan admin: {order.note}</p>}</article>)}</div> : <Empty icon={ClipboardList} title="Belum ada transaksi">Pesanan akan muncul di sini setelah screenshot pembayaran dikirim.</Empty>)}
    <Pager page={page} more={result.data?.more} onChange={setPage} />
    <button className="button subtle" onClick={goShop}><ArrowLeft size={17} /> Kembali ke Produk</button>
  </main>;
}
