import React, { useRef, useState } from 'react';
import { Archive, CheckCircle2, ChevronRight, ClipboardList, Edit3, Eye, Gamepad2, Headset, Image, Layers3, Package, Plus, QrCode, RotateCcw, Search, ShieldCheck, Trash2 } from 'lucide-react';
import { api, categoryIcons, Composer, deviceSummary, Empty, ErrorNote, GoogleIcon, imageAccept, json, Loading, Media, MessageList, Modal, money, Pager, Status, time, usePoll } from './shared';
import { maxDeviceName, maxDeviceOptions, maxUnitPrice, storefrontSections } from './storefront';

const tabs = [{ id: 'products', title: 'Produk', icon: Package }, { id: 'categories', title: 'Kategori', icon: Layers3 }, { id: 'storefront', title: 'Tampilan Toko', icon: Image }, { id: 'orders', title: 'Transaksi', icon: ClipboardList }, { id: 'chat', title: 'CS Center', icon: Headset }, { id: 'payment', title: 'Pengaturan QRIS', icon: QrCode }];

export function Admin({ user, ready, login, onCatalogRefresh }) {
  const [tab, setTab] = useState('products');
  return <main id="main" className="container inside-page">
    <div className="page-heading"><p className="eyebrow section-kicker"><span /> MERCHANT OPERATIONS</p><h1>Panel Admin<span>.</span></h1><p>Kelola katalog, periksa bukti QRIS, dan balas pesan pelanggan.</p></div>
    {!ready ? <Loading /> : !user || !user.admin ? <div className="access-panel"><span className="feature-icon"><ShieldCheck size={26} /></span><h2>{user ? 'Akses khusus admin' : 'Masuk sebagai admin'}</h2><p>{user ? 'Akun ini tidak memiliki izin membuka panel admin.' : 'Gunakan akun Google yang terdaftar sebagai admin ZEXX STORE.'}</p>{!user && <button className="button google" onClick={login}><GoogleIcon /> Masuk dengan Google</button>}</div> : <>
      <div className="admin-tabs" aria-label="Bagian panel admin">{tabs.map(({ id, title, icon: Icon }) => <button className={`filter ${tab === id ? 'chosen' : ''}`} key={id} aria-pressed={tab === id} onClick={() => setTab(id)}><Icon size={17} /> {title}</button>)}</div>
      {['products', 'categories', 'payment'].includes(tab) ? <CatalogAdmin key={tab} tab={tab} onRefresh={onCatalogRefresh} /> : tab === 'storefront' ? <StorefrontAdmin onRefresh={onCatalogRefresh} /> : tab === 'orders' ? <OrderAdmin /> : <Inbox />}
    </>}
  </main>;
}

function StorefrontAdmin({ onRefresh }) {
  const result = usePoll('/admin/storefront');
  const [editor, setEditor] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const section = editor && storefrontSections[editor];
  const values = result.data?.storefront;

  async function save(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError('');
    try {
      const response = await api(`/admin/storefront/${editor}`, { method: 'PUT', body: new FormData(event.currentTarget) });
      result.refresh({ storefront: { ...values, [editor]: response.section } });
      onRefresh(); setSuccess(`${section.title} disimpan.`); setEditor(null);
    } catch (problem) { setError(problem.message); }
    finally { setBusy(false); }
  }

  return <section className="admin-section">
    <div className="panel-heading"><div><h2>Tampilan Toko</h2><p>Ubah logo, banner, dan teks yang dilihat semua pengunjung.</p></div></div>
    <ErrorNote message={result.error} />
    {success && <div className="success-note" role="status"><CheckCircle2 size={17} /> {success}</div>}
    {!values && !result.error && <Loading />}
    {values && <div className="appearance-grid">{Object.entries(storefrontSections).map(([id, config]) => <article className="appearance-card" key={id}>
      <div className="appearance-heading"><span className="feature-icon"><Image size={19} /></span><div><h3>{config.title}</h3><p>{config.description}</p></div></div>
      {config.image && <Media className={`appearance-image appearance-${id}`} source={values[id].image} width={480} alt={config.image.label} />}
      <p className="appearance-copy">{values[id].title || [values[id].name, values[id].accent].filter(Boolean).join(' ') || values[id].description || 'Belum ada teks.'}</p>
      <button className="button subtle small" onClick={() => { setError(''); setSuccess(''); setEditor(id); }}><Edit3 size={16} /> Edit {config.title}</button>
    </article>)}</div>}
    {section && <Modal title={`Edit ${section.title}`} onClose={() => { if (!busy) setEditor(null); }}>
      <form className="stack" onSubmit={save}>
        {section.fields.map((field) => <label key={field.key}>{field.label}{field.multiline ? <textarea name={field.key} maxLength={field.max} rows="3" defaultValue={values[editor][field.key]} /> : <input name={field.key} required={field.required} maxLength={field.max} defaultValue={values[editor][field.key]} />}</label>)}
        {section.image && <><label>{section.image.label}<input name="image" type="file" accept={imageAccept} /><small>JPG, PNG, atau WebP · maks. 5 MB. Kosongkan agar gambar lama tetap digunakan.</small></label>{values[editor].image !== section.image.fallback && <label className="check-alone"><input type="checkbox" name="resetImage" /> Gunakan gambar bawaan jika tidak mengunggah gambar</label>}</>}
        <ErrorNote message={error} /><button className="button primary" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan Tampilan'}</button>
      </form>
    </Modal>}
  </section>;
}

