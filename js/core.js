/* DURIAN HOUSE — core.js: namespace DH, util, ikon, API (fetch ke GAS), modal, form generik, navigasi. */
(function () {
'use strict';
const DH = window.DH = { RENDER: {}, ACT: {}, HOOK: {} };

/* ---------- util ---------- */
const $ = DH.$ = (s, r) => (r || document).querySelector(s);
DH.$$ = (s, r) => Array.prototype.slice.call((r || document).querySelectorAll(s));
DH.noop = () => {};
DH.LS = {
  get(k, d) { try { const v = localStorage.getItem('dh_' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('dh_' + k, JSON.stringify(v)); } catch (e) { /* penuh/dinonaktifkan */ } }
};
const esc = DH.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
DH.rp = n => 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID');
DH.kgf = n => (Math.round(Number(n) * 100) / 100).toString().replace('.', ',') + ' kg';
const pad = DH.pad = n => ('0' + n).slice(-2);
const ymd = DH.ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
DH.hariIni = () => ymd(new Date());
DH.uuid = () => (window.crypto && crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));
DH.fmtTgl = (iso, jam) => {
  const d = new Date(iso); if (isNaN(d)) return '';
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) + (jam ? ' • ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) : '');
};
DH.fmtSlot = v => {
  const m = String(v).match(/^(\d{4})-(\d{2})-(\d{2}) (\d{2}:\d{2})$/); if (!m) return esc(v);
  return new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' }) + ' • ' + m[4];
};
DH.waLink = (no, teks) => 'https://wa.me/' + String(no || '').replace(/\D/g, '') + '?text=' + encodeURIComponent(teks || '');

/* ---------- ikon ---------- */
const ICONS = {
  menu: 'M4 6h16M4 12h16M4 18h16', bag: 'M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4zM3 6h18M16 10a4 4 0 0 1-8 0',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3', home: 'M3 10.5 12 3l9 7.5V21H3zM9 21v-6h6v6',
  tag: 'M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8zM7 7h.01', receipt: 'M4 2v20l3-2 3 2 3-2 3 2 3-2V2l-3 2-3-2-3 2-3-2zM8 8h8M8 12h8M8 16h5',
  heart: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z',
  plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', back: 'M15 18l-6-6 6-6', x: 'M18 6 6 18M6 6l12 12', check: 'M20 6 9 17l-5-5', copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  upload: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12', clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2',
  trash: 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6', edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
  moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z', lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4', chart: 'M3 3v18h18M7 14v4M12 8v10M17 11v7',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v3M12 19v3M4.9 4.9 7 7M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1',
  package: 'M16.5 9.4 7.5 4.2M21 16V8a2 2 0 0 0-1-1.7l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.7l7 4a2 2 0 0 0 2 0l7-4a2 2 0 0 0 1-1.7zM3.3 7 12 12l8.7-5M12 22V12',
  logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9', scale: 'M12 3v18M5 7l7-4 7 4M2 15l3-8 3 8a3 3 0 0 1-6 0zM16 15l3-8 3 8a3 3 0 0 1-6 0z',
  alert: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 8v4M12 16h.01',
  phone: 'M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.2a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z',
  file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h8', refresh: 'M21 12a9 9 0 0 1-15.5 6.3L3 16M3 12a9 9 0 0 1 15.5-6.3L21 8M3 21v-5h5M21 3v5h-5',
  sparkle: 'M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.9z', map: 'M12 22s8-7 8-13a8 8 0 1 0-16 0c0 6 8 13 8 13zM12 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  layers: 'M12 2 2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5', user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  wallet: 'M20 7H5a2 2 0 0 1 0-4h13v4zM3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1V8a1 1 0 0 0-1-1h-3M17 14h.01',
  printer: 'M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v8H6z', download: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3',
  filter: 'M22 3H2l8 9.5V19l4 2v-8.5L22 3z', bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0'
};
const ic = DH.ic = (n, cls) => '<svg class="ic ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true"><path d="' + (ICONS[n] || '') + '"/></svg>';

/* ---------- ilustrasi & foto ---------- */
const WARNA = { 'Musang King': ['#B9962B', '#FFD15C'], Montong: ['#8DA63A', '#FFE08A'], Bawor: ['#6F8F2E', '#F5B82E'], Lokal: ['#7C8A3A', '#F0C040'] };
let _duri = '';
const durianSvg = DH.durianSvg = jenis => {
  if (!_duri) { const p = []; for (let i = 0; i < 44; i++) { const a = Math.PI * 2 * i / 44, r = i % 2 ? 1 : 1.17; p.push((50 + Math.cos(a) * 30 * r).toFixed(1) + ',' + (52 + Math.sin(a) * 34 * r).toFixed(1)); } _duri = p.join(' '); }
  const c = WARNA[jenis] || WARNA.Lokal;
  return '<svg viewBox="0 0 100 104" role="img" aria-label="Ilustrasi durian ' + esc(jenis) + '"><polygon points="' + _duri + '" fill="' + c[0] + '" stroke="#3b4a12" stroke-width="1.5" stroke-linejoin="round"/><ellipse cx="50" cy="58" rx="17" ry="19" fill="' + c[1] + '"/><ellipse cx="45" cy="58" rx="4.5" ry="6.5" fill="#7a4b12"/><ellipse cx="57" cy="60" rx="4" ry="6" fill="#7a4b12"/></svg>';
};
DH.fotoUrl = (id, w) => 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(id) + '&sz=w' + (w || 800);
DH.thumb = (g, big, cls) => '<div class="thumb' + (big ? ' big' : '') + (cls ? ' ' + cls : '') + '">' + (g.foto ? '<img src="' + esc(DH.fotoUrl(g.foto)) + '" alt="' + esc(g.jenis) + '" loading="lazy" decoding="async" data-jenis="' + esc(g.jenis) + '">' : durianSvg(g.jenis)) + '</div>';

/* ---------- state bersama ---------- */
DH.GAS_URL = (window.DH_CONFIG || {}).GAS_URL || '';
DH.HAS_GAS = /^https:\/\/script\.google\.com\/(a\/macros\/[^/]+\/|macros\/)s\/[^/]+\/exec$/.test(DH.GAS_URL);
DH.S = { view: 'home', prev: 'home', staf: { token: '', user: '', peran: '', tab: '', d: {}, muat: {} } };
DH.CAT = DH.LS.get('katalog', { produk: [], pengaturan: {} });
DH.set = k => (DH.CAT.pengaturan || {})[k] || '';

/* ---------- API (fetch → GAS). POST text/plain agar bebas preflight CORS ---------- */
const _antri = {};
DH.api = function (action, data, ok, fail, opt) {
  opt = opt || {};
  const onFail = fail || (x => DH.toast(x.message || 'Terjadi kesalahan.', 'bad'));
  if (!DH.HAS_GAS) { onFail({ message: 'URL backend belum diisi. Buka js/config.js dan isi GAS_URL.' }); return; }
  // Permintaan katalog yang bersamaan digabung menjadi satu (hemat kuota & tidak saling timpa).
  const gabung = action === 'getCatalog';
  if (gabung) { if (_antri.kat) { _antri.kat.push([ok || DH.noop, onFail]); return; } _antri.kat = [[ok || DH.noop, onFail]]; }
  const semua = (i, a, b) => { const l = _antri.kat; _antri.kat = null; l.forEach(p => p[i](a, b)); };
  const sukses = (d, r) => gabung ? semua(0, d, r) : (ok || DH.noop)(d, r);
  const gagal = x => gabung ? semua(1, x) : onFail(x);
  let coba = 0;
  const jalan = () => {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), opt.timeout || 45000);
    const req = gabung
      ? fetch(DH.GAS_URL + '?action=getCatalog', { signal: ctl.signal })
      : fetch(DH.GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: action, data: data || {}, token: opt.publik ? '' : DH.S.staf.token }), signal: ctl.signal });
    req.then(r => r.json()).then(r => {
      clearTimeout(timer);
      if (r && r.success) { sukses(r.data, r); return; }
      if (r && r.code === 'SESI' && DH.S.staf.token) { DH.HOOK.sesiHabis && DH.HOOK.sesiHabis(); return; }
      gagal(r || { message: 'Respon kosong.' });
    }, e => {
      clearTimeout(timer);
      if (gabung && coba++ < 1 && !(e && e.name === 'AbortError')) { setTimeout(jalan, 600); return; }   // GET aman diulang sekali
      gagal({ jaringan: true, message: e && e.name === 'AbortError' ? 'Server terlalu lama merespons. Coba lagi.' : 'Koneksi gagal. Periksa internet Anda.' });
    });
  };
  jalan();
};

