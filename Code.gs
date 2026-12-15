/**
 * DURIAN HOUSE — Code.gs (REST API JSON murni, pola GAS-PRO-API)
 * Frontend terpisah di GitHub Pages. Tidak ada HtmlService / google.script.run.
 * Protokol: GET ?action=getCatalog | POST {action, token, data} (Content-Type: text/plain).
 */

const APP_NAME = 'DURIAN HOUSE';
const TTL_SESI = 21600;      // 6 jam (batas maksimum CacheService)
const MAKS_BODY = 4000000;   // ~4 MB

const STATUS = {
  TIMBANG: 'Menunggu Timbang', BAYAR: 'Menunggu Pembayaran', VERIF: 'Menunggu Verifikasi',
  PROSES: 'Diproses', SIAP: 'Siap Diambil', SELESAI: 'Selesai', BATAL: 'Dibatalkan'
};
const METODE = ['Tunai', 'Transfer Bank', 'QRIS'];

/** Skema persis PRD §4.1. Kolom tambahan (di akhir) ditandai komentar. */
const SKEMA = {
  Produk: ['id_produk', 'jenis', 'ukuran', 'deskripsi', 'harga_jual_kg', 'harga_modal_kg', 'promo_persen', 'promo_mulai', 'promo_selesai', 'id_foto', 'unggulan', 'aktif'],
  Pesanan: ['no_transaksi', 'token_akses', 'waktu', 'id_pelanggan', 'sumber', 'total_perkiraan', 'diskon', 'total_akhir', 'status_pesanan', 'status_bayar', 'batas_reservasi', 'id_invoice', 'dibuat_oleh', 'catatan',
    'waktu_ambil', 'diskon_manual'], // tambahan: waktu ambil pelanggan & diskon manual kasir
  Detail_Pesanan: ['id_detail', 'no_transaksi', 'id_produk', 'jumlah_buah', 'kg_perkiraan', 'kg_aktual', 'harga_kg', 'modal_kg', 'kupas', 'subtotal',
    'promo_persen'], // tambahan: salinan promo saat transaksi
  Pembayaran: ['id_bayar', 'no_transaksi', 'waktu', 'metode', 'nominal', 'id_bukti', 'status', 'diverifikasi_oleh'],
  Stok: ['id_mutasi', 'waktu', 'id_produk', 'jenis_mutasi', 'jumlah_buah', 'kg', 'referensi', 'keterangan', 'oleh'],
  Pelanggan: ['id_pelanggan', 'nama', 'no_wa', 'jumlah_transaksi', 'total_belanja', 'terakhir_beli'],
  Pengeluaran: ['id', 'tanggal', 'kategori', 'nominal', 'keterangan', 'oleh'],
  Pengguna: ['username', 'pin_hash', 'salt', 'peran', 'aktif'],
  Pengaturan: ['kunci', 'nilai'],
  Log: ['waktu', 'pengguna', 'aksi', 'referensi']
};
/** Kolom bertipe teks (id, nomor, tanggal/waktu) agar Sheets tidak mengubahnya menjadi tanggal/angka. */
const KOLOM_TEKS = {
  Produk: ['id_produk', 'promo_mulai', 'promo_selesai', 'id_foto'],
  Pesanan: ['no_transaksi', 'token_akses', 'waktu', 'id_pelanggan', 'batas_reservasi', 'id_invoice', 'waktu_ambil'],
  Detail_Pesanan: ['id_detail', 'no_transaksi', 'id_produk'],
  Pembayaran: ['id_bayar', 'no_transaksi', 'waktu', 'id_bukti'],
  Stok: ['id_mutasi', 'waktu', 'id_produk', 'referensi'],
  Pelanggan: ['id_pelanggan', 'no_wa', 'terakhir_beli'],
  Pengeluaran: ['id', 'tanggal'],
  Pengguna: ['username', 'pin_hash', 'salt'],
  Pengaturan: ['kunci', 'nilai'],
  Log: ['waktu']
};

/* ============================== ROUTER ============================== */

