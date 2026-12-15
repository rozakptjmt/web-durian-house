/** Pesanan.gs — pesanan online, timbang, pembayaran, status, POS kasir, pelanggan, invoice PDF, kedaluwarsa.
 *  Optimasi: konteks malas (baca tabel hanya bila dipakai), respons "patch" untuk aksi staf, tulis batch,
 *  cache stok inkremental, cache antrian & pesanan pelanggan. */

/* ---------- konteks & tampilan ---------- */

/** Tabel dibaca HANYA saat properti diakses (dan cukup sekali per eksekusi berkat memo). */
function konteks_() {
  const k = {}, lazy = function (n, fn) { let v; Object.defineProperty(k, n, { get: function () { return v || (v = fn()); }, enumerable: true }); };
  lazy('detail', function () { const m = {}; bacaTabel_('Detail_Pesanan').forEach(function (x) { (m[x.no_transaksi] = m[x.no_transaksi] || []).push(x); }); return m; });
  lazy('bayar', function () { const m = {}; bacaTabel_('Pembayaran').forEach(function (x) { m[x.no_transaksi] = x; }); return m; });
  lazy('pel', function () { const m = {}; bacaTabel_('Pelanggan').forEach(function (x) { m[x.id_pelanggan] = x; }); return m; });
  lazy('produk', petaProduk_);
  return k;
}

function tampil_(p, k, staf) {
  const b = k.bayar[p.no_transaksi] || {}, pel = k.pel[p.id_pelanggan] || {};
  const o = {
    no_transaksi: String(p.no_transaksi), waktu: p.waktu, sumber: p.sumber, status_pesanan: p.status_pesanan, status_bayar: p.status_bayar,
    total_perkiraan: N(p.total_perkiraan), diskon: N(p.diskon), diskon_manual: N(p.diskon_manual), total_akhir: p.total_akhir === '' ? null : N(p.total_akhir),
    batas_reservasi: p.batas_reservasi || '', waktu_ambil: p.waktu_ambil || '', catatan: p.catatan || '',
    metode: b.metode || '', ada_bukti: !!b.id_bukti, nama: pel.nama || '', no_wa: pel.no_wa ? String(pel.no_wa) : '',
    items: (k.detail[p.no_transaksi] || []).map(function (x) {
      const pr = k.produk[x.id_produk] || {};
      return { id_detail: x.id_detail, id_produk: x.id_produk, jenis: pr.jenis || '', ukuran: pr.ukuran || '', jumlah_buah: N(x.jumlah_buah), kg_perkiraan: N(x.kg_perkiraan),
        kg_aktual: x.kg_aktual === '' ? null : N(x.kg_aktual), harga_kg: N(x.harga_kg), kupas: jadi_(x.kupas), promo_persen: N(x.promo_persen), subtotal: N(x.subtotal) };
    })
  };
  if (staf) { o.dibuat_oleh = p.dibuat_oleh || ''; o.diverifikasi_oleh = b.diverifikasi_oleh || ''; }
  return o;
}

/** Respons ringan untuk aksi staf: klien sudah memperbarui tampilan secara optimistis, ini hanya angka otoritatif. */
function patch_(p, b, items) {
  b = b || {};
  const o = { no_transaksi: String(p.no_transaksi), status_pesanan: p.status_pesanan, status_bayar: p.status_bayar, total_akhir: p.total_akhir === '' ? null : N(p.total_akhir),
    diskon: N(p.diskon), diskon_manual: N(p.diskon_manual), batas_reservasi: p.batas_reservasi || '', metode: b.metode || '', ada_bukti: !!b.id_bukti };
  if (items) o.items = items;
  return o;
}

function cariPesanan_(no) {
  const p = bacaTabel_('Pesanan').filter(function (x) { return String(x.no_transaksi) === String(no); })[0];
  if (!p) throw galat_('Pesanan tidak ditemukan.');
  return p;
}
function bersihCachePesanan_(no) { hapusCacheOrder_(no); hapusCacheAntrian_(); }

/** Pelanggan dapat melihat pesanan hanya dengan token_akses perangkat ATAU nomor WhatsApp yang cocok (PRD §3). */
function izinPelanggan_(p, d, k) {
  const pel = k.pel[p.id_pelanggan] || {};
  const cache = CacheService.getScriptCache(), kunci = 'lk_' + p.no_transaksi, n = Number(cache.get(kunci) || 0);
  if (n >= 10) throw galat_('Terlalu banyak percobaan. Coba lagi 10 menit lagi.');
  const ok = (d.token_akses && String(d.token_akses) === String(p.token_akses)) || (d.no_wa && wa62_(d.no_wa) && wa62_(d.no_wa) === wa62_(pel.no_wa));
  if (!ok) { cache.put(kunci, String(n + 1), 600); throw galat_('Pesanan tidak ditemukan. Periksa nomor transaksi dan nomor WhatsApp.'); }
}

