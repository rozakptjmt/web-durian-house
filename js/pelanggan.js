/* DURIAN HOUSE — pelanggan.js: beranda, detail, keranjang/checkout, status pesanan, promo, favorit. */
(function () {
'use strict';
const { $, esc, rp, kgf, ic, S, LS, api, toast, go, thumb, RENDER, ACT, FORMS } = Object.assign({ FORMS: {} }, DH);
S.cat = 'Semua'; S.q = ''; S.fUk = ''; S.fHarga = 0;
S.cart = LS.get('cart', []); S.fav = LS.get('fav', []); S.orders = LS.get('orders', []);
S.form = Object.assign({ nama: '', no_wa: '', slot: '', catatan: '', metode: 'Tunai' }, LS.get('form', {}));
S.errs = {}; S.d = { jenis: '', id: '', kupas: false, jumlah: 1 }; S.openOrder = ''; S.syncOrders = 0;
const saveCart = () => { LS.set('cart', S.cart); DH.bump(); }, saveFav = () => { LS.set('fav', S.fav); DH.bump(); }, saveOrders = () => { LS.set('orders', S.orders.slice(0, 40)); DH.bump(); }, saveForm = () => LS.set('form', { nama: S.form.nama, no_wa: S.form.no_wa, metode: S.form.metode });

/* ---------- data katalog ---------- */
const ukuranList = () => { try { return JSON.parse(DH.set('UKURAN') || '[]'); } catch (e) { return []; } };
const estKg = nama => { const u = ukuranList().find(x => x.nama === nama); return u ? Number(u.est) : 2; };
const prodById = id => DH.CAT.produk.find(p => p.id_produk === id);
function promoAktif(p) {
  const h = DH.CAT.tanggal || DH.hariIni(), x = Number(p.promo_persen) || 0;
  if (x <= 0 || (p.promo_mulai && p.promo_mulai > h) || (p.promo_selesai && p.promo_selesai < h)) return 0;
  return x;
}
function grupJenis() {
  const urut = ukuranList().map(u => u.nama), m = {};
  DH.CAT.produk.forEach(p => {
    const g = m[p.jenis] || (m[p.jenis] = { jenis: p.jenis, rows: [], foto: '', deskripsi: '', unggulan: false });
    g.rows.push(p); if (!g.foto && p.id_foto) g.foto = p.id_foto; if (!g.deskripsi && p.deskripsi) g.deskripsi = p.deskripsi; if (p.unggulan) g.unggulan = true;
  });
  return Object.keys(m).map(k => {
    const g = m[k]; g.rows.sort((a, b) => urut.indexOf(a.ukuran) - urut.indexOf(b.ukuran));
    g.tersedia = g.rows.reduce((a, r) => a + Math.max(0, r.tersedia_buah), 0); g.hargaMin = Math.min.apply(null, g.rows.map(r => r.harga_jual_kg)); g.promo = Math.max.apply(null, g.rows.map(promoAktif)); return g;
  }).sort((a, b) => (b.unggulan - a.unggulan) || a.jenis.localeCompare(b.jenis));
}
function labelGrup(g) {
  const batas = Number(DH.set('STOK_MENIPIS')) || 3;
  if (g.tersedia <= 0) return ['Habis', 'bad']; if (g.promo) return ['Promo -' + g.promo + '%', 'bad'];
  if (g.tersedia <= batas) return ['Stok Terbatas', '']; if (g.unggulan) return ['Matang Pohon', ''];
  return ['', ''];
}
const kategori = () => { const k = (DH.set('KATEGORI') || '').split(',').map(s => s.trim()).filter(Boolean); return ['Semua'].concat(k.length ? k : grupJenis().map(g => g.jenis)); };
const sisa = id => { const p = prodById(id); if (!p) return 0; return p.tersedia_buah - S.cart.filter(c => c.id_produk === id).reduce((a, c) => a + c.jumlah_buah, 0); };
DH.grupJenis = grupJenis; DH.estKg = estKg; DH.ukuranList = ukuranList; DH.promoAktif = promoAktif; DH.prodById = prodById;

/** Cermin perhitungan server (server tetap otoritatif). */
function hitung(items) {
  let sub = 0, promo = 0, kg = 0;
  const baris = items.map(it => {
    const p = prodById(it.id_produk); if (!p) return null;
    const k = Math.round(estKg(p.ukuran) * it.jumlah_buah * 100) / 100, s = Math.round(p.harga_jual_kg * k), pr = Math.round(s * promoAktif(p) / 100);
    sub += s; promo += pr; kg += k;
    return { p: p, jumlah: it.jumlah_buah, kupas: it.kupas, kg: k, subtotal: s, promo: pr };
  }).filter(Boolean);
  return { baris: baris, subtotal: sub, promo: promo, total: sub - promo, kg: kg };
}

/* ---------- BERANDA ---------- */
function grupCard(g, i) {
  const fav = S.fav.includes(g.jenis), lb = labelGrup(g), habis = g.tersedia <= 0;
  return '<div class="pcard glass" role="button" tabindex="0" data-act="open" data-j="' + esc(g.jenis) + '" aria-label="' + esc(g.jenis) + ', mulai ' + rp(g.hargaMin) + ' per kilogram">' +
    '<div class="row between"><span class="chip ' + lb[1] + '" style="' + (lb[0] ? '' : 'visibility:hidden') + '">' + esc(lb[0] || '-') + '</span>' +
    '<button class="fav-btn' + (fav ? ' on' : '') + '" data-act="fav" data-j="' + esc(g.jenis) + '" aria-label="' + (fav ? 'Hapus ' : 'Tambah ') + esc(g.jenis) + (fav ? ' dari' : ' ke') + ' favorit" aria-pressed="' + fav + '">' + ic('heart', fav ? 'fill' : '') + '</button></div>' +
    thumb(g, false, '', i < 2) + '<div class="row between" style="align-items:flex-end"><div class="col grow" style="gap:2px"><h3 class="h-sm" style="font-size:15px;line-height:20px">' + esc(g.jenis) + '</h3>' +
    '<span class="gold num" style="font-weight:600">' + rp(g.hargaMin) + '<span class="muted tiny">/kg</span></span></div>' +
    '<button class="add-btn" data-act="quick" data-j="' + esc(g.jenis) + '" aria-label="Tambah ' + esc(g.jenis) + ' ke keranjang"' + (habis ? ' disabled style="opacity:.4"' : '') + '>' + ic('plus') + '</button></div></div>';
}
function daftarHtml() {
  const q = S.q.trim().toLowerCase();
  const l = grupJenis().filter(g => (S.cat === 'Semua' || g.jenis === S.cat) && (!q || g.jenis.toLowerCase().indexOf(q) > -1) && g.rows.some(r => (!S.fUk || r.ukuran === S.fUk) && (!S.fHarga || r.harga_jual_kg <= S.fHarga)));
  return l.length ? l.map((g, i) => grupCard(g, i)).join('') : '<div class="empty" style="min-width:100%">' + ic('search', 'lg') + '<p>Durian tidak ditemukan.</p></div>';
}
DH.daftarHtml = daftarHtml;
RENDER.home = function () {
  const gs = grupJenis(), pg = gs.filter(g => g.promo).sort((a, b) => b.promo - a.promo)[0], filterAktif = S.fUk || S.fHarga;
  $('#page-home').innerHTML =
    '<section class="col" style="gap:4px"><p class="muted">Halo 👋</p><h1 class="h-title">Durian Pilihan,<br><span class="gold">Langsung dari Rumah!</span></h1></section>' +
    '<form class="search glass" role="search" data-form="noop"><span class="muted">' + ic('search') + '</span><input type="search" id="qInput" data-bind="q" value="' + esc(S.q) + '" placeholder="Cari jenis durian..." aria-label="Cari jenis durian" autocomplete="off">' +
    '<button type="button" class="icon-btn' + (filterAktif ? ' badge-on' : '') + '" data-act="filter" aria-label="Filter ukuran dan harga">' + ic('filter') + '</button></form>' +
    '<section class="cats" aria-label="Kategori durian">' + kategori().map(k => '<button class="cat glass' + (S.cat === k ? ' on' : '') + '" data-act="cat" data-k="' + esc(k) + '" aria-pressed="' + (S.cat === k) + '"><span class="dot">' + ic(k === 'Semua' ? 'sparkle' : 'package', 'sm') + '</span>' + esc(k) + '</button>').join('') + '</section>' +
    (pg ? '<section class="hero-wrap"><div class="hero glass"><div class="col" style="align-items:flex-start;gap:6px"><span class="chip soft">Promo Terbatas</span><h2 class="h-md">' + esc(pg.jenis) + '<br><span class="gold">Diskon ' + pg.promo + '%</span></h2><button class="btn btn-gold btn-sm" data-act="open" data-j="' + esc(pg.jenis) + '">Pesan</button></div><div style="width:96px">' + (pg.foto ? '<img src="' + esc(DH.fotoUrl(pg.foto, 300)) + '" alt="" style="width:96px;height:96px;object-fit:cover;border-radius:16px" data-jenis="' + esc(pg.jenis) + '">' : DH.durianSvg(pg.jenis)) + '</div></div><div class="off num">' + pg.promo + '%<br>OFF</div></section>' : '') +
    '<section class="col" style="gap:12px"><div class="row between"><h2 class="h-sm">Populer Sekarang</h2></div><div class="pop-row" id="homeGrid">' + daftarHtml() + '</div></section>';
};
RENDER.promo = function () {
  const l = grupJenis().filter(g => g.promo);
  $('#page-promo').innerHTML = '<div><h1 class="h-md">Promo</h1><p class="muted">Penawaran aktif untuk durian pilihan.</p></div>' +
    (l.length ? l.map(g => { const r = g.rows.filter(x => promoAktif(x))[0]; return '<article class="glass card row between" style="gap:12px"><div class="col" style="align-items:flex-start;gap:6px"><span class="chip bad">Diskon ' + g.promo + '%</span><h3 class="h-sm">' + esc(g.jenis) + '</h3><p class="tiny muted">' + (r.promo_selesai ? 'Berlaku s/d ' + DH.fmtTgl(r.promo_selesai + 'T12:00:00') : 'Tanpa batas waktu') + '</p></div><button class="btn btn-gold btn-sm" data-act="open" data-j="' + esc(g.jenis) + '">Pesan</button></article>'; }).join('') : '<div class="empty">' + ic('tag', 'lg') + '<p>Belum ada promo aktif.</p></div>');
};
RENDER.fav = function () {
  const l = grupJenis().filter(g => S.fav.includes(g.jenis));
  $('#page-fav').innerHTML = '<div class="row between"><div><h1 class="h-md">Favorit Saya</h1><p class="muted">Tersimpan di perangkat ini.</p></div><span class="tiny muted num">' + l.length + ' produk</span></div>' +
    (l.length ? '<div class="grid2">' + l.map(grupCard).join('') + '</div>' : '<div class="empty">' + ic('heart', 'lg') + '<p>Belum ada favorit. Ketuk ikon hati pada durian yang Anda suka.</p><button class="btn btn-gold btn-sm" data-act="go" data-v="home">Lihat Durian</button></div>');
};
ACT.cat = d => { S.cat = d.k; RENDER.home(); };
ACT.filter = () => {
  DH.bukaForm({ judul: 'Filter', tombol: 'Terapkan', nilai: { uk: S.fUk, harga: S.fHarga }, fields: [
    { k: 'uk', label: 'Ukuran', type: 'select', opts: [['', 'Semua ukuran']].concat(ukuranList().map(u => [u.nama, u.nama + ' (' + u.min + '–' + u.max + ' kg)'])) },
    { k: 'harga', label: 'Harga maksimum per kg', type: 'select', opts: [[0, 'Semua harga'], [75000, 'Sampai Rp 75.000'], [100000, 'Sampai Rp 100.000'], [150000, 'Sampai Rp 150.000']] }],
    simpan: (v, ok) => { S.fUk = v.uk; S.fHarga = Number(v.harga) || 0; ok(); RENDER.home(); } });
};
ACT.fav = d => { const i = S.fav.indexOf(d.j); i > -1 ? S.fav.splice(i, 1) : S.fav.push(d.j); saveFav(); if (S.view === 'home') $('#homeGrid').innerHTML = daftarHtml(); else RENDER[S.view](); DH.renderChrome(); };
ACT.quick = d => {
  const g = grupJenis().find(x => x.jenis === d.j); if (!g) return;
  const r = g.rows.find(x => x.ukuran === 'Sedang' && sisa(x.id_produk) > 0) || g.rows.find(x => sisa(x.id_produk) > 0);
  r ? tambah({ id_produk: r.id_produk, jumlah_buah: 1, kupas: false }) : toast('Stok ' + d.j + ' habis.', 'bad');
};

/* ---------- DETAIL ---------- */
ACT.open = d => {
  const g = grupJenis().find(x => x.jenis === d.j); if (!g) return;
  const r = g.rows.find(x => x.ukuran === 'Sedang' && x.tersedia_buah > 0) || g.rows.find(x => x.tersedia_buah > 0) || g.rows[0];
  S.d = { jenis: g.jenis, id: r.id_produk, kupas: false, jumlah: 1 }; go('detail');
};
RENDER.detail = function () {
  const g = grupJenis().find(x => x.jenis === S.d.jenis), el = $('#page-detail');
  if (!g) { el.innerHTML = '<div class="empty"><p>Produk tidak ditemukan.</p></div>'; return; }
  const p = prodById(S.d.id) || g.rows[0], s = sisa(p.id_produk), pr = promoAktif(p), h = hitung([{ id_produk: p.id_produk, jumlah_buah: S.d.jumlah, kupas: S.d.kupas }]), lb = labelGrup(g), u = ukuranList().find(x => x.nama === p.ukuran) || {};
  el.innerHTML = thumb(g, true, 'hero') +
    '<section class="col" style="gap:6px"><div class="row wrap">' + (lb[0] ? '<span class="chip ' + lb[1] + '">' + esc(lb[0]) + '</span>' : '') + '<span class="tiny muted">' + (s <= 0 ? 'Habis' : s <= (Number(DH.set('STOK_MENIPIS')) || 3) ? 'Stok Terbatas • ' + s + ' buah' : 'Tersedia • ' + s + ' buah') + '</span></div>' +
    '<h2 class="h-md">' + esc(g.jenis) + '</h2><p class="h-md gold num">' + rp(p.harga_jual_kg) + ' <span class="muted small" style="font-weight:400">/ kg</span>' + (pr ? ' <span class="chip bad">-' + pr + '%</span>' : '') + '</p><p class="muted">' + esc(g.deskripsi) + '</p></section>' +
    '<section class="col"><h3 class="h-sm">Pilih Ukuran</h3><div class="seg" role="radiogroup" aria-label="Ukuran buah">' + g.rows.map(r => { const uu = ukuranList().find(x => x.nama === r.ukuran) || {}, hb = r.tersedia_buah <= 0; return '<button class="opt' + (r.id_produk === p.id_produk ? ' on' : '') + '" role="radio" aria-checked="' + (r.id_produk === p.id_produk) + '" data-act="ukuran" data-id="' + esc(r.id_produk) + '"' + (hb ? ' disabled style="opacity:.5"' : '') + '><b>' + esc(r.ukuran) + '</b><span>' + (hb ? 'Habis' : String(uu.min).replace('.', ',') + '–' + String(uu.max).replace('.', ',') + ' kg') + '</span></button>'; }).join('') + '</div></section>' +
    '<section class="glass card col" style="gap:10px"><div class="row between"><div class="col" style="gap:0"><b>Kupas &amp; kemas</b><span class="tiny muted">Gratis kotak mika higienis siap santap</span></div><button class="switch" role="switch" aria-checked="' + S.d.kupas + '" data-act="kupas" aria-label="Kupas dan kemas"></button></div></section>' +
    '<p class="note">' + ic('scale', 'sm') + ' Perkiraan ±' + kgf(h.kg) + ' (' + S.d.jumlah + ' buah × ' + kgf(estKg(p.ukuran)) + '). Harga akhir ditetapkan setelah ditimbang.</p>' +
    '<div class="sticky-bar"><div class="stepper"><button data-act="dqty" data-n="-1" aria-label="Kurangi jumlah buah">' + ic('minus') + '</button><b class="num" aria-live="polite">' + S.d.jumlah + '</b><button data-act="dqty" data-n="1" aria-label="Tambah jumlah buah">' + ic('plus') + '</button></div>' +
    '<button class="btn btn-gold grow" data-act="dadd"' + (s <= 0 ? ' disabled' : '') + '>' + (s <= 0 ? 'Stok Habis' : 'Tambah ke Keranjang <span class="num" style="margin-left:8px;padding-left:10px;border-left:1px solid rgba(0,0,0,.25)">' + rp(h.total) + '</span>') + '</button></div>';
};
ACT.ukuran = d => { S.d.id = d.id; S.d.jumlah = Math.max(1, Math.min(S.d.jumlah, sisa(d.id) || 1)); RENDER.detail(); };
ACT.kupas = () => { S.d.kupas = !S.d.kupas; RENDER.detail(); };
ACT.dqty = d => { const m = Math.max(1, Math.min(20, sisa(S.d.id))); S.d.jumlah = Math.max(1, Math.min(m, S.d.jumlah + Number(d.n))); RENDER.detail(); };
ACT.dadd = () => { if (tambah({ id_produk: S.d.id, jumlah_buah: S.d.jumlah, kupas: S.d.kupas })) { S.d.jumlah = 1; RENDER.detail(); } };

/* ---------- KERANJANG ---------- */
function tambah(l) {
  if (sisa(l.id_produk) < l.jumlah_buah) { toast('Stok tidak mencukupi.', 'bad'); return false; }
  const a = S.cart.find(c => c.id_produk === l.id_produk && c.kupas === l.kupas); a ? a.jumlah_buah += l.jumlah_buah : S.cart.push(l);
  saveCart(); DH.renderChrome(); toast('Ditambahkan ke keranjang', 'ok'); return true;
}
function slotOptions() {
  const jam = (DH.set('JAM_AMBIL') || '10:00,13:00,16:00,18:00').split(','), now = new Date(), out = [];
  for (let d = 0; d < 3; d++) { const base = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d); jam.forEach(j => { const hm = j.split(':'), t = new Date(base); t.setHours(+hm[0], +hm[1], 0, 0); if (t.getTime() > now.getTime() + 3600000) out.push({ v: DH.ymd(base) + ' ' + j, label: (d === 0 ? 'Hari ini' : d === 1 ? 'Besok' : DH.fmtSlot(DH.ymd(base) + ' 00:00').split(' • ')[0]) + ', ' + j + ' ' + (DH.set('ZONA') || 'WITA') }); }); }
  return out;
}
RENDER.cart = function () {
  const el = $('#page-cart');
  if (!S.cart.length) { el.innerHTML = '<div class="empty">' + ic('bag', 'lg') + '<p>Keranjang masih kosong.</p><button class="btn btn-gold btn-sm" data-act="go" data-v="home">Pilih Durian</button></div>'; return; }
  const h = hitung(S.cart), slots = slotOptions(), f = S.form, e = S.errs;
  if (!slots.find(s => s.v === f.slot)) f.slot = slots[0] ? slots[0].v : '';
  const err = k => e[k] ? '<span class="err-msg">' + ic('alert', 'sm') + esc(e[k]) + '</span>' : '';
  el.innerHTML = '<section class="col">' + h.baris.map((b, i) => '<div class="line glass">' + thumb({ jenis: b.p.jenis, foto: b.p.id_foto }) + '<div class="col grow" style="gap:2px"><b>' + esc(b.p.jenis) + '</b><span class="tiny muted">' + esc(b.p.ukuran) + (b.kupas ? ' • Kupas' : '') + ' • ±' + kgf(b.kg) + '</span><b class="gold num">' + rp(b.subtotal) + '</b></div>' +
      '<div class="stepper"><button data-act="cqty" data-i="' + i + '" data-n="-1" aria-label="' + (b.jumlah === 1 ? 'Hapus ' : 'Kurangi ') + esc(b.p.jenis) + '">' + ic(b.jumlah === 1 ? 'trash' : 'minus', 'sm') + '</button><b class="num">' + b.jumlah + '</b><button data-act="cqty" data-i="' + i + '" data-n="1" aria-label="Tambah ' + esc(b.p.jenis) + '">' + ic('plus', 'sm') + '</button></div></div>').join('') + '</section>' +
    '<section class="col" style="gap:14px"><h2 class="h-sm">Data Pengambilan</h2>' +
    '<div class="field"><label for="fNama">Nama Lengkap</label><input class="inp' + (e.nama ? ' err' : '') + '" id="fNama" data-bind="form.nama" value="' + esc(f.nama) + '" maxlength="60" autocomplete="name" required>' + err('nama') + '</div>' +
    '<div class="field"><label for="fWa">Nomor WhatsApp</label><input class="inp' + (e.no_wa ? ' err' : '') + '" id="fWa" data-bind="form.no_wa" value="' + esc(f.no_wa) + '" inputmode="tel" placeholder="08xxxxxxxxxx" autocomplete="tel" required>' + err('no_wa') + '</div>' +
    '<div class="field"><label for="fSlot">Waktu Ambil</label><select class="inp" id="fSlot" data-bind="form.slot">' + slots.map(s => '<option value="' + esc(s.v) + '"' + (s.v === f.slot ? ' selected' : '') + '>' + esc(s.label) + '</option>').join('') + '</select>' + err('slot') + '</div>' +
    '<div class="field"><label for="fCat">Catatan (opsional)</label><textarea class="inp" id="fCat" data-bind="form.catatan" maxlength="200" placeholder="Contoh: pilih yang matang">' + esc(f.catatan) + '</textarea></div>' +
    '<div class="field"><span class="lbl" id="lblBayar">Metode Pembayaran</span><div class="seg" role="radiogroup" aria-labelledby="lblBayar">' + ['Tunai', 'Transfer Bank', 'QRIS'].map(m => '<button class="opt' + (f.metode === m ? ' on' : '') + '" style="min-height:48px;justify-content:center" role="radio" aria-checked="' + (f.metode === m) + '" data-act="metode" data-v="' + m + '"><b>' + m + '</b></button>').join('') + '</div></div></section>' +
    '<section class="glass card sum"><div class="r"><span class="muted">Perkiraan subtotal</span><span class="num">' + rp(h.subtotal) + '</span></div>' + (h.promo ? '<div class="r disc"><span>Promo</span><span class="num">-' + rp(h.promo) + '</span></div>' : '') + '<div class="r tot"><span>Perkiraan Total</span><span class="gold num">' + rp(h.total) + '</span></div></section>' +
    '<p class="note">' + ic('scale', 'sm') + ' Total final dihitung dari berat aktual setelah ditimbang. Reservasi non-tunai berlaku ' + esc(DH.set('RESERVASI_JAM') || '2') + ' jam setelah total akhir terbit.</p>' +
    '<button class="btn btn-gold btn-block" data-act="placeOrder">Buat Pesanan</button>';
};
ACT.cqty = d => { const c = S.cart[+d.i]; if (!c) return; if (+d.n > 0 && sisa(c.id_produk) < 1) { toast('Stok tidak mencukupi.', 'bad'); return; } c.jumlah_buah += +d.n; if (c.jumlah_buah <= 0) S.cart.splice(+d.i, 1); saveCart(); DH.renderChrome(); RENDER.cart(); };
ACT.metode = d => { S.form.metode = d.v; saveForm(); RENDER.cart(); };
ACT.placeOrder = () => {
  const f = S.form, e = {}, wa = f.no_wa.replace(/[^\d+]/g, '').replace(/^\+62/, '0').replace(/^62/, '0');
  if (f.nama.trim().length < 2) e.nama = 'Nama lengkap minimal 2 karakter.';
  if (!/^08\d{8,12}$/.test(wa)) e.no_wa = 'Nomor WhatsApp tidak valid (contoh 081234567890).';
  if (!f.slot) e.slot = 'Pilih waktu ambil.';
  S.errs = e; if (Object.keys(e).length) { RENDER.cart(); const x = $('.inp.err'); if (x) x.focus(); return; }
  for (const c of S.cart) if (sisa(c.id_produk) < 0) { toast('Stok tidak mencukupi.', 'bad'); return; }
  const h = hitung(S.cart), token = DH.uuid(), payload = { nama: f.nama.trim(), no_wa: wa, waktu_ambil: f.slot, metode: f.metode, catatan: f.catatan.trim(), token_akses: token, items: S.cart.map(c => ({ id_produk: c.id_produk, jumlah_buah: c.jumlah_buah, kupas: c.kupas })) };
  const o = { no_transaksi: 'TMP-' + token.slice(0, 6).toUpperCase(), waktu: new Date().toISOString(), status_pesanan: 'Menunggu Timbang', status_bayar: 'Belum Bayar', total_perkiraan: h.total, diskon: h.promo, total_akhir: null, waktu_ambil: f.slot, metode: f.metode, nama: payload.nama, no_wa: wa, catatan: payload.catatan, ada_bukti: false,
    items: h.baris.map(b => ({ jenis: b.p.jenis, ukuran: b.p.ukuran, jumlah_buah: b.jumlah, kg_perkiraan: b.kg, kg_aktual: null, kupas: b.kupas, subtotal: b.subtotal })), token_akses: token, _sync: 'pending', _payload: payload, _lines: S.cart.slice() };
  S.orders.unshift(o); S.cart = []; S.errs = {}; saveOrders(); saveCart(); saveForm(); S.openOrder = o.no_transaksi; go('orders'); toast('Pesanan dikirim…', 'ok'); kirim(o);
};
function kirim(o) {
  o._sync = 'pending'; saveOrders(); if (S.view === 'orders') RENDER.orders();
  api('createOrder', o._payload, d => {
    const i = S.orders.indexOf(o); if (i < 0) return; d.token_akses = o.token_akses; d._sync = 'ok'; S.orders[i] = d; if (S.openOrder === o.no_transaksi) S.openOrder = d.no_transaksi;
    saveOrders(); DH.renderChrome(); if (S.view === 'orders') RENDER.orders(); toast('Pesanan ' + d.no_transaksi + ' diterima', 'ok'); DH.muatKatalog();
  }, e => { o._sync = 'gagal'; o._err = e.message; saveOrders(); if (S.view === 'orders') RENDER.orders(); toast(e.message, 'bad'); }, { publik: true });
}
ACT.orderRetry = d => { const o = S.orders.find(x => x.no_transaksi === d.k); if (o) kirim(o); };
ACT.orderRestore = d => { const i = S.orders.findIndex(x => x.no_transaksi === d.k); if (i < 0) return; S.cart = (S.orders[i]._lines || []).slice(); S.orders.splice(i, 1); saveCart(); saveOrders(); DH.renderChrome(); go('cart'); };

/* ---------- STATUS PESANAN ---------- */
const LANGKAH = { tunai: ['Menunggu Timbang', 'Menunggu Pembayaran', 'Diproses', 'Siap Diambil', 'Selesai'], non: ['Menunggu Timbang', 'Menunggu Pembayaran', 'Menunggu Verifikasi', 'Diproses', 'Siap Diambil', 'Selesai'] };
function infoLangkah(o, s) {
  if (s === 'Menunggu Timbang') return DH.fmtTgl(o.waktu, true) + ' • menunggu ditimbang kasir';
  if (s === 'Menunggu Pembayaran') return o.total_akhir != null ? 'Berat aktual ' + kgf(o.items.reduce((a, i) => a + (i.kg_aktual || 0), 0)) + ' • Total ' + rp(o.total_akhir) : 'Setelah penimbangan';
  if (s === 'Menunggu Verifikasi') return 'Bukti dikirim, menunggu verifikasi kasir';
  if (s === 'Diproses') return 'Pesanan sedang disiapkan';
  if (s === 'Siap Diambil') return 'Ambil: ' + DH.fmtSlot(o.waktu_ambil);
  return 'Terima kasih!';
}
function timeline(o) {
  const L = o.metode === 'Tunai' ? LANGKAH.tunai : LANGKAH.non, idx = L.indexOf(o.status_pesanan), selesai = o.status_pesanan === 'Selesai';
  return '<div class="tl">' + L.map((s, i) => '<div class="tl-step' + (i < idx || selesai ? ' done' : i === idx ? ' now' : '') + '"><span class="tl-dot">' + (i < idx || selesai ? ic('check', 'sm') : '') + '</span><div><div class="t">' + s + '</div><div class="tiny muted">' + esc(i <= idx || selesai ? infoLangkah(o, s) : '') + '</div></div></div>').join('') + '</div>';
}
function batasText(o) { if (!o.batas_reservasi || o.status_bayar === 'Lunas') return ''; const d = new Date(o.batas_reservasi); return isNaN(d) ? '' : 'Reservasi berlaku sampai ' + DH.pad(d.getHours()) + ':' + DH.pad(d.getMinutes()) + ' (' + DH.fmtTgl(o.batas_reservasi) + ')'; }
function orderCard(o) {
  const buka = S.openOrder === o.no_transaksi, tot = o.total_akhir != null ? o.total_akhir : o.total_perkiraan;
  const ring = o.items.map(i => esc(i.jenis) + ' ×' + i.jumlah_buah).join(', '), tmp = String(o.no_transaksi).indexOf('TMP-') === 0;
  const cls = { Selesai: 'ok', 'Siap Diambil': 'ok', Dibatalkan: 'bad', Diproses: 'info' }[o.status_pesanan] || '';
  let h = '<article class="glass card col" style="gap:12px"><button class="row between" style="text-align:left;width:100%;gap:12px" data-act="toggleOrder" data-k="' + esc(o.no_transaksi) + '" aria-expanded="' + buka + '"><div class="col grow" style="gap:2px"><span class="tiny muted num">' + (tmp ? 'Menunggu nomor…' : esc(o.no_transaksi)) + '</span><b class="trunc">' + ring + '</b><span class="gold num">' + (o.total_akhir != null ? 'Total ' : 'Est. ') + rp(tot) + '</span></div>' +
    (o._sync === 'pending' ? '<span class="chip soft"><span class="spin"></span>Mengirim</span>' : o._sync === 'gagal' ? '<span class="chip bad">Gagal kirim</span>' : '<span class="chip ' + cls + '">' + esc(o.status_pesanan) + '</span>') + '</button>';
  if (o._sync === 'gagal') return h + '<p class="err-msg">' + ic('alert', 'sm') + esc(o._err || 'Pesanan belum terkirim.') + '</p><div class="row"><button class="btn btn-gold btn-sm grow" data-act="orderRetry" data-k="' + esc(o.no_transaksi) + '">Kirim Ulang</button><button class="btn btn-ghost btn-sm grow" data-act="orderRestore" data-k="' + esc(o.no_transaksi) + '">Kembalikan ke Keranjang</button></div></article>';
  if (buka && o._sync !== 'pending') {
    h += (o.status_pesanan === 'Dibatalkan' ? '<p class="note">Pesanan dibatalkan. Anda dapat memesan ulang.</p>' : timeline(o)) +
      '<div class="sum" style="border-top:1px solid var(--glass-b);padding-top:10px">' + o.items.map(i => '<div class="r"><span>' + esc(i.jenis) + ' ' + esc(i.ukuran) + (i.kupas ? ' • kupas' : '') + ' <span class="muted tiny">×' + i.jumlah_buah + ' • ' + (i.kg_aktual != null ? kgf(i.kg_aktual) : '±' + kgf(i.kg_perkiraan)) + '</span></span><span class="num">' + rp(i.subtotal) + '</span></div>').join('') +
      (o.diskon ? '<div class="r disc"><span>Diskon</span><span class="num">-' + rp(o.diskon) + '</span></div>' : '') + '<div class="r tot"><span>' + (o.total_akhir != null ? 'Total Akhir' : 'Perkiraan Total') + '</span><span class="gold num">' + rp(tot) + '</span></div></div>';
    const menunggu = ['Menunggu Pembayaran', 'Menunggu Verifikasi'].includes(o.status_pesanan);
    if (batasText(o)) h += '<p class="note">' + ic('clock', 'sm') + ' ' + esc(batasText(o)) + '</p>';
    if (o.metode === 'Tunai' && o.status_bayar !== 'Lunas' && o.status_pesanan !== 'Dibatalkan') h += '<p class="note">' + ic('clock', 'sm') + ' Bayar tunai saat mengambil: ' + DH.fmtSlot(o.waktu_ambil) + '.</p>';
    if (o.metode !== 'Tunai' && menunggu && o.total_akhir != null) {
      h += '<div class="note col" style="gap:8px"><b>Bayar ' + rp(o.total_akhir) + ' via ' + esc(o.metode) + '</b>' + (o.metode === 'QRIS' && DH.set('ID_QRIS') ? '<img class="qris" src="' + esc(DH.fotoUrl(DH.set('ID_QRIS'), 640)) + '" alt="Kode QRIS pembayaran" loading="lazy">' : '') +
        '<div class="row between"><span><span class="tiny muted">' + esc(DH.set('REKENING_BANK')) + ' a.n. ' + esc(DH.set('REKENING_NAMA')) + '</span><br><b class="num" style="font-size:18px">' + esc(DH.set('REKENING_NOMOR')) + '</b></span><button class="btn btn-ghost btn-sm" data-act="copy" data-v="' + esc(DH.set('REKENING_NOMOR')) + '" aria-label="Salin nomor rekening">' + ic('copy', 'sm') + 'Salin</button></div></div>' +
        (o.status_pesanan === 'Menunggu Pembayaran' || o.status_pesanan === 'Menunggu Verifikasi' ? '<label class="btn btn-gold btn-block" style="cursor:pointer">' + ic('upload', 'sm') + (o.ada_bukti ? ' Kirim Ulang Bukti' : ' Unggah Bukti Pembayaran') + '<input type="file" accept="image/jpeg,image/png" data-bukti="' + esc(o.no_transaksi) + '" class="sr-only"></label><p class="tiny muted" style="text-align:center">JPG/PNG • diperkecil otomatis (maks. 2 MB)</p>' : '');
    }
    if (o.metode !== 'Tunai' && o.total_akhir == null && o.status_pesanan === 'Menunggu Timbang') h += '<p class="note">' + ic('scale', 'sm') + ' Nominal final & cara bayar muncul setelah buah ditimbang. Kami kabari lewat WhatsApp.</p>';
    h += '<div class="row">' + (o.total_akhir != null ? '<button class="btn btn-ghost btn-sm grow" data-act="invoice" data-k="' + esc(o.no_transaksi) + '">' + ic('file', 'sm') + 'Invoice PDF</button>' : '') + '<a class="btn btn-ghost btn-sm grow" target="_blank" rel="noopener" href="' + esc(DH.waLink(DH.set('WA_TOKO'), 'Halo, saya ingin menanyakan pesanan ' + o.no_transaksi)) + '">' + ic('phone', 'sm') + 'Hubungi Toko</a></div>';
  }
  return h + '</article>';
}
RENDER.orders = function () {
  $('#page-orders').innerHTML = '<div class="row between"><div><h1 class="h-md">Status Pesanan</h1><p class="muted">Lacak penimbangan, pembayaran, dan pengambilan.</p></div><button class="icon-btn glass" data-act="refreshOrders" aria-label="Segarkan status">' + ic('refresh') + '</button></div>' +
    (S.orders.length ? S.orders.map(orderCard).join('') : '<div class="empty">' + ic('receipt', 'lg') + '<p>Belum ada pesanan di perangkat ini.</p></div>') +
    '<form class="glass card col" data-form="cek" style="gap:10px"><h2 class="h-sm">Cek Pesanan Lain</h2><div class="field"><label for="cNo">Nomor Transaksi</label><input class="inp" id="cNo" placeholder="DH-261213-0001" autocapitalize="characters" required></div><div class="field"><label for="cWa">Nomor WhatsApp</label><input class="inp" id="cWa" inputmode="tel" placeholder="08xxxxxxxxxx" required></div><button class="btn btn-ghost" type="submit">Cek Status</button></form>';
};
ACT.toggleOrder = d => { S.openOrder = S.openOrder === d.k ? '' : d.k; RENDER.orders(); };
ACT.refreshOrders = () => refresh(false);
function ganti(d) { const i = S.orders.findIndex(o => o.no_transaksi === d.no_transaksi); if (i > -1) { d._sync = 'ok'; d.token_akses = S.orders[i].token_akses; d._wa = S.orders[i]._wa; S.orders[i] = d; } }
function refresh(diam) {
  const l = S.orders.filter(o => o._sync === 'ok' && o.token_akses && !['Selesai', 'Dibatalkan'].includes(o.status_pesanan));
  if (!l.length || (diam && Date.now() - S.syncOrders < 15000)) return; S.syncOrders = Date.now();
  api('getOrders', { daftar: l.map(o => ({ no_transaksi: o.no_transaksi, token_akses: o.token_akses })) }, d => { d.ditemukan.forEach(ganti); saveOrders(); DH.renderChrome(); if (S.view === 'orders') RENDER.orders(); if (!diam) toast('Status diperbarui', 'ok'); }, e => { if (!diam) toast(e.message, 'bad'); }, { publik: true });
}
DH.refreshOrders = refresh;
const _inv = {};   // PDF yang sudah dibuat disimpan di memori: unduh ulang = instan
ACT.invoice = (d, el) => {
  const o = S.orders.find(x => x.no_transaksi === d.k); if (!o) return;
  const kunci = o.no_transaksi + '|' + o.status_pesanan + '|' + o.total_akhir + '|' + o.status_bayar;
  if (_inv[kunci]) { DH.unduh(_inv[kunci].nama_berkas, _inv[kunci].base64); return; }
  const lbl = el.innerHTML; el.disabled = true; el.innerHTML = '<span class="spin"></span> Menyiapkan PDF…';
  const pulih = () => { el.disabled = false; el.innerHTML = lbl; };
  api('invoicePelanggan', { no_transaksi: o.no_transaksi, token_akses: o.token_akses, no_wa: o._wa }, r => { _inv[kunci] = r; pulih(); DH.unduh(r.nama_berkas, r.base64); }, e => { pulih(); toast(e.message, 'bad'); }, { publik: true, timeout: 60000 });
};
function kirimBukti(no, file, input) {
  const o = S.orders.find(x => x.no_transaksi === no); if (!o) return;
  const lbl = input.closest('label'); if (lbl) lbl.innerHTML = '<span class="spin"></span> Memperkecil gambar…';
  DH.kompres(file, 1400).then(url => {
    const lama = { status_pesanan: o.status_pesanan, ada_bukti: o.ada_bukti };
    o.status_pesanan = 'Menunggu Verifikasi'; o.ada_bukti = true; saveOrders(); RENDER.orders(); toast('Bukti terkirim, menunggu verifikasi', 'ok');   // langsung tampil; server menyusul di latar belakang
    api('uploadBukti', { no_transaksi: no, token_akses: o.token_akses, no_wa: o._wa, data_url: url }, d => { Object.assign(o, d); saveOrders(); if (S.view === 'orders') RENDER.orders(); },
      e => { Object.assign(o, lama); saveOrders(); if (S.view === 'orders') RENDER.orders(); toast('Bukti belum terkirim: ' + e.message, 'bad'); }, { publik: true, timeout: 60000 });
  }).catch(e => { RENDER.orders(); toast(e.message, 'bad'); });
}
DH.kirimBukti = kirimBukti;
FORMS.cek = f => {
  const no = $('#cNo', f).value.trim().toUpperCase(), wa = $('#cWa', f).value.trim();
  api('getOrder', { no_transaksi: no, no_wa: wa }, d => { d._sync = 'ok'; d._wa = wa; const i = S.orders.findIndex(o => o.no_transaksi === d.no_transaksi); i > -1 ? S.orders[i] = Object.assign(S.orders[i], d) : S.orders.unshift(d); S.openOrder = d.no_transaksi; saveOrders(); DH.renderChrome(); RENDER.orders(); toast('Pesanan ditemukan', 'ok'); }, null, { publik: true });
};
DH.FORMS = Object.assign(DH.FORMS || {}, FORMS);
DH.pendingOrders = () => S.orders.filter(o => !['Selesai', 'Dibatalkan'].includes(o.status_pesanan)).length;
DH.cartCount = () => S.cart.reduce((a, b) => a + b.jumlah_buah, 0);
DH.saveForm = saveForm;
})();