function CatalogAdmin({ tab, onRefresh }) {
  const result = usePoll('/admin/catalog');
  const [editor, setEditor] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);

  async function mutate(path, options, message) {
    setBusy(true); setError(''); setSuccess('');
    try {
      await api(path, options);
      result.refresh(); onRefresh(); setSuccess(message); setEditor(null); setPendingDelete(null);
    } catch (problem) { setError(problem.message); }
    finally { setBusy(false); }
  }
  function edit(data) { setEditor(data); setError(''); setSuccess(''); }

  if (!result.data) return result.error ? <ErrorNote message={result.error} /> : <Loading />;
  const { products, categories, payment } = result.data;
  const deleteAction = !pendingDelete ? null : pendingDelete.payment ? { title: 'Nonaktifkan QRIS?', description: 'Checkout akan ditutup sampai QRIS baru diunggah.', path: '/admin/payment', button: 'Nonaktifkan', success: 'QRIS dinonaktifkan.' } : tab === 'products' ? { title: 'Hapus produk?', description: `Produk “${pendingDelete.name}” akan dihapus dari katalog dan daftar admin. Riwayat transaksi tetap tersimpan.`, path: `/admin/products/${pendingDelete.id}`, button: 'Hapus Produk', success: 'Produk dihapus.' } : { title: 'Hapus kategori?', description: `Kategori “${pendingDelete.name}” akan dihapus. Produk tetap tersedia tanpa kategori.`, path: `/admin/categories/${pendingDelete.id}`, button: 'Hapus Kategori', success: 'Kategori dihapus.' };
  return <section className="admin-section">
    <div className="panel-heading"><div><h2>{tab === 'products' ? 'Produk Toko' : tab === 'categories' ? 'Kategori Produk' : 'Pembayaran QRIS'}</h2><p>{tab === 'products' ? 'Kelola barang yang tampil di katalog.' : tab === 'categories' ? 'Atur pengelompokan dan urutan kategori.' : 'Gunakan QRIS resmi dan verifikasi dana melalui aplikasi merchant.'}</p></div>{tab !== 'payment' && <button className="button primary" onClick={() => edit({})}><Plus size={17} /> Tambah {tab === 'products' ? 'Produk' : 'Kategori'}</button>}</div>
    <ErrorNote message={result.error || (!editor && !pendingDelete ? error : '')} />
    {success && <div className="success-note" role="status"><CheckCircle2 size={17} /> {success}</div>}
    {tab === 'products' && (products.length ? <div className="table-scroll"><table><thead><tr><th>Produk</th><th>Harga</th><th>Stok</th><th>Status</th><th>Tindakan</th></tr></thead><tbody>{products.map((product) => <tr key={product.id}><td><div className="table-product"><span className="table-image">{product.image ? <Media source={product.image} width={150} alt="" /> : <Gamepad2 size={20} />}</span><div><strong>{product.name}</strong><small>{categories.find((item) => item.id === product.categoryId)?.name || 'Tanpa kategori'}</small></div></div></td><td>{money(product.price)}</td><td>{product.stock}</td><td><span className={`status ${product.archived || !product.active ? 'rejected' : product.demo ? 'pending' : 'approved'}`}><i />{product.archived ? 'Arsip' : !product.active ? 'Disembunyikan' : product.demo ? 'Contoh' : 'Aktif'}</span></td><td><div className="row-actions"><button className="icon-button" title="Edit produk" aria-label={`Edit ${product.name}`} onClick={() => edit(product)}><Edit3 size={17} /></button><button className="icon-button" title={product.archived ? 'Pulihkan' : 'Arsipkan'} aria-label={`${product.archived ? 'Pulihkan' : 'Arsipkan'} ${product.name}`} disabled={busy} onClick={() => mutate(`/admin/products/${product.id}/archive`, json('PATCH', { archived: !product.archived }), product.archived ? 'Produk dipulihkan.' : 'Produk diarsipkan.')}>{product.archived ? <RotateCcw size={17} /> : <Archive size={17} />}</button><button className="icon-button" title="Hapus produk" aria-label={`Hapus ${product.name}`} disabled={busy} onClick={() => { setError(''); setPendingDelete(product); }}><Trash2 size={17} /></button></div></td></tr>)}</tbody></table></div> : <Empty icon={Package} title="Belum ada produk">Tambahkan produk pertama Anda. Kategori tidak wajib.</Empty>)}
    {tab === 'categories' && (categories.length ? <div className="table-scroll"><table><thead><tr><th>Kategori</th><th>Urutan</th><th>Produk</th><th>Tindakan</th></tr></thead><tbody>{categories.map((item) => { const Icon = categoryIcons[item.icon] || Gamepad2; return <tr key={item.id}><td><div className="table-product"><span className="feature-icon"><Icon size={18} /></span><strong>{item.name}</strong></div></td><td>{item.position}</td><td>{products.filter((product) => product.categoryId === item.id).length}</td><td><div className="row-actions"><button className="icon-button" aria-label={`Edit ${item.name}`} onClick={() => edit(item)}><Edit3 size={17} /></button><button className="icon-button" aria-label={`Hapus ${item.name}`} onClick={() => { setError(''); setPendingDelete(item); }}><Trash2 size={17} /></button></div></td></tr>; })}</tbody></table></div> : <Empty icon={Layers3} title="Belum ada kategori" />)}
    {tab === 'payment' && <div className="settings-grid"><form className="stack" key={payment?.url || 'none'} onSubmit={(event) => { event.preventDefault(); mutate('/admin/payment', { method: 'PUT', body: new FormData(event.currentTarget) }, 'QRIS toko aktif.'); }}>
      <label>Nama merchant sesuai QRIS<input required name="merchant" minLength="2" maxLength="100" defaultValue={payment?.merchant} placeholder="Nama yang muncul saat dipindai" /></label><label>Gambar QRIS resmi<input required type="file" name="qr" accept={imageAccept} /></label><p className="muted">Gunakan QRIS merchant yang menerima nominal yang diisi pembeli. Jangan gunakan QR contoh.</p><button className="button primary" disabled={busy}><QrCode size={17} /> {busy ? 'Menyimpan…' : 'Simpan & Aktifkan QRIS'}</button>
    </form>{payment ? <div className="payment-preview"><img src={payment.url} alt="QRIS aktif" /><strong>{payment.merchant}</strong><button className="button subtle small" onClick={() => { setError(''); setPendingDelete({ payment: true }); }}>Nonaktifkan QRIS</button></div> : <Empty icon={QrCode} title="QRIS belum aktif">Pembeli belum bisa membuka pembayaran.</Empty>}</div>}
    {editor && <Modal title={`${editor.id ? 'Edit' : 'Tambah'} ${tab === 'products' ? 'Produk' : 'Kategori'}`} onClose={() => { if (!busy) setEditor(null); }}>
      {tab === 'products' ? <ProductEditor product={editor} categories={categories} error={error} busy={busy} onSave={(body) => mutate('/admin/products', { method: 'POST', body }, 'Produk disimpan.')} /> : <form className="stack" onSubmit={(event) => { event.preventDefault(); mutate('/admin/categories', json('POST', Object.fromEntries(new FormData(event.currentTarget))), 'Kategori disimpan.'); }}>
        <input type="hidden" name="id" value={editor.id || ''} /><label>Nama kategori<input name="name" required minLength="2" maxLength="60" defaultValue={editor.name} /></label><label>Urutan<input name="position" type="number" required min="0" max="9999" defaultValue={editor.position ?? 0} /></label><label>Ikon<select name="icon" defaultValue={editor.icon || 'gamepad'}><option value="gamepad">Game</option><option value="ticket">Voucher</option><option value="headphones">Aplikasi</option><option value="smartphone">Seluler</option></select></label><ErrorNote message={error} /><button className="button primary full" disabled={busy}>Simpan Kategori</button>
      </form>}
    </Modal>}
    {deleteAction && <Modal title={deleteAction.title} onClose={() => { if (!busy) setPendingDelete(null); }}><p className="muted">{deleteAction.description}</p><ErrorNote message={error} /><div className="form-actions"><button className="button subtle" disabled={busy} onClick={() => setPendingDelete(null)}>Batal</button><button className="button primary" disabled={busy} onClick={() => mutate(deleteAction.path, { method: 'DELETE' }, deleteAction.success)}>{deleteAction.button}</button></div></Modal>}
  </section>;
}

