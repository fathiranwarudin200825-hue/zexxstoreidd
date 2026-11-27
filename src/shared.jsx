import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowLeft, ArrowRight, Bot, FileText, Gamepad2, Headphones, LoaderCircle, Paperclip, Send, Smartphone, Ticket, UserRound, X } from 'lucide-react';

export const imageAccept = 'image/png,image/jpeg,image/webp';
export const categoryIcons = { gamepad: Gamepad2, headphones: Headphones, ticket: Ticket, smartphone: Smartphone };
export const statuses = { pending: 'Menunggu Verifikasi', approved: 'Terverifikasi', rejected: 'Ditolak' };
export const chatStatuses = { bot: 'Asisten Bot', waiting: 'Menunggu Admin', live: 'Terhubung ke Admin' };
export const money = (value) => `Rp${new Intl.NumberFormat('id-ID').format(value)}`;
export const deviceSummary = (devices) => devices.map(({ name, quantity, unitPrice }) => `${name} × ${quantity}${unitPrice == null ? '' : ` (${money(unitPrice)}/item)`}`).join(', ');
const jakartaTime = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'long', timeStyle: 'medium' });
export const time = (value) => `${jakartaTime.format(new Date(value))} WIB`;

export async function api(path, options = {}) {
  const response = await fetch(`/api${path}`, { credentials: 'same-origin', ...options });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw Object.assign(new Error(data?.error || 'Layanan belum dapat diakses. Coba lagi sebentar.'), { status: response.status });
  return data;
}

export const json = (method, data) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
export const media = (source, width = 640) => source?.startsWith('/img/') ? `/.netlify/images?url=${encodeURIComponent(source)}&w=${width}&fm=webp` : source;

export function Media({ source, width, ...props }) {
  return <img {...props} src={media(source, width)} onError={(event) => { if (source && event.currentTarget.getAttribute('src') !== source) event.currentTarget.src = source; }} />;
}

export function GoogleIcon() {
  return <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.7-.4-4H24v7.6h11a9.4 9.4 0 0 1-4.1 6.1v5h6.6c3.8-3.5 6.1-8.6 6.1-14.7Z"/><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.6-5c-1.8 1.2-4.2 2-6.9 2-5.3 0-9.8-3.6-11.4-8.5H5.8v5.2A20 20 0 0 0 24 44Z"/><path fill="#FBBC05" d="M12.6 27.7a12 12 0 0 1 0-7.4v-5.2H5.8a20 20 0 0 0 0 17.8l6.8-5.2Z"/><path fill="#EA4335" d="M24 11.8c3 0 5.7 1 7.8 3l5.8-5.7A19.3 19.3 0 0 0 24 4 20 20 0 0 0 5.8 15.1l6.8 5.2c1.6-4.9 6.1-8.5 11.4-8.5Z"/></svg>;
}

export function ErrorNote({ message }) {
  return message ? <div className="error-note" role="alert"><AlertCircle size={17} /> <span>{message}</span></div> : null;
}

export function Empty({ icon: Icon = FileText, title, children }) {
  return <div className="empty-state"><span className="feature-icon"><Icon size={23} /></span><h3>{title}</h3>{children && <p>{children}</p>}</div>;
}

export function Loading() {
  return <div className="loading" role="status"><LoaderCircle size={21} /> Memuat…</div>;
}

export function Status({ value }) {
  return <span className={`status ${value}`}><i />{statuses[value] || chatStatuses[value] || value}</span>;
}

export function Pager({ page, more, onChange }) {
  return (page > 0 || more) && <div className="pager"><button className="button subtle small" disabled={page === 0} onClick={() => onChange(page - 1)}><ArrowLeft size={15} /> Sebelumnya</button><span>Halaman {page + 1}</span><button className="button subtle small" disabled={!more} onClick={() => onChange(page + 1)}>Berikutnya <ArrowRight size={15} /></button></div>;
}