function getOrder(d) {
  const k = konteks_(), p = cariPesanan_(String(d.no_transaksi || '').trim().toUpperCase());
  izinPelanggan_(p, d, k);
  return tampil_(p, k, false);
}

/** Polling pelanggan. Tiap pesanan di-cache 30 dtk (token ikut disimpan untuk pemeriksaan akses) → umumnya 0 baca Sheets. */
function getOrders(d) {
  const cache = CacheService.getScriptCache(), hasil = [], hilang = [];
  let k = null, peta = null;
  (Array.isArray(d.daftar) ? d.daftar : []).slice(0, 20).forEach(function (c) {
    const no = String(c.no_transaksi || ''), token = String(c.token_akses || ''), hit = no ? cache.get('ord_' + no) : null;
    if (hit) { const o = JSON.parse(hit); if (token && o.t === token) { hasil.push(o.v); return; } hilang.push(no); return; }
    if (!peta) { peta = {}; bacaTabel_('Pesanan').forEach(function (p) { peta[String(p.no_transaksi)] = p; }); k = konteks_(); }
    const p = peta[no];
    if (p && token && token === String(p.token_akses)) { const v = tampil_(p, k, false); hasil.push(v); try { cache.put('ord_' + no, JSON.stringify({ t: token, v: v }), 30); } catch (e) { /* abaikan */ } }
    else hilang.push(no);
  });
  return { ditemukan: hasil, hilang: hilang };
}

/* ---------- harga ---------- */

/** Bangun baris detail. mode 'ONLINE': berat perkiraan dari ukuran; 'POS': berat aktual dari timbangan. */
function bangunDetail_(no, items, produk, mode) {
  const hari = hariIni_(), rows = [];
  let subtotal = 0, promo = 0;
  if (!Array.isArray(items) || items.length < 1 || items.length > 30) throw galat_('Keranjang kosong atau terlalu banyak item.');
  items.forEach(function (it) {
    const p = produk[it.id_produk], b = Math.floor(Number(it.jumlah_buah));
    if (!p || !jadi_(p.aktif)) throw galat_('Produk tidak tersedia.');
    if (!(b >= 1 && b <= 50)) throw galat_('Jumlah buah harus 1–50.');
    const est = kg2_(estKg_(p.ukuran) * b);
    const kg = mode === 'POS' ? angka_(it.kg_aktual, 'Berat ' + p.jenis, 0.1, 100) : est;
    const pp = promoPersen_(p, hari), sub = bulat_(N(p.harga_jual_kg) * kg);
    subtotal += sub; promo += bulat_(sub * pp / 100);
    rows.push({ id_detail: uid_('D-'), no_transaksi: no, id_produk: p.id_produk, jumlah_buah: b, kg_perkiraan: mode === 'POS' ? kg : est, kg_aktual: mode === 'POS' ? kg : '',
      harga_kg: N(p.harga_jual_kg), modal_kg: N(p.harga_modal_kg), kupas: jadi_(it.kupas), subtotal: sub, promo_persen: pp });
  });
  return { rows: rows, subtotal: subtotal, promo: promo };
}
function deltaStok_(rows, tanda) { const d = {}; rows.forEach(function (r) { d[r.id_produk] = (d[r.id_produk] || 0) + tanda * N(r.jumlah_buah); }); return d; }

function batasDiskon_(sesi, subtotal) {
  if (sesi && sesi.peran === 'owner') return subtotal;
  return Math.floor(subtotal * N(pengaturan_().BATAS_DISKON_KASIR) / 100);
}
function cekDiskonManual_(v, sesi, subtotal, promo) {
  const x = bulat_(angka_(v || 0, 'Diskon', 0, 1000000000));
  if (x > subtotal - promo) throw galat_('Diskon melebihi total belanja.');
  if (x > batasDiskon_(sesi, subtotal)) throw galat_('Diskon melebihi batas kasir (' + N(pengaturan_().BATAS_DISKON_KASIR) + '% dari subtotal). Minta Owner.');
  return x;
}

/* ---------- pelanggan ---------- */

