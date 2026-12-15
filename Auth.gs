/** Auth.gs — login Owner/Kasir (username + PIN), sesi token di CacheService, manajemen pengguna. */

/** PIN disimpan sebagai hash berulang + salt unik per pengguna (bukan teks asli). */
function hashPin_(pin, salt) {
  let h = salt + ':' + pin;
  for (let i = 0; i < 50; i++) h = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h + salt, Utilities.Charset.UTF_8));
  return h;
}

function login(d) {
  const u = String(d.username || '').trim().toLowerCase(), pin = String(d.pin || '');
  if (!u || !pin) throw galat_('Username dan PIN wajib diisi.');
  const cache = CacheService.getScriptCache(), kunci = 'gagal_' + u, n = Number(cache.get(kunci) || 0);
  if (n >= 5) throw galat_('Terlalu banyak percobaan gagal. Coba lagi dalam 5 menit.');
  const user = bacaTabel_('Pengguna').filter(function (x) { return String(x.username).toLowerCase() === u; })[0];
  const ok = user && jadi_(user.aktif) && hashPin_(pin, String(user.salt)) === String(user.pin_hash);
  if (!ok) { cache.put(kunci, String(n + 1), 300); catatLog_(u, 'LOGIN_GAGAL', ''); throw galat_('Username atau PIN salah.'); }
  cache.remove(kunci);
  const token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  cache.put('sesi_' + token, JSON.stringify({ username: user.username, peran: user.peran }), TTL_SESI);
  cache.put('usr_' + user.username, JSON.stringify({ aktif: true, peran: user.peran }), 300);   // pemanasan: request staf pertama tanpa baca Sheets
  catatLog_(user.username, 'LOGIN', '');
  return { token: token, username: user.username, peran: user.peran };
}

function logout(d, sesi) { CacheService.getScriptCache().remove('sesi_' + (d.token || '')); return { ok: true }; }

/** Dipanggil router sebelum setiap fungsi staf: token valid + pengguna masih aktif (status di-cache 5 menit → 0 baca Sheets). */
function cekSesi_(token) {
  const cache = CacheService.getScriptCache(), mentah = token ? cache.get('sesi_' + token) : null;
  if (!mentah) throw galat_('Sesi berakhir. Silakan masuk lagi.', 'SESI');
  const s = JSON.parse(mentah);
  let u = cache.get('usr_' + s.username);
  if (u) u = JSON.parse(u);
  else {
    const user = bacaTabel_('Pengguna').filter(function (x) { return x.username === s.username; })[0];
    u = { aktif: !!user && jadi_(user.aktif), peran: user ? user.peran : '' };
    cache.put('usr_' + s.username, JSON.stringify(u), 300);
  }
  if (!u.aktif) throw galat_('Akun tidak aktif.', 'SESI');
  return { username: s.username, peran: u.peran, token: token };
}

function gantiPin(d, sesi) {
  const user = bacaTabel_('Pengguna').filter(function (x) { return x.username === sesi.username; })[0];
  if (hashPin_(String(d.pin_lama || ''), String(user.salt)) !== String(user.pin_hash)) throw galat_('PIN lama salah.');
  if (!/^\d{6,12}$/.test(String(d.pin_baru || ''))) throw galat_('PIN baru harus 6–12 digit angka.');
  const salt = Utilities.getUuid();
  ubahBaris_('Pengguna', user._baris, { salt: salt, pin_hash: hashPin_(String(d.pin_baru), salt) });
  catatLog_(sesi.username, 'GANTI_PIN', '');
  return { ok: true };
}

function listPengguna() {
  return bacaTabel_('Pengguna').map(function (u) { return { username: u.username, peran: u.peran, aktif: jadi_(u.aktif) }; });
}

function simpanPengguna(d, sesi) {
  return withLock_(function () {
    const username = String(d.username || '').trim().toLowerCase();
    if (!/^[a-z0-9_.]{3,20}$/.test(username)) throw galat_('Username 3–20 karakter (huruf kecil, angka, titik, garis bawah).');
    const peran = d.peran === 'owner' ? 'owner' : 'kasir', aktif = d.aktif === undefined ? true : jadi_(d.aktif);
    const semua = bacaTabel_('Pengguna'), ada = semua.filter(function (x) { return x.username === username; })[0];
    const pin = d.pin ? String(d.pin) : '';
    if (pin && !/^\d{6,12}$/.test(pin)) throw galat_('PIN harus 6–12 digit angka.');
    if (!ada && !pin) throw galat_('PIN wajib diisi untuk pengguna baru.');
    const owner = semua.filter(function (x) { return x.peran === 'owner' && jadi_(x.aktif) && x.username !== username; }).length;
    if (ada && !owner && (peran !== 'owner' || !aktif)) throw galat_('Harus ada minimal satu Owner aktif.');
    const f = { username: username, peran: peran, aktif: aktif };
    if (pin) { f.salt = Utilities.getUuid(); f.pin_hash = hashPin_(pin, f.salt); }
    if (ada) ubahBaris_('Pengguna', ada._baris, f); else tambahBaris_('Pengguna', [f]);
    CacheService.getScriptCache().remove('usr_' + username); // perubahan peran/status berlaku seketika
    catatLog_(sesi.username, ada ? 'UBAH_PENGGUNA' : 'TAMBAH_PENGGUNA', username);
    return listPengguna();
  });
}
