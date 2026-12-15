/* DURIAN HOUSE — staf2.js: pesanan online, produk, stok, pelanggan, pengeluaran, laporan, pengguna, pengaturan. */
(function () {
'use strict';
const { $, $$, esc, rp, kgf, ic, S, api, toast, ACT, openModal, closeModal, mHead, tanya, bukaForm, PANEL, LOAD, skel } = DH;
const ST = S.staf, FORMS = DH.FORMS, muat = DH.muatStaf, segar = () => DH.renderStafBody();
DH.AFTER = DH.AFTER || {}; DH.SBIND = {};
const adaTab = DH.adaTab;
const tabel = (kolom, baris, kosong) => baris.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr>' + kolom.map(c => '<th' + (c.r ? ' class="r"' : '') + '>' + esc(c.h) + '</th>').join('') + '</tr></thead><tbody>' + baris.map(b => '<tr>' + kolom.map(c => '<td' + (c.r ? ' class="r num"' : '') + '>' + (c.f ? c.f(b) : esc(b[c.k])) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>' : '<div class="empty"><p>' + (kosong || 'Belum ada data.') + '</p></div>';
const cari = (baris, q) => { q = (q || '').trim().toLowerCase(); return q ? baris.filter(b => JSON.stringify(Object.values(b)).toLowerCase().indexOf(q) > -1) : baris; };
const cariBox = (nama, nilai, ph) => '<div class="search solid"><span class="muted">' + ic('search') + '</span><input type="search" data-bind="s:' + nama + '" value="' + esc(nilai || '') + '" placeholder="' + esc(ph) + '" aria-label="' + esc(ph) + '"></div>';

/* =============== PESANAN ONLINE =============== */
const SEMUA_STATUS = ['Menunggu Timbang', 'Menunggu Pembayaran', 'Menunggu Verifikasi', 'Diproses', 'Siap Diambil', 'Selesai', 'Dibatalkan'];
const cls = s => ({ Selesai: 'ok', 'Siap Diambil': 'ok', Dibatalkan: 'bad', Diproses: 'info', 'Menunggu Verifikasi': 'info' }[s] || '');
function waPesan(o) {
  const toko = DH.set('NAMA_TOKO'), link = location.origin + location.pathname, baris = o.items.map(i => '• ' + i.jenis + ' ' + i.ukuran + ' ×' + i.jumlah_buah + (i.kg_aktual != null ? ' (' + i.kg_aktual + ' kg)' : '')).join('\n'), tot = o.total_akhir != null ? o.total_akhir : o.total_perkiraan;
  const sapa = 'Halo ' + (o.nama || 'Kak') + ', ';
  switch (o.status_pesanan) {
    case 'Menunggu Timbang': return sapa + 'pesanan ' + o.no_transaksi + ' di ' + toko + ' sudah kami terima.\n' + baris + '\nPerkiraan total: ' + rp(o.total_perkiraan) + ' (final setelah ditimbang).';
    case 'Menunggu Pembayaran': return sapa + 'pesanan ' + o.no_transaksi + ' sudah ditimbang.\n' + baris + '\nTotal akhir: ' + rp(tot) + '\n' + (o.metode === 'Tunai' ? 'Pembayaran tunai saat pengambilan.' : 'Bayar via ' + o.metode + ' ke ' + DH.set('REKENING_BANK') + ' ' + DH.set('REKENING_NOMOR') + ' a.n. ' + DH.set('REKENING_NAMA') + ', lalu unggah bukti di tautan status.') + '\nStatus: ' + link;
    case 'Menunggu Verifikasi': return sapa + 'bukti pembayaran pesanan ' + o.no_transaksi + ' sudah kami terima dan sedang diverifikasi.';
    case 'Diproses': return sapa + 'pembayaran ' + rp(tot) + ' (' + o.metode + ') untuk pesanan ' + o.no_transaksi + ' berhasil. Pesanan sedang disiapkan.\nInvoice & status: ' + link;
    case 'Siap Diambil': return sapa + 'pesanan ' + o.no_transaksi + ' siap diambil pada ' + DH.fmtSlot(o.waktu_ambil) + '.\n' + (DH.set('ALAMAT') || '');
    case 'Selesai': return sapa + 'terima kasih sudah berbelanja di ' + toko + '. Selamat menikmati durian!';
    default: return sapa + 'terkait pesanan ' + o.no_transaksi + '.';
  }
}
PANEL.pesanan = function () {
  const d = ST.d.pesanan; if (!d) return skel();
  const f = ST.fStatus || 'Aktif', a = d.antrian || { total: 0 };
  let list = d.pesanan; const qq = (ST.qPesanan || '').trim().toLowerCase();   // filter & pencarian dilakukan di perangkat (0 ms, tanpa jaringan)
  if (f === 'Perlu') list = list.filter(o => ['Menunggu Timbang', 'Menunggu Verifikasi'].indexOf(o.status_pesanan) > -1);
  else if (f === 'Aktif') list = list.filter(o => ['Selesai', 'Dibatalkan'].indexOf(o.status_pesanan) < 0);
  else if (f !== 'Semua') list = list.filter(o => o.status_pesanan === f);
  if (qq) list = list.filter(o => (o.no_transaksi + ' ' + (o.nama || '') + ' ' + (o.no_wa || '')).toLowerCase().indexOf(qq) > -1);
  const chips = [['Aktif', 'Aktif'], ['Perlu', 'Perlu tindakan (' + a.total + ')']].concat(SEMUA_STATUS.map(s => [s, s]), [['Semua', 'Semua']]);
  return '<div class="row between"><h2 class="h-md">Pesanan</h2><button class="icon-btn solid" data-act="sRefresh" data-t="pesanan" aria-label="Muat ulang">' + ic('refresh') + '</button></div>' + cariBox('pesq', ST.qPesanan, 'Cari no. transaksi / nama / WA') +
    '<div class="atabs">' + chips.map(c => '<button class="atab' + (f === c[0] ? ' on' : '') + '" data-act="pFilter" data-s="' + esc(c[0]) + '">' + esc(c[1]) + '</button>').join('') + '</div>' +
    (list.length ? '<div class="agrid">' + list.map(kartuPesanan).join('') + '</div>' : '<div class="empty">' + ic('receipt', 'lg') + '<p>Tidak ada pesanan pada filter ini.</p></div>');
};
function aksi(o) {
  const t = (act, lb, c, ik) => '<button class="btn ' + (c || 'btn-ghost') + ' btn-sm" data-act="' + act + '" data-no="' + esc(o.no_transaksi) + '">' + (ik ? ic(ik, 'sm') : '') + lb + '</button>';
  const st = (s, lb, c) => '<button class="btn ' + (c || 'btn-ghost') + ' btn-sm" data-act="pStatus" data-no="' + esc(o.no_transaksi) + '" data-s="' + s + '">' + lb + '</button>';
  const tunai = o.metode === 'Tunai', lunas = o.status_bayar === 'Lunas', s = o.status_pesanan; let a = '';
  const B = (ST.peran === 'owner' || !lunas) ? t('pBatal', 'Batalkan') : '';   // kasir tak dapat membatalkan transaksi lunas
  if (s === 'Menunggu Timbang') a = t('pTimbang', 'Timbang', 'btn-gold', 'scale') + B;
  else if (s === 'Menunggu Pembayaran') a = t('pBayar', tunai ? 'Terima Tunai' : 'Tandai Lunas', 'btn-gold') + (tunai ? st('Diproses', 'Proses') : '') + t('pTimbang', 'Timbang ulang') + B;
  else if (s === 'Menunggu Verifikasi') a = t('pBukti', 'Lihat Bukti', '', 'search') + t('pBayar', 'Verifikasi & Lunas', 'btn-gold') + t('pTimbang', 'Timbang ulang') + B;
  else if (s === 'Diproses') a = st('Siap Diambil', 'Siap Diambil', 'btn-gold') + (!lunas ? t('pBayar', 'Terima Tunai') : '') + B;
  else if (s === 'Siap Diambil') a = (lunas ? st('Selesai', 'Selesai', 'btn-gold') : t('pBayar', 'Terima Tunai', 'btn-gold')) + B;
  else if (s === 'Selesai' && ST.peran === 'owner') a = t('pBatal', 'Batalkan (Owner)');
  if (o.total_akhir != null) a += '<button class="btn btn-ghost btn-sm" data-act="pStruk" data-no="' + esc(o.no_transaksi) + '">' + ic('printer', 'sm') + 'Struk</button><button class="btn btn-ghost btn-sm" data-act="pdfStaf" data-no="' + esc(o.no_transaksi) + '">' + ic('file', 'sm') + 'PDF</button>';
  if (o.no_wa && s !== 'Dibatalkan') a += '<a class="btn btn-ghost btn-sm" target="_blank" rel="noopener" href="' + esc(DH.waLink(o.no_wa, waPesan(o))) + '">' + ic('phone', 'sm') + 'Kirim WA</a>';
  return a ? '<div class="row wrap">' + a + '</div>' : '';
}
function kartuPesanan(o) {
  return '<article class="solid card col" style="gap:10px"><div class="row between"><span class="tiny muted num">' + esc(o.no_transaksi) + ' • ' + (o.sumber === 'KASIR' ? 'Kasir' : 'Online') + '</span><span class="chip ' + cls(o.status_pesanan) + '">' + esc(o.status_pesanan) + '</span></div>' +
    '<div><b>' + esc(o.nama || 'Umum') + '</b> ' + (o.no_wa ? '<span class="tiny muted">' + esc(o.no_wa) + '</span>' : '') + '<div class="tiny muted">' + (o.waktu_ambil ? 'Ambil ' + DH.fmtSlot(o.waktu_ambil) + ' • ' : '') + esc(o.metode) + ' • ' + (o.status_bayar === 'Lunas' ? 'Lunas' : 'Belum bayar') + '</div>' + (o.catatan ? '<div class="tiny">“' + esc(o.catatan) + '”</div>' : '') + '</div>' +
    '<div class="small">' + o.items.map(i => esc(i.jenis) + ' ' + esc(i.ukuran) + (i.kupas ? ' (kupas)' : '') + ' ×' + i.jumlah_buah + ' <span class="muted">(' + (i.kg_aktual != null ? kgf(i.kg_aktual) : '±' + kgf(i.kg_perkiraan)) + ')</span>').join('<br>') + '</div>' +
    '<div class="row between"><span class="muted small">' + (o.total_akhir != null ? 'Total akhir' : 'Perkiraan') + '</span><b class="gold num">' + rp(o.total_akhir != null ? o.total_akhir : o.total_perkiraan) + '</b></div>' + aksi(o) + '</article>';
}
const cariO = no => (ST.d.pesanan ? ST.d.pesanan.pesanan : []).find(o => o.no_transaksi === no);
/* ---- pola optimistis: ubah tampilan SEKETIKA → kirim ke server di latar belakang → samakan dengan angka server / pulihkan bila gagal ---- */
const snap = o => JSON.parse(JSON.stringify(o));
const pulih = (o, s0) => { Object.keys(o).forEach(k => { delete o[k]; }); Object.assign(o, s0); };
function terapkanPatch(o, p) { Object.keys(p).forEach(k => { if (k !== 'items') o[k] = p[k]; }); if (p.items) p.items.forEach(it => { const x = o.items.find(i => i.id_detail === it.id_detail); if (x) { x.kg_aktual = it.kg_aktual; x.subtotal = it.subtotal; } }); }
function selesaiAksi(o, p, ubahStok) { terapkanPatch(o, p); DH.antrianLokal(); segar(); DH.kotor('dash', 'laporan', 'pelanggan'); if (ubahStok) { ST.t.stok = 0; LOAD.stok(); } }
function gagalAksi(o, s0, e) { pulih(o, s0); DH.antrianLokal(); segar(); toast(e.message, 'bad'); }
ACT.pFilter = d => { ST.fStatus = d.s; segar(); };
DH.SBIND.pesq = v => { ST.qPesanan = v; clearTimeout(DH._pt); DH._pt = setTimeout(segar, 150); };
ACT.pStruk = d => { const o = cariO(d.no); if (o) DH.bukaStruk(o, 'Struk ' + o.no_transaksi); };
ACT.pBukti = d => { openModal(mHead('Bukti Pembayaran') + '<div id="bx" class="empty"><span class="spin"></span></div>', 'Bukti'); api('getBukti', { no_transaksi: d.no }, r => { const b = $('#bx'); if (b) b.outerHTML = '<img src="' + r.data_url + '" alt="Bukti pembayaran" style="width:100%;border-radius:12px">'; }, e => { closeModal(); toast(e.message, 'bad'); }); };
ACT.pStatus = d => {
  const o = cariO(d.no); if (!o) return; const s0 = snap(o);
  o.status_pesanan = d.s; DH.antrianLokal(); segar(); toast('Status: ' + d.s, 'ok');          // langsung tampil
  api('setStatus', { no_transaksi: d.no, status: d.s }, p => selesaiAksi(o, p), e => gagalAksi(o, s0, e));
};
ACT.pBatal = d => {
  const o = cariO(d.no); if (!o) return;
  bukaForm({ judul: 'Batalkan ' + o.no_transaksi, tombol: 'Batalkan Pesanan', fields: [{ k: 'alasan', label: 'Alasan pembatalan', req: 1, maxlength: 200, hint: o.status_bayar === 'Lunas' ? 'Transaksi lunas: stok akan dikembalikan.' : 'Stok reservasi akan dibebaskan.' }],
    simpan: (v, ok) => {
      const s0 = snap(o); o.status_pesanan = 'Dibatalkan'; o.batas_reservasi = ''; ok(); DH.antrianLokal(); segar(); toast('Pesanan dibatalkan', 'ok');
      api('batal', { no_transaksi: d.no, alasan: v.alasan }, p => selesaiAksi(o, p, true), e => gagalAksi(o, s0, e));
    } });
};
ACT.pTimbang = d => {
  const o = cariO(d.no); if (!o) return;
  openModal(mHead('Timbang ' + o.no_transaksi) + '<form class="col" data-form="timbang" data-no="' + esc(o.no_transaksi) + '" style="gap:12px">' + o.items.map(i => '<div class="field"><label for="w_' + esc(i.id_detail) + '">' + esc(i.jenis) + ' ' + esc(i.ukuran) + ' ×' + i.jumlah_buah + ' <span class="muted">(est. ' + kgf(i.kg_perkiraan) + ' • ' + rp(i.harga_kg) + '/kg' + (i.promo_persen ? ' • promo ' + i.promo_persen + '%' : '') + ')</span></label><input class="inp num" id="w_' + esc(i.id_detail) + '" data-w="' + esc(i.id_detail) + '" type="number" step="0.01" min="0.1" max="100" inputmode="decimal" value="' + (i.kg_aktual != null ? i.kg_aktual : i.kg_perkiraan) + '" required></div>').join('') +
    '<div class="field"><label for="tDisk">Diskon tambahan (Rp)' + (ST.peran === 'kasir' && ST.d.stok ? ' — maks. ' + ST.d.stok.batas_diskon + '% dari subtotal' : '') + '</label><input class="inp num" id="tDisk" data-w2="1" type="number" min="0" inputmode="numeric" value="' + (o.diskon_manual || 0) + '"></div><div class="glass card sum" id="wSum"></div><div id="tErr"></div><button class="btn btn-gold" type="submit" id="tBtn">Simpan Timbangan</button></form>', 'Timbang');
  DH.hitungTimbang();
};
DH.hitungTimbang = () => {
  const f = $('form[data-form="timbang"]'); if (!f) return; const o = cariO(f.dataset.no); if (!o) return; let sub = 0, promo = 0;
  o.items.forEach(i => { const kg = Number(($('#w_' + i.id_detail) || {}).value) || 0, s = Math.round(i.harga_kg * kg); sub += s; promo += Math.round(s * i.promo_persen / 100); });
  const man = Math.max(0, Number($('#tDisk').value) || 0), tot = Math.max(0, sub - promo - man);
  $('#wSum').innerHTML = '<div class="r"><span class="muted">Subtotal</span><span class="num">' + rp(sub) + '</span></div>' + (promo ? '<div class="r disc"><span>Promo</span><span class="num">-' + rp(promo) + '</span></div>' : '') + (man ? '<div class="r disc"><span>Diskon</span><span class="num">-' + rp(man) + '</span></div>' : '') + '<div class="r tot"><span>Total Akhir</span><span class="gold num">' + rp(tot) + '</span></div>';
};
FORMS.timbang = f => {
  const o = cariO(f.dataset.no), kg = {}, err = m => { $('#tErr').innerHTML = '<p class="err-msg">' + ic('alert', 'sm') + esc(m) + '</p>'; };
  $$('[data-w]', f).forEach(e => { kg[e.dataset.w] = Number(e.value); });
  let sub = 0, promo = 0;
  for (const i of o.items) { const k = kg[i.id_detail]; if (!(k >= 0.1 && k <= 100)) return err('Berat timbangan harus 0,1–100 kg.'); const s1 = Math.round(i.harga_kg * k); sub += s1; promo += Math.round(s1 * i.promo_persen / 100); }
  const man = Math.max(0, Math.round(Number($('#tDisk').value) || 0));
  if (man > sub - promo) return err('Diskon melebihi total belanja.');
  const bd = ST.d.stok ? ST.d.stok.batas_diskon : 0;
  if (ST.peran !== 'owner' && man > Math.floor(sub * bd / 100)) return err('Diskon melebihi batas kasir (' + bd + '% dari subtotal). Minta Owner.');
  const s0 = snap(o), total = Math.max(0, sub - promo - man);
  o.items.forEach(i => { i.kg_aktual = kg[i.id_detail]; i.subtotal = Math.round(i.harga_kg * kg[i.id_detail]); });
  Object.assign(o, { total_akhir: total, diskon: promo + man, diskon_manual: man });
  if (o.status_pesanan === 'Menunggu Timbang') { o.status_pesanan = 'Menunggu Pembayaran'; if (o.metode !== 'Tunai') o.batas_reservasi = new Date(Date.now() + (Number(DH.set('RESERVASI_JAM')) || 2) * 3600000).toISOString(); }
  closeModal(); DH.antrianLokal(); segar(); toast('Timbangan tersimpan • total ' + rp(total), 'ok');    // modal tertutup & tampilan terbarui seketika
  api('timbang', { no_transaksi: o.no_transaksi, kg: kg, diskon_manual: man }, p => selesaiAksi(o, p), e => gagalAksi(o, s0, e));
};
ACT.pBayar = d => {
  const o = cariO(d.no); if (!o || o.total_akhir == null) { toast('Timbang pesanan terlebih dahulu.', 'bad'); return; }
  openModal(mHead('Terima Pembayaran') + '<form class="col" data-form="bayar" data-no="' + esc(o.no_transaksi) + '" style="gap:12px"><div class="glass card sum"><div class="r tot"><span>Total</span><span class="gold num">' + rp(o.total_akhir) + '</span></div></div>' +
    '<div class="field"><label for="bMet">Metode</label><select class="inp" id="bMet" data-w3="1">' + ['Tunai', 'Transfer Bank', 'QRIS'].map(m => '<option' + (m === o.metode ? ' selected' : '') + '>' + m + '</option>').join('') + '</select></div>' +
    '<div class="field" id="bTunai"><label for="bTerima">Uang diterima (Rp)</label><input class="inp num" id="bTerima" data-w3="1" type="number" min="0" inputmode="numeric" placeholder="Pas"><div class="row between"><span class="muted small">Kembalian</span><b class="num" id="bKem">' + rp(0) + '</b></div></div><div id="bErr"></div><button class="btn btn-gold" type="submit" id="bBtn">Konfirmasi Lunas</button></form>', 'Bayar');
  DH.hitungBayar();
};
DH.hitungBayar = () => { const f = $('form[data-form="bayar"]'); if (!f) return; const o = cariO(f.dataset.no), tun = $('#bMet').value === 'Tunai'; $('#bTunai').style.display = tun ? '' : 'none'; const t = $('#bTerima').value; $('#bKem').textContent = rp(Math.max(0, (t === '' ? o.total_akhir : Number(t)) - o.total_akhir)); };
FORMS.bayar = f => {
  const o = cariO(f.dataset.no), metode = $('#bMet').value, tun = metode === 'Tunai', t = $('#bTerima').value, terima = tun ? (t === '' ? o.total_akhir : Number(t)) : o.total_akhir;
  if (tun && terima < o.total_akhir) { $('#bErr').innerHTML = '<p class="err-msg">' + ic('alert', 'sm') + 'Uang diterima kurang dari total.</p>'; return; }
  const s0 = snap(o);
  o.status_bayar = 'Lunas'; o.metode = metode; o.batas_reservasi = ''; if (o.status_pesanan !== 'Siap Diambil') o.status_pesanan = 'Diproses';
  const buatStruk = () => { const v = snap(o); v.dibuat_oleh = ST.user; if (tun) { v.uang_diterima = terima; v.kembalian = terima - o.total_akhir; } return v; };
  const v1 = buatStruk(); closeModal(); DH.antrianLokal(); segar(); DH.bukaStruk(v1, 'Pembayaran Berhasil', { tunggu: true });   // struk muncul seketika
  api('bayar', { no_transaksi: o.no_transaksi, metode: metode }, p => { selesaiAksi(o, p); DH.strukSiap(v1, buatStruk()); toast('Pembayaran dicatat', 'ok'); }, e => { closeModal(); gagalAksi(o, s0, e); });
};

/* =============== PRODUK (owner) =============== */
LOAD.produk = () => { muat('produk', 'listProduk'); LOAD.stok(); };
PANEL.produk = function () {
  const l = ST.d.produk; if (!l) return skel();
  const stok = {}; (ST.d.stok ? ST.d.stok.produk : []).forEach(p => { stok[p.id_produk] = p; });
  const g = {}; l.forEach(p => (g[p.jenis] = g[p.jenis] || []).push(p));
  return '<div class="row between"><h2 class="h-md">Produk &amp; Promo</h2><button class="btn btn-gold btn-sm" data-act="prEdit" data-id="">' + ic('plus', 'sm') + 'Tambah</button></div>' +
    Object.keys(g).map(j => '<section class="solid card col"><div class="row between"><h3 class="h-sm">' + esc(j) + '</h3></div>' + tabel([{ h: 'Ukuran', k: 'ukuran' }, { h: 'Jual/kg', r: 1, f: p => rp(p.harga_jual_kg) }, { h: 'Modal/kg', r: 1, f: p => rp(p.harga_modal_kg) }, { h: 'Promo', f: p => p.promo_persen > 0 ? '<span class="chip bad">' + p.promo_persen + '%</span> <span class="tiny muted">' + esc(p.promo_mulai || '') + ' – ' + esc(p.promo_selesai || '') + '</span>' : '-' },
      { h: 'Stok', r: 1, f: p => stok[p.id_produk] ? stok[p.id_produk].tersedia : '-' }, { h: 'Aktif', f: p => '<button class="switch" role="switch" aria-checked="' + (p.aktif === true || p.aktif === 'TRUE' || p.aktif === 'true') + '" data-act="prAktif" data-id="' + esc(p.id_produk) + '" aria-label="Aktifkan ' + esc(p.jenis + ' ' + p.ukuran) + '"></button>' },
      { h: '', f: p => '<button class="icon-btn" data-act="prEdit" data-id="' + esc(p.id_produk) + '" aria-label="Ubah ' + esc(p.jenis + ' ' + p.ukuran) + '">' + ic('edit', 'sm') + '</button>' }], g[j]) + '</section>').join('');
};
ACT.prEdit = d => {
  const p = d.id ? ST.d.produk.find(x => x.id_produk === d.id) : { aktif: true, unggulan: false, promo_persen: 0 };
  bukaForm({ judul: d.id ? 'Ubah Produk' : 'Tambah Produk', nilai: p, fields: [
    { k: 'jenis', label: 'Jenis (mis. Montong)', req: 1, maxlength: 40 }, { k: 'ukuran', label: 'Ukuran', type: 'select', opts: DH.ukuranList().map(u => [u.nama, u.nama + ' (' + u.min + '–' + u.max + ' kg)']) },
    { k: 'deskripsi', label: 'Deskripsi', type: 'textarea' }, { k: 'harga_jual_kg', label: 'Harga jual per kg (Rp)', type: 'number', req: 1, min: 1 }, { k: 'harga_modal_kg', label: 'Harga modal per kg (Rp)', type: 'number', req: 1, min: 0 },
    { k: 'promo_persen', label: 'Promo (%)', type: 'number', min: 0, max: 100, hint: '0 = tanpa promo' }, { k: 'promo_mulai', label: 'Promo mulai', type: 'date' }, { k: 'promo_selesai', label: 'Promo selesai', type: 'date' },
    { k: 'id_foto', label: 'Foto produk', type: 'foto' }, { k: 'unggulan', label: 'Unggulan (tampil di Populer)', type: 'switch' }, { k: 'aktif', label: 'Aktif di katalog', type: 'switch' }],
    simpan: (v, ok, gagal) => {
      if (d.id) {   // ubah produk: tampil seketika, server menyusul
        const row = ST.d.produk.find(x => x.id_produk === d.id), s0 = snap(row);
        Object.assign(row, { jenis: v.jenis, ukuran: v.ukuran, deskripsi: v.deskripsi, harga_jual_kg: Number(v.harga_jual_kg) || 0, harga_modal_kg: Number(v.harga_modal_kg) || 0, promo_persen: Number(v.promo_persen) || 0, promo_mulai: v.promo_mulai, promo_selesai: v.promo_selesai, id_foto: v.id_foto, unggulan: v.unggulan, aktif: v.aktif });
        ok(); segar(); toast('Produk tersimpan', 'ok'); v.id_produk = d.id;
        api('simpanProduk', v, l => { ST.d.produk = l; ST.t.produk = Date.now(); ST.t.stok = 0; segar(); DH.muatKatalog(); }, e => { pulih(row, s0); segar(); toast(e.message, 'bad'); });
      } else api('simpanProduk', v, l => { ST.d.produk = l; ST.t.produk = Date.now(); ok(); segar(); toast('Produk tersimpan', 'ok'); DH.muatKatalog(); ST.t.stok = 0; LOAD.stok(); }, e => gagal(e.message));
    } });
};
ACT.prAktif = d => { const p = ST.d.produk.find(x => x.id_produk === d.id), lama = p.aktif, baru = !(p.aktif === true || p.aktif === 'TRUE' || p.aktif === 'true'); p.aktif = baru; segar(); api('aktifProduk', { id_produk: d.id, aktif: baru }, () => DH.muatKatalog(), e => { p.aktif = lama; segar(); toast(e.message, 'bad'); }); };

/* =============== STOK =============== */
PANEL.stok = function () {
  const s = ST.d.stok; if (!s) return skel(); const owner = ST.peran === 'owner';
  return '<div class="row between"><h2 class="h-md">Stok</h2><button class="icon-btn solid" data-act="sRefresh" data-t="stok" aria-label="Muat ulang">' + ic('refresh') + '</button></div>' +
    '<section class="solid card col"><p class="tiny muted">Tersedia = masuk − keluar − rusak ± koreksi − reservasi aktif.</p>' + tabel([{ h: 'Produk', f: p => '<b>' + esc(p.jenis) + '</b> ' + esc(p.ukuran) + (p.aktif ? '' : ' <span class="chip soft">nonaktif</span>') }, { h: 'Fisik (bh)', r: 1, k: 'buah' }, { h: 'Fisik (kg)', r: 1, f: p => kgf(p.kg).replace(' kg', '') }, { h: 'Reservasi', r: 1, k: 'reservasi' },
      { h: 'Tersedia', r: 1, f: p => '<b class="' + (p.menipis ? 'neg' : '') + '">' + p.tersedia + '</b>' }, { h: 'Aksi', f: p => '<div class="row wrap"><button class="btn btn-ghost btn-sm" data-act="stRusak" data-id="' + esc(p.id_produk) + '">Rusak</button>' + (owner ? '<button class="btn btn-ghost btn-sm" data-act="stMasuk" data-id="' + esc(p.id_produk) + '">+ Masuk</button><button class="btn btn-ghost btn-sm" data-act="stKoreksi" data-id="' + esc(p.id_produk) + '">Koreksi</button>' : '') + '</div>' }], s.produk) + '</section>' +
    '<section class="solid card col"><h3 class="h-sm">Riwayat Mutasi</h3>' + cariBox('stq', ST.qStok, 'Cari riwayat') + tabel([{ h: 'Waktu', f: m => DH.fmtTgl(m.waktu, true) }, { h: 'Produk', k: 'produk' }, { h: 'Mutasi', k: 'jenis_mutasi' }, { h: 'Buah', r: 1, k: 'jumlah_buah' }, { h: 'Kg', r: 1, k: 'kg' }, { h: 'Ref', k: 'referensi' }, { h: 'Keterangan', k: 'keterangan' }, { h: 'Oleh', k: 'oleh' }], cari(s.riwayat, ST.qStok)) + '</section>';
};
DH.SBIND.stq = v => { ST.qStok = v; segar(); };
const formStok = (judul, fields, aksi, extra) => d => {
  const p = ST.d.stok.produk.find(x => x.id_produk === d.id);
  bukaForm({ judul: judul + ' — ' + p.jenis + ' ' + p.ukuran, fields: fields, simpan: (v, ok, gagal) => {
    const b = Math.floor(Number(v.jumlah_buah) || 0), jenis = aksi === 'catatRusak' ? 'RUSAK' : aksi === 'stokMasuk' ? 'MASUK' : (v.arah === 'tambah' ? 'KOREKSI_TAMBAH' : 'KOREKSI_KURANG'), tambah = jenis === 'MASUK' || jenis === 'KOREKSI_TAMBAH';
    if (b < 1) return gagal('Jumlah buah minimal 1.');
    if (!tambah && b > p.buah) return gagal('Jumlah melebihi stok fisik (' + p.buah + ' buah).');
    const kg = v.kg ? Number(v.kg) : Math.round(DH.estKg(p.ukuran) * b * 100) / 100, tanda = tambah ? 1 : -1, s0 = snap(ST.d.stok);
    p.buah += tanda * b; p.kg = Math.round((p.kg + tanda * kg) * 100) / 100; p.tersedia += tanda * b;
    ST.d.stok.riwayat.unshift({ waktu: new Date().toISOString(), produk: p.jenis + ' ' + p.ukuran, jenis_mutasi: jenis, jumlah_buah: b, kg: kg, referensi: '', keterangan: v.keterangan || v.alasan || '', oleh: ST.user });
    ok(); segar(); toast('Stok tersimpan', 'ok');                                    // tabel stok langsung berubah
    api(aksi, Object.assign({ id_produk: d.id }, extra || {}, v), r => { ST.d.stok = r; ST.t.stok = Date.now(); DH.kotor('dash', 'laporan', 'produk'); segar(); DH.muatKatalog(); }, e => { ST.d.stok = s0; segar(); toast(e.message, 'bad'); });
  } });
};
const fBuah = { k: 'jumlah_buah', label: 'Jumlah buah', type: 'number', req: 1, min: 1, step: 1 }, fKg = { k: 'kg', label: 'Berat total (kg, opsional)', type: 'number', min: 0, hint: 'Kosong = diperkirakan dari ukuran' };
ACT.stRusak = formStok('Catat Rusak', [fBuah, fKg, { k: 'keterangan', label: 'Keterangan (wajib)', req: 1, maxlength: 200 }], 'catatRusak');
ACT.stMasuk = formStok('Stok Masuk', [fBuah, fKg, { k: 'keterangan', label: 'Keterangan', maxlength: 200 }], 'stokMasuk');
ACT.stKoreksi = formStok('Koreksi Stok', [{ k: 'arah', label: 'Arah koreksi', type: 'select', opts: [['tambah', 'Tambah stok'], ['kurang', 'Kurangi stok']] }, fBuah, fKg, { k: 'alasan', label: 'Alasan koreksi (wajib)', req: 1, maxlength: 200 }], 'koreksiStok');

/* =============== PELANGGAN =============== */
LOAD.pelanggan = () => { if (ST.peran === 'owner') muat('pelanggan', 'listPelanggan'); else ST.d.pelanggan = ST.d.pelanggan || []; };
PANEL.pelanggan = function () {
  const owner = ST.peran === 'owner', l = ST.d.pelanggan; if (!l) return skel();
  const rows = owner ? cari(l, ST.qPlg) : l;
  return '<div class="row between"><h2 class="h-md">Pelanggan</h2><button class="btn btn-gold btn-sm" data-act="plBaru">' + ic('plus', 'sm') + 'Tambah</button></div>' + cariBox('plgq', ST.qPlg, owner ? 'Cari nama / WA' : 'Ketik nama atau WA (min. 2 huruf)') +
    '<section class="solid card">' + tabel(owner ? [{ h: 'Nama', k: 'nama' }, { h: 'WhatsApp', f: p => '<a class="gold" target="_blank" rel="noopener" href="' + esc(DH.waLink(p.no_wa, 'Halo ' + p.nama + ', ')) + '">' + esc(p.no_wa) + '</a>' }, { h: 'Transaksi', r: 1, k: 'jumlah_transaksi' }, { h: 'Total belanja', r: 1, f: p => rp(p.total_belanja) }, { h: 'Terakhir beli', f: p => p.terakhir_beli ? DH.fmtTgl(p.terakhir_beli) : '-' }] : [{ h: 'Nama', k: 'nama' }, { h: 'WhatsApp', k: 'no_wa' }], rows, owner ? 'Belum ada pelanggan.' : 'Cari pelanggan dengan mengetik minimal 2 huruf.') + '</section>';
};
DH.SBIND.plgq = v => { ST.qPlg = v; if (ST.peran === 'owner') segar(); else { clearTimeout(DH._plt); DH._plt = setTimeout(() => { v.trim().length < 2 ? (ST.d.pelanggan = [], segar()) : api('cariPelanggan', { q: v }, r => { ST.d.pelanggan = r; segar(); }, DH.noop); }, 300); } };
ACT.plBaru = () => bukaForm({ judul: 'Tambah Pelanggan', fields: [{ k: 'nama', label: 'Nama', req: 1, maxlength: 60 }, { k: 'no_wa', label: 'Nomor WhatsApp', type: 'tel', req: 1 }], simpan: (v, ok, gagal) => api('simpanPelanggan', v, () => { ok(); toast('Pelanggan tersimpan', 'ok'); LOAD.pelanggan(); }, e => gagal(e.message)) });

/* =============== PENGELUARAN (owner) =============== */
LOAD.pengeluaran = () => muat('pengeluaran', 'listPengeluaran');
PANEL.pengeluaran = function () {
  const l = ST.d.pengeluaran; if (!l) return skel(); const bulan = DH.hariServer().slice(0, 7), total = l.filter(x => String(x.tanggal).slice(0, 7) === bulan).reduce((a, x) => a + x.nominal, 0);
  return '<div class="row between"><h2 class="h-md">Pengeluaran Operasional</h2><span class="chip soft num">Bulan ini ' + rp(total) + '</span></div>' +
    '<form class="solid card col" data-form="pengeluaran" style="gap:10px"><div class="agrid"><div class="field"><label for="xTgl">Tanggal</label><input class="inp" id="xTgl" type="date" value="' + DH.hariServer() + '" required></div><div class="field"><label for="xKat">Kategori</label><input class="inp" id="xKat" list="katx" maxlength="40" required><datalist id="katx"><option>Listrik</option><option>Air</option><option>Tenaga kerja</option><option>Kemasan</option><option>Transport</option><option>Lain-lain</option></datalist></div><div class="field"><label for="xNom">Nominal (Rp)</label><input class="inp num" id="xNom" type="number" min="1" inputmode="numeric" required></div><div class="field"><label for="xKet">Keterangan</label><input class="inp" id="xKet" maxlength="200"></div></div>' +
    '<p class="tiny muted">Pembelian durian tidak dicatat di sini agar modal tidak terhitung dua kali (sudah masuk harga modal per kg).</p><button class="btn btn-gold" type="submit" id="xBtn">Simpan Pengeluaran</button></form>' +
    '<section class="solid card">' + tabel([{ h: 'Tanggal', k: 'tanggal' }, { h: 'Kategori', k: 'kategori' }, { h: 'Nominal', r: 1, f: x => rp(x.nominal) }, { h: 'Keterangan', k: 'keterangan' }, { h: 'Oleh', k: 'oleh' }, { h: '', f: x => '<button class="icon-btn" data-act="xHapus" data-id="' + esc(x.id) + '" aria-label="Hapus pengeluaran">' + ic('trash', 'sm') + '</button>' }], l) + '</section>';
};
FORMS.pengeluaran = f => {
  const row = { id: 'tmp-' + Date.now(), tanggal: $('#xTgl').value, kategori: $('#xKat').value.trim(), nominal: Math.round(Number($('#xNom').value) || 0), keterangan: $('#xKet').value.trim(), oleh: ST.user };
  if (!row.kategori || row.nominal < 1) { toast('Isi kategori dan nominal.', 'bad'); return; }
  ST.d.pengeluaran.unshift(row); segar(); toast('Pengeluaran tersimpan', 'ok');           // baris langsung muncul, form bersih
  api('simpanPengeluaran', { tanggal: row.tanggal, kategori: row.kategori, nominal: row.nominal, keterangan: row.keterangan }, l => { ST.d.pengeluaran = l; DH.kotor('dash', 'laporan'); segar(); },
    e => { const i = ST.d.pengeluaran.indexOf(row); if (i > -1) ST.d.pengeluaran.splice(i, 1); segar(); toast(e.message, 'bad'); });
};
ACT.xHapus = d => {
  if (String(d.id).indexOf('tmp-') === 0) { toast('Sedang menyimpan, coba sesaat lagi.'); return; }
  tanya('Hapus pengeluaran ini?', 'Hapus', () => {
    const l = ST.d.pengeluaran, i = l.findIndex(x => x.id === d.id), r = l[i]; if (i < 0) return; l.splice(i, 1); segar();
    api('hapusPengeluaran', { id: d.id }, nl => { ST.d.pengeluaran = nl; DH.kotor('dash', 'laporan'); segar(); }, e => { ST.d.pengeluaran.splice(i, 0, r); segar(); toast(e.message, 'bad'); });
  });
};

/* =============== LAPORAN (owner) =============== */
/** Tanggal acuan = tanggal server (zona waktu skrip), bukan tanggal perangkat, agar tidak meleset di sekitar tengah malam. */
DH.hariServer = () => DH.CAT.tanggal || DH.hariIni();
const mundur = (tgl, n) => { const d = new Date(tgl + 'T12:00:00'); d.setDate(d.getDate() - n); return DH.ymd(d); };
ST.lap = { dari: '', sampai: '', grup: 'harian', tab: 'transaksi', q: '', manual: false };
LOAD.laporan = () => {
  if (!ST.lap.manual) { ST.lap.sampai = DH.hariServer(); ST.lap.dari = mundur(ST.lap.sampai, 29); }
  muat('laporan', 'laporan', { dari: ST.lap.dari, sampai: ST.lap.sampai, grup: ST.lap.grup });
};
const hbar = (arr, lab, val, fmt) => { const m = Math.max.apply(null, arr.map(x => x[val]).concat([1])); return arr.length ? '<div class="hbars">' + arr.map(x => '<div class="hb"><span class="tiny trunc">' + esc(x[lab]) + '</span><div class="hbar"><i style="width:' + Math.max(2, Math.round(x[val] / m * 100)) + '%"></i></div><span class="tiny num">' + fmt(x[val]) + '</span></div>').join('') + '</div>' : '<p class="muted small">Belum ada data.</p>'; };
PANEL.laporan = function () {
  const L = ST.d.laporan, c = ST.lap;
  const ctl = '<form class="solid card row wrap" data-form="lap" style="align-items:flex-end;gap:10px"><div class="field"><label for="lDari">Dari</label><input class="inp" id="lDari" type="date" value="' + esc(c.dari) + '"></div><div class="field"><label for="lSampai">Sampai</label><input class="inp" id="lSampai" type="date" value="' + esc(c.sampai) + '"></div><div class="field"><label for="lGrup">Grafik</label><select class="inp" id="lGrup">' + [['harian', 'Harian'], ['mingguan', 'Mingguan'], ['bulanan', 'Bulanan']].map(g => '<option value="' + g[0] + '"' + (c.grup === g[0] ? ' selected' : '') + '>' + g[1] + '</option>').join('') + '</select></div><button class="btn btn-gold" type="submit">Tampilkan</button></form>';
  if (!L) return '<h2 class="h-md">Laporan</h2>' + ctl + skel();
  const k = L.kartu, maxS = Math.max.apply(null, L.seri.map(x => x.omzet).concat([1]));
  const tabs = [['transaksi', 'Transaksi'], ['stok', 'Stok'], ['pengeluaran', 'Pengeluaran'], ['pelanggan', 'Pelanggan']];
  const T = { transaksi: [[{ h: 'No', k: 'no_transaksi' }, { h: 'Tanggal', k: 'tanggal' }, { h: 'Sumber', k: 'sumber' }, { h: 'Pelanggan', k: 'pelanggan' }, { h: 'Metode', k: 'metode' }, { h: 'Total', r: 1, f: x => rp(x.total) }, { h: 'Laba', r: 1, f: x => rp(x.laba) }]], stok: [[{ h: 'Tanggal', k: 'tanggal' }, { h: 'Produk', k: 'produk' }, { h: 'Mutasi', k: 'mutasi' }, { h: 'Buah', r: 1, k: 'buah' }, { h: 'Kg', r: 1, k: 'kg' }, { h: 'Keterangan', k: 'keterangan' }]], pengeluaran: [[{ h: 'Tanggal', k: 'tanggal' }, { h: 'Kategori', k: 'kategori' }, { h: 'Nominal', r: 1, f: x => rp(x.nominal) }, { h: 'Keterangan', k: 'keterangan' }]], pelanggan: [[{ h: 'Nama', k: 'nama' }, { h: 'WhatsApp', k: 'no_wa' }, { h: 'Transaksi', r: 1, k: 'jumlah_transaksi' }, { h: 'Total belanja', r: 1, f: x => rp(x.total_belanja) }]] };
  return '<div class="row between wrap"><h2 class="h-md">Laporan</h2><div class="row"><button class="btn btn-ghost btn-sm" data-act="lapExcel">' + ic('download', 'sm') + 'Excel</button><button class="btn btn-ghost btn-sm" data-act="lapPdf">' + ic('file', 'sm') + 'PDF</button></div></div>' + ctl +
    '<div class="kpis kpis3">' + [['Omzet', k.omzet, 'gold'], ['Transaksi', k.transaksi], ['Laba kotor', k.laba_kotor], ['Pengeluaran', k.pengeluaran], ['Stok rusak', k.nilai_rusak], ['Laba bersih', k.laba_bersih, k.laba_bersih < 0 ? 'neg' : 'gold']].map(x => '<div class="kpi solid"><span class="tiny muted">' + x[0] + '</span><b class="num ' + (x[2] || '') + '">' + (x[0] === 'Transaksi' ? x[1] : rp(x[1])) + '</b></div>').join('') + '</div>' +
    '<p class="tiny muted">Omzet = total akhir transaksi lunas • Laba kotor = omzet − (kg aktual × modal/kg) • Laba bersih = laba kotor − pengeluaran − nilai stok rusak.</p>' +
    '<section class="solid card col"><h3 class="h-sm">Omzet ' + esc(L.grup) + '</h3>' + (L.seri.length ? '<div class="bars scroll" role="img" aria-label="Grafik omzet">' + L.seri.map(x => '<div class="bar"><span class="tiny muted num">' + (x.omzet ? Math.round(x.omzet / 1000) + 'rb' : '0') + '</span><i style="height:' + Math.max(2, Math.round(x.omzet / maxS * 100)) + '%"></i><span class="tiny muted">' + esc(x.label.slice(L.grup === 'bulanan' ? 0 : 5)) + '</span></div>').join('') + '</div>' : '<p class="muted small">Belum ada transaksi lunas pada rentang ini.</p>') + '</section>' +
    '<div class="agrid"><section class="solid card col"><h3 class="h-sm">Produk Terlaris (kg)</h3>' + hbar(L.terlaris, 'produk', 'kg', v => kgf(v)) + '</section><section class="solid card col"><h3 class="h-sm">Metode Pembayaran</h3>' + hbar(L.metode, 'metode', 'nominal', rp) + '</section></div>' +
    '<section class="solid card col"><div class="atabs">' + tabs.map(t => '<button class="atab' + (c.tab === t[0] ? ' on' : '') + '" data-act="lapTab" data-t="' + t[0] + '">' + t[1] + ' <span class="num">' + L.tabel[t[0]].length + '</span></button>').join('') + '</div>' + cariBox('lapq', c.q, 'Cari di tabel') + tabel(T[c.tab][0], cari(L.tabel[c.tab], c.q)) + '</section>';
};
FORMS.lap = f => { ST.lap.manual = true; Object.assign(ST.lap, { dari: $('#lDari').value, sampai: $('#lSampai').value, grup: $('#lGrup').value }); ST.d.laporan = null; segar(); LOAD.laporan(); };
ACT.lapTab = d => { ST.lap.tab = d.t; ST.lap.q = ''; segar(); };
DH.SBIND.lapq = v => { ST.lap.q = v; segar(); };
ACT.lapPdf = () => { toast('Menyiapkan PDF…'); api('exportPdf', { dari: ST.lap.dari, sampai: ST.lap.sampai, grup: ST.lap.grup }, r => DH.unduh(r.nama_berkas, r.base64), null, { timeout: 90000 }); };
ACT.lapExcel = () => {
  const L = ST.d.laporan; if (!L) return;
  const buat = () => {
    const wb = XLSX.utils.book_new(), k = L.kartu;
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Laporan DURIAN HOUSE'], ['Periode', L.dari + ' s/d ' + L.sampai], [], ['Omzet', k.omzet], ['Jumlah transaksi', k.transaksi], ['Laba kotor', k.laba_kotor], ['Pengeluaran operasional', k.pengeluaran], ['Nilai stok rusak', k.nilai_rusak], ['Laba bersih', k.laba_bersih]]), 'Ringkasan');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(L.seri), 'Omzet ' + L.grup);
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(L.terlaris), 'Terlaris');
    ['transaksi', 'stok', 'pengeluaran', 'pelanggan'].forEach(n => XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(L.tabel[n]), n[0].toUpperCase() + n.slice(1)));
    XLSX.writeFile(wb, 'Laporan-' + L.dari + '_' + L.sampai + '.xlsx'); toast('Excel diunduh', 'ok');
  };
  if (window.XLSX) return buat(); toast('Menyiapkan Excel…');
  const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'; s.onload = buat; s.onerror = () => toast('Gagal memuat pustaka Excel. Periksa koneksi internet.', 'bad'); document.head.appendChild(s);
};