/** Dibangun saat dipanggil (bukan konstanta global) agar urutan pemuatan file .gs tidak berpengaruh. */
function api_() {
  const PUB = 'publik', STAF = ['owner', 'kasir'], OWN = ['owner'];
  const a = function (fn, peran) { return { fn: fn, peran: peran }; };
  return {
    getCatalog: a(getCatalog, PUB), ping: a(function () { return { app: APP_NAME, waktu: new Date().toISOString() }; }, PUB),
    createOrder: a(createOrder, PUB), getOrder: a(getOrder, PUB), getOrders: a(getOrders, PUB), uploadBukti: a(uploadBukti, PUB), invoicePelanggan: a(invoicePelanggan, PUB),
    login: a(login, PUB), logout: a(logout, STAF), gantiPin: a(gantiPin, STAF),
    stafAwal: a(stafAwal, STAF), antrian: a(antrian, STAF), listPesanan: a(listPesanan, STAF), timbang: a(timbang, STAF), bayar: a(bayar, STAF), setStatus: a(setStatus, STAF), batal: a(batal, STAF),
    getBukti: a(getBukti, STAF), invoiceStaf: a(invoiceStaf, STAF), posCheckout: a(posCheckout, STAF),
    cariPelanggan: a(cariPelanggan, STAF), simpanPelanggan: a(simpanPelanggan, STAF), listPelanggan: a(listPelanggan, OWN),
    stokRingkas: a(stokRingkas, STAF), catatRusak: a(catatRusak, STAF), stokMasuk: a(stokMasuk, OWN), koreksiStok: a(koreksiStok, OWN),
    listProduk: a(listProduk, OWN), simpanProduk: a(simpanProduk, OWN), aktifProduk: a(aktifProduk, OWN), uploadFoto: a(uploadFoto, OWN),
    dashboard: a(dashboard, OWN), laporan: a(laporan, OWN), exportPdf: a(exportPdf, OWN),
    listPengeluaran: a(listPengeluaran, OWN), simpanPengeluaran: a(simpanPengeluaran, OWN), hapusPengeluaran: a(hapusPengeluaran, OWN),
    listPengguna: a(listPengguna, OWN), simpanPengguna: a(simpanPengguna, OWN),
    getPengaturan: a(getPengaturan, OWN), simpanPengaturan: a(simpanPengaturan, OWN)
  };
}

function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || 'getCatalog';
  return jalankan_(action, {}, '', true);
}

function doPost(e) {
  try {
    const mentah = e && e.postData && e.postData.contents;
    if (!mentah) return json_(respon_(false, null, 'Body kosong.'));
    if (mentah.length > MAKS_BODY) return json_(respon_(false, null, 'Permintaan terlalu besar.'));
    const b = JSON.parse(mentah);
    return jalankan_(String(b.action || ''), b.data || {}, String(b.token || ''), false);
  } catch (err) {
    return json_(respon_(false, null, 'Permintaan tidak valid.'));
  }
}

/** Satu pintu: cek action → cek sesi & peran → jalankan → bungkus respon. */
function jalankan_(action, data, token, viaGet) {
  try {
    const t = Object.prototype.hasOwnProperty.call(api_(), action) ? api_()[action] : null;
    if (!t) throw galat_('Action tidak dikenal.');
    if (viaGet && ['getCatalog', 'ping'].indexOf(action) < 0) throw galat_('Gunakan POST untuk action ini.');
    let sesi = null;
    if (t.peran !== 'publik') {
      sesi = cekSesi_(token);
      if (t.peran.indexOf(sesi.peran) < 0) throw galat_('Anda tidak memiliki akses untuk aksi ini.', 'AKSES');
    }
    return json_(respon_(true, t.fn(data, sesi), ''));
  } catch (err) {
    if (err && err.isGalat) return json_(respon_(false, null, err.message, err.kode));
    Logger.log('ERROR ' + action + ': ' + (err && err.stack || err));
    return json_(respon_(false, null, 'Terjadi kesalahan server. Coba lagi.'));
  }
}

function respon_(ok, data, pesan, kode) { return { success: ok, data: data === undefined ? null : data, message: pesan || '', code: kode || '', timestamp: new Date().toISOString() }; }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function galat_(pesan, kode) { const e = new Error(pesan); e.isGalat = true; e.kode = kode || ''; return e; }

/* ============================== UTILITAS ============================== */

const N = function (v) { return Number(v) || 0; };
function jadi_(v) { return v === true || String(v).toLowerCase() === 'true'; }
function tz_() { return Session.getScriptTimeZone(); }
function tglStr_(d) { return Utilities.formatDate(d, tz_(), 'yyyy-MM-dd'); }
function hariIni_() { return tglStr_(new Date()); }
function nowIso_() { return new Date().toISOString(); }
function uid_(awal) { return (awal || '') + Utilities.getUuid().replace(/-/g, '').slice(0, 10); }
function bulat_(n) { return Math.round(Number(n) || 0); }
function kg2_(n) { return Math.round((Number(n) || 0) * 100) / 100; }