function upsertPelanggan_(nama, wa) {
  const w = wa62_(wa);
  if (!w) return '';
  const ada = bacaTabel_('Pelanggan').filter(function (x) { return String(x.no_wa) === w; })[0];
  if (ada) { if (nama && nama !== ada.nama) ubahBaris_('Pelanggan', ada._baris, { nama: nama }); return ada.id_pelanggan; }
  const id = uid_('C-');
  tambahBaris_('Pelanggan', [{ id_pelanggan: id, nama: nama, no_wa: w, jumlah_transaksi: 0, total_belanja: 0, terakhir_beli: '' }]);
  return id;
}
function statPelanggan_(id, tambahTrx, tambahRp) {
  if (!id) return;
  const p = bacaTabel_('Pelanggan').filter(function (x) { return x.id_pelanggan === id; })[0];
  if (!p) return;
  ubahBaris_('Pelanggan', p._baris, { jumlah_transaksi: Math.max(0, N(p.jumlah_transaksi) + tambahTrx), total_belanja: Math.max(0, N(p.total_belanja) + tambahRp), terakhir_beli: tambahTrx > 0 ? nowIso_() : p.terakhir_beli });
}
function cariPelanggan(d) {
  const q = String(d.q || '').trim().toLowerCase();
  if (q.length < 2) return [];
  return bacaTabel_('Pelanggan').filter(function (p) { return String(p.nama).toLowerCase().indexOf(q) > -1 || String(p.no_wa).indexOf(q.replace(/^0/, '62')) > -1 || String(p.no_wa).indexOf(q) > -1; })
    .slice(0, 20).map(function (p) { return { id_pelanggan: p.id_pelanggan, nama: p.nama, no_wa: String(p.no_wa) }; });
}
function simpanPelanggan(d, sesi) {
  return withLock_(function () {
    const nama = teks_(d.nama, 'Nama', 2, 60);
    if (!wa62_(d.no_wa)) throw galat_('Nomor WhatsApp tidak valid (contoh 081234567890).');
    const id = upsertPelanggan_(nama, d.no_wa);
    catatLog_(sesi.username, 'SIMPAN_PELANGGAN', id);
    return { id_pelanggan: id, nama: nama, no_wa: wa62_(d.no_wa) };
  });
}
function listPelanggan() {
  return bacaTabel_('Pelanggan').map(function (p) { return { id_pelanggan: p.id_pelanggan, nama: p.nama, no_wa: String(p.no_wa), jumlah_transaksi: N(p.jumlah_transaksi), total_belanja: N(p.total_belanja), terakhir_beli: p.terakhir_beli || '' }; })
    .sort(function (a, b) { return b.total_belanja - a.total_belanja; }).slice(0, 1000);
}

/* ---------- nomor transaksi ---------- */

/** Harus dipanggil di dalam LockService agar unik (PRD §5.8). */
function nomorBaru_() {
  const awal = 'DH-' + Utilities.formatDate(new Date(), tz_(), 'yyMMdd') + '-';
  let maks = 0;
  bacaTabel_('Pesanan').forEach(function (p) { const n = String(p.no_transaksi); if (n.indexOf(awal) === 0) maks = Math.max(maks, parseInt(n.slice(awal.length), 10) || 0); });
  return awal + ('0000' + (maks + 1)).slice(-4);
}
function cekStok_(rows, stok, produk) {
  const butuh = {};
  rows.forEach(function (r) { butuh[r.id_produk] = (butuh[r.id_produk] || 0) + r.jumlah_buah; });
  Object.keys(butuh).forEach(function (id) {
    if (butuh[id] > (stok[id] ? stok[id].tersedia : 0)) throw galat_('Stok ' + produk[id].jenis + ' ' + produk[id].ukuran + ' tersisa ' + Math.max(0, stok[id].tersedia) + ' buah.');
  });
}

/* ---------- pesanan online ---------- */

