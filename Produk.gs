/** Produk.gs — katalog publik (cache), produk, foto Drive, pengaturan. */

const PENGATURAN_PUBLIK = ['NAMA_TOKO', 'TAGLINE', 'ALAMAT', 'WA_TOKO', 'REKENING_BANK', 'REKENING_NOMOR', 'REKENING_NAMA', 'ID_QRIS', 'RESERVASI_JAM', 'JAM_AMBIL', 'KATEGORI', 'UKURAN', 'STOK_MENIPIS', 'LEBAR_STRUK', 'ZONA'];
const PENGATURAN_SEMUA = PENGATURAN_PUBLIK.concat(['BATAS_DISKON_KASIR']);

/** Pengaturan & produk di-cache server (10 menit); di-invalidate saat Owner mengubahnya. */
function pengaturan_() {
  const c = CacheService.getScriptCache(), h = c.get('dh_peng');
  if (h) return JSON.parse(h);
  const m = {};
  bacaTabel_('Pengaturan').forEach(function (r) { m[r.kunci] = String(r.nilai); });
  try { c.put('dh_peng', JSON.stringify(m), 600); } catch (e) { /* abaikan */ }
  return m;
}
function ukuranList_() { try { return JSON.parse(pengaturan_().UKURAN || '[]'); } catch (e) { return []; } }
function estKg_(namaUkuran) {
  const u = ukuranList_().filter(function (x) { return x.nama === namaUkuran; })[0];
  return u ? Number(u.est) : 2;
}
function promoPersen_(p, hari) {
  const x = N(p.promo_persen);
  if (x <= 0) return 0;
  if (p.promo_mulai && String(p.promo_mulai) > hari) return 0;
  if (p.promo_selesai && String(p.promo_selesai) < hari) return 0;
  return x;
}
function petaProduk_() {
  const c = CacheService.getScriptCache(), h = c.get('dh_prod');
  if (h) return JSON.parse(h);
  const m = {};
  bacaTabel_('Produk').forEach(function (p) { m[p.id_produk] = p; });
  try { c.put('dh_prod', JSON.stringify(m), 600); } catch (e) { /* >100 KB: lewati cache */ }
  return m;
}

/** GET publik. Katalog (10 mnt) dan stok tersedia (60 dtk) di-cache terpisah; modal tidak pernah dikirim. */
function getCatalog() {
  const c = CacheService.getScriptCache();
  let kat = c.get('dh_katalog');
  if (kat) kat = JSON.parse(kat);
  else {
    const set = pengaturan_(), pub = {};
    PENGATURAN_PUBLIK.forEach(function (k) { pub[k] = set[k] || ''; });
    kat = {
      pengaturan: pub,
      produk: bacaTabel_('Produk').filter(function (p) { return jadi_(p.aktif); }).map(function (p) {
        return { id_produk: p.id_produk, jenis: p.jenis, ukuran: p.ukuran, deskripsi: p.deskripsi, harga_jual_kg: N(p.harga_jual_kg), promo_persen: N(p.promo_persen),
          promo_mulai: p.promo_mulai || '', promo_selesai: p.promo_selesai || '', id_foto: p.id_foto || '', unggulan: jadi_(p.unggulan) };
      })
    };
    try { c.put('dh_katalog', JSON.stringify(kat), 600); } catch (e) { /* >100 KB: lewati cache */ }
  }
  let stok = c.get('dh_stok');
  if (stok) stok = JSON.parse(stok).m;
  else {
    stok = {}; const h = hitungStok_();
    Object.keys(h).forEach(function (id) { stok[id] = h[id].tersedia; });
    try { c.put('dh_stok', JSON.stringify({ t: Date.now(), m: stok }), 60); } catch (e) { /* abaikan */ }
  }
  kat.produk.forEach(function (p) { p.tersedia_buah = stok[p.id_produk] || 0; });
  kat.tanggal = hariIni_();
  return kat;
}

function listProduk() { return bacaTabel_('Produk').map(function (p) { const o = {}; SKEMA.Produk.forEach(function (k) { o[k] = p[k]; }); return o; }); }

