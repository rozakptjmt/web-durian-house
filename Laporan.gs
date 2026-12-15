/** Laporan.gs — dashboard, laporan, pengeluaran, ekspor PDF. Rumus mengikuti PRD §5.7. */

/** Transaksi lunas (bukan batal) pada rentang tanggal bayar. omzet = total_akhir; modal = kg aktual × modal/kg. */
function dataLunas_(dari, sampai) {
  const k = konteks_(), out = [];
  bacaTabel_('Pesanan').forEach(function (p) {
    if (p.status_bayar !== 'Lunas' || p.status_pesanan === STATUS.BATAL) return;
    const b = k.bayar[p.no_transaksi] || {}, tgl = tglStr_(new Date(b.waktu || p.waktu));
    if (tgl < dari || tgl > sampai) return;
    let modal = 0;
    (k.detail[p.no_transaksi] || []).forEach(function (x) { modal += (N(x.kg_aktual) || N(x.kg_perkiraan)) * N(x.modal_kg); });
    out.push({ p: p, b: b, tgl: tgl, omzet: N(p.total_akhir), modal: bulat_(modal), det: k.detail[p.no_transaksi] || [], pel: k.pel[p.id_pelanggan] || {}, produk: k.produk });
  });
  return out;
}
function nilaiRusak_(dari, sampai) {
  const pm = petaProduk_(); let t = 0;
  bacaTabel_('Stok').forEach(function (m) {
    if (m.jenis_mutasi !== 'RUSAK') return;
    const tgl = tglStr_(new Date(m.waktu)); if (tgl < dari || tgl > sampai) return;
    t += N(m.kg) * N((pm[m.id_produk] || {}).harga_modal_kg);
  });
  return bulat_(t);
}
function totalPengeluaran_(dari, sampai) {
  return bacaTabel_('Pengeluaran').reduce(function (a, x) { return String(x.tanggal) >= dari && String(x.tanggal) <= sampai ? a + N(x.nominal) : a; }, 0);
}
function ringkasan_(dari, sampai) {
  const L = dataLunas_(dari, sampai), omzet = L.reduce(function (a, x) { return a + x.omzet; }, 0), modal = L.reduce(function (a, x) { return a + x.modal; }, 0);
  const peng = totalPengeluaran_(dari, sampai), rusak = nilaiRusak_(dari, sampai);
  return { lunas: L, omzet: omzet, transaksi: L.length, laba_kotor: omzet - modal, pengeluaran: peng, nilai_rusak: rusak, laba_bersih: omzet - modal - peng - rusak };
}
function hariMundur_(n) { return tglStr_(new Date(Date.now() - n * 86400000)); }

function dashboard() {
  const hari = hariIni_(), L = dataLunas_(hariMundur_(6), hari), h = hitungStok_(), batas = N(pengaturan_().STOK_MENIPIS), pm = petaProduk_();
  const hariIniL = L.filter(function (x) { return x.tgl === hari; });
  const omzet = hariIniL.reduce(function (a, x) { return a + x.omzet; }, 0), modal = hariIniL.reduce(function (a, x) { return a + x.modal; }, 0);
  const labaKotor = omzet - modal, labaBersih = labaKotor - totalPengeluaran_(hari, hari) - nilaiRusak_(hari, hari);
  let buah = 0, kg = 0; const menipis = [];
  Object.keys(h).forEach(function (id) {
    if (!pm[id] || !jadi_(pm[id].aktif)) return;
    buah += Math.max(0, h[id].tersedia); kg += Math.max(0, h[id].kg);
    if (h[id].tersedia <= batas) menipis.push({ produk: pm[id].jenis + ' ' + pm[id].ukuran, tersedia: h[id].tersedia });
  });
  const seri = []; for (let i = 6; i >= 0; i--) { const t = hariMundur_(i); seri.push({ tgl: t, omzet: L.filter(function (x) { return x.tgl === t; }).reduce(function (a, x) { return a + x.omzet; }, 0) }); }
  return { omzet: omzet, transaksi: hariIniL.length, laba_bersih: labaBersih, laba_kotor: labaKotor, stok_buah: buah, stok_kg: kg2_(kg), menipis: menipis, antrian: antrian(), seri7: seri };
}