function createOrder(d) {
  const nama = teks_(d.nama, 'Nama lengkap', 2, 60), wa = wa62_(d.no_wa), metode = String(d.metode || ''), catatan = teks_(d.catatan || '', 'Catatan', 0, 200);
  if (!wa) throw galat_('Nomor WhatsApp tidak valid (contoh 081234567890).');
  if (METODE.indexOf(metode) < 0) throw galat_('Metode pembayaran tidak valid.');
  if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(String(d.waktu_ambil || ''))) throw galat_('Waktu ambil tidak valid.');
  if (!/^[A-Za-z0-9-]{20,64}$/.test(String(d.token_akses || ''))) throw galat_('Token perangkat tidak valid.');
  const ambil = Utilities.parseDate(d.waktu_ambil, tz_(), 'yyyy-MM-dd HH:mm');
  return withLock_(function () {
    const k = konteks_(), pesananAda = bacaTabel_('Pesanan');
    // Idempoten: token + WA yang sama = kirim ulang (mis. timeout jaringan) → kembalikan pesanan yang sudah ada.
    const ulang = pesananAda.filter(function (p) { return String(p.token_akses) === d.token_akses; })[0];
    if (ulang) { if (wa62_((k.pel[ulang.id_pelanggan] || {}).no_wa) !== wa) throw galat_('Token perangkat tidak valid.'); return tampil_(ulang, k, false); }

    const produk = k.produk, stok = hitungStok_();
    const no = nomorBaru_(), det = bangunDetail_(no, d.items, produk, 'ONLINE');
    cekStok_(det.rows, stok, produk);
    bacaTabel_('Pembayaran');   // muat memo agar tulis berikutnya menjaga memo tetap koheren (tanpa baca ulang)
    const jam = N(pengaturan_().RESERVASI_JAM) || 2, idPel = upsertPelanggan_(nama, wa), nominal = det.subtotal - det.promo;
    tambahBaris_('Pesanan', [{
      no_transaksi: no, token_akses: d.token_akses, waktu: nowIso_(), id_pelanggan: idPel, sumber: 'ONLINE', total_perkiraan: nominal, diskon: det.promo, total_akhir: '',
      status_pesanan: STATUS.TIMBANG, status_bayar: 'Belum Bayar', batas_reservasi: metode === 'Tunai' ? new Date(ambil.getTime() + jam * 3600000).toISOString() : '',
      id_invoice: '', dibuat_oleh: 'pelanggan', catatan: catatan, waktu_ambil: d.waktu_ambil, diskon_manual: 0
    }]);
    tambahBaris_('Detail_Pesanan', det.rows);
    tambahBaris_('Pembayaran', [{ id_bayar: uid_('B-'), no_transaksi: no, waktu: '', metode: metode, nominal: nominal, id_bukti: '', status: 'Menunggu', diverifikasi_oleh: '' }]);
    ubahCacheStok_(deltaStok_(det.rows, -1)); hapusCacheAntrian_(); catatLog_('pelanggan', 'ORDER', no + ' ' + nama);
    return tampil_(cariPesanan_(no), konteks_(), false);
  });
}

function uploadBukti(d) {
  const m = String(d.data_url || '').match(/^data:(image\/(?:jpeg|png));base64,(.+)$/);
  if (!m) throw galat_('Format harus JPG atau PNG.');
  if (m[2].length > 2900000) throw galat_('Ukuran berkas maksimal 2 MB.');
  return withLock_(function () {
    const k = konteks_(), p = cariPesanan_(String(d.no_transaksi || '').trim().toUpperCase());
    izinPelanggan_(p, d, k);
    const b = k.bayar[p.no_transaksi];
    if ([STATUS.BAYAR, STATUS.VERIF].indexOf(p.status_pesanan) < 0 || b.metode === 'Tunai') throw galat_('Bukti pembayaran hanya dapat diunggah setelah pesanan ditimbang (non-tunai).');
    const folder = DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('BUKTI_FOLDER_ID'));
    const f = folder.createFile(Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], p.no_transaksi + '_bukti' + (m[1] === 'image/png' ? '.png' : '.jpg'))); // privat
    if (b.id_bukti) { try { DriveApp.getFileById(b.id_bukti).setTrashed(true); } catch (e) { /* berkas lama sudah hilang */ } }
    ubahBaris_('Pembayaran', b._baris, { id_bukti: f.getId(), status: 'Menunggu Verifikasi' });
    ubahBaris_('Pesanan', p._baris, { status_pesanan: STATUS.VERIF });
    bersihCachePesanan_(p.no_transaksi); catatLog_('pelanggan', 'BUKTI', p.no_transaksi);
    return patch_(p, b);
  });
}

/* ---------- staf: antrian, daftar, timbang, bayar, status ---------- */

function hitungAntrian_() {
  const o = { menunggu_timbang: 0, menunggu_verifikasi: 0, menunggu_bayar: 0, terbaru: '' };
  bacaTabel_('Pesanan').forEach(function (p) {
    if (p.status_pesanan === STATUS.TIMBANG) { o.menunggu_timbang++; if (String(p.waktu) > o.terbaru) o.terbaru = String(p.waktu); }
    else if (p.status_pesanan === STATUS.VERIF) o.menunggu_verifikasi++;
    else if (p.status_pesanan === STATUS.BAYAR) o.menunggu_bayar++;
  });
  o.total = o.menunggu_timbang + o.menunggu_verifikasi;
  return o;
}
/** Polling staf tiap 45 dtk: hasil di-cache 20 dtk dan dihapus setiap ada perubahan pesanan. */
function antrian() {
  const c = CacheService.getScriptCache(), h = c.get('dh_antrian');
  if (h) return JSON.parse(h);
  const o = hitungAntrian_(); try { c.put('dh_antrian', JSON.stringify(o), 20); } catch (e) { /* abaikan */ }
  return o;
}

