import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { getSettings, getUser, handleAuthCallback, logout, oauthLogin } from '@netlify/identity';
import { ArrowRight, ChevronDown, CircleHelp, Clock3, Headset, Home, LayoutGrid, LogOut, Menu, MessageSquareMore, Search, Shield, UserRound, X } from 'lucide-react';
import { Admin } from './admin';
import { History, Store } from './store';
import { api, Composer, ErrorNote, GoogleIcon, Loading, MessageList, Status, usePoll } from './shared';
import { storefrontDefaults } from './storefront';
import './styles.css';

const navItems = [{ label: 'Beranda', icon: Home, target: '/' }, { label: 'Produk', icon: LayoutGrid, target: '/#produk' }, { label: 'Riwayat', icon: Clock3, target: '/riwayat' }, { label: 'Bantuan', icon: CircleHelp, target: 'chat' }];

function Brand({ brand, onClick }) {
  return <a className="brand" href="/" onClick={onClick}><img src={brand.image} alt="" width="38" height="38" /><span>{brand.name}{brand.accent && <span> {brand.accent}</span>}{brand.tagline && <small>{brand.tagline}</small>}</span></a>;
}

function App() {
  const [route, setRoute] = useState(location.pathname);
  const [section, setSection] = useState(location.hash);
  const [chat, setChat] = useState(false);
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [account, setAccount] = useState(false);
  const [menu, setMenu] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const search = useRef(null);
  const accountWrap = useRef(null);
  const catalog = usePoll('/catalog', 30000);
  const storefront = catalog.data?.storefront || storefrontDefaults;

  function navigate(path, focus = false) {
    const url = new URL(path, location.origin);
    if (location.pathname + location.hash !== url.pathname + url.hash) history.pushState(null, '', path);
    setRoute(url.pathname); setSection(url.hash); setMenu(false); setAccount(false);
    if (url.hash) requestAnimationFrame(() => { document.getElementById(url.hash.slice(1))?.scrollIntoView({ block: 'start' }); if (focus) search.current?.focus({ preventScroll: true }); });
    else window.scrollTo(0, 0);
  }

  useEffect(() => {
    const sync = () => { setRoute(location.pathname); setSection(location.hash); if (location.hash === '#produk') requestAnimationFrame(() => document.getElementById('produk')?.scrollIntoView()); };
    window.addEventListener('popstate', sync);
    window.addEventListener('hashchange', sync);
    let mounted = true;
    async function initialize() {
      try {
        const oauthHash = new URLSearchParams(location.hash.slice(1));
        if (oauthHash.has('error') || oauthHash.has('error_description')) {
          history.replaceState(null, '', location.pathname);
          setAuthError('Login Google dibatalkan atau gagal. Coba lagi.');
        }
        const callback = await handleAuthCallback();
        if (callback && callback.type !== 'oauth') await logout();
        else await getUser();
        if (!mounted) return;
        const { user: current } = await api('/session');
        if (!mounted) return;
        setUser(current);
        if (callback?.type === 'oauth') {
          const intent = sessionStorage.getItem('zexx_oauth_return');
          sessionStorage.removeItem('zexx_oauth_return');
          if (!current) setAuthError('Akun Google belum dapat diverifikasi. Masuk kembali dengan Google.');
          else if (intent === 'chat') setChat(true);
          else if (intent === '/admin' || intent === '/riwayat') navigate(intent);
        }
      } catch {
        if (mounted) {
          if (new URLSearchParams(location.hash.slice(1)).has('access_token')) history.replaceState(null, '', location.pathname);
          setAuthError('Sesi Google belum dapat dimuat. Silakan coba masuk kembali.');
        }
      } finally { if (mounted) setReady(true); }
    }
    initialize();
    if (location.hash === '#produk') sync();
    return () => { mounted = false; window.removeEventListener('popstate', sync); window.removeEventListener('hashchange', sync); };
  }, []);

  useEffect(() => {
    if (!account) return;
    const close = (event) => { if (event.key === 'Escape' || event.type === 'pointerdown' && !accountWrap.current?.contains(event.target)) setAccount(false); };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', close); };
  }, [account]);

  async function login(intent = route) {
    if (authBusy) return;
    setAuthBusy(true); setAuthError('');
    try {
      const settings = await getSettings();
      if (!settings.providers.google) { setAuthError('Login Google belum diaktifkan untuk toko ini. Pembelian tetap bisa dilakukan sebagai tamu.'); setAuthBusy(false); return; }
      sessionStorage.setItem('zexx_oauth_return', intent);
      oauthLogin('google');
    } catch (error) {
      if (error.message !== 'Redirecting to OAuth provider') { setAuthError('Layanan login Google belum tersedia. Coba lagi nanti.'); setAuthBusy(false); }
    }
  }

  async function signOut() {
    try { await logout(); setUser(null); setAccount(false); setChat(false); }
    catch { setAuthError('Belum berhasil keluar. Coba lagi.'); }
  }
  function openChat() { setMenu(false); setChat(true); }
  function navActive(target) { return target === 'chat' ? chat : target === '/#produk' ? route === '/' && section === '#produk' : target === '/' ? route === '/' && section !== '#produk' : route === target; }
  function follow(event, target) { if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return; event.preventDefault(); navigate(target); }

  return <>
    <a className="skip-link" href="#main">Lewati ke konten</a>
    <header className="site-header"><div className="container header-layout">
      <Brand brand={storefront.brand} onClick={(event) => follow(event, '/')} />
      <nav aria-label="Navigasi utama" className={`main-nav ${menu ? 'expanded' : ''}`}>
        {navItems.map(({ label, icon: Icon, target }) => target === 'chat' ? <button className={navActive(target) ? 'active' : ''} key={target} onClick={openChat}><Icon size={16} />{label}</button> : <a className={navActive(target) ? 'active' : ''} key={target} href={target} onClick={(event) => follow(event, target)}><Icon size={16} />{label}</a>)}
      </nav>
      <div className="header-actions"><button className="icon-button nav-search" aria-label="Cari produk" onClick={() => navigate('/#produk', true)}><Search size={20} /></button><span className="header-separator" />
        <div className="account-wrap" ref={accountWrap}>
          {user ? <button className="button account-button" aria-expanded={account} onClick={() => setAccount(!account)}><UserRound size={17} /><span>{user.admin ? 'Admin' : user.name.split(' ')[0]}</span><ChevronDown size={14} /></button> : <button className="button google" onClick={() => login()} disabled={authBusy}><GoogleIcon /><span>Masuk Google</span></button>}
          {account && <div className="account-menu"><strong>{user.name}</strong><small>{user.email}</small>{user.admin && <a href="/admin" onClick={(event) => follow(event, '/admin')}><Shield size={16} /> Panel Admin</a>}<button onClick={signOut}><LogOut size={16} /> Keluar</button></div>}
        </div><button className="icon-button menu-toggle" aria-label={menu ? 'Tutup navigasi' : 'Buka navigasi'} aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? <X size={23} /> : <Menu size={23} />}</button>
      </div>
    </div></header>
    {authError && !chat && <div className="container auth-alert"><ErrorNote message={authError} /><button className="icon-button" aria-label="Tutup pesan" onClick={() => setAuthError('')}><X size={16} /></button></div>}
    {route === '/admin' ? <Admin user={user} ready={ready} login={() => login('/admin')} onCatalogRefresh={catalog.refresh} /> : route === '/riwayat' ? <History key={user?.id || 'guest'} user={user} login={() => login('/riwayat')} goShop={() => navigate('/#produk')} /> : <Store user={user} openChat={openChat} navigate={navigate} catalog={catalog} onCatalogRefresh={catalog.refresh} focusSearch={search} />}
    <footer className="footer"><div className="container footer-inner"><div><Brand brand={storefront.brand} onClick={(event) => follow(event, '/')} />{storefront.footer.description && <p>{storefront.footer.description}</p>}</div><div className="footer-links"><a href="/riwayat" onClick={(event) => follow(event, '/riwayat')}>Riwayat</a><button onClick={openChat}>Pusat Bantuan</button><a href="/admin" onClick={(event) => follow(event, '/admin')}>Panel Admin</a></div><small>© {new Date().getFullYear()} {[storefront.brand.name, storefront.brand.accent].filter(Boolean).join(' ')}</small></div></footer>
    {chat ? <Chat user={user} authError={authError} ready={ready} authBusy={authBusy} login={() => login('chat')} close={() => { setChat(false); setAuthError(''); }} /> : <button className="chat-toggle" onClick={openChat} aria-label="Buka CS Center Live"><MessageSquareMore size={23} /><span>CS Center Live</span><i /></button>}
  </>;
}