function awalMinggu_(tgl) { const d = new Date(tgl + 'T12:00:00'); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return tglStr_(d); }
function kunciGrup_(tgl, grup) { return grup === 'bulanan' ? tgl.slice(0, 7) : grup === 'mingguan' ? awalMinggu_(tgl) : tgl; }

function laporan(d) {
  const dari = String(d.dari || hariMundur_(29)), sampai = String(d.sampai || hariIni_()), grup = ['harian', 'mingguan', 'bulanan'].indexOf(d.grup) > -1 ? d.grup : 'harian';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dari) || !/^\d{4}-\d{2}-\d{2}$/.test(sampai) || dari > sampai) throw galat_('Rentang tanggal tidak valid.');
  if ((new Date(sampai) - new Date(dari)) / 86400000 > 366) throw galat_('Rentang maksimal 366 hari.');
  const r = ringkasan_(dari, sampai), seri = {}, terlaris = {}, metode = {};
  r.lunas.forEach(function (x) {
    const g = kunciGrup_(x.tgl, grup); seri[g] = seri[g] || { omzet: 0, laba: 0, transaksi: 0 };
    seri[g].omzet += x.omzet; seri[g].laba += x.omzet - x.modal; seri[g].transaksi++;
    x.det.forEach(function (y) {
      const pr = x.produk[y.id_produk] || {}, nm = (pr.jenis || '?') + ' ' + (pr.ukuran || '');
      terlaris[nm] = terlaris[nm] || { produk: nm, kg: 0, buah: 0, omzet: 0 };
      terlaris[nm].kg += N(y.kg_aktual) || N(y.kg_perkiraan); terlaris[nm].buah += N(y.jumlah_buah); terlaris[nm].omzet += N(y.subtotal);
    });
    metode[x.b.metode || '-'] = (metode[x.b.metode || '-'] || 0) + x.omzet;
  });
  const pm = petaProduk_();
  return {
    dari: dari, sampai: sampai, grup: grup,
    kartu: { omzet: r.omzet, transaksi: r.transaksi, laba_kotor: r.laba_kotor, pengeluaran: r.pengeluaran, nilai_rusak: r.nilai_rusak, laba_bersih: r.laba_bersih },
    seri: Object.keys(seri).sort().map(function (g) { return { label: g, omzet: seri[g].omzet, laba: seri[g].laba, transaksi: seri[g].transaksi }; }),
    terlaris: Object.keys(terlaris).map(function (n) { const t = terlaris[n]; t.kg = kg2_(t.kg); return t; }).sort(function (a, b) { return b.kg - a.kg; }).slice(0, 10),
    metode: Object.keys(metode).map(function (m) { return { metode: m, nominal: metode[m] }; }),
    tabel: {
      transaksi: r.lunas.map(function (x) { return { no_transaksi: String(x.p.no_transaksi), tanggal: x.tgl, sumber: x.p.sumber, pelanggan: x.pel.nama || 'Umum', metode: x.b.metode, total: x.omzet, laba: x.omzet - x.modal, kasir: x.p.dibuat_oleh }; })
        .sort(function (a, b) { return b.tanggal.localeCompare(a.tanggal); }).slice(0, 1000),
      stok: bacaTabel_('Stok').filter(function (m) { const t = tglStr_(new Date(m.waktu)); return t >= dari && t <= sampai; }).slice(-1000).reverse().map(function (m) {
        return { tanggal: tglStr_(new Date(m.waktu)), produk: pm[m.id_produk] ? pm[m.id_produk].jenis + ' ' + pm[m.id_produk].ukuran : m.id_produk, mutasi: m.jenis_mutasi, buah: N(m.jumlah_buah), kg: N(m.kg), referensi: m.referensi, keterangan: m.keterangan, oleh: m.oleh };
      }),
      pengeluaran: bacaTabel_('Pengeluaran').filter(function (x) { return String(x.tanggal) >= dari && String(x.tanggal) <= sampai; }).map(function (x) { return { tanggal: x.tanggal, kategori: x.kategori, nominal: N(x.nominal), keterangan: x.keterangan, oleh: x.oleh }; }),
      pelanggan: listPelanggan().slice(0, 500)
    }
  };
}