/* =============== PENGGUNA (owner) =============== */
LOAD.pengguna = () => muat('pengguna', 'listPengguna');
PANEL.pengguna = function () {
  const l = ST.d.pengguna; if (!l) return skel();
  return '<div class="row between"><h2 class="h-md">Pengguna</h2><button class="btn btn-gold btn-sm" data-act="uEdit" data-u="">' + ic('plus', 'sm') + 'Tambah</button></div><section class="solid card">' + tabel([{ h: 'Username', f: u => '<b>' + esc(u.username) + '</b>' }, { h: 'Peran', f: u => '<span class="chip ' + (u.peran === 'owner' ? '' : 'soft') + '">' + esc(u.peran) + '</span>' }, { h: 'Status', f: u => u.aktif ? 'Aktif' : '<span class="neg">Nonaktif</span>' }, { h: '', f: u => '<button class="icon-btn" data-act="uEdit" data-u="' + esc(u.username) + '" aria-label="Ubah ' + esc(u.username) + '">' + ic('edit', 'sm') + '</button>' }], l) + '</section>';
};
ACT.uEdit = d => { const u = d.u ? ST.d.pengguna.find(x => x.username === d.u) : { peran: 'kasir', aktif: true };
  bukaForm({ judul: d.u ? 'Ubah ' + d.u : 'Tambah Pengguna', nilai: u, fields: [d.u ? null : { k: 'username', label: 'Username', req: 1, maxlength: 20, hint: 'Huruf kecil, angka, titik, garis bawah' }, { k: 'peran', label: 'Peran', type: 'select', opts: [['kasir', 'Kasir'], ['owner', 'Owner']] }, { k: 'pin', label: d.u ? 'PIN baru (kosongkan bila tidak diubah)' : 'PIN (6–12 digit)', type: 'password', req: d.u ? 0 : 1 }, { k: 'aktif', label: 'Aktif', type: 'switch' }].filter(Boolean),
    simpan: (v, ok, gagal) => { if (d.u) v.username = d.u; api('simpanPengguna', v, l => { ST.d.pengguna = l; ok(); segar(); toast('Pengguna tersimpan', 'ok'); }, e => gagal(e.message)); } }); };