/* ---------- toast & modal ---------- */
DH.toast = (msg, type) => {
  const t = document.createElement('div');
  t.className = 'toast ' + (type || '');
  t.innerHTML = (type === 'bad' ? ic('alert', 'sm') : ic('check', 'sm')) + '<span>' + esc(msg) + '</span>';
  $('#toasts').appendChild(t); setTimeout(() => t.remove(), 3600);
};
let _fokus = null;
DH.openModal = (html, label, lebar) => {
  DH.closeModal(true); _fokus = document.activeElement;
  const o = document.createElement('div'); o.className = 'overlay';
  o.innerHTML = '<div class="sheet' + (lebar ? ' ' + lebar : '') + '" role="dialog" aria-modal="true" aria-label="' + esc(label || 'Dialog') + '">' + html + '</div>';
  o.addEventListener('mousedown', e => { if (e.target === o) DH.closeModal(); });
  $('#modal-root').appendChild(o);
  const f = o.querySelector('input:not([type=file]):not([type=hidden]),select,textarea') || o.querySelector('[data-act="closeModal"]'); if (f) f.focus();
  return o;
};
DH.closeModal = silent => { $('#modal-root').innerHTML = ''; if (!silent && _fokus && _fokus.focus) { try { _fokus.focus(); } catch (e) { /* elemen hilang */ } } };
DH.mHead = t => '<div class="sheet-head"><h3 class="h-sm">' + esc(t) + '</h3><button class="icon-btn glass" data-act="closeModal" aria-label="Tutup">' + ic('x') + '</button></div>';
DH.tanya = (msg, label, onYes, bahaya) => {
  DH.openModal(DH.mHead('Konfirmasi') + '<p>' + esc(msg) + '</p><div class="row"><button class="btn btn-ghost grow" data-act="closeModal">Batal</button><button class="btn ' + (bahaya === false ? 'btn-gold' : 'btn-danger') + ' grow" id="cfYes">' + esc(label) + '</button></div>', 'Konfirmasi');
  $('#cfYes').addEventListener('click', () => { DH.closeModal(); onYes(); });
};
DH.copyText = t => {
  const ok = () => DH.toast('Tersalin: ' + t, 'ok');
  const fb = () => { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); ok(); } catch (e) { DH.toast('Salin manual: ' + t); } a.remove(); };
  navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(t).then(ok, fb) : fb();
};
DH.unduh = (nama, base64, mime) => {
  try {
    const b = atob(base64), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([u], { type: mime || 'application/pdf' })); a.download = nama;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    DH.toast('Diunduh: ' + nama, 'ok');
  } catch (e) { DH.toast('Unduhan gagal.', 'bad'); }
};
/** Perkecil gambar di HP sebelum dikirim (PRD §5.8: maks 2 MB). */
DH.kompres = (file, maks) => new Promise((res, rej) => {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return rej(new Error('Format harus JPG, PNG, atau WEBP.'));
  if (file.size > 20e6) return rej(new Error('Berkas terlalu besar.'));
  const fr = new FileReader();
  fr.onerror = () => rej(new Error('Gagal membaca berkas.'));
  fr.onload = () => {
    const img = new Image(); img.onerror = () => rej(new Error('Gambar tidak valid.'));
    img.onload = () => {
      const s = Math.min(1, (maks || 1400) / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      let q = 0.82, d = c.toDataURL('image/jpeg', q); while (d.length > 2800000 && q > 0.3) { q -= 0.1; d = c.toDataURL('image/jpeg', q); }
      res(d);
    };
    img.src = fr.result;
  };
  fr.readAsDataURL(file);
});

/* ---------- form generik ---------- */
/** spec: {judul, fields:[{k,label,type,req,opts:[[v,label]],hint,step,min,max,maxlength,tipe}], nilai, tombol, simpan(vals, selesai, gagal)} */
DH.bukaForm = spec => {
  const v = spec.nilai || {};
  const f = spec.fields.map(x => {
    const val = v[x.k] === undefined || v[x.k] === null ? '' : v[x.k], id = 'f_' + x.k, req = x.req ? ' required' : '', lb = '<label for="' + id + '">' + esc(x.label) + '</label>', hint = x.hint ? '<span class="tiny muted">' + esc(x.hint) + '</span>' : '';
    if (x.type === 'switch') { const on = val === true || val === 'TRUE' || val === 'true'; return '<div class="row between"><span class="lbl">' + esc(x.label) + '</span><button type="button" class="switch" role="switch" id="' + id + '" data-k="' + x.k + '" aria-checked="' + on + '" data-act="swForm" aria-label="' + esc(x.label) + '"></button></div>'; }
    if (x.type === 'textarea') return '<div class="field">' + lb + '<textarea class="inp" id="' + id + '" data-k="' + x.k + '" maxlength="' + (x.maxlength || 300) + '">' + esc(val) + '</textarea>' + hint + '</div>';
    if (x.type === 'select') return '<div class="field">' + lb + '<select class="inp" id="' + id + '" data-k="' + x.k + '"' + req + '>' + x.opts.map(o => '<option value="' + esc(o[0]) + '"' + (String(val) === String(o[0]) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>' + hint + '</div>';
    if (x.type === 'foto') return '<div class="field">' + lb + '<div class="row"><div class="thumb" style="width:72px;aspect-ratio:1;flex-shrink:0" id="pv_' + x.k + '">' + (val ? '<img src="' + esc(DH.fotoUrl(val, 300)) + '" alt="">' : durianSvg('Lokal')) + '</div><input type="file" id="' + id + '_f" accept="image/jpeg,image/png,image/webp" data-foto="' + x.k + '" data-tipe="' + (x.tipe || 'produk') + '" class="inp"></div><input type="hidden" data-k="' + x.k + '" value="' + esc(val) + '">' + hint + '</div>';
    return '<div class="field">' + lb + '<input class="inp" id="' + id + '" data-k="' + x.k + '" type="' + (x.type || 'text') + '"' + (x.type === 'number' ? ' step="' + (x.step || 'any') + '" inputmode="decimal"' : '') + (x.min !== undefined ? ' min="' + x.min + '"' : '') + (x.max !== undefined ? ' max="' + x.max + '"' : '') + (x.list ? ' list="' + x.list + '"' : '') + ' maxlength="' + (x.maxlength || 200) + '" value="' + esc(val) + '"' + (x.type === 'password' ? ' autocomplete="new-password"' : '') + req + '>' + hint + '</div>';
  }).join('');
  const o = DH.openModal(DH.mHead(spec.judul) + '<form class="col" style="gap:12px" id="genForm">' + f + '<div id="genErr"></div><button class="btn btn-gold" type="submit" id="genBtn">' + esc(spec.tombol || 'Simpan') + '</button></form>', spec.judul);
  $('#genForm', o).addEventListener('submit', e => {
    e.preventDefault();
    const vals = {}; DH.$$('[data-k]', o).forEach(el => { vals[el.dataset.k] = el.getAttribute('role') === 'switch' ? el.getAttribute('aria-checked') === 'true' : el.value; });
    const b = $('#genBtn', o); b.disabled = true; b.innerHTML = '<span class="spin"></span> Menyimpan…'; // cegah klik ganda (PRD §5.8)
    spec.simpan(vals, () => DH.closeModal(), msg => { b.disabled = false; b.textContent = spec.tombol || 'Simpan'; $('#genErr', o).innerHTML = '<p class="err-msg">' + ic('alert', 'sm') + esc(msg) + '</p>'; });
  });
  return o;
};

/* ---------- tema & navigasi ---------- */
DH.theme = () => document.documentElement.getAttribute('data-theme') || 'dark';
DH.setTheme = t => { document.documentElement.setAttribute('data-theme', t); DH.LS.set('theme', t); };
DH.PAGES = ['home', 'promo', 'orders', 'fav', 'detail', 'cart', 'staf'];
/** Versi data klien. Halaman dirender ulang HANYA bila versinya berubah (halaman yang sama = 0 ms, tanpa kedip gambar). */
DH.ver = 0; DH.rendered = {}; DH.scroll = {};
DH.bump = () => { DH.ver++; };
DH.draw = v => { DH.RENDER[v](); DH.rendered[v] = DH.ver; };   // render + catat versi (tidak dirender ulang sampai data berubah)
DH.idle = fn => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 250));
const SELALU = ['detail', 'cart', 'staf'];   // bergantung waktu/state sesaat → selalu segar
DH.go = (v) => {
  const S = DH.S;
  DH.scroll[S.view] = window.scrollY;
  if (v !== S.view && !['detail', 'cart'].includes(S.view)) S.prev = S.view;
  S.view = v;
  DH.PAGES.forEach(p => $('#page-' + p).classList.toggle('active', p === v));
  if (SELALU.indexOf(v) > -1 || DH.rendered[v] !== DH.ver) { (DH.RENDER[v] || DH.noop)(); DH.rendered[v] = DH.ver; }
  DH.renderChrome();
  window.scrollTo(0, SELALU.indexOf(v) > -1 ? 0 : (DH.scroll[v] || 0));
  if (DH.HOOK.afterGo) DH.HOOK.afterGo(v);
};
DH.back = () => DH.go(DH.S.prev && !['detail', 'cart'].includes(DH.S.prev) ? DH.S.prev : 'home');
/** Pra-render halaman lain saat browser menganggur → klik pertama ke tab mana pun sudah siap (instan). */
DH.prerender = () => DH.idle(() => ['promo', 'orders', 'fav'].forEach(v => { if (DH.rendered[v] !== DH.ver && DH.S.view !== v) { DH.RENDER[v] && DH.RENDER[v](); DH.rendered[v] = DH.ver; } }));
// thumb: gambar pertama (di layar) dimuat segera; sisanya lazy
DH.thumb = (g, big, cls, awal) => '<div class="thumb' + (big ? ' big' : '') + (cls ? ' ' + cls : '') + '">' + (g.foto ? '<img src="' + esc(DH.fotoUrl(g.foto)) + '" alt="' + esc(g.jenis) + '" ' + (awal ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"') + ' decoding="async" data-jenis="' + esc(g.jenis) + '">' : durianSvg(g.jenis)) + '</div>';
})();