function normalWa_(v) {
  let s = String(v || '').replace(/[^\d+]/g, '');
  if (s.indexOf('+62') === 0) s = '0' + s.slice(3); else if (s.indexOf('62') === 0) s = '0' + s.slice(2);
  return s;
}
/** Format penyimpanan & kirim WA: 62xxxxxxxxxx (PRD §5.8). */
function wa62_(v) { const s = normalWa_(v); return /^08\d{8,12}$/.test(s) ? '62' + s.slice(1) : ''; }

function teks_(v, label, min, maks) {
  const s = String(v === undefined || v === null ? '' : v).trim();
  if (s.length < min) throw galat_(label + (min > 1 ? ' minimal ' + min + ' karakter.' : ' wajib diisi.'));
  if (s.length > maks) throw galat_(label + ' maksimal ' + maks + ' karakter.');
  return s;
}
function angka_(v, label, min, maks) {
  const n = Number(v);
  if (!isFinite(n) || n < min || n > maks) throw galat_(label + ' tidak valid.');
  return n;
}

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  try { lock.waitLock(25000); } catch (e) { throw galat_('Server sedang sibuk. Coba lagi sebentar.'); }
  try { return fn(); } finally { lock.releaseLock(); }
}

/* ---------- Akses Sheets (batch + memo per eksekusi) ---------- */
let _DB = null;
let _MEMO = {};
function db_() {
  if (_DB) return _DB;
  const id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (!id) throw galat_('Aplikasi belum di-setup. Jalankan setupAppEnvironment() di Apps Script.');
  _DB = SpreadsheetApp.openById(id);
  return _DB;
}
function norm_(v) { return v instanceof Date ? v.toISOString() : v; }

function bacaTabel_(nama) {
  if (_MEMO[nama]) return _MEMO[nama];
  const sh = db_().getSheetByName(nama);
  const out = [];
  if (sh) {
    const v = sh.getDataRange().getValues();
    if (v.length > 1) {
      const h = v[0].map(String);
      for (let r = 1; r < v.length; r++) {
        if (v[r].join('') === '') continue;
        const o = { _baris: r + 1 };
        for (let c = 0; c < h.length; c++) o[h[c]] = norm_(v[r][c]);
        out.push(o);
      }
    }
  }
  _MEMO[nama] = out;
  return out;
}
/** Tulis menjaga memo tetap koheren (tanpa baca ulang) → respons disusun dari memori, bukan dari Sheets. */
function tambahBaris_(nama, objs) {
  if (!objs.length) return;
  const sh = db_().getSheetByName(nama), h = SKEMA[nama], awal = sh.getLastRow() + 1;
  const rows = objs.map(function (o) { return h.map(function (k) { return o[k] !== undefined ? o[k] : ''; }); });
  sh.getRange(awal, 1, rows.length, h.length).setValues(rows);
  if (_MEMO[nama]) objs.forEach(function (o, i) { const m = { _baris: awal + i }; h.forEach(function (k) { m[k] = o[k] !== undefined ? norm_(o[k]) : ''; }); _MEMO[nama].push(m); });
}
/** Satu panggilan tulis (tanpa getValues) bila baris ada di memo; selain itu jalur lambat. */
function ubahBaris_(nama, baris, fields) {
  const sh = db_().getSheetByName(nama), h = SKEMA[nama], memo = _MEMO[nama];
  const o = memo ? memo.filter(function (x) { return x._baris === baris; })[0] : null;
  if (o) { Object.assign(o, fields); sh.getRange(baris, 1, 1, h.length).setValues([h.map(function (k) { return o[k] !== undefined ? o[k] : ''; })]); return; }
  const rng = sh.getRange(baris, 1, 1, h.length), row = rng.getValues()[0];
  h.forEach(function (k, i) { if (fields[k] !== undefined) row[i] = fields[k]; });
  rng.setValues([row]);
  delete _MEMO[nama];
}
/** Banyak baris sekaligus: baris berurutan digabung menjadi satu setValues (mis. semua detail satu pesanan). */
function ubahBanyakBaris_(nama, daftar) {
  const sh = db_().getSheetByName(nama), h = SKEMA[nama];
  daftar.forEach(function (x) { Object.assign(x.o, x.f); });
  const urut = daftar.map(function (x) { return x.o; }).sort(function (a, b) { return a._baris - b._baris; });
  let i = 0;
  while (i < urut.length) {
    let j = i; while (j + 1 < urut.length && urut[j + 1]._baris === urut[j]._baris + 1) j++;
    const blok = urut.slice(i, j + 1);
    sh.getRange(blok[0]._baris, 1, blok.length, h.length).setValues(blok.map(function (o) { return h.map(function (k) { return o[k] !== undefined ? o[k] : ''; }); }));
    i = j + 1;
  }
}
function hapusBaris_(nama, baris) { db_().getSheetByName(nama).deleteRow(baris); delete _MEMO[nama]; }