function exportPdf(d) {
  const L = laporan(d), rp = function (n) { return 'Rp ' + bulat_(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }, k = L.kartu;
  const html = '<html><body style="font-family:Arial,sans-serif;font-size:11px"><h2 style="color:#B8860B;margin:0">' + pengaturan_().NAMA_TOKO + ' — Laporan</h2><div>' + L.dari + ' s/d ' + L.sampai + '</div><br>' +
    '<table border="1" cellpadding="4" style="border-collapse:collapse" width="100%"><tr><td>Omzet</td><td align="right">' + rp(k.omzet) + '</td><td>Transaksi</td><td align="right">' + k.transaksi + '</td></tr>' +
    '<tr><td>Laba kotor</td><td align="right">' + rp(k.laba_kotor) + '</td><td>Pengeluaran</td><td align="right">' + rp(k.pengeluaran) + '</td></tr>' +
    '<tr><td>Stok rusak</td><td align="right">' + rp(k.nilai_rusak) + '</td><td><b>Laba bersih</b></td><td align="right"><b>' + rp(k.laba_bersih) + '</b></td></tr></table><h3>Transaksi</h3>' +
    '<table border="1" cellpadding="3" style="border-collapse:collapse" width="100%"><tr style="background:#F5E6B8"><th>No</th><th>Tanggal</th><th>Pelanggan</th><th>Metode</th><th>Total</th></tr>' +
    L.tabel.transaksi.map(function (t) { return '<tr><td>' + t.no_transaksi + '</td><td>' + t.tanggal + '</td><td>' + t.pelanggan + '</td><td>' + t.metode + '</td><td align="right">' + rp(t.total) + '</td></tr>'; }).join('') + '</table></body></html>';
  const blob = Utilities.newBlob(html, 'text/html', 'l.html').getAs('application/pdf');
  return { nama_berkas: 'Laporan-' + L.dari + '_' + L.sampai + '.pdf', base64: Utilities.base64Encode(blob.getBytes()) };
}

/* ---------- pengeluaran ---------- */
function listPengeluaran() { return bacaTabel_('Pengeluaran').map(function (x) { return { id: x.id, tanggal: x.tanggal, kategori: x.kategori, nominal: N(x.nominal), keterangan: x.keterangan, oleh: x.oleh }; }).sort(function (a, b) { return String(b.tanggal).localeCompare(String(a.tanggal)); }).slice(0, 500); }
function simpanPengeluaran(d, sesi) {
  return withLock_(function () {
    const tgl = String(d.tanggal || hariIni_());
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tgl)) throw galat_('Format tanggal yyyy-mm-dd.');
    tambahBaris_('Pengeluaran', [{ id: uid_('X-'), tanggal: tgl, kategori: teks_(d.kategori, 'Kategori', 1, 40), nominal: bulat_(angka_(d.nominal, 'Nominal', 1, 1000000000)), keterangan: teks_(d.keterangan || '', 'Keterangan', 0, 200), oleh: sesi.username }]);
    catatLog_(sesi.username, 'PENGELUARAN', d.kategori + ' ' + d.nominal);
    return listPengeluaran();
  });
}
function hapusPengeluaran(d, sesi) {
  return withLock_(function () {
    const x = bacaTabel_('Pengeluaran').filter(function (r) { return r.id === d.id; })[0];
    if (!x) throw galat_('Data tidak ditemukan.');
    hapusBaris_('Pengeluaran', x._baris); catatLog_(sesi.username, 'HAPUS_PENGELUARAN', d.id);
    return listPengeluaran();
  });
}
