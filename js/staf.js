/* DURIAN HOUSE — staf.js: login Owner/Kasir, kerangka panel (RBAC), dasbor, kasir/POS, struk. */
(function () {
'use strict';
const { $, $$, esc, rp, kgf, ic, S, api, toast, go, RENDER, ACT, openModal, closeModal, mHead, tanya } = DH;
const ST = S.staf, FORMS = DH.FORMS = DH.FORMS || {}, PANEL = DH.PANEL = {}, LOAD = DH.LOAD = {};
ST.d = {}; ST.muat = {}; ST.t = {}; ST.lastTerbaru = '';
const TAB = { owner: ['dash', 'kasir', 'pesanan', 'produk', 'stok', 'pelanggan', 'pengeluaran', 'laporan', 'pengguna', 'pengaturan'], kasir: ['kasir', 'pesanan', 'stok', 'pelanggan'] };
const LABEL = { dash: ['Dasbor', 'chart'], kasir: ['Kasir', 'bag'], pesanan: ['Pesanan', 'receipt'], produk: ['Produk', 'package'], stok: ['Stok', 'layers'], pelanggan: ['Pelanggan', 'user'], pengeluaran: ['Pengeluaran', 'wallet'], laporan: ['Laporan', 'file'], pengguna: ['Pengguna', 'lock'], pengaturan: ['Pengaturan', 'settings'] };
const adaTab = t => (TAB[ST.peran] || []).indexOf(t) > -1;
/** Data dianggap segar selama umurnya < batas: perpindahan menu TIDAK memicu jaringan; tampilan lama langsung dipakai. */
DH.stale = (k, ms) => !ST.d[k] || Date.now() - (ST.t[k] || 0) > ms;
DH.kotor = function () { Array.prototype.forEach.call(arguments, k => { ST.t[k] = 0; }); };   // tandai usang → disegarkan diam-diam saat dibuka
DH.antrianLokal = () => { const l = ST.d.pesanan ? ST.d.pesanan.pesanan : []; const a = { menunggu_timbang: 0, menunggu_verifikasi: 0, menunggu_bayar: 0, terbaru: (ST.d.antrian || {}).terbaru || '' };
  l.forEach(o => { if (o.status_pesanan === 'Menunggu Timbang') a.menunggu_timbang++; else if (o.status_pesanan === 'Menunggu Verifikasi') a.menunggu_verifikasi++; else if (o.status_pesanan === 'Menunggu Pembayaran') a.menunggu_bayar++; });
  a.total = a.menunggu_timbang + a.menunggu_verifikasi; ST.d.antrian = a; if (ST.d.pesanan) ST.d.pesanan.antrian = a; };
DH.adaTab = adaTab;

/* ---------- login / logout ---------- */
ACT.stafLogin = () => {
  DH.openModal(mHead('Masuk Staf') + '<form class="col" data-form="login" style="gap:12px"><div class="field"><label for="uInp">Username</label><input class="inp" id="uInp" autocomplete="username" autocapitalize="none" required></div><div class="field"><label for="pinInp">PIN (6–12 digit)</label><input class="inp" id="pinInp" type="password" inputmode="numeric" autocomplete="current-password" required></div><div id="loginErr"></div><button class="btn btn-gold" type="submit" id="loginBtn">Masuk</button></form>', 'Masuk Staf');
};
FORMS.login = f => {
  const b = $('#loginBtn'); b.disabled = true; b.innerHTML = '<span class="spin"></span> Memeriksa…';
  api('login', { username: $('#uInp', f).value, pin: $('#pinInp', f).value }, d => {
    Object.assign(ST, { token: d.token, user: d.username, peran: d.peran, tab: d.peran === 'owner' ? 'dash' : 'kasir', d: {}, muat: {}, t: {}, pos: null });
    closeModal(true); go('staf'); toast('Selamat datang, ' + d.username, 'ok');   // panel tampil seketika (kerangka), data menyusul
    DH.stafAwal();
  }, e => { b.disabled = false; b.textContent = 'Masuk'; $('#loginErr').innerHTML = '<p class="err-msg">' + ic('alert', 'sm') + esc(e.message) + '</p>'; const p = $('#pinInp'); p.value = ''; p.focus(); }, { publik: true });
};
/** SATU permintaan mengisi semua tab (stok, pesanan, dasbor, produk, pelanggan, laporan, ...). Setelah ini pindah menu = 0 ms. */
DH.stafAwal = () => {
  ST.muat.awal = true; const token = ST.token;
  api('stafAwal', {}, d => {
    if (ST.token !== token) return;
    Object.keys(d).forEach(k => { if (k !== 'waktu') { ST.d[k] = d[k]; ST.t[k] = Date.now(); } });
    if (d.pesanan) { ST.d.antrian = d.pesanan.antrian; ST.lastTerbaru = d.pesanan.antrian.terbaru; }
    if (d.pengaturan) { try { ST.ukEdit = JSON.parse(d.pengaturan.UKURAN || '[]'); } catch (e) { ST.ukEdit = []; } }
    ST.muat.awal = false; DH.renderStafBody();
  }, e => { ST.muat.awal = false; toast(e.message, 'bad'); LOAD.stok(); LOAD.pesanan(); if (ST.peran === 'owner') LOAD.dash(); });
};
function keluarLokal() { Object.assign(ST, { token: '', user: '', peran: '', d: {}, muat: {}, t: {}, pos: null }); closeModal(true); go('home'); }
ACT.stafKeluar = () => { api('logout', {}, DH.noop, DH.noop); keluarLokal(); toast('Anda telah keluar.', 'ok'); };
DH.HOOK.sesiHabis = () => { keluarLokal(); toast('Sesi berakhir. Silakan masuk lagi.', 'bad'); };
ACT.gantiPin = () => DH.bukaForm({ judul: 'Ganti PIN', fields: [{ k: 'pin_lama', label: 'PIN lama', type: 'password', req: 1 }, { k: 'pin_baru', label: 'PIN baru (6–12 digit)', type: 'password', req: 1 }], simpan: (v, ok, gagal) => api('gantiPin', v, () => { ok(); toast('PIN diganti', 'ok'); }, e => gagal(e.message)) });

/* ---------- kerangka ---------- */
function badgePesanan() { const a = ST.d.antrian; return a && a.total ? '<span class="dotb num">' + a.total + '</span>' : ''; }
function renderNav() {
  const n = $('#stafNav'); if (!n) return;
  n.innerHTML = (TAB[ST.peran] || []).map(t => '<button class="snav' + (ST.tab === t ? ' on' : '') + '" data-act="sTab" data-t="' + t + '"' + (ST.tab === t ? ' aria-current="page"' : '') + '>' + ic(LABEL[t][1], 'sm') + '<span>' + LABEL[t][0] + '</span>' + (t === 'pesanan' ? badgePesanan() : '') + '</button>').join('');
}
function renderBody() {
  const b = $('#stafBody'); if (!b) return;
  const ae = document.activeElement, bind = ae && ae.dataset && b.contains(ae) ? ae.dataset.bind : '', caret = bind ? ae.selectionStart : 0;
  b.innerHTML = adaTab(ST.tab) && PANEL[ST.tab] ? PANEL[ST.tab]() : '<div class="empty"><p>Halaman tidak tersedia.</p></div>';
  if (bind) { const n = b.querySelector('[data-bind="' + bind + '"]'); if (n) { n.focus(); try { n.setSelectionRange(caret, caret); } catch (e) { /* tipe input tanpa caret */ } } }
  if (DH.AFTER && DH.AFTER[ST.tab]) DH.AFTER[ST.tab]();
}
RENDER.staf = function () {
  if (!ST.token) { $('#page-staf').innerHTML = ''; return; }
  $('#page-staf').innerHTML = '<div class="staf-wrap"><nav class="staf-nav" id="stafNav" aria-label="Menu staf"></nav><section class="staf-body" id="stafBody"></section></div>';
  renderNav(); renderBody();
};
DH.renderStafBody = () => { if (S.view === 'staf') { renderNav(); renderBody(); } };
DH.renderStafNav = renderNav;
const UMUR = { pesanan: 30000, kasir: 30000, stok: 30000, dash: 30000, laporan: 60000 };
ACT.sTab = d => {
  if (!adaTab(d.t)) return; ST.tab = d.t; renderNav(); renderBody(); window.scrollTo(0, 0);   // 0 ms: dirender dari data yang sudah ada
  const kunci = d.t === 'kasir' ? 'stok' : d.t;
  if (LOAD[d.t] && !ST.muat.awal && DH.stale(kunci, UMUR[d.t] || 120000)) LOAD[d.t]();          // hanya bila usang → diam-diam di latar belakang
};
/** Muat data ke ST.d[kunci]; tampilan lama tetap dipakai selama memuat (stale-while-revalidate). */
function muat(kunci, aksi, data, selesai) {
  ST.muat[kunci] = true;
  api(aksi, data || {}, d => { ST.muat[kunci] = false; ST.d[kunci] = selesai ? selesai(d) : d; ST.t[kunci] = Date.now(); if (S.view === 'staf') { renderNav(); if (ST.tab === kunci || (kunci === 'stok' && ST.tab === 'kasir') || (kunci === 'pesanan' && ST.tab === 'pesanan')) renderBody(); } }, e => { ST.muat[kunci] = false; toast(e.message, 'bad'); if (S.view === 'staf' && ST.tab === kunci) renderBody(); });
}
DH.muatStaf = muat;
const skel = () => '<div class="skel"></div><div class="skel"></div>';
DH.skel = skel;
LOAD.stok = () => muat('stok', 'stokRingkas');
LOAD.pesanan = () => muat('pesanan', 'listPesanan', { status: 'Semua' }, d => { ST.d.antrian = d.antrian; ST.lastTerbaru = d.antrian.terbaru; return d; });
LOAD.dash = () => muat('dash', 'dashboard');
LOAD.kasir = () => LOAD.stok();
setInterval(() => {   // PRD §6: pemeriksaan pesanan baru tiap 30–60 detik saat layar staf aktif
  if (S.view !== 'staf' || !ST.token || document.visibilityState !== 'visible') return;
  api('antrian', {}, a => {
    const lokal = ST.d.antrian, baru = a.terbaru && a.terbaru > ST.lastTerbaru, beda = lokal && (lokal.total !== a.total || lokal.menunggu_bayar !== a.menunggu_bayar);
    ST.d.antrian = a; renderNav();
    if (baru) { ST.lastTerbaru = a.terbaru; toast('Pesanan baru masuk', 'ok'); }
    if (baru || beda) { if (ST.tab === 'pesanan') LOAD.pesanan(); else ST.t.pesanan = 0; }   // perubahan dari perangkat lain → daftar disegarkan
  }, DH.noop);
}, 45000);

/* ---------- DASBOR (owner) ---------- */
PANEL.dash = function () {
  const d = ST.d.dash; if (!d) return skel();
  const max = Math.max.apply(null, d.seri7.map(x => x.omzet).concat([1]));
  return '<div class="row between"><h2 class="h-md">Dasbor Hari Ini</h2><button class="icon-btn glass" data-act="sRefresh" data-t="dash" aria-label="Muat ulang">' + ic('refresh') + '</button></div>' +
    '<div class="kpis"><div class="kpi solid"><span class="tiny muted">Omzet hari ini</span><b class="num gold">' + rp(d.omzet) + '</b></div><div class="kpi solid"><span class="tiny muted">Transaksi</span><b class="num">' + d.transaksi + '</b></div>' +
    '<div class="kpi solid"><span class="tiny muted">Keuntungan (laba bersih)</span><b class="num ' + (d.laba_bersih < 0 ? 'neg' : '') + '">' + rp(d.laba_bersih) + '</b></div><div class="kpi solid"><span class="tiny muted">Stok tersedia</span><b class="num">' + d.stok_buah + ' buah</b><span class="tiny muted">±' + kgf(d.stok_kg) + ' fisik</span></div>' +
    '<button class="kpi solid" style="text-align:left" data-act="sTab" data-t="pesanan"><span class="tiny muted">Pesanan menunggu</span><b class="num">' + d.antrian.total + '</b><span class="tiny muted">' + d.antrian.menunggu_timbang + ' timbang • ' + d.antrian.menunggu_verifikasi + ' verifikasi</span></button>' +
    '<div class="kpi solid"><span class="tiny muted">Stok menipis</span><b class="num ' + (d.menipis.length ? 'neg' : '') + '">' + d.menipis.length + ' produk</b></div></div>' +
    (d.menipis.length ? '<section class="note">' + ic('alert', 'sm') + ' <b>Peringatan stok menipis:</b> ' + d.menipis.map(m => esc(m.produk) + ' (' + m.tersedia + ')').join(', ') + '</section>' : '') +
    '<section class="solid card col"><h3 class="h-sm">Omzet 7 Hari</h3><div class="bars" role="img" aria-label="Grafik omzet 7 hari">' + d.seri7.map(x => '<div class="bar"><span class="tiny muted num">' + (x.omzet ? Math.round(x.omzet / 1000) + 'rb' : '0') + '</span><i style="height:' + Math.max(2, Math.round(x.omzet / max * 100)) + '%"></i><span class="tiny muted">' + x.tgl.slice(8) + '</span></div>').join('') + '</div></section>';
};
ACT.sRefresh = d => LOAD[d.t] && LOAD[d.t]();

/* ---------- STRUK ---------- */
const waktuStruk = iso => { const d = new Date(iso); return DH.pad(d.getDate()) + '/' + DH.pad(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + DH.pad(d.getHours()) + ':' + DH.pad(d.getMinutes()); };
function strukHtml(v) {
  const w = DH.set('LEBAR_STRUK') === '80' ? 80 : 58, tot = v.total_akhir != null ? v.total_akhir : v.total_perkiraan;
  return '<div class="struk w' + w + '"><div class="c"><b>' + esc(DH.set('NAMA_TOKO')) + '</b><br>' + esc(DH.set('ALAMAT')) + '<br>WA ' + esc(DH.set('WA_TOKO')) + '</div><hr>' +
    '<div>No : ' + esc(v.no_transaksi) + '<br>Tgl: ' + waktuStruk(v.waktu) + '<br>Kasir: ' + esc(v.dibuat_oleh || ST.user) + (v.nama ? '<br>Plg : ' + esc(v.nama) : '') + '</div><hr>' +
    v.items.map(i => '<div>' + esc(i.jenis) + ' ' + esc(i.ukuran) + (i.kupas ? ' (kupas)' : '') + '</div><div class="r"><span>' + i.jumlah_buah + ' bh ' + (i.kg_aktual != null ? i.kg_aktual : i.kg_perkiraan) + 'kg x' + Math.round(i.harga_kg / 1000) + 'rb</span><span>' + rp(i.subtotal).replace('Rp ', '') + '</span></div>').join('') + '<hr>' +
    (v.diskon ? '<div class="r"><span>Diskon</span><span>-' + rp(v.diskon).replace('Rp ', '') + '</span></div>' : '') + '<div class="r b"><span>TOTAL</span><span>' + rp(tot) + '</span></div><div class="r"><span>' + esc(v.metode) + '</span><span>' + (v.status_bayar === 'Lunas' ? 'LUNAS' : 'BELUM') + '</span></div>' +
    (v.uang_diterima ? '<div class="r"><span>Diterima</span><span>' + rp(v.uang_diterima) + '</span></div><div class="r"><span>Kembali</span><span>' + rp(v.kembalian) + '</span></div>' : '') + '<hr><div class="c">Terima kasih<br>Selamat menikmati durian!</div></div>';
}
DH.strukHtml = strukHtml;
DH.cetakStruk = v => {
  let pa = $('#printArea'); if (!pa) { pa = document.createElement('div'); pa.id = 'printArea'; document.body.appendChild(pa); }
  pa.innerHTML = strukHtml(v); document.body.classList.add('printing');
  const bersih = () => document.body.classList.remove('printing');
  window.addEventListener('afterprint', bersih, { once: true }); setTimeout(bersih, 60000);
  try { window.print(); } catch (e) { bersih(); toast('Cetak tidak tersedia di perangkat ini.', 'bad'); }
};
ACT.cetak = () => DH.cetakStruk(DH.struk);
ACT.pdfStaf = d => { toast('Menyiapkan PDF…'); api('invoiceStaf', { no_transaksi: d.no }, r => DH.unduh(r.nama_berkas, r.base64), null, { timeout: 60000 }); };
function strukAksi(v) {
  const tot = v.total_akhir != null ? v.total_akhir : v.total_perkiraan;
  const wa = v.no_wa ? DH.waLink(v.no_wa, 'Terima kasih sudah berbelanja di ' + DH.set('NAMA_TOKO') + '.\nNo: ' + v.no_transaksi + '\nTotal: ' + rp(tot) + ' (' + v.metode + ')\nSelamat menikmati durian!') : '';
  return '<div class="row wrap"><button class="btn btn-gold grow" data-act="cetak">' + ic('printer', 'sm') + 'Cetak</button><button class="btn btn-ghost grow" data-act="pdfStaf" data-no="' + esc(v.no_transaksi) + '">' + ic('file', 'sm') + 'PDF</button>' + (wa ? '<a class="btn btn-ghost grow" target="_blank" rel="noopener" href="' + esc(wa) + '">' + ic('phone', 'sm') + 'WhatsApp</a>' : '') + '</div>';
}
/** opt.tunggu: struk tampil SEKETIKA dari data lokal; tombol cetak aktif begitu server mengonfirmasi (biasanya 1–2 dtk). */
function bukaStruk(v, judul, opt) {
  DH.struk = v; const tunggu = opt && opt.tunggu;
  openModal(mHead(judul || 'Struk') + '<div class="struk-prev">' + strukHtml(v) + '</div><div id="strukAksi">' + (tunggu ? '<div class="row"><button class="btn btn-gold grow" disabled><span class="spin"></span> Menyimpan transaksi…</button></div>' : strukAksi(v)) + '</div><button class="btn btn-ghost" data-act="closeModal">Selesai</button>', 'Struk', 'sheet-struk');
}
DH.strukSiap = (lama, baru) => {   // hanya bila modal struk yang sama masih terbuka
  if (DH.struk !== lama || !$('#strukAksi')) return false;
  DH.struk = baru; $('.struk-prev').innerHTML = strukHtml(baru); $('#strukAksi').innerHTML = strukAksi(baru); return true;
};
DH.bukaStruk = bukaStruk;

/* ---------- KASIR / POS ---------- */
function pos() { return ST.pos || (ST.pos = { baris: [], q: '', jenis: 'Semua', diskon: '', metode: 'Tunai', diterima: '', pel: null, pelHasil: [], catatan: '', busy: false }); }
function hitungPos() {
  const p = pos(), stok = ST.d.stok; let sub = 0, promo = 0;
  p.baris.forEach(b => { const pr = stok.produk.find(x => x.id_produk === b.id), kg = Number(b.kg) || 0, s = Math.round(pr.harga_jual_kg * kg); b._sub = s; sub += s; promo += Math.round(s * (pr.promo_persen || 0) / 100); });
  const manual = Math.max(0, Math.round(Number(p.diskon) || 0)), total = Math.max(0, sub - promo - manual), diterima = p.metode === 'Tunai' ? (p.diterima === '' ? total : Number(p.diterima) || 0) : total;
  return { sub: sub, promo: promo, manual: manual, total: total, diterima: diterima, kembali: diterima - total };
}
PANEL.kasir = function () {
  const stok = ST.d.stok; if (!stok) return skel();
  const p = pos(), q = p.q.trim().toLowerCase(), jenis = ['Semua'].concat(stok.produk.map(x => x.jenis).filter((v, i, a) => a.indexOf(v) === i));
  const tiles = stok.produk.filter(x => x.aktif && (p.jenis === 'Semua' || x.jenis === p.jenis) && (!q || (x.jenis + ' ' + x.ukuran).toLowerCase().indexOf(q) > -1));
  const dipakai = id => p.baris.filter(b => b.id === id).reduce((a, b) => a + b.buah, 0);
  return '<div class="pos"><section class="pos-produk col"><div class="search solid"><span class="muted">' + ic('search') + '</span><input type="search" data-bind="posq" value="' + esc(p.q) + '" placeholder="Cari produk…" aria-label="Cari produk kasir"></div>' +
    '<div class="cats" style="margin:0">' + jenis.map(j => '<button class="chipbtn' + (p.jenis === j ? ' on' : '') + '" data-act="posJenis" data-j="' + esc(j) + '">' + esc(j) + '</button>').join('') + '</div>' +
    '<div class="tiles">' + tiles.map(x => { const s = x.tersedia - dipakai(x.id_produk); return '<button class="tile solid" data-act="posAdd" data-id="' + esc(x.id_produk) + '"' + (s <= 0 ? ' disabled' : '') + '><b>' + esc(x.jenis) + '</b><span class="tiny">' + esc(x.ukuran) + '</span><span class="gold num small">' + rp(x.harga_jual_kg) + '/kg</span>' + (x.promo_persen ? '<span class="chip bad">-' + x.promo_persen + '%</span>' : '') + '<span class="tiny ' + (s <= 0 ? 'neg' : 'muted') + '">' + (s <= 0 ? 'Habis' : 'Stok ' + s) + '</span></button>'; }).join('') + '</div></section>' +
    '<section class="pos-cart solid card col" id="posCart">' + posCartHtml() + '</section></div>';
};
function posCartHtml() {
  const p = pos(), stok = ST.d.stok, t = hitungPos();
  const pelanggan = p.pel ? '<div class="row between glass card" style="padding:8px 12px"><span><b>' + esc(p.pel.nama) + '</b> <span class="tiny muted">' + esc(p.pel.no_wa) + '</span></span><button class="icon-btn" data-act="posPelHapus" aria-label="Hapus pelanggan">' + ic('x', 'sm') + '</button></div>' :
    '<div class="field"><div class="row"><input class="inp grow" data-bind="pelq" value="' + esc(p.pelQ || '') + '" placeholder="Cari pelanggan (nama/WA)" aria-label="Cari pelanggan"><button class="btn btn-ghost btn-sm" data-act="posPelBaru">' + ic('plus', 'sm') + 'Baru</button></div><div class="col" id="pelHasil" style="gap:4px">' + (p.pelHasil || []).map(x => '<button class="pelhasil" data-act="posPelPilih" data-id="' + esc(x.id_pelanggan) + '"><b>' + esc(x.nama) + '</b> <span class="tiny muted">' + esc(x.no_wa) + '</span></button>').join('') + '</div></div>';
  return '<div class="row between"><h2 class="h-sm">Keranjang Kasir</h2>' + (p.baris.length ? '<button class="btn btn-ghost btn-sm" data-act="posKosong">Kosongkan</button>' : '') + '</div>' +
    (p.baris.length ? p.baris.map((b, i) => { const pr = stok.produk.find(x => x.id_produk === b.id); return '<div class="posline"><div class="row between"><b>' + esc(pr.jenis) + ' ' + esc(pr.ukuran) + '</b><button class="icon-btn" data-act="posDel" data-i="' + i + '" aria-label="Hapus baris">' + ic('trash', 'sm') + '</button></div>' +
      '<div class="row wrap"><div class="stepper"><button data-act="posQty" data-i="' + i + '" data-n="-1" aria-label="Kurangi buah">' + ic('minus', 'sm') + '</button><b class="num">' + b.buah + ' bh</b><button data-act="posQty" data-i="' + i + '" data-n="1" aria-label="Tambah buah">' + ic('plus', 'sm') + '</button></div>' +
      '<label class="row grow" style="gap:6px"><span class="tiny muted">Berat (kg)</span><input class="inp num" style="min-height:44px" type="number" step="0.01" min="0.1" inputmode="decimal" data-pos="kg" data-i="' + i + '" value="' + esc(b.kg) + '" placeholder="± ' + (DH.estKg(pr.ukuran) * b.buah).toFixed(1) + '" aria-label="Berat timbangan ' + esc(pr.jenis) + '"></label>' +
      '<button class="switch" role="switch" aria-checked="' + b.kupas + '" data-act="posKupas" data-i="' + i + '" aria-label="Kupas"></button><span class="tiny muted">kupas</span></div><div class="row between tiny muted"><span>' + rp(pr.harga_jual_kg) + '/kg' + (pr.promo_persen ? ' • promo ' + pr.promo_persen + '%' : '') + '</span><b class="gold num" id="pl_' + i + '">' + rp(b._sub || 0) + '</b></div></div>'; }).join('') : '<div class="empty" style="padding:16px">' + ic('bag', 'lg') + '<p>Ketuk produk di kiri untuk menambah.</p></div>') +
    '<div class="field"><label for="posDisk">Diskon (Rp)' + (stok.batas_diskon !== undefined && ST.peran === 'kasir' ? ' — maks. ' + stok.batas_diskon + '% dari subtotal' : '') + '</label><input class="inp num" id="posDisk" type="number" min="0" inputmode="numeric" data-bind="posdisk" value="' + esc(p.diskon) + '"></div>' + pelanggan +
    '<div class="seg" role="radiogroup" aria-label="Metode bayar">' + ['Tunai', 'Transfer Bank', 'QRIS'].map(m => '<button class="opt" style="min-height:48px;justify-content:center;' + (p.metode === m ? 'border-color:var(--gold);background:rgba(245,184,46,.14)' : '') + '" role="radio" aria-checked="' + (p.metode === m) + '" data-act="posMetode" data-v="' + m + '"><b>' + m + '</b></button>').join('') + '</div>' +
    (p.metode === 'Tunai' ? '<div class="field"><label for="posDit">Uang diterima (Rp)</label><input class="inp num" id="posDit" type="number" min="0" inputmode="numeric" data-bind="posdit" value="' + esc(p.diterima) + '" placeholder="Pas"><div class="row wrap" id="quick">' + [50000, 100000, 200000].map(n => '<button class="chipbtn" data-act="posQuick" data-n="' + n + '">' + rp(n) + '</button>').join('') + '<button class="chipbtn" data-act="posQuick" data-n="0">Pas</button></div></div>' : '') +
    '<div class="glass card sum" id="posTotals">' + posTotalHtml(t) + '</div><button class="btn btn-gold btn-block" data-act="posBayar" id="posBayar"' + (p.busy ? ' disabled' : '') + '>' + (p.busy ? '<span class="spin"></span> Memproses…' : 'Bayar &amp; Cetak Struk') + '</button>';
}
function posTotalHtml(t) {
  return '<div class="r"><span class="muted">Subtotal</span><span class="num">' + rp(t.sub) + '</span></div>' + (t.promo ? '<div class="r disc"><span>Promo</span><span class="num">-' + rp(t.promo) + '</span></div>' : '') + (t.manual ? '<div class="r disc"><span>Diskon</span><span class="num">-' + rp(t.manual) + '</span></div>' : '') +
    '<div class="r tot"><span>TOTAL</span><span class="gold num">' + rp(t.total) + '</span></div>' + (pos().metode === 'Tunai' ? '<div class="r"><span class="muted">Kembalian</span><b class="num ' + (t.kembali < 0 ? 'neg' : '') + '">' + rp(Math.max(0, t.kembali)) + '</b></div>' : '');
}
function posSegarkan() { const c = $('#posCart'); if (c) c.innerHTML = posCartHtml(); }
function posTotals() { const t = hitungPos(); const el = $('#posTotals'); if (el) el.innerHTML = posTotalHtml(t); pos().baris.forEach((b, i) => { const e = $('#pl_' + i); if (e) e.textContent = rp(b._sub || 0); }); }
DH.posTotals = posTotals;
DH.posInput = (el, tipe, nilai) => {
  const p = pos();
  if (tipe === 'kg') { p.baris[+el.dataset.i].kg = nilai; posTotals(); }
  else if (tipe === 'posdisk') { p.diskon = nilai; posTotals(); }
  else if (tipe === 'posdit') { p.diterima = nilai; posTotals(); }
  else if (tipe === 'posq') { clearTimeout(DH._pq); DH._pq = setTimeout(() => { p.q = nilai; renderBody(); const i = $('[data-bind="posq"]'); if (i) { i.focus(); i.setSelectionRange(nilai.length, nilai.length); } }, 300); }
  else if (tipe === 'pelq') { clearTimeout(DH._pl); p.pelQ = nilai; DH._pl = setTimeout(() => { if (nilai.trim().length < 2) { p.pelHasil = []; const h = $('#pelHasil'); if (h) h.innerHTML = ''; return; } api('cariPelanggan', { q: nilai }, r => { p.pelHasil = r; const h = $('#pelHasil'); if (h) h.innerHTML = r.map(x => '<button class="pelhasil" data-act="posPelPilih" data-id="' + esc(x.id_pelanggan) + '"><b>' + esc(x.nama) + '</b> <span class="tiny muted">' + esc(x.no_wa) + '</span></button>').join('') || '<span class="tiny muted">Tidak ditemukan.</span>'; }, DH.noop); }, 300); }
};
ACT.posJenis = d => { pos().jenis = d.j; renderBody(); };
ACT.posAdd = d => { const p = pos(), b = p.baris.find(x => x.id === d.id); b ? b.buah++ : p.baris.push({ id: d.id, buah: 1, kg: '', kupas: false }); posSegarkanSemua(); };
function posSegarkanSemua() { renderBody(); }
ACT.posQty = d => { const p = pos(), b = p.baris[+d.i]; b.buah += +d.n; if (b.buah < 1) p.baris.splice(+d.i, 1); renderBody(); };
ACT.posDel = d => { pos().baris.splice(+d.i, 1); renderBody(); };
ACT.posKupas = d => { const b = pos().baris[+d.i]; b.kupas = !b.kupas; posSegarkan(); };
ACT.posKosong = () => { ST.pos = null; renderBody(); };
ACT.posMetode = d => { pos().metode = d.v; posSegarkan(); };
ACT.posQuick = d => { pos().diterima = +d.n ? String(+d.n) : ''; posSegarkan(); };
ACT.posPelHapus = () => { pos().pel = null; posSegarkan(); };
ACT.posPelPilih = d => { const p = pos(), x = p.pelHasil.find(h => h.id_pelanggan === d.id); if (x) { p.pel = { nama: x.nama, no_wa: x.no_wa }; posSegarkan(); } };
ACT.posPelBaru = () => DH.bukaForm({ judul: 'Pelanggan Baru', fields: [{ k: 'nama', label: 'Nama', req: 1, maxlength: 60 }, { k: 'no_wa', label: 'Nomor WhatsApp', type: 'tel', req: 1 }],
  simpan: (v, ok, gagal) => api('simpanPelanggan', v, r => { pos().pel = { nama: r.nama, no_wa: r.no_wa }; ok(); posSegarkan(); toast('Pelanggan tersimpan', 'ok'); }, e => gagal(e.message)) });
function strukLokal(p, t, stok) {
  return { no_transaksi: 'MENYIMPAN…', waktu: new Date().toISOString(), sumber: 'KASIR', dibuat_oleh: ST.user, nama: p.pel ? p.pel.nama : '', no_wa: p.pel ? p.pel.no_wa : '', metode: p.metode, status_bayar: 'Lunas', status_pesanan: 'Selesai',
    diskon: t.promo + t.manual, total_akhir: t.total, total_perkiraan: t.total, uang_diterima: p.metode === 'Tunai' ? t.diterima : undefined, kembalian: p.metode === 'Tunai' ? t.kembali : undefined,
    items: p.baris.map(b => { const pr = stok.produk.find(x => x.id_produk === b.id), kg = Number(b.kg); return { id_produk: b.id, jenis: pr.jenis, ukuran: pr.ukuran, kupas: b.kupas, jumlah_buah: b.buah, kg_aktual: kg, harga_kg: pr.harga_jual_kg, subtotal: Math.round(pr.harga_jual_kg * kg) }; }) };
}
function geser(stok, items, tanda) { items.forEach(b => { const pr = stok.produk.find(x => x.id_produk === (b.id || b.id_produk)); if (pr) { pr.tersedia += tanda * (b.buah || b.jumlah_buah); pr.buah += tanda * (b.buah || b.jumlah_buah); } }); }
function pulihPos(simpan) {
  const p = pos();
  if (!p.baris.length) { ST.pos = simpan; } else simpan.baris.forEach(b => { const a = p.baris.find(x => x.id === b.id); a ? a.buah += b.buah : p.baris.push(b); });
  if (S.view === 'staf' && ST.tab === 'kasir') renderBody();
}
/** Kasir optimistis: keranjang langsung bersih (kasir bisa melayani pelanggan berikutnya) & struk tampil seketika.
 *  Kunci idempotensi (idem) memastikan kirim-ulang tidak pernah membuat transaksi ganda. */
function kirimPos(payload, simpan, vTmp, stok) {
  api('posCheckout', payload, v => {
    DH.kotor('dash', 'laporan', 'pelanggan'); ST.t.stok = 0;
    if (ST.d.pesanan) { ST.d.pesanan.pesanan.unshift(v); }
    DH.strukSiap(vTmp, v); toast('Transaksi ' + v.no_transaksi + ' tersimpan', 'ok');
    LOAD.stok();
  }, e => {
    if (e.jaringan) {   // hasil tidak diketahui: tawarkan kirim ulang AMAN (kunci sama) atau batalkan
      closeModal(true);
      openModal(mHead('Transaksi belum terkonfirmasi') + '<p>' + esc(e.message) + ' Transaksi mungkin sudah tersimpan. <b>Kirim ulang aman</b>: tidak akan tercatat ganda.</p><div class="row"><button class="btn btn-ghost grow" id="posPulih">Kembalikan ke Keranjang</button><button class="btn btn-gold grow" id="posUlang">Kirim Ulang</button></div>', 'Konfirmasi transaksi');
      $('#posUlang').addEventListener('click', () => { closeModal(true); DH.struk = vTmp; bukaStruk(vTmp, 'Transaksi Selesai', { tunggu: true }); kirimPos(payload, simpan, vTmp, stok); });
      $('#posPulih').addEventListener('click', () => { closeModal(); geser(stok, simpan.baris, 1); pulihPos(simpan); toast('Keranjang dikembalikan. Cek dulu daftar pesanan sebelum mengulang.'); });
      return;
    }
    closeModal(); geser(stok, simpan.baris, 1); pulihPos(simpan); toast(e.message, 'bad'); LOAD.stok();
  });
}
ACT.posBayar = () => {
  const p = pos(); if (p.busy) return;
  if (!p.baris.length) { toast('Keranjang kasir kosong.', 'bad'); return; }
  const bad = p.baris.find(b => !(Number(b.kg) > 0)); if (bad) { toast('Isi berat timbangan untuk semua baris.', 'bad'); return; }
  const t = hitungPos(); if (p.metode === 'Tunai' && t.kembali < 0) { toast('Uang diterima kurang dari total.', 'bad'); return; }
  const stok = ST.d.stok, simpan = { baris: JSON.parse(JSON.stringify(p.baris)), q: p.q || '', jenis: p.jenis || 'Semua', diskon: p.diskon, metode: p.metode, diterima: p.diterima, pel: p.pel, pelQ: '', pelHasil: [], catatan: p.catatan, busy: false };
  const payload = { items: p.baris.map(b => ({ id_produk: b.id, jumlah_buah: b.buah, kg_aktual: Number(b.kg), kupas: b.kupas })), diskon_manual: t.manual, metode: p.metode, uang_diterima: p.metode === 'Tunai' ? t.diterima : undefined, pelanggan: p.pel || undefined, catatan: p.catatan, idem: DH.uuid() };
  const vTmp = strukLokal(p, t, stok);
  geser(stok, simpan.baris, -1);          // stok di layar langsung berkurang
  ST.pos = null; renderBody();            // keranjang bersih seketika
  bukaStruk(vTmp, 'Transaksi Selesai', { tunggu: true });
  kirimPos(payload, simpan, vTmp, stok);
};
})();