function listPesanan(d) {
  const k = konteks_(), q = String(d.q || '').trim().toLowerCase();
  const list = bacaTabel_('Pesanan').filter(function (p) {
    if (d.status && d.status !== 'Semua' && p.status_pesanan !== d.status) return false;
    if (d.sumber && p.sumber !== d.sumber) return false;
    if (d.dari && tglStr_(new Date(p.waktu)) < d.dari) return false;
    if (d.sampai && tglStr_(new Date(p.waktu)) > d.sampai) return false;
    if (q) { const pel = k.pel[p.id_pelanggan] || {}; if ((String(p.no_transaksi) + ' ' + (pel.nama || '') + ' ' + (pel.no_wa || '')).toLowerCase().indexOf(q) < 0) return false; }
    return true;
  }).sort(function (a, b) { return String(b.waktu).localeCompare(String(a.waktu)); });
  return { pesanan: list.slice(0, 200).map(function (p) { return tampil_(p, k, true); }), total: list.length, antrian: hitungAntrian_() };
}

function ambilPesananStaf_(no) { return cariPesanan_(String(no || '').trim().toUpperCase()); }

function timbang(d, sesi) {
  return withLock_(function () {
    const k = konteks_(), p = ambilPesananStaf_(d.no_transaksi);
    if ([STATUS.TIMBANG, STATUS.BAYAR, STATUS.VERIF].indexOf(p.status_pesanan) < 0 || p.status_bayar === 'Lunas') throw galat_('Pesanan ini tidak dapat ditimbang ulang.');
    const det = k.detail[p.no_transaksi] || [], b = k.bayar[p.no_transaksi], ubah = [], items = [];
    let subtotal = 0, promo = 0;
    det.forEach(function (x) {
      const kg = angka_((d.kg || {})[x.id_detail], 'Berat timbangan', 0.1, 100), sub = bulat_(N(x.harga_kg) * kg);
      subtotal += sub; promo += bulat_(sub * N(x.promo_persen) / 100);
      ubah.push({ o: x, f: { kg_aktual: kg, subtotal: sub } }); items.push({ id_detail: x.id_detail, kg_aktual: kg, subtotal: sub });
    });
    const manual = cekDiskonManual_(d.diskon_manual, sesi, subtotal, promo), total = Math.max(0, subtotal - promo - manual);
    const jam = N(pengaturan_().RESERVASI_JAM) || 2, f = { total_akhir: total, diskon: promo + manual, diskon_manual: manual };
    if (p.status_pesanan === STATUS.TIMBANG) { f.status_pesanan = STATUS.BAYAR; if (b.metode !== 'Tunai') f.batas_reservasi = new Date(Date.now() + jam * 3600000).toISOString(); }
    ubahBanyakBaris_('Detail_Pesanan', ubah);                // satu tulis untuk semua detail berurutan
    ubahBaris_('Pesanan', p._baris, f); ubahBaris_('Pembayaran', b._baris, { nominal: total });
    bersihCachePesanan_(p.no_transaksi); catatLog_(sesi.username, 'TIMBANG', p.no_transaksi + ' total ' + total);
    return patch_(p, b, items);
  });
}

/** Terima/verifikasi pembayaran → Lunas, stok dipotong permanen, status Diproses. */
function bayar(d, sesi) {
  return withLock_(function () {
    const k = konteks_(), p = ambilPesananStaf_(d.no_transaksi), b = k.bayar[p.no_transaksi];
    if (p.status_bayar === 'Lunas') return patch_(p, b);
    if ([STATUS.BAYAR, STATUS.VERIF, STATUS.PROSES, STATUS.SIAP].indexOf(p.status_pesanan) < 0 || p.total_akhir === '') throw galat_('Pesanan harus ditimbang terlebih dahulu.');
    const metode = METODE.indexOf(d.metode) > -1 ? d.metode : b.metode, det = k.detail[p.no_transaksi] || [];
    ubahBaris_('Pembayaran', b._baris, { status: 'Lunas', metode: metode, nominal: N(p.total_akhir), waktu: nowIso_(), diverifikasi_oleh: sesi.username });
    ubahBaris_('Pesanan', p._baris, { status_bayar: 'Lunas', status_pesanan: p.status_pesanan === STATUS.SIAP ? STATUS.SIAP : STATUS.PROSES, batas_reservasi: '' });
    catatMutasiBanyak_(det.map(function (x) { return [x.id_produk, 'KELUAR', N(x.jumlah_buah), N(x.kg_aktual), p.no_transaksi, 'Penjualan', sesi.username]; })); // satu tulis
    statPelanggan_(p.id_pelanggan, 1, N(p.total_akhir));
    bersihCachePesanan_(p.no_transaksi); catatLog_(sesi.username, 'BAYAR', p.no_transaksi + ' ' + metode);   // tersedia tidak berubah: reservasi → keluar
    return patch_(p, b);
  });
}