function catatLog_(pengguna, aksi, ref) {
  try { tambahBaris_('Log', [{ waktu: nowIso_(), pengguna: pengguna, aksi: aksi, referensi: String(ref || '').slice(0, 200) }]); } catch (e) { /* log tidak boleh menggagalkan transaksi */ }
}
function hapusCacheKatalog_() { const c = CacheService.getScriptCache(); c.remove('dh_katalog'); c.remove('dh_prod'); c.remove('dh_peng'); }
function hapusCacheStok_() { CacheService.getScriptCache().remove('dh_stok'); }
/** Perbarui cache stok secara inkremental (tanpa membaca Sheets). delta: {id_produk: ±buah} pada "tersedia". */
function ubahCacheStok_(delta) {
  const c = CacheService.getScriptCache(), s = c.get('dh_stok'); if (!s) return;
  try {
    const o = JSON.parse(s); Object.keys(delta).forEach(function (id) { o.m[id] = (o.m[id] || 0) + delta[id]; });
    c.put('dh_stok', JSON.stringify(o), Math.max(5, 60 - Math.round((Date.now() - o.t) / 1000)));
  } catch (e) { c.remove('dh_stok'); }
}
function hapusCacheAntrian_() { CacheService.getScriptCache().remove('dh_antrian'); }
function hapusCacheOrder_(no) { CacheService.getScriptCache().remove('ord_' + no); }

/* ============================== AUTO-SETUP ============================== */

function initSheet_(ss, nama, barisAwal) {
  const h = SKEMA[nama];
  let sh = ss.getSheetByName(nama);
  if (!sh) {
    sh = ss.insertSheet(nama);
    sh.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold').setBackground('#F5B82E');
    sh.setFrozenRows(1);
    (KOLOM_TEKS[nama] || []).forEach(function (k) { sh.getRange(2, h.indexOf(k) + 1, sh.getMaxRows() - 1, 1).setNumberFormat('@'); });
    if (barisAwal && barisAwal.length) sh.getRange(2, 1, barisAwal.length, h.length).setValues(barisAwal);
  } else { // upgrade aman: tambahkan kolom yang belum ada
    const ada = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0].map(String);
    const kurang = h.filter(function (x) { return ada.indexOf(x) === -1; });
    if (kurang.length) sh.getRange(1, ada.length + 1, 1, kurang.length).setValues([kurang]).setFontWeight('bold');
  }
}