function ProductEditor({ product, categories, error, busy, onSave }) {
  const [category, setCategory] = useState(product.categoryId || '');
  const [devices, setDevices] = useState(() => (product.devices || []).map((name, id) => ({
    name, id, price: product.devicePrices && Object.hasOwn(product.devicePrices, name) ? product.devicePrices[name].toLocaleString('id-ID') : '',
  })));
  const nextDevice = useRef(devices.length);
  return <form className="stack" onSubmit={(event) => { event.preventDefault(); if (!busy) onSave(new FormData(event.currentTarget)); }}>
    <input type="hidden" name="expectedStock" value={product.stock ?? 0} />
    <input type="hidden" name="id" value={product.id || ''} />
    <label>Nama produk<input name="name" required minLength="2" maxLength="100" defaultValue={product.name} /></label>
    <label>Kategori<select name="categoryId" value={category} onChange={(event) => setCategory(event.target.value)}><option value="">Tanpa kategori</option>{categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}<option value="new">+ Tambah kategori baru</option></select></label>
    {category === 'new' && <label>Nama kategori baru<input name="categoryName" required minLength="2" maxLength="60" placeholder="Contoh: Langganan" /></label>}
    <div className="field-row"><label>Harga dasar (Rp)<input name="price" required type="number" min="1" max={maxUnitPrice} defaultValue={product.price} /></label><label>Stok<input name="stock" required type="number" min="0" max="1000000" defaultValue={product.stock ?? 0} /></label></div>
    <label>Deskripsi<textarea name="description" maxLength="800" rows="3" defaultValue={product.description} /></label>
    <label>Foto produk<input type="file" name="image" accept={imageAccept} /><small>JPG, PNG, atau WebP · maks. 5 MB. Kosongkan untuk mempertahankan foto lama.</small></label>
    <fieldset className="device-fields"><legend>Pilihan perangkat (opsional)</legend>
      <p className="muted">Atur harga untuk setiap pilihan, misalnya 1 Perangkat = Rp250.000 dan 2 Perangkat = Rp450.000. Jika harga dikosongkan, pilihan memakai harga dasar. Stok tetap digunakan bersama.</p>
      {devices.map((device, index) => <div className="device-editor-row" key={device.id}>
        <label>Nama pilihan<input name="device" aria-label={`Nama pilihan perangkat ${index + 1}`} placeholder="Contoh: 1 Perangkat" required maxLength={maxDeviceName} defaultValue={device.name} /></label>
        <label>Harga (Rp)<input name="devicePrice" aria-label={`Harga pilihan perangkat ${index + 1} (Rp)`} inputMode="numeric" pattern="(?:[0-9]+|[0-9]{1,3}(?:[.][0-9]{3})+)" title="Masukkan rupiah tanpa desimal, misalnya 250000 atau 250.000" placeholder="Harga dasar" maxLength={10} defaultValue={device.price} /></label>
        <button type="button" className="icon-button" aria-label={`Hapus pilihan perangkat ${index + 1}`} onClick={() => setDevices(devices.filter((item) => item.id !== device.id))}><Trash2 size={17} /></button>
      </div>)}
      <button type="button" className="button subtle small" disabled={devices.length >= maxDeviceOptions} onClick={() => setDevices([...devices, { id: nextDevice.current++, name: '' }])}><Plus size={16} /> Tambah Perangkat</button>
    </fieldset>
    <div className="checks"><label><input type="checkbox" name="active" defaultChecked={product.active ?? true} /> Tampilkan di katalog</label><label><input type="checkbox" name="featured" defaultChecked={product.featured ?? false} /> Produk pilihan</label><label><input type="checkbox" name="demo" defaultChecked={product.demo ?? false} /> Produk contoh (tidak bisa dibeli)</label></div>
    <ErrorNote message={error} /><button className="button primary full" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan Produk'}</button>
  </form>;
}

