/** Stok.gs — buku besar mutasi stok. Tersedia = masuk − keluar − rusak ± koreksi − reservasi aktif (PRD §5.5). */

const MUTASI_TAMBAH = ['MASUK', 'KOREKSI_TAMBAH', 'RETUR'];
const MUTASI_KURANG = ['KELUAR', 'RUSAK', 'KOREKSI_KURANG'];
const STATUS_AKHIR = ['Selesai', 'Dibatalkan'];

function hitungStok_() {
  const h = {};
  const get = function (id) { return h[id] || (h[id] = { buah: 0, kg: 0, reservasi: 0, tersedia: 0, rusak: 0 }); };
  Object.keys(petaProduk_()).forEach(get);
  bacaTabel_('Stok').forEach(function (m) {
    const s = get(m.id_produk), b = N(m.jumlah_buah), kg = N(m.kg);
    if (MUTASI_TAMBAH.indexOf(m.jenis_mutasi) > -1) { s.buah += b; s.kg += kg; }
    else if (MUTASI_KURANG.indexOf(m.jenis_mutasi) > -1) { s.buah -= b; s.kg -= kg; if (m.jenis_mutasi === 'RUSAK') s.rusak += b; }
  });
  const aktif = {};
  bacaTabel_('Pesanan').forEach(function (p) { if (STATUS_AKHIR.indexOf(p.status_pesanan) < 0 && p.status_bayar !== 'Lunas') aktif[p.no_transaksi] = true; });
  bacaTabel_('Detail_Pesanan').forEach(function (x) { if (aktif[x.no_transaksi]) get(x.id_produk).reservasi += N(x.jumlah_buah); });
  Object.keys(h).forEach(function (id) { h[id].kg = kg2_(h[id].kg); h[id].tersedia = h[id].buah - h[id].reservasi; });
  return h;
}

function barisMutasi_(id_produk, jenis, buah, kg, ref, ket, oleh) {
  return { id_mutasi: uid_('M-'), waktu: nowIso_(), id_produk: id_produk, jenis_mutasi: jenis, jumlah_buah: buah, kg: kg2_(kg), referensi: ref || '', keterangan: ket || '', oleh: oleh || '' };
}
/** Satu mutasi / banyak mutasi → satu kali tulis. Cache stok diperbarui pemanggil lewat ubahCacheStok_ (delta). */
function catatMutasi_(id_produk, jenis, buah, kg, ref, ket, oleh) { tambahBaris_('Stok', [barisMutasi_(id_produk, jenis, buah, kg, ref, ket, oleh)]); }
function catatMutasiBanyak_(daftar) { tambahBaris_('Stok', daftar.map(function (x) { return barisMutasi_(x[0], x[1], x[2], x[3], x[4], x[5], x[6]); })); }

/** Ringkasan stok + riwayat. Modal hanya dikirim ke Owner. */
function stokRingkas(d, sesi) {
  const h = hitungStok_(), set = pengaturan_(), batas = N(set.STOK_MENIPIS);
  const pp = petaProduk_(), produk = Object.keys(pp).map(function (k) { return pp[k]; }).map(function (p) {
    const s = h[p.id_produk];
    const o = { id_produk: p.id_produk, jenis: p.jenis, ukuran: p.ukuran, harga_jual_kg: N(p.harga_jual_kg), promo_persen: promoPersen_(p, hariIni_()), aktif: jadi_(p.aktif), id_foto: p.id_foto || '',
      buah: s.buah, kg: s.kg, reservasi: s.reservasi, tersedia: s.tersedia, menipis: s.tersedia <= batas };
    if (sesi.peran === 'owner') o.harga_modal_kg = N(p.harga_modal_kg);
    return o;
  });
  const nama = {}; produk.forEach(function (p) { nama[p.id_produk] = p.jenis + ' ' + p.ukuran; });
  const riwayat = bacaTabel_('Stok').slice(-150).reverse().map(function (m) {
    return { waktu: m.waktu, produk: nama[m.id_produk] || m.id_produk, jenis_mutasi: m.jenis_mutasi, jumlah_buah: N(m.jumlah_buah), kg: N(m.kg), referensi: m.referensi, keterangan: m.keterangan, oleh: m.oleh };
  });
  return { produk: produk, riwayat: riwayat, batas_diskon: N(set.BATAS_DISKON_KASIR) };
}

function produkAda_(id) {
  const p = petaProduk_()[id];
  if (!p) throw galat_('Produk tidak ditemukan.');
  return p;
}

function catatRusak(d, sesi) {
  return withLock_(function () {
    const p = produkAda_(d.id_produk), b = Math.floor(angka_(d.jumlah_buah, 'Jumlah buah', 1, 1000));
    const ket = teks_(d.keterangan, 'Keterangan', 3, 200);
    if (b > hitungStok_()[p.id_produk].buah) throw galat_('Jumlah rusak melebihi stok fisik.');
    const kg = d.kg ? angka_(d.kg, 'Berat (kg)', 0.1, 1000) : kg2_(estKg_(p.ukuran) * b);
    catatMutasi_(p.id_produk, 'RUSAK', b, kg, '', ket, sesi.username);
    const dl = {}; dl[p.id_produk] = -b; ubahCacheStok_(dl);
    catatLog_(sesi.username, 'STOK_RUSAK', p.id_produk + ' x' + b);
    return stokRingkas({}, sesi);
  });
}

function stokMasuk(d, sesi) {
  return withLock_(function () {
    const p = produkAda_(d.id_produk), b = Math.floor(angka_(d.jumlah_buah, 'Jumlah buah', 1, 10000));
    const kg = d.kg ? angka_(d.kg, 'Berat (kg)', 0.1, 100000) : kg2_(estKg_(p.ukuran) * b);
    catatMutasi_(p.id_produk, 'MASUK', b, kg, '', teks_(d.keterangan || 'Pembelian/panen', 'Keterangan', 0, 200), sesi.username);
    const dl = {}; dl[p.id_produk] = b; ubahCacheStok_(dl);
    catatLog_(sesi.username, 'STOK_MASUK', p.id_produk + ' x' + b);
    return stokRingkas({}, sesi);
  });
}

function koreksiStok(d, sesi) {
  return withLock_(function () {
    const p = produkAda_(d.id_produk), b = Math.floor(angka_(d.jumlah_buah, 'Jumlah buah', 1, 10000)), alasan = teks_(d.alasan, 'Alasan koreksi', 3, 200);
    const tambah = d.arah === 'tambah';
    if (!tambah && b > hitungStok_()[p.id_produk].buah) throw galat_('Koreksi melebihi stok fisik.');
    const kg = d.kg ? angka_(d.kg, 'Berat (kg)', 0, 100000) : kg2_(estKg_(p.ukuran) * b);
    catatMutasi_(p.id_produk, tambah ? 'KOREKSI_TAMBAH' : 'KOREKSI_KURANG', b, kg, '', alasan, sesi.username);
    const dl = {}; dl[p.id_produk] = tambah ? b : -b; ubahCacheStok_(dl);
    catatLog_(sesi.username, 'KOREKSI_STOK', p.id_produk + (tambah ? ' +' : ' -') + b + ' ' + alasan);
    return stokRingkas({}, sesi);
  });
}