function setupAppEnvironment() {
  return withLock_(function () {
    const props = PropertiesService.getScriptProperties();
    let root;
    if (props.getProperty('ROOT_FOLDER_ID')) root = DriveApp.getFolderById(props.getProperty('ROOT_FOLDER_ID'));
    else { root = DriveApp.createFolder('DURIAN HOUSE'); props.setProperty('ROOT_FOLDER_ID', root.getId()); }
    const sub = function (kunci, nama, publik) {
      if (props.getProperty(kunci)) return;
      const f = root.createFolder(nama);
      if (publik) f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); // hanya Foto Produk
      props.setProperty(kunci, f.getId());
    };
    sub('FOTO_FOLDER_ID', 'Foto Produk', true); sub('BUKTI_FOLDER_ID', 'Bukti Bayar', false);
    sub('INVOICE_FOLDER_ID', 'Invoice PDF', false); sub('ARSIP_FOLDER_ID', 'Arsip', false);

    let ss;
    if (props.getProperty('SPREADSHEET_ID')) ss = SpreadsheetApp.openById(props.getProperty('SPREADSHEET_ID'));
    else {
      ss = SpreadsheetApp.create('DURIAN HOUSE — Database');
      DriveApp.getFileById(ss.getId()).moveTo(root);
      props.setProperty('SPREADSHEET_ID', ss.getId());
    }
    _DB = ss; _MEMO = {};

    const hari = hariIni_(), depan = tglStr_(new Date(Date.now() + 7 * 86400000)), now = nowIso_();
    const des = {
      Musang: 'Daging kuning keemasan, lembut, kental, manis legit dengan sentuhan pahit khas.',
      Montong: 'Daging tebal, manis lembut, biji kecil. Cocok untuk keluarga.',
      Bawor: 'Aroma kuat, rasa manis pekat dengan tekstur padat.',
      Lokal: 'Manis pahit klasik, aroma khas durian kampung.'
    };
    const P = function (id, jenis, uk, d, jual, modal, promo, unggul) { return [id, jenis, uk, d, jual, modal, promo, promo ? hari : '', promo ? depan : '', '', unggul, true]; };
    const produk = [
      P('MK-S', 'Musang King', 'Sedang', des.Musang, 185000, 150000, 0, true), P('MK-B', 'Musang King', 'Besar', des.Musang, 185000, 150000, 0, false),
      P('MT-K', 'Montong', 'Kecil', des.Montong, 85000, 62000, 20, false), P('MT-S', 'Montong', 'Sedang', des.Montong, 85000, 62000, 20, true), P('MT-B', 'Montong', 'Besar', des.Montong, 85000, 62000, 20, false),
      P('BW-S', 'Bawor', 'Sedang', des.Bawor, 95000, 70000, 0, true), P('LK-S', 'Lokal', 'Sedang', des.Lokal, 65000, 45000, 0, false), P('LK-B', 'Lokal', 'Besar', des.Lokal, 65000, 45000, 0, false)
    ];
    const peng = [
      ['NAMA_TOKO', 'DURIAN HOUSE'], ['TAGLINE', 'Durian pilihan, langsung dari rumah'], ['ALAMAT', 'Ubah alamat di Pengaturan'], ['WA_TOKO', '6281234567890'],
      ['REKENING_BANK', 'BCA'], ['REKENING_NOMOR', '0000000000'], ['REKENING_NAMA', 'Durian House'], ['ID_QRIS', ''],
      ['BATAS_DISKON_KASIR', '10'], ['RESERVASI_JAM', '2'], ['JAM_AMBIL', '10:00,13:00,16:00,18:00'], ['KATEGORI', 'Montong,Bawor,Musang King,Lokal'], ['STOK_MENIPIS', '3'], ['LEBAR_STRUK', '58'], ['ZONA', 'WITA'],
      ['UKURAN', JSON.stringify([{ nama: 'Kecil', min: 1.2, max: 1.6, est: 1.4 }, { nama: 'Sedang', min: 1.7, max: 2.3, est: 2 }, { nama: 'Besar', min: 2.4, max: 3.2, est: 2.5 }])]
    ];
    initSheet_(ss, 'Produk', produk); initSheet_(ss, 'Pengaturan', peng);
    ['Pesanan', 'Detail_Pesanan', 'Pembayaran', 'Pelanggan', 'Pengeluaran', 'Log'].forEach(function (n) { initSheet_(ss, n, []); });
    initSheet_(ss, 'Stok', produk.map(function (r, i) { return ['M-AWAL' + i, now, r[0], 'MASUK', 12, 12 * (r[2] === 'Kecil' ? 1.4 : r[2] === 'Besar' ? 2.5 : 2), 'SETUP', 'Stok awal contoh', 'sistem']; }));

    let pinBaru = '';
    if (!ss.getSheetByName('Pengguna')) {
      pinBaru = String(Math.floor(100000 + Math.random() * 900000));
      const salt = Utilities.getUuid();
      initSheet_(ss, 'Pengguna', [['owner', hashPin_(pinBaru, salt), salt, 'owner', true]]);
    }
    ['Sheet1', 'Sheet 1', 'Lembar1'].forEach(function (n) { const s = ss.getSheetByName(n); if (s && ss.getSheets().length > 1) ss.deleteSheet(s); });

    const ada = function (f) { return ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === f; }); };
    if (!ada('autoBatalkanKadaluarsa')) ScriptApp.newTrigger('autoBatalkanKadaluarsa').timeBased().everyMinutes(15).create();
    if (!ada('cadangHarian')) ScriptApp.newTrigger('cadangHarian').timeBased().everyDays(1).atHour(2).create();

    hapusCacheKatalog_(); hapusCacheStok_();
    Logger.log('SETUP SELESAI. Spreadsheet: ' + ss.getUrl());
    if (pinBaru) Logger.log('LOGIN OWNER AWAL → username: owner | PIN: ' + pinBaru + '  (segera ganti di menu Pengguna)');
    return { spreadsheetUrl: ss.getUrl(), pinAwal: pinBaru };
  });
}

/** Cadangan harian spreadsheet ke folder Arsip; simpan 14 hari terakhir. */
function cadangHarian() {
  const props = PropertiesService.getScriptProperties();
  const arsip = DriveApp.getFolderById(props.getProperty('ARSIP_FOLDER_ID'));
  DriveApp.getFileById(props.getProperty('SPREADSHEET_ID')).makeCopy('Backup_' + hariIni_(), arsip);
  const batas = Date.now() - 14 * 86400000, it = arsip.getFiles();
  while (it.hasNext()) { const f = it.next(); if (/^Backup_/.test(f.getName()) && f.getDateCreated().getTime() < batas) f.setTrashed(true); }
}