function OrderAdmin() {
  const [page, setPage] = useState(0);
  const [status, setStatus] = useState('');
  const [query, setQuery] = useState('');
  const [order, setOrder] = useState(null);
  const result = usePoll(`/admin/orders?${new URLSearchParams({ page, status, q: query })}`, 8000);
  return <section className="admin-section"><div className="panel-heading"><div><h2>Transaksi Pembeli</h2><p>Verifikasi screenshot dan cocokkan dengan dana yang masuk.</p></div></div>
    <div className="order-filter"><form className="search-field" onSubmit={(event) => { event.preventDefault(); setPage(0); setQuery(new FormData(event.currentTarget).get('q')); }}><Search size={17} /><input name="q" aria-label="Cari transaksi" placeholder="Nomor, pembeli, atau produk" maxLength="110" type="search" onChange={(event) => { if (!event.target.value) { setPage(0); setQuery(''); } }} /><button className="button subtle small">Cari</button></form><select value={status} aria-label="Filter status transaksi" onChange={(event) => { setPage(0); setStatus(event.target.value); }}><option value="">Semua status</option><option value="pending">Menunggu verifikasi</option><option value="approved">Terverifikasi</option><option value="rejected">Ditolak</option></select></div>
    <ErrorNote message={result.error} />
    {!result.data && !result.error && <Loading />}
    {result.data && (result.data.orders.length ? <div className="table-scroll"><table><thead><tr><th>Transaksi</th><th>Pembeli</th><th>Waktu</th><th>Total</th><th>Status</th><th>Bukti</th></tr></thead><tbody>{result.data.orders.map((item) => <tr key={item.id}><td><strong>{item.productName}</strong><small className="table-code" title={item.id}>{item.id}</small></td><td>{item.buyer}</td><td>{time(item.createdAt)}</td><td>{money(item.total)}</td><td><Status value={item.status} /></td><td><button className="button subtle small" onClick={() => setOrder(item)}><Eye size={16} /> Periksa</button></td></tr>)}</tbody></table></div> : <Empty icon={ClipboardList} title="Tidak ada transaksi" />)}
    <Pager page={page} more={result.data?.more} onChange={setPage} />
    {order && <Review order={order} close={() => setOrder(null)} saved={() => { setOrder(null); result.refresh(); }} />}
  </section>;
}