function setStatus(d, sesi) {
  return withLock_(function () {
    const k = konteks_(), p = ambilPesananStaf_(d.no_transaksi), baru = String(d.status || '');
    if ([STATUS.PROSES, STATUS.SIAP, STATUS.SELESAI].indexOf(baru) < 0) throw galat_('Status tidak valid.');
    if (STATUS_AKHIR.indexOf(p.status_pesanan) > -1) throw galat_('Pesanan sudah ' + p.status_pesanan.toLowerCase() + '.');
    const b = k.bayar[p.no_transaksi] || {}, lunas = p.status_bayar === 'Lunas';
    if (p.total_akhir === '') throw galat_('Pesanan harus ditimbang terlebih dahulu.');
    if (!lunas && b.metode !== 'Tunai') throw galat_('Pembayaran non-tunai harus diverifikasi dahulu.');
    if (baru === STATUS.SELESAI && !lunas) throw galat_('Terima pembayaran sebelum menyelesaikan pesanan.');
    ubahBaris_('Pesanan', p._baris, { status_pesanan: baru });
    bersihCachePesanan_(p.no_transaksi); catatLog_(sesi.username, 'STATUS', p.no_transaksi + ' → ' + baru);
    return patch_(p, b);
  });
}

/** Kasir: hanya sebelum pembayaran sah. Owner: boleh membatalkan transaksi lunas (stok dikembalikan). */
function batal(d, sesi) {
  return withLock_(function () {
    const k = konteks_(), p = ambilPesananStaf_(d.no_transaksi), alasan = teks_(d.alasan, 'Alasan pembatalan', 3, 200);
    const lunas = p.status_bayar === 'Lunas';
    if (lunas && sesi.peran !== 'owner') throw galat_('Hanya Owner yang dapat membatalkan transaksi lunas.', 'AKSES');
    if (STATUS_AKHIR.indexOf(p.status_pesanan) > -1 && !(p.status_pesanan === STATUS.SELESAI && sesi.peran === 'owner')) throw galat_('Pesanan sudah ' + p.status_pesanan.toLowerCase() + '.');
    const det = k.detail[p.no_transaksi] || [], b = k.bayar[p.no_transaksi];
    if (lunas) {
      catatMutasiBanyak_(det.map(function (x) { return [x.id_produk, 'RETUR', N(x.jumlah_buah), N(x.kg_aktual), p.no_transaksi, 'Pembatalan: ' + alasan, sesi.username]; }));
      statPelanggan_(p.id_pelanggan, -1, -N(p.total_akhir));
    }
    if (b) ubahBaris_('Pembayaran', b._baris, { status: 'Batal' });
    ubahBaris_('Pesanan', p._baris, { status_pesanan: STATUS.BATAL, batas_reservasi: '', catatan: (p.catatan ? p.catatan + ' | ' : '') + 'Batal: ' + alasan });
    ubahCacheStok_(deltaStok_(det, 1)); bersihCachePesanan_(p.no_transaksi); catatLog_(sesi.username, 'BATAL', p.no_transaksi + ' ' + alasan);
    return patch_(p, b);
  });
}

function getBukti(d) {
  const b = konteks_().bayar[String(d.no_transaksi || '').toUpperCase()];
  if (!b || !b.id_bukti) throw galat_('Bukti belum diunggah.');
  const blob = DriveApp.getFileById(b.id_bukti).getBlob();
  return { data_url: 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes()) };
}

/* ---------- POS kasir ---------- */