function simpanProduk(d, sesi) {
  return withLock_(function () {
    const uk = ukuranList_().map(function (u) { return u.nama; });
    const f = {
      jenis: teks_(d.jenis, 'Jenis', 1, 40), ukuran: teks_(d.ukuran, 'Ukuran', 1, 20), deskripsi: teks_(d.deskripsi || '', 'Deskripsi', 0, 300),
      harga_jual_kg: bulat_(angka_(d.harga_jual_kg, 'Harga jual/kg', 1, 100000000)), harga_modal_kg: bulat_(angka_(d.harga_modal_kg, 'Harga modal/kg', 0, 100000000)),
      promo_persen: angka_(d.promo_persen || 0, 'Promo %', 0, 100), promo_mulai: String(d.promo_mulai || ''), promo_selesai: String(d.promo_selesai || ''),
      id_foto: String(d.id_foto || '').replace(/[^\w-]/g, '').slice(0, 80), unggulan: jadi_(d.unggulan), aktif: d.aktif === undefined ? true : jadi_(d.aktif)
    };
    if (uk.length && uk.indexOf(f.ukuran) < 0) throw galat_('Ukuran harus salah satu dari: ' + uk.join(', '));
    ['promo_mulai', 'promo_selesai'].forEach(function (k) { if (f[k] && !/^\d{4}-\d{2}-\d{2}$/.test(f[k])) throw galat_('Format tanggal promo yyyy-mm-dd.'); });
    const semua = bacaTabel_('Produk'), ada = d.id_produk ? semua.filter(function (p) { return p.id_produk === d.id_produk; })[0] : null;
    if (d.id_produk && !ada) throw galat_('Produk tidak ditemukan.');
    if (semua.some(function (p) { return p.jenis === f.jenis && p.ukuran === f.ukuran && (!ada || p.id_produk !== ada.id_produk); })) throw galat_('Kombinasi jenis dan ukuran itu sudah ada.');
    if (ada) ubahBaris_('Produk', ada._baris, f); else { f.id_produk = uid_('P-'); tambahBaris_('Produk', [f]); }
    hapusCacheKatalog_(); hapusCacheStok_();
    catatLog_(sesi.username, ada ? 'UBAH_PRODUK' : 'TAMBAH_PRODUK', ada ? ada.id_produk : f.id_produk);
    return listProduk();
  });
}

function aktifProduk(d, sesi) {
  return withLock_(function () {
    const p = bacaTabel_('Produk').filter(function (x) { return x.id_produk === d.id_produk; })[0];
    if (!p) throw galat_('Produk tidak ditemukan.');
    ubahBaris_('Produk', p._baris, { aktif: jadi_(d.aktif) });
    hapusCacheKatalog_(); catatLog_(sesi.username, 'AKTIF_PRODUK', p.id_produk + '=' + jadi_(d.aktif));
    return { id_produk: p.id_produk, aktif: jadi_(d.aktif) };
  });
}

/** Foto produk/QRIS → folder "Foto Produk" (dibagikan via link) → kembalikan id berkas. */
function uploadFoto(d, sesi) {
  const m = String(d.data_url || '').match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
  if (!m) throw galat_('Format harus JPG, PNG, atau WEBP.');
  if (m[2].length > 2900000) throw galat_('Ukuran berkas maksimal 2 MB.');
  const folder = DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('FOTO_FOLDER_ID'));
  const ext = m[1] === 'image/png' ? '.png' : m[1] === 'image/webp' ? '.webp' : '.jpg';
  const f = folder.createFile(Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], (d.tipe === 'qris' ? 'QRIS_' : 'FOTO_') + uid_() + ext));
  f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  catatLog_(sesi.username, 'UPLOAD_FOTO', f.getId());
  return { id_foto: f.getId() };
}

function getPengaturan() { const s = pengaturan_(), o = {}; PENGATURAN_SEMUA.forEach(function (k) { o[k] = s[k] || ''; }); return o; }

function simpanPengaturan(d, sesi) {
  return withLock_(function () {
    const baris = bacaTabel_('Pengaturan'), sh = db_().getSheetByName('Pengaturan');
    Object.keys(d.nilai || {}).forEach(function (k) {
      if (PENGATURAN_SEMUA.indexOf(k) < 0) return;
      let v = String(d.nilai[k] === undefined ? '' : d.nilai[k]).trim();
      if (k === 'UKURAN') {
        let arr; try { arr = JSON.parse(v); } catch (e) { throw galat_('Format ukuran tidak valid.'); }
        if (!Array.isArray(arr) || !arr.length || arr.length > 8) throw galat_('Ukuran: 1–8 baris.');
        arr = arr.map(function (u) { return { nama: teks_(u.nama, 'Nama ukuran', 1, 20), min: angka_(u.min, 'Berat min', 0, 50), max: angka_(u.max, 'Berat maks', 0, 50), est: angka_(u.est, 'Estimasi', 0.1, 50) }; });
        v = JSON.stringify(arr);
      }
      if (k === 'RESERVASI_JAM') angka_(v, 'Reservasi (jam)', 1, 72);
      if (k === 'BATAS_DISKON_KASIR') angka_(v, 'Batas diskon kasir (%)', 0, 100);
      if (k === 'STOK_MENIPIS') angka_(v, 'Batas stok menipis', 0, 1000);
      if (k === 'LEBAR_STRUK' && ['58', '80'].indexOf(v) < 0) throw galat_('Lebar struk 58 atau 80 mm.');
      if (k === 'JAM_AMBIL' && !/^\d{2}:\d{2}(,\d{2}:\d{2})*$/.test(v.replace(/\s/g, ''))) throw galat_('Format jam ambil: 10:00,13:00,16:00');
      if (k === 'JAM_AMBIL') v = v.replace(/\s/g, '');
      if (v.length > 2000) throw galat_(k + ' terlalu panjang.');
      const ada = baris.filter(function (r) { return r.kunci === k; })[0];
      if (ada) ubahBaris_('Pengaturan', ada._baris, { nilai: v }); else tambahBaris_('Pengaturan', [{ kunci: k, nilai: v }]);
    });
    hapusCacheKatalog_(); catatLog_(sesi.username, 'UBAH_PENGATURAN', Object.keys(d.nilai || {}).join(','));
    return getPengaturan();
  });
}