function Review({ order, close, saved }) {
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function save(event) {
    event.preventDefault(); setBusy(true); setError('');
    const form = new FormData(event.currentTarget);
    try { await api(`/admin/orders/${order.id}`, json('PATCH', { status, note: form.get('note'), fundsConfirmed: form.get('fundsConfirmed') === 'on' })); saved(); }
    catch (problem) { setError(problem.message); }
    finally { setBusy(false); }
  }
  return <Modal title="Detail Transaksi" onClose={() => { if (!busy) close(); }}>
    <div className="order-top"><div><span className="order-id">{order.id}</span><h3>{order.productName}</h3></div><Status value={order.status} /></div>
    <dl className="order-details"><dt>Pembeli</dt><dd>{order.buyer} {order.email && `· ${order.email}`}</dd><dt>ID / tujuan</dt><dd>{order.destination}</dd><dt>Waktu</dt><dd>{time(order.createdAt)}</dd><dt>Merchant</dt><dd>{order.merchant}</dd><dt>Total</dt><dd>{order.quantity} × {money(order.unitPrice)} = <strong>{money(order.total)}</strong></dd></dl>
    {order.devices?.length > 0 && <p className="muted managed-copy">Perangkat: {deviceSummary(order.devices)}</p>}
    <a className="proof-link" href={order.proofUrl} target="_blank" rel="noreferrer"><img src={order.proofUrl} alt="Screenshot bukti pembayaran pembeli" /><span><Eye size={16} /> Buka screenshot ukuran penuh</span></a>
    {order.note && <p className="inline-note">Catatan: {order.note}</p>}
    {order.status === 'pending' && <form className="stack" onSubmit={save}><p className="muted">Screenshot bukan konfirmasi dana masuk. Periksa mutasi rekening atau aplikasi merchant terlebih dahulu.</p><label>Keputusan<select required value={status} onChange={(event) => setStatus(event.target.value)}><option value="" disabled>Pilih hasil verifikasi</option><option value="approved">Verifikasi pembayaran</option><option value="rejected">Tolak bukti dan kembalikan stok</option></select></label><label>Catatan untuk pembeli<textarea name="note" required={status === 'rejected'} minLength={status === 'rejected' ? 3 : undefined} maxLength="500" rows="2" /></label>{status === 'approved' && <label className="check-alone"><input type="checkbox" name="fundsConfirmed" required /> Saya sudah mencocokkan dana masuk.</label>}<ErrorNote message={error} /><button className="button primary full" disabled={busy}>Simpan Keputusan</button></form>}
  </Modal>;
}