export function Modal({ title, children, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog ref={ref} className="modal" onCancel={(event) => { event.preventDefault(); onClose(); }} onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="modal-inner"><div className="modal-head"><h2>{title}</h2><button type="button" className="icon-button" onClick={onClose} aria-label="Tutup"><X size={20} /></button></div>{children}</div>
  </dialog>;
}

export function usePoll(path, delay = 0) {
  const [state, setState] = useState({ path: '', data: null, error: '' });
  const generation = useRef(() => {});
  useEffect(() => {
    if (!path) return;
    let active = true;
    let running = false;
    let refreshQueued = false;
    let revision = 0;
    const load = async () => {
      if (running) return;
      const current = revision;
      running = true;
      try {
        const data = await api(path);
        if (active && current === revision) setState({ path, data, error: '' });
      } catch (error) {
        if (active && current === revision) setState((previous) => ({ path, data: previous.path === path ? previous.data : null, error: error.message }));
      } finally {
        running = false;
        if (active && refreshQueued) { refreshQueued = false; load(); }
      }
    };
    generation.current = (data) => {
      if (data) { revision++; refreshQueued = false; setState({ path, data, error: '' }); }
      else if (running) { revision++; refreshQueued = true; }
      else load();
    };
    load();
    const tick = delay && setInterval(() => { if (!document.hidden) load(); }, delay);
    return () => { active = false; clearInterval(tick); generation.current = () => {}; };
  }, [path, delay]);
  return { data: state.path === path ? state.data : null, error: state.path === path ? state.error : '', refresh: (data) => generation.current(data) };
}

export function MessageList({ data, admin = false }) {
  const list = useRef(null);
  const last = data?.messages?.at(-1)?.id;
  useEffect(() => { if (list.current) list.current.scrollTop = list.current.scrollHeight; }, [last, data?.thread?.id]);
  const items = [...(!admin && data?.greeting ? [{ id: 'welcome', author: 'bot', body: data.greeting }] : []), ...(data?.messages || [])];
  return <div className="messages" ref={list} role="log" aria-label="Pesan percakapan">
    {items.map((item) => {
      const mine = item.author === (admin ? 'admin' : 'buyer');
      const label = mine ? 'Anda' : item.author === 'bot' ? 'Zexx Bot' : item.author === 'admin' ? 'Admin ZEXX' : data?.thread?.name || 'Pembeli';
      return <div key={item.id} className={`message ${mine ? 'mine' : ''}`}>
        {!mine && <span className="message-icon">{item.author === 'bot' ? <Bot size={16} /> : <UserRound size={16} />}</span>}
        <div className="message-body"><strong>{label}</strong>{item.body && <p>{item.body}</p>}{item.attachment && <a className="attachment" href={item.attachment.url} target="_blank" rel="noreferrer"><Paperclip size={14} />{item.attachment.name}</a>}{item.createdAt && <small>{time(item.createdAt)}</small>}</div>
      </div>;
    })}
  </div>;
}

export function Composer({ onSend, busy }) {
  const [file, setFile] = useState('');
  const input = useRef(null);
  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (await onSend(new FormData(form))) { form.reset(); setFile(''); }
  }
  return <form className="composer" onSubmit={submit}>
    {file && <div className="queued-file"><Paperclip size={14} /> {file}<button type="button" className="icon-button" aria-label="Hapus lampiran" onClick={() => { input.current.value = ''; setFile(''); }}><X size={15} /></button></div>}
    <div className="compose-line"><label className="icon-button attach-toggle" title="Lampirkan gambar atau PDF"><Paperclip size={19} /><input ref={input} className="sr-only" type="file" name="attachment" accept={`${imageAccept},application/pdf`} aria-label="Lampirkan gambar atau PDF" onChange={(event) => setFile(event.target.files[0]?.name || '')} /></label>
    <input aria-label="Tulis pesan" name="body" placeholder="Tulis pesan…" maxLength="1500" /><button type="submit" className="button primary send" disabled={busy} aria-label="Kirim pesan"><Send size={17} /></button></div>
  </form>;
}