function Chat({ user, ready, authError, authBusy, login, close }) {
  const result = usePoll(user ? '/chat/thread' : null, 3500);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function send(form) {
    if (busy) return false;
    setBusy(true); setError('');
    try { result.refresh(await api('/chat/thread', { method: 'POST', body: form })); return true; }
    catch (problem) { setError(problem.message); return false; }
    finally { setBusy(false); }
  }
  function quick(key, value) { const data = new FormData(); data.set(key, value); send(data); }
  return <aside className="chat-panel" role="region" aria-label="CS Center Live"><header className="chat-head"><div className="live-icon"><Headset size={24} /></div><div><strong>CS Center Live</strong><small>{user ? <Status value={result.data?.thread?.status || 'bot'} /> : 'Bantuan ZEXX STORE'}</small></div><button className="icon-button" onClick={close} aria-label="Tutup CS Center"><X size={20} /></button></header>
    {!ready ? <Loading /> : !user ? <div className="chat-gate"><span className="feature-icon"><MessageSquareMore size={26} /></span><h3>Hai! Butuh bantuan?</h3><p>Masuk dengan Google untuk tanya Zexx Bot, mengirim file, atau ngobrol langsung dengan admin.</p><ErrorNote message={authError} /><button disabled={authBusy} className="button google full" onClick={login}><GoogleIcon /> {authBusy ? 'Membuka Google…' : 'Masuk dengan Google'}</button></div> : <>
      {!result.data && !result.error && <Loading />}
      <ErrorNote message={error || result.error} />
      <MessageList data={result.data} />
      {result.data && (!result.data.thread || result.data.thread.status === 'bot') && <div className="chat-quick"><button className="button subtle small" disabled={busy} onClick={() => quick('body', 'Bagaimana cara bayar QRIS?')}>Cara Bayar</button><button className="button subtle small" disabled={busy} onClick={() => quick('body', 'Cek status transaksi')}>Cek Transaksi</button><button className="button primary small" disabled={busy} onClick={() => quick('handoff', 'true')}>Hubungi Admin <ArrowRight size={14} /></button></div>}
      <Composer onSend={send} busy={busy} />
    </>}
  </aside>;
}

createRoot(document.getElementById('root')).render(<App />);