function Inbox() {
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const threads = usePoll(`/admin/threads?page=${page}`, 5000);
  const chat = usePoll(selected ? `/admin/threads/${selected}` : null, 3500);
  async function reply(form) {
    setBusy(true); setError('');
    try { const data = await api(`/admin/threads/${selected}`, { method: 'POST', body: form }); chat.refresh(data); threads.refresh(); return true; }
    catch (problem) { setError(problem.message); return false; }
    finally { setBusy(false); }
  }
  return <section className="admin-section"><div className="panel-heading"><div><h2>CS Center Live</h2><p>Percakapan yang meminta bantuan admin tampil paling atas.</p></div></div><ErrorNote message={threads.error} /><div className="inbox">
    <aside className="thread-list">{!threads.data && !threads.error && <Loading />}{threads.data?.threads.length === 0 && <Empty icon={Headset} title="Belum ada percakapan" />}{threads.data?.threads.map((thread) => <button key={thread.id} className={`thread ${selected === thread.id ? 'current' : ''}`} disabled={busy} onClick={() => { setSelected(thread.id); setError(''); }}><span><strong>{thread.name}</strong><small>{thread.email}</small><Status value={thread.status} /></span><ChevronRight size={17} /></button>)}<Pager page={page} more={threads.data?.more} onChange={setPage} /></aside>
    <div className="admin-conversation">{!selected ? <Empty icon={Headset} title="Pilih percakapan">Pilih akun pembeli untuk membaca dan membalas pesannya.</Empty> : <><ErrorNote message={error || chat.error} />{!chat.data && !chat.error && <Loading />}{chat.data?.thread && <><div className="conversation-title"><strong>{chat.data.thread.name}</strong><Status value={chat.data.thread.status} /></div><MessageList data={chat.data} admin /><Composer key={selected} onSend={reply} busy={busy} /></>}</>}</div>
  </div></section>;
}