/* =============== PENGATURAN (owner) =============== */
LOAD.pengaturan = () => muat('pengaturan', 'getPengaturan', {}, d => { ST.ukEdit = DH.ukuranList().map(u => Object.assign({}, u)); return d; });
const CFG = [['NAMA_TOKO', 'Nama toko'], ['TAGLINE', 'Tagline'], ['ALAMAT', 'Alamat pengambilan'], ['WA_TOKO', 'WhatsApp toko (62…)'], ['REKENING_BANK', 'Bank'], ['REKENING_NOMOR', 'Nomor rekening'], ['REKENING_NAMA', 'Atas nama rekening'], ['BATAS_DISKON_KASIR', 'Batas diskon kasir (%)'], ['RESERVASI_JAM', 'Lama reservasi (jam)'], ['JAM_AMBIL', 'Jam ambil (10:00,13:00,…)'], ['STOK_MENIPIS', 'Batas stok menipis (buah)'], ['KATEGORI', 'Kategori beranda (pisah koma, kosong = otomatis)']];
PANEL.pengaturan = function () {
  const p = ST.d.pengaturan; if (!p) return skel();
  return '<h2 class="h-md">Pengaturan</h2><form class="solid card col" data-form="pengaturan" style="gap:14px"><div class="agrid">' + CFG.map(c => '<div class="field"><label for="c_' + c[0] + '">' + c[1] + '</label><input class="inp" id="c_' + c[0] + '" name="' + c[0] + '" value="' + esc(p[c[0]] || '') + '" maxlength="200"></div>').join('') +
    '<div class="field"><label for="c_LEBAR_STRUK">Lebar struk</label><select class="inp" id="c_LEBAR_STRUK" name="LEBAR_STRUK"><option value="58"' + (p.LEBAR_STRUK === '80' ? '' : ' selected') + '>58 mm</option><option value="80"' + (p.LEBAR_STRUK === '80' ? ' selected' : '') + '>80 mm</option></select></div></div>' +
    '<div class="field"><label for="qrisF">Gambar QRIS</label><div class="row"><div class="thumb" style="width:96px;aspect-ratio:1;flex-shrink:0" id="pv_ID_QRIS">' + (p.ID_QRIS ? '<img src="' + esc(DH.fotoUrl(p.ID_QRIS, 400)) + '" alt="QRIS">' : '<span class="tiny muted">Belum ada</span>') + '</div><input type="file" id="qrisF" accept="image/jpeg,image/png,image/webp" data-foto="ID_QRIS" data-tipe="qris" class="inp"></div><input type="hidden" name="ID_QRIS" data-k="ID_QRIS" value="' + esc(p.ID_QRIS || '') + '"></div>' +
    '<div class="col"><h3 class="h-sm">Ukuran Buah</h3>' + (ST.ukEdit || []).map((u, i) => '<div class="row wrap ukrow"><input class="inp" style="flex:1;min-width:90px" data-ukf="' + i + ':nama" value="' + esc(u.nama) + '" aria-label="Nama ukuran" placeholder="Nama"><input class="inp num" style="width:84px" type="number" step="0.1" data-ukf="' + i + ':min" value="' + u.min + '" aria-label="Berat min" placeholder="min"><input class="inp num" style="width:84px" type="number" step="0.1" data-ukf="' + i + ':max" value="' + u.max + '" aria-label="Berat maks" placeholder="maks"><input class="inp num" style="width:84px" type="number" step="0.1" data-ukf="' + i + ':est" value="' + u.est + '" aria-label="Estimasi kg" placeholder="est"><button type="button" class="icon-btn" data-act="ukDel" data-i="' + i + '" aria-label="Hapus ukuran">' + ic('trash', 'sm') + '</button></div>').join('') + '<div class="row"><button type="button" class="btn btn-ghost btn-sm" data-act="ukAdd">' + ic('plus', 'sm') + 'Tambah ukuran</button><span class="tiny muted">Kolom: nama • min • maks • estimasi kg (dasar harga perkiraan)</span></div></div><div id="pgErr"></div><button class="btn btn-gold" type="submit" id="pgBtn">Simpan Pengaturan</button></form>';
};
ACT.ukAdd = () => { (ST.ukEdit = ST.ukEdit || []).push({ nama: '', min: 1, max: 2, est: 1.5 }); segar(); };
ACT.ukDel = d => { ST.ukEdit.splice(+d.i, 1); segar(); };
DH.ukInput = (el) => { const [i, f] = el.dataset.ukf.split(':'); ST.ukEdit[+i][f] = f === 'nama' ? el.value : Number(el.value); };
FORMS.pengaturan = f => {
  const nilai = {}; CFG.concat([['LEBAR_STRUK'], ['ID_QRIS']]).forEach(c => { nilai[c[0]] = f.elements[c[0]].value; }); nilai.UKURAN = JSON.stringify(ST.ukEdit || []);
  const b = $('#pgBtn'); b.disabled = true; b.innerHTML = '<span class="spin"></span> Menyimpan…';
  api('simpanPengaturan', { nilai: nilai }, d => { ST.d.pengaturan = d; b.disabled = false; b.textContent = 'Simpan Pengaturan'; toast('Pengaturan tersimpan', 'ok'); DH.muatKatalog(); }, e => { b.disabled = false; b.textContent = 'Simpan Pengaturan'; $('#pgErr').innerHTML = '<p class="err-msg">' + ic('alert', 'sm') + esc(e.message) + '</p>'; });
};
})();