function posCheckout(d, sesi) {
  const metode = String(d.metode || '');
  if (METODE.indexOf(metode) < 0) throw galat_('Metode pembayaran tidak valid.');
  const idem = /^[A-Za-z0-9-]{20,64}$/.test(String(d.idem || '')) ? String(d.idem) : '';
  return withLock_(function () {
    const k = konteks_();
    // Idempoten: kunci yang sama = kirim ulang (mis. respons hilang) → kembalikan transaksi yang sudah tercatat, BUKAN transaksi baru.
    if (idem) {
      const ada = bacaTabel_('Pesanan').filter(function (p) { return String(p.token_akses) === idem; })[0];
      if (ada) { const v = tampil_(ada, k, true), tot = N(ada.total_akhir), dit = d.uang_diterima === undefined || d.uang_diterima === '' ? tot : N(d.uang_diterima); v.uang_diterima = dit; v.kembalian = dit - tot; return v; }
    }
    const produk = k.produk, stok = hitungStok_();
    const no = nomorBaru_(), det = bangunDetail_(no, d.items, produk, 'POS');
    cekStok_(det.rows, stok, produk);
    const manual = cekDiskonManual_(d.diskon_manual, sesi, det.subtotal, det.promo), total = Math.max(0, det.subtotal - det.promo - manual);
    const diterima = metode === 'Tunai' ? bulat_(angka_(d.uang_diterima === undefined || d.uang_diterima === '' ? total : d.uang_diterima, 'Uang diterima', 0, 1000000000)) : total;
    if (diterima < total) throw galat_('Uang diterima kurang dari total.');
    const nama = teks_(d.pelanggan && d.pelanggan.nama || '', 'Nama pelanggan', 0, 60);
    bacaTabel_('Pembayaran');   // muat memo → respons disusun dari memori
    const idPel = nama && d.pelanggan && wa62_(d.pelanggan.no_wa) ? upsertPelanggan_(nama, d.pelanggan.no_wa) : '';
    const now = nowIso_();
    tambahBaris_('Pesanan', [{ no_transaksi: no, token_akses: idem || (uid_('T') + uid_()), waktu: now, id_pelanggan: idPel, sumber: 'KASIR', total_perkiraan: total, diskon: det.promo + manual, total_akhir: total,
      status_pesanan: STATUS.SELESAI, status_bayar: 'Lunas', batas_reservasi: '', id_invoice: '', dibuat_oleh: sesi.username, catatan: teks_(d.catatan || '', 'Catatan', 0, 200), waktu_ambil: '', diskon_manual: manual }]);
    tambahBaris_('Detail_Pesanan', det.rows);
    tambahBaris_('Pembayaran', [{ id_bayar: uid_('B-'), no_transaksi: no, waktu: now, metode: metode, nominal: total, id_bukti: '', status: 'Lunas', diverifikasi_oleh: sesi.username }]);
    catatMutasiBanyak_(det.rows.map(function (x) { return [x.id_produk, 'KELUAR', x.jumlah_buah, x.kg_aktual, no, 'Penjualan kasir', sesi.username]; }));
    ubahCacheStok_(deltaStok_(det.rows, -1)); statPelanggan_(idPel, 1, total);
    catatLog_(sesi.username, 'POS', no + ' total ' + total);
    const v = tampil_(cariPesanan_(no), konteks_(), true);
    v.uang_diterima = diterima; v.kembalian = diterima - total;
    return v;
  });
}

/* ---------- invoice PDF ---------- */

