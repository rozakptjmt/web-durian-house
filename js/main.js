/* DURIAN HOUSE — main.js: chrome (topbar/nav), menu, event delegation, katalog, inisialisasi. */
(function () {
'use strict';
const { $, $$, esc, ic, S, ACT, api, toast, go, LS } = DH, ST = S.staf, FORMS = DH.FORMS = DH.FORMS || {};

/* ---------- chrome ---------- */
const TABS = [['home', 'Beranda', 'home'], ['promo', 'Promo', 'tag'], ['orders', 'Pesanan', 'receipt'], ['fav', 'Favorit', 'heart']];
DH.renderChrome = function () {
  const v = S.view, tb = $('#topbar'); document.body.classList.toggle('staf-mode', v === 'staf');
  if (v === 'staf') {
    tb.innerHTML = '<div class="row"><span class="h-sm">' + esc(DH.set('NAMA_TOKO') || 'DURIAN HOUSE') + '</span><span class="chip ' + (ST.peran === 'owner' ? '' : 'soft') + '">' + esc(ST.peran) + '</span><span class="tiny muted">' + esc(ST.user) + '</span></div>' +
      '<div class="row"><button class="icon-btn glass" data-act="themeToggle" aria-label="Ganti tema">' + ic(DH.theme() === 'dark' ? 'sun' : 'moon') + '</button><button class="icon-btn glass" data-act="gantiPin" aria-label="Ganti PIN">' + ic('lock') + '</button><button class="pill-btn glass" data-act="stafKeluar">' + ic('logout', 'sm') + 'Keluar</button></div>';
  } else if (v === 'detail' || v === 'cart') {
    const fav = v === 'detail' && S.fav.includes(S.d.jenis);
    tb.innerHTML = '<button class="icon-btn glass" data-act="back" aria-label="Kembali">' + ic('back') + '</button><h1 class="h-sm grow trunc" style="text-align:center">' + (v === 'cart' ? 'Keranjang &amp; Checkout' : esc(S.d.jenis)) + '</h1>' +
      (v === 'detail' ? '<button class="icon-btn glass fav-btn' + (fav ? ' on' : '') + '" style="margin:0" data-act="fav" data-j="' + esc(S.d.jenis) + '" aria-label="' + (fav ? 'Hapus dari favorit' : 'Tambah ke favorit') + '" aria-pressed="' + !!fav + '">' + ic('heart', fav ? 'fill' : '') + '</button>' : '<span style="width:44px"></span>');
  } else {
    tb.innerHTML = '<button class="icon-btn glass" data-act="menu" aria-label="Buka menu">' + ic('menu') + '</button><button class="pill-btn glass" data-act="go" data-v="cart" aria-label="Lihat keranjang, ' + DH.cartCount() + ' buah">' + ic('bag', 'sm gold') + 'Keranjang<span class="badge num">' + DH.cartCount() + '</span></button>';
  }
  const aktif = v === 'detail' ? 'home' : v, tunggu = DH.pendingOrders();
  $('#bottomNav').innerHTML = TABS.map(t => '<button class="nav-item' + (aktif === t[0] ? ' on' : '') + '" data-act="go" data-v="' + t[0] + '"' + (aktif === t[0] ? ' aria-current="page"' : '') + '>' + ic(t[2], 'lg') + t[1] + (t[0] === 'orders' && tunggu ? '<span class="dotb num">' + tunggu + '</span>' : '') + '</button>').join('');
};
ACT.go = d => go(d.v); ACT.back = DH.back; ACT.closeModal = () => DH.closeModal(); ACT.copy = d => DH.copyText(d.v);
ACT.swForm = (d, el) => el.setAttribute('aria-checked', el.getAttribute('aria-checked') !== 'true');
ACT.themeToggle = () => { DH.setTheme(DH.theme() === 'dark' ? 'light' : 'dark'); DH.renderChrome(); if ($('#modal-root .sheet') && S.view !== 'staf') ACT.menu(); };
ACT.menu = () => DH.openModal(DH.mHead(DH.set('NAMA_TOKO') || 'DURIAN HOUSE') + '<p class="muted">' + esc(DH.set('TAGLINE')) + '</p>' +
  '<div class="row between glass card" style="padding:12px 16px"><span class="row">' + ic(DH.theme() === 'dark' ? 'moon' : 'sun') + 'Mode ' + (DH.theme() === 'dark' ? 'Gelap' : 'Terang') + '</span><button class="switch" role="switch" aria-checked="' + (DH.theme() === 'dark') + '" data-act="themeToggle" aria-label="Mode gelap"></button></div>' +
  '<div class="glass card col" style="gap:6px"><span class="row">' + ic('map', 'sm') + '<b>Alamat Pengambilan</b></span><span class="muted small">' + esc(DH.set('ALAMAT')) + '</span></div>' +
  '<a class="btn btn-ghost" target="_blank" rel="noopener" href="' + esc(DH.waLink(DH.set('WA_TOKO'), 'Halo, saya ingin bertanya tentang durian.')) + '">' + ic('phone', 'sm') + 'Hubungi via WhatsApp</a>' +
  '<button class="btn btn-ghost" data-act="stafLogin">' + ic('lock', 'sm') + 'Masuk Staf (Owner / Kasir)</button>', 'Menu');

/* ---------- katalog: tampil dari cache lokal, segarkan di latar belakang ---------- */
let _tKat = Date.now(), _gagal = '';
function terapkan(d) {
  DH.CAT = d; LS.set('katalog', d); _tKat = Date.now(); _gagal = ''; DH.bump();
  const v = S.view, ae = document.activeElement;
  if (v === 'home') { if (ae && ae.id === 'qInput') { const g = $('#homeGrid'); if (g) g.innerHTML = DH.daftarHtml(); DH.rendered.home = DH.ver; } else DH.draw('home'); }
  else if (v === 'promo' || v === 'fav') DH.draw(v);
  else if (v === 'detail') DH.RENDER.detail();
  DH.renderChrome(); DH.prerender();
}
function gagalKatalog() { $('#page-home').innerHTML = '<div class="empty">' + ic('alert', 'lg') + '<p>' + esc(_gagal || 'Katalog belum tersedia.') + '</p><button class="btn btn-gold btn-sm" data-act="muatUlang">Coba Lagi</button></div>'; }
ACT.muatUlang = () => { $('#page-home').innerHTML = '<div class="skel"></div><div class="skel"></div>'; DH.muatKatalog(); };
DH.muatKatalog = function () {
  const p = window.__katalog; window.__katalog = null;   // prefetch dari <head> dipakai sekali
  const proses = r => { if (r && r.success) terapkan(r.data); else { _gagal = (r && r.message) || 'Gagal memuat katalog. Periksa koneksi internet.'; if (!DH.CAT.produk.length) gagalKatalog(); } };
  p ? p.then(proses) : api('getCatalog', {}, d => terapkan(d), e => proses({ success: false, message: e.message }), { publik: true });
};

/* ---------- event delegation (tanpa onclick inline) ---------- */
document.addEventListener('click', e => { const t = e.target.closest('[data-act]'); if (!t || t.disabled) return; const fn = ACT[t.dataset.act]; if (fn) fn(t.dataset, t, e); });
document.addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[role="button"][data-act]')) { e.preventDefault(); e.target.click(); }
  if (e.key === 'Escape') DH.closeModal();
});
let _qt = null;
function onInput(e) {
  const el = e.target, d = el.dataset || {}, b = d.bind;
  if (b === 'q') { clearTimeout(_qt); _qt = setTimeout(() => { S.q = el.value; const g = $('#homeGrid'); if (g) g.innerHTML = DH.daftarHtml(); }, 300); }
  else if (b && b.indexOf('form.') === 0) { S.form[b.slice(5)] = el.value; if (S.errs && S.errs[b.slice(5)]) { delete S.errs[b.slice(5)]; el.classList.remove('err'); } DH.saveForm(); }
  else if (b && b.indexOf('s:') === 0) { DH.SBIND[b.slice(2)] && DH.SBIND[b.slice(2)](el.value); }
  else if (b && ['posq', 'pelq', 'posdisk', 'posdit'].indexOf(b) > -1) DH.posInput(el, b, el.value);
  else if (d.pos === 'kg') DH.posInput(el, 'kg', el.value);
  else if (d.ukf) DH.ukInput(el);
  else if (d.w || d.w2) DH.hitungTimbang();
  else if (d.w3) DH.hitungBayar();
}
document.addEventListener('input', onInput);
document.addEventListener('change', e => {
  const el = e.target, d = el.dataset || {};
  if (el.matches && el.matches('select[data-bind]')) onInput(e);
  if (d.w3) DH.hitungBayar();
  if (d.bukti && el.files && el.files[0]) DH.kirimBukti(d.bukti, el.files[0], el);
  if (d.foto && el.files && el.files[0]) {   // unggah foto produk / QRIS (hanya Owner)
    const k = d.foto, pv = $('#pv_' + k);
    if (pv) pv.innerHTML = '<span class="spin"></span>';
    DH.kompres(el.files[0], 1200).then(url => api('uploadFoto', { data_url: url, tipe: d.tipe }, r => {
      const h = $('[data-k="' + k + '"]') || $('[name="' + k + '"]'); if (h) h.value = r.id_foto;
      if (pv) pv.innerHTML = '<img src="' + esc(DH.fotoUrl(r.id_foto, 300)) + '" alt="">'; toast('Foto terunggah', 'ok');
    }, e2 => { if (pv) pv.innerHTML = ''; toast(e2.message, 'bad'); }, { timeout: 60000 })).catch(e2 => { if (pv) pv.innerHTML = ''; toast(e2.message, 'bad'); });
  }
});
document.addEventListener('submit', e => { e.preventDefault(); const n = e.target.dataset && e.target.dataset.form; if (n && (FORMS[n] || n === 'noop')) (FORMS[n] || DH.noop)(e.target); });
document.addEventListener('error', e => {   // foto Drive gagal dimuat → ilustrasi durian
  const im = e.target; if (im && im.tagName === 'IMG' && im.dataset.jenis) { const p = im.parentNode; if (p) p.innerHTML = DH.durianSvg(im.dataset.jenis); }
}, true);