function htmlInvoice_(v) {
  const set = pengaturan_(), rp = function (n) { return 'Rp ' + bulat_(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
  const baris = v.items.map(function (i) {
    return '<tr><td>' + i.jenis + ' ' + i.ukuran + (i.kupas ? ' (kupas)' : '') + '<br><small>' + i.jumlah_buah + ' buah • ' + (i.kg_aktual !== null ? i.kg_aktual + ' kg aktual' : '±' + i.kg_perkiraan + ' kg perkiraan') + ' × ' + rp(i.harga_kg) + '</small></td><td align="right">' + rp(i.subtotal) + '</td></tr>';
  }).join('');
  const lunas = v.status_bayar === 'Lunas', total = v.total_akhir !== null ? v.total_akhir : v.total_perkiraan;
  return '<html><body style="font-family:Arial,sans-serif;font-size:12px;color:#222"><h2 style="margin:0;color:#B8860B">' + set.NAMA_TOKO + '</h2><div>' + (set.ALAMAT || '') + '<br>WA ' + (set.WA_TOKO || '') + '</div><hr>' +
    '<h3 style="margin:0">INVOICE ' + v.no_transaksi + '</h3><div>' + Utilities.formatDate(new Date(v.waktu), tz_(), 'dd MMM yyyy HH:mm') + ' • ' + (v.sumber === 'KASIR' ? 'Kasir' : 'Pesanan online') + '</div>' +
    '<div>Pelanggan: <b>' + (v.nama || 'Umum') + '</b> ' + v.no_wa + '</div><br><table width="100%" cellpadding="4" style="border-collapse:collapse">' + baris + '</table><hr>' +
    '<table width="100%" cellpadding="3">' + (v.diskon ? '<tr><td>Diskon</td><td align="right">-' + rp(v.diskon) + '</td></tr>' : '') +
    '<tr><td><b>' + (v.total_akhir !== null ? 'TOTAL' : 'PERKIRAAN TOTAL') + '</b></td><td align="right"><b style="font-size:15px">' + rp(total) + '</b></td></tr><tr><td>Pembayaran</td><td align="right">' + v.metode + ' — ' + (lunas ? 'LUNAS' : 'BELUM LUNAS') + '</td></tr></table>' +
    (v.total_akhir === null ? '<p><i>Total final dihitung dari berat aktual setelah penimbangan.</i></p>' : '') + '<p style="color:#666">Terima kasih telah berbelanja di ' + set.NAMA_TOKO + '.</p></body></html>';
}
function buatInvoice_(p, k) {
  const v = tampil_(p, k, false), blob = Utilities.newBlob(htmlInvoice_(v), 'text/html', 'inv.html').getAs('application/pdf').setName('Invoice-' + p.no_transaksi + '.pdf');
  const folder = DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('INVOICE_FOLDER_ID'));
  if (p.id_invoice) { try { DriveApp.getFileById(p.id_invoice).setTrashed(true); } catch (e) { /* sudah hilang */ } }
  const f = folder.createFile(blob);
  ubahBaris_('Pesanan', p._baris, { id_invoice: f.getId() });
  return { nama_berkas: 'Invoice-' + p.no_transaksi + '.pdf', base64: Utilities.base64Encode(blob.getBytes()) };
}
function invoicePelanggan(d) {
  const k = konteks_(), p = cariPesanan_(String(d.no_transaksi || '').trim().toUpperCase());
  izinPelanggan_(p, d, k);
  return buatInvoice_(p, k);
}
function invoiceStaf(d) { return buatInvoice_(ambilPesananStaf_(d.no_transaksi), konteks_()); }

/* ---------- komposit login staf: SEMUA data awal dalam satu panggilan ---------- */

/** Satu RTT mengisi semua tab (tabel dibaca sekali berkat memo). Setelah ini perpindahan menu tidak perlu jaringan. */
function stafAwal(d, sesi) {
  const o = { stok: stokRingkas({}, sesi), pesanan: listPesanan({ status: 'Semua' }, sesi) };
  if (sesi.peran === 'owner') {
    o.dash = dashboard(); o.produk = listProduk(); o.pelanggan = listPelanggan(); o.pengeluaran = listPengeluaran();
    o.pengguna = listPengguna(); o.pengaturan = getPengaturan(); o.laporan = laporan({});
  }
  o.waktu = Date.now();
  return o;
}

/* ---------- trigger berkala ---------- */

/** PRD §5.5: batalkan reservasi yang lewat batas. Pesanan "Menunggu Timbang" dan "Menunggu Verifikasi" tidak dibatalkan otomatis. */
function autoBatalkanKadaluarsa() {
  withLock_(function () {
    const now = Date.now(), k = konteks_(), delta = {};
    bacaTabel_('Pesanan').filter(function (p) {
      return p.status_bayar !== 'Lunas' && p.batas_reservasi && new Date(p.batas_reservasi).getTime() < now && [STATUS.BAYAR, STATUS.PROSES, STATUS.SIAP].indexOf(p.status_pesanan) > -1;
    }).forEach(function (p) {
      const b = k.bayar[p.no_transaksi]; if (b) ubahBaris_('Pembayaran', b._baris, { status: 'Batal' });
      ubahBaris_('Pesanan', p._baris, { status_pesanan: STATUS.BATAL, batas_reservasi: '', catatan: (p.catatan ? p.catatan + ' | ' : '') + 'Batal otomatis: reservasi kedaluwarsa' });
      (k.detail[p.no_transaksi] || []).forEach(function (x) { delta[x.id_produk] = (delta[x.id_produk] || 0) + N(x.jumlah_buah); });
      hapusCacheOrder_(p.no_transaksi); catatLog_('sistem', 'AUTO_BATAL', p.no_transaksi);
    });
    ubahCacheStok_(delta); hapusCacheAntrian_();
  });
}