/* ---------- sinkronisasi latar belakang ---------- */
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !DH.HAS_GAS || S.view === 'staf') return;
  if (Date.now() - _tKat > 120000) DH.muatKatalog(); DH.refreshOrders(true);
});
setInterval(() => { if (S.view === 'orders' && document.visibilityState === 'visible') DH.refreshOrders(true); }, 30000);
DH.HOOK.afterGo = v => { if (v === 'orders') DH.refreshOrders(true); };   // data staf sudah terisi saat login (stafAwal): tak ada muat ulang saat pindah halaman

/* ---------- modul staf: dimuat saat dibutuhkan (pelanggan tidak mengunduh ±22 KB kode kasir/owner) ---------- */
let _stafMuat = null;
DH.muatSkripStaf = () => {
  if (DH.STAF_SIAP) return Promise.resolve();
  if (_stafMuat) return _stafMuat;
  const muat = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('gagal ' + src)); document.head.appendChild(s); });
  _stafMuat = muat('js/staf.js').then(() => muat('js/staf2.js')).then(() => { DH.STAF_SIAP = true; }).catch(e => { _stafMuat = null; throw e; });
  return _stafMuat;
};
ACT.stafLogin = () => {   // stub: setelah modul termuat, staf.js menggantinya dengan versi asli
  DH.muatSkripStaf().then(() => { if (DH.STAF_SIAP) ACT.stafLogin(); }).catch(() => toast('Gagal memuat modul staf. Periksa koneksi internet.', 'bad'));
};
DH.prefetchStaf = () => DH.idle(() => { if (DH.STAF_SIAP) return; ['js/staf.js', 'js/staf2.js'].forEach(u => { const l = document.createElement('link'); l.rel = 'prefetch'; l.href = u; document.head.appendChild(l); }); });

/* ---------- init ---------- */
(function () {
  const t = DH.LS.get('theme', null); if (t) document.documentElement.setAttribute('data-theme', t);
  if (!DH.HAS_GAS) { _gagal = 'URL backend belum diisi. Buka js/config.js dan isi GAS_URL dengan URL Web App (/exec).'; DH.CAT.produk.length ? (DH.RENDER.home(), DH.renderChrome()) : (gagalKatalog(), DH.renderChrome()); return; }
  if (DH.CAT.produk.length) DH.draw('home');   // tampil instan dari cache perangkat
  DH.renderChrome(); DH.muatKatalog(); DH.prerender(); DH.prefetchStaf();
  // Service Worker: cangkang aplikasi (HTML/CSS/JS) dari cache perangkat → buka ulang instan, juga saat sinyal lemah
  if ('serviceWorker' in navigator && location.protocol === 'https:') window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
})();
})();
