'use strict';
/* ==========================================================================
 * TOKO POJOK BU SUPARTI - Antarmuka (SPA)
 * Prinsip: semua data ada di memori, layar berubah seketika, server menyusul.
 * ======================================================================== */

const S = {
  token: '', u: null, set: {}, v: { b: '', s: '' }, perangkat: '',
  barang: [], peta: new Map(), kategori: [],
  jual: new Map(),      // cache penjualan per rentang tanggal
  lokal: new Map(),     // penjualan & pembatalan dari perangkat ini
  tumpuk: [],           // semua foto nota yang sedang dikerjakan; S.nota = yang sedang dibuka
  beli: null, beliLain: new Map(), alias: [], harga: [], pengguna: [], siapLanjut: false,
  krj: [], hal: '', riwayatHal: [],
  fJual: { q: '', k: '', n: 60 }, fCek: { q: '' }, fBarang: { q: '', k: '', a: 'aktif', n: 50 },
  fRiwayat: { r: 'hari', sts: '', kas: '', dari: '', sampai: '', n: 50 },
  banding: null, fBanding: { q: '', a: 'beda', n: 50 },
  fBeli: { r: 'bulan', sup: '', dari: '', sampai: '', n: 50 },
  fLap: { tab: 'jual', r: '7', dari: '', sampai: '', skala: 'hari', kas: '', sts: '', sup: '', n: 50 },
  nota: null, notaAkhir: null, form: null, bayar: 0
};
const $ = (s, a) => (a || document).querySelector(s);
const $$ = (s, a) => Array.from((a || document).querySelectorAll(s));

/* ---------- 1. Alat bantu ---------- */
const esc = v => String(v === undefined || v === null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ikon = (n, k) => '<svg class="ikon ' + (k || '') + '" aria-hidden="true"><use href="#i-' + n + '"/></svg>';
const fmt = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
const fmtQ = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 3 });
const rp = n => (n < 0 ? '-' : '') + 'Rp' + fmt.format(Math.abs(Math.round(n || 0)));
const qty = n => fmtQ.format(n || 0);
const jt = n => n >= 1e6 ? (Math.round(n / 1e5) / 10).toLocaleString('id-ID') + 'jt' : n >= 1e3 ? Math.round(n / 1e3) + 'rb' : String(Math.round(n));
const keAngka = s => Number(String(s).replace(/[^\d]/g, '')) || 0;
const bulat = n => Math.round(n * 1000) / 1000;
const keDesimal = s => { const x = Number(String(s).trim().replace(',', '.')); return isFinite(x) && x > 0 ? bulat(x) : 0; };
const koma = n => String(n).replace('.', ',');
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => (crypto.getRandomValues(new Uint8Array(1))[0] & 15).toString(16)));
const norm = s => String(s || '').toLowerCase().replace(/(\d)\s+(kg|gr|g|ml|l|lt|ltr|pcs)\b/g, '$1$2').replace(/[^a-z0-9]+/g, ' ').trim();
const rapat = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
const tunda = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const waktuToko = ms => {
  const p = {};
  new Intl.DateTimeFormat('en-GB', { timeZone: S.set.zona || 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date(ms === undefined ? Date.now() : ms)).forEach(x => { p[x.type] = x.value; });
  return p.year + '-' + p.month + '-' + p.day + ' ' + p.hour + ':' + p.minute + ':' + p.second;
};
const hariIni = () => waktuToko().slice(0, 10);
const geser = (t, n) => new Date(Date.parse(t + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const tgl = t => t ? t.slice(8, 10) + '/' + t.slice(5, 7) + '/' + t.slice(0, 4) : '-';
const namaHari = (t, gaya) => new Intl.DateTimeFormat('id-ID', { weekday: gaya || 'short', timeZone: 'UTC' }).format(new Date(t + 'T00:00:00Z'));
const admin = () => !!S.u && S.u.peran === 'ADMIN';
const inisial = n => String(n || '?').split(/\s+/).map(x => x[0]).join('').slice(0, 2).toUpperCase();

/* Penyimpanan browser bisa diblokir (mode samaran), jadi selalu ada cadangan memori. */
const ingatan = {};
const simpanL = (k, v) => { ingatan[k] = v; try { localStorage.setItem('tp_' + k, JSON.stringify(v)); } catch (e) { /* cadangan memori */ } };
const bacaL = (k, d) => { try { const v = localStorage.getItem('tp_' + k); if (v !== null) return JSON.parse(v); } catch (e) { /* cadangan memori */ } return k in ingatan ? ingatan[k] : d; };
const sesiTulis = v => { try { if (v) sessionStorage.setItem('tp_sesi', JSON.stringify(v)); else sessionStorage.removeItem('tp_sesi'); } catch (e) { /* abaikan */ } };
const sesiBaca = () => { try { return JSON.parse(sessionStorage.getItem('tp_sesi')); } catch (e) { return null; } };

function toast(pesan, jenis) {
  const t = $('#toast');
  const d = document.createElement('div');
  d.className = jenis === 'galat' ? 'galat' : jenis === 'info' ? 'info-t' : jenis === 'awas' ? 'awas' : '';
  d.innerHTML = ikon(jenis === 'galat' ? 'circle-alert' : jenis === 'awas' ? 'triangle-alert' : 'circle-check') + '<span></span>';
  d.lastChild.textContent = pesan;
  while (t.children.length > 1) t.firstChild.remove();
  t.append(d);
  // Popover dipasang ulang supaya toast tampil di atas dialog yang terbuka.
  if (t.showPopover) { try { if (t.matches(':popover-open')) t.hidePopover(); t.showPopover(); } catch (e) { /* abaikan */ } }
  setTimeout(() => { d.remove(); if (!t.children.length && t.hidePopover) { try { t.hidePopover(); } catch (e) { /* abaikan */ } } }, jenis === 'galat' ? 5500 : 3000);
}

function dialog(judul, isi, opsi) {
  const o = opsi || {};
  const d = document.createElement('dialog');
  d.setAttribute('aria-label', judul);
  d.innerHTML = '<div class="dlg-atas"><h2>' + esc(judul) + '</h2><button class="tbl-ikon" data-aksi="tutup" aria-label="Tutup">' + ikon('x') + '</button></div><div class="dlg-isi">' + isi + '</div>';
  d.addEventListener('close', () => { d.remove(); if (o.tutup) o.tutup(); });
  d.addEventListener('click', e => { if (e.target === d) d.close(); });
  document.body.append(d);
  d.showModal();
  return d;
}
const tutupSemua = () => $$('dialog').forEach(d => d.close());
function tanya(judul, pesan, ya, bahaya) {
  return new Promise(r => {
    let hasil = false;
    const d = dialog(judul, '<p>' + esc(pesan) + '</p><div class="dua"><button class="tbl" data-aksi="tutup">Tidak Jadi</button><button class="tbl ' + (bahaya ? 'bahaya' : 'utama') + '" data-ya>' + esc(ya) + '</button></div>', { tutup: () => r(hasil) });
    $('[data-ya]', d).onclick = () => { hasil = true; d.close(); };
  });
}
function muat(tbl, ya, teks) {
  if (!tbl) return;
  if (ya) { tbl.dataset.asli = tbl.innerHTML; tbl.classList.add('muat'); tbl.disabled = true; tbl.innerHTML = '<span class="putar"></span>' + esc(teks || 'Menyimpan...'); } else if ('asli' in tbl.dataset) { tbl.innerHTML = tbl.dataset.asli; tbl.classList.remove('muat'); tbl.disabled = false; delete tbl.dataset.asli; }
}
const kosong = (ik, judul, ket, tombol) => '<div class="kosong">' + ikon(ik) + '<b>' + esc(judul) + '</b><span>' + esc(ket || '') + '</span>' + (tombol || '') + '</div>';
const rangka = n => '<div class="tumpuk" aria-label="Memuat">' + '<div class="rangka"></div>'.repeat(n || 3) + '</div>';
const pil = (w, ik, t) => '<span class="pil ' + w + '">' + (ik ? ikon(ik) : '') + esc(t) + '</span>';
const pilStatus = s => s === 'BATAL' ? pil('merah', 'circle-x', 'Batal') : pil('hijau', 'circle-check', 'Selesai');
const opsi = (daftar, nilai) => daftar.map(p => '<option value="' + esc(p[0]) + '"' + (String(p[0]) === String(nilai) ? ' selected' : '') + '>' + esc(p[1]) + '</option>').join('');

/* ---------- 2. Komunikasi server ---------- */
const alamatSiap = () => /^https:\/\/script\.google\.com\/(a\/)?macros\/([\w.-]+\/)?s\/[\w-]+\/exec$/.test(GAS_URL);
async function panggil(aksi, data, batas) {
  const salah = (kode, pesan) => { const e = new Error(pesan); e.kode = kode; return e; };
  if (!alamatSiap()) throw salah('ALAMAT', 'Alamat server belum benar. Isi GAS_URL di berkas js/config.js dengan alamat yang berakhiran /exec.');
  const token = S.token;
  const henti = new AbortController();
  let lama = false;
  const t = setTimeout(() => { lama = true; henti.abort(); }, batas || 60000);
  let teks;
  try {
    // Wajib text/plain: application/json memicu preflight yang ditolak Apps Script.
    const j = await fetch(GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ aksi, token, data: data || {} }), signal: henti.signal, credentials: 'omit', cache: 'no-store' });
    teks = await j.text();
  } catch (e) {
    throw salah('JARINGAN', lama ? 'Server lama merespons. Periksa internet.' : 'Tidak tersambung ke server. Periksa internet.');
  } finally { clearTimeout(t); }
  let r;
  try { r = JSON.parse(teks); } catch (e) { throw salah('JARINGAN', 'Jawaban server tidak terbaca. Coba lagi.'); }
  if (!r || !r.success) {
    if (r && r.kode === 'SESI' && token && token === S.token) keluarPaksa(r.message);
    throw salah(r ? r.kode : 'JARINGAN', r ? r.message : 'Jawaban server kosong.');
  }
  // Ditunda sesaat supaya hasil aksi ini terpasang lebih dulu.
  setTimeout(() => { if (S.token && aksi !== 'sinkron' && r.v && S.v.b && r.v.b !== S.v.b) sinkronNanti(); }, 0);
  return r.data;
}
/** Membangunkan server selagi pengguna mengetik PIN, supaya login lebih cepat. */
const bangunkan = () => { if (alamatSiap()) fetch(GAS_URL, { credentials: 'omit', cache: 'no-store' }).catch(() => {}); };

/* ---------- 3. Data di memori ---------- */
const pengurut = new Intl.Collator('id');
const urutNama = (a, b) => pengurut.compare(a.n, b.n);
function siapkan(b) { b.cari = norm(b.n) + ' ' + rapat(b.n) + ' ' + String(b.bc).toLowerCase(); return b; }
function pasangBarang(daftar) {
  S.barang = daftar.map(siapkan).sort(urutNama);
  segarkanPeta();
}
const isiDaftar = (id, d) => { $(id).innerHTML = Array.from(new Set(d)).filter(Boolean).map(x => '<option value="' + esc(x) + '">').join(''); };
function segarkanPeta() {
  S.peta = new Map(S.barang.map(b => [b.id, b]));
  S.kategori = Array.from(new Set(S.barang.map(b => b.k).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'id'));
  isiDaftar('#dlKategori', S.kategori.concat(['Sembako', 'Minuman', 'Makanan Ringan', 'Makanan Instan', 'Bumbu Dapur', 'Sabun & Cuci', 'Rokok', 'Lainnya']));
  isiDaftar('#dlSatuan', S.barang.map(b => b.s).concat(['pcs', 'bungkus', 'botol', 'sachet', 'kg', 'pouch', 'karung', 'kaleng', 'kotak']));
}
function gantiBarang(daftar) {
  const m = new Map(S.barang.map(b => [b.id, b]));
  [].concat(daftar).forEach(b => m.set(b.id, siapkan(b)));
  S.barang = Array.from(m.values()).sort(urutNama);
  segarkanPeta();
}
function cariBarang(q, k, daftar) {
  const kata = norm(q).split(' ').filter(Boolean);
  const r = rapat(q);
  return (daftar || S.barang).filter(b => (!k || b.k === k) && (!r || b.cari.includes(r) || kata.every(x => b.cari.includes(x))));
}
const cariBarcode = q => { const s = String(q).replace(/\s+/g, ''); return s ? S.barang.find(b => b.bc === s && b.a) : null; };
function saranHarga(hb) {
  if (!(hb > 0)) return 0;
  const p = Number(S.set.pembulatan) || 1;
  return Math.ceil((hb * (1 + (Number(S.set.persen_untung) || 0) / 100) - 0.001) / p) * p;
}
/** Barang yang harga belinya naik setelah harga jual terakhir diubah. */
function perluSesuai() {
  const akhir = new Map();
  S.harga.forEach(r => {
    const x = akhir.get(r.id) || { naik: '', jual: '', r: null };
    if (r.j === 'BELI') { if (r.l > 0 && r.b > r.l && r.w >= x.naik) { x.naik = r.w; x.r = r; } } else if (r.j === 'JUAL' && r.w >= x.jual) x.jual = r.w;
    akhir.set(r.id, x);
  });
  const hasil = [];
  akhir.forEach((x, id) => {
    const b = S.peta.get(id);
    if (b && b.a && x.naik && x.naik > x.jual && b.hj < saranHarga(b.hb)) hasil.push({ b, r: x.r });
  });
  return hasil;
}

/** Penjualan pada rentang tertentu: cache server digabung perubahan perangkat ini. */
const kunciR = (a, z) => a + '_' + z;
function sumberJual(dari, sampai) {
  let c = S.jual.get(kunciR(dari, sampai));
  if (!c) S.jual.forEach(x => { if (!c && x.lengkap && x.dari <= dari && x.sampai >= sampai) c = x; });
  return c;
}
function dataJual(dari, sampai) {
  const c = sumberJual(dari, sampai);
  if (!c) return null;
  const dalam = p => { const t = p.w.slice(0, 10); return t >= dari && t <= sampai; };
  const peta = new Map();
  c.baris.forEach(p => { if (dalam(p)) peta.set(p.id, p); });
  S.lokal.forEach((p, id) => { if (dalam(p)) peta.set(id, Object.assign({}, peta.get(id), p)); });
  const baris = Array.from(peta.values()).sort((a, b) => b.w.localeCompare(a.w));
  let laris = c.laris || [];
  if (c.lengkap) {
    const m = new Map();
    baris.forEach(p => p.sts !== 'BATAL' && (p.it || []).forEach(i => { const l = m.get(i.id) || { id: i.id, n: i.n, q: 0, o: 0 }; l.q = bulat(l.q + i.q); l.o += i.sub; m.set(i.id, l); }));
    laris = Array.from(m.values()).sort((a, b) => b.o - a.o);
  }
  return { baris, laris };
}
const sedangMuat = new Map();
/** Mengembalikan true bila ada data baru dari server. */
function muatJual(dari, sampai) {
  const k = kunciR(dari, sampai);
  const c = sumberJual(dari, sampai);
  if (c && Date.now() - c.ts < 60000) return Promise.resolve(false);
  if (!sedangMuat.has(k)) sedangMuat.set(k, panggil('penjualan', { dari, sampai }).then(d => { simpanJual(d); return true; }).finally(() => sedangMuat.delete(k)));
  return sedangMuat.get(k);
}
function simpanJual(d) {
  if (!S.u) return;
  S.jual.set(kunciR(d.dari, d.sampai), { dari: d.dari, sampai: d.sampai, baris: d.baris, laris: d.laris, lengkap: geser(d.dari, 7) >= d.sampai, ts: Date.now() });
  // Perubahan lokal yang sudah dikenal server tidak perlu disimpan lagi.
  const antre = new Set(bacaAntre().map(o => o.id));
  d.baris.forEach(p => { const l = S.lokal.get(p.id); if (l && !antre.has(p.id) && l.sts === p.sts) S.lokal.delete(p.id); });
}
function ringkas(baris) {
  const r = { omzet: 0, untung: 0, n: 0, batal: 0 };
  baris.forEach(p => { if (p.sts === 'BATAL') r.batal++; else { r.n++; r.omzet += p.tot; r.untung += p.ut || 0; } });
  return r;
}
function rentang(f) {
  const h = hariIni();
  if (f.r === 'hari') return [h, h];
  if (f.r === '7') return [geser(h, -6), h];
  if (f.r === 'bulan') return [h.slice(0, 8) + '01', h];
  return [f.dari || h, f.sampai || h];
}

/* ---------- 4. Antrean: simpan seketika, kirim di latar belakang ---------- */
const bacaAntre = () => bacaL('antre', []);
function tulisAntre(a) { simpanL('antre', a); tampilAntre(); }
function tambahAntre(op) { op.op = uuid(); op.u = S.u.id; op.nama = S.u.nama; const a = bacaAntre(); a.push(op); tulisAntre(a); kirimAntre(); }
let mengirim = false;
let jeda = 0;
let tKirim;
async function kirimAntre() {
  clearTimeout(tKirim);
  if (mengirim || !S.token) return;
  const ops = bacaAntre().filter(o => o.u === S.u.id && !o.gagal).slice(0, 20)
    .map(o => { const k = Object.assign({}, o); delete k.lokal; delete k.nama; return k; });
  if (!ops.length) return;
  mengirim = true;
  let lagi = false;
  try {
    const d = await panggil('antrean', { ops }, 90000);
    jeda = 0;
    const h = new Map(d.hasil.map(r => [r.op, r]));
    const sisa = [];
    bacaAntre().forEach(o => {
      const r = h.get(o.op);
      if (!r) { sisa.push(o); return; }
      if (r.ok) {
        const l = S.lokal.get(o.id);
        if (l) { if (r.no) l.no = r.no; if (r.w) l.w = r.w; if (r.wb) l.wb = r.wb; }
      } else { o.gagal = r.pesan; sisa.push(o); toast('Belum tersimpan: ' + r.pesan, 'galat'); }
    });
    tulisAntre(sisa);
    lagi = !!S.u && sisa.some(o => o.u === S.u.id && !o.gagal);
  } catch (e) {
    if (e.kode !== 'SESI') { jeda = Math.min(jeda ? jeda * 2 : 4000, 60000); tKirim = setTimeout(kirimAntre, jeda); }
  } finally {
    mengirim = false;
  }
  if (lagi) kirimAntre();
}
function tampilAntre() {
  const a = bacaAntre();
  const c = $('#chipAntre');
  const gagal = a.some(o => o.gagal);
  c.hidden = !a.length;
  c.className = 'pil ' + (gagal ? 'merah' : 'kuning');
  c.innerHTML = ikon(gagal ? 'circle-alert' : 'cloud-upload') + (gagal ? 'Perlu dicek' : 'Mengirim ' + a.length);
  c.setAttribute('aria-label', a.length + ' transaksi belum tersimpan di server');
}
function bukaAntrean() {
  const a = bacaAntre();
  const d = dialog('Belum tersimpan di server', a.length ? '<p class="kecil">Transaksi aman di perangkat ini dan dikirim otomatis saat internet tersambung. Jangan menghapus data browser.</p>' +
    a.map(o => '<div class="kartu tumpuk rapat"><div class="baris antara"><b>' + (o.jenis === 'jual' ? 'Penjualan ' : 'Pembatalan ') + esc(o.no || '') + '</b><span>' + (o.total ? rp(o.total) : '') + '</span></div>' +
      (o.gagal ? '<p class="galat">' + esc(o.gagal) + '</p><div class="dua"><button class="tbl" data-ulang="' + esc(o.op) + '">Coba Lagi</button><button class="tbl bahaya-garis" data-buang="' + esc(o.op) + '">Buang</button></div>'
        : '<p class="kecil">' + (S.u && o.u !== S.u.id ? 'Menunggu ' + esc(o.nama) + ' masuk lagi' : 'Sedang dikirim') + '</p>') + '</div>').join('') +
    '<button class="tbl utama" data-kirim>Kirim Sekarang</button>' : '<p>Semua transaksi sudah tersimpan.</p>');
  d.addEventListener('click', async e => {
    const u = e.target.closest('[data-ulang]');
    const b = e.target.closest('[data-buang]');
    if (u) { tulisAntre(bacaAntre().map(o => { if (o.op === u.dataset.ulang) delete o.gagal; return o; })); d.close(); kirimAntre(); }
    if (b && await tanya('Buang transaksi?', 'Data ini tidak akan masuk ke laporan dan tidak bisa dikembalikan.', 'Ya, Buang', true)) {
      const o = bacaAntre().find(x => x.op === b.dataset.buang);
      tulisAntre(bacaAntre().filter(x => x.op !== b.dataset.buang));
      if (o) S.lokal.delete(o.id);
      d.close(); gambar();
    }
    if (e.target.closest('[data-kirim]')) { jeda = 0; kirimAntre(); d.close(); }
  });
}

/* ---------- 5. Login & sesi ---------- */
async function masuk(e) {
  e.preventDefault();
  const nama = $('#loginNama').value.trim();
  const pin = $('#loginPin').value;
  const pesan = (t, k) => { $('#loginPesan').innerHTML = t ? '<div class="info ' + k + '">' + ikon(k === 'kuning' ? 'clock' : 'circle-alert', 'm') + esc(t) + '</div>' : ''; };
  if (!nama || !/^\d{6}$/.test(pin)) { pesan('Isi username dan PIN 6 angka', 'merah'); return; }
  pesan('');
  const t = $('#tblMasuk');
  muat(t, true, 'Membuka toko...');
  try {
    const d = await panggil('login', { username: nama, pin, perangkat: bacaL('perangkat', '') });
    $('#loginPin').value = '';
    S.token = d.token;
    mulai(d);
  } catch (x) {
    pesan(x.message, x.kode === 'KUNCI' ? 'kuning' : 'merah');
  } finally { muat(t, false); }
}
function mulai(d) {
  S.u = d.pengguna; S.set = d.pengaturan; S.v = d.v; S.perangkat = d.perangkat;
  simpanL('perangkat', d.perangkat);
  sesiTulis({ token: S.token });
  S.krj = bacaL('krj_' + S.u.id, []);
  S.lokal.clear(); S.jual.clear();
  bacaAntre().filter(o => o.u === S.u.id && o.lokal).forEach(o => S.lokal.set(o.id, Object.assign({}, S.lokal.get(o.id), o.lokal)));
  pasangBarang(d.barang);
  pasangMenu();
  $('#layarLogin').hidden = true;
  $('#aplikasi').hidden = false;
  S.hal = ''; S.riwayatHal = [];
  buka(admin() ? 'beranda' : 'jual');
  tampilAntre(); tampilLonceng();
  kirimAntre();
  muatLanjutan();
}
async function muatLanjutan() {
  try {
    const d = await panggil('lanjutan', {});
    if (!S.u) return;
    simpanJual(d.jual);
    S.alias = d.alias || []; S.beli = d.beli || null; pasangPemasok();
    if (admin()) { S.harga = d.harga; S.pengguna = d.pengguna; }
    S.siapLanjut = true;
    tampilLonceng();
    S.bandingTs = 0; muatBanding();
    if (S.hal === 'cek') hasilCek();
    if (['beranda', 'riwayat', 'laporan', 'pembelian', 'pengguna'].includes(S.hal) && !$('dialog[open]')) gambar();
  } catch (e) {
    if (e.kode !== 'SESI' && S.token) { toast('Sebagian data belum termuat. Mencoba lagi...', 'awas'); setTimeout(() => S.token && muatLanjutan(), 6000); }
  }
}
function pasangPemasok() { isiDaftar('#dlPemasok', S.alias.map(a => a.s).concat(S.beli ? S.beli.baris.map(n => n.sup) : [])); }
function keluarPaksa(pesan) {
  tutupSemua();
  S.token = ''; S.u = null; sesiTulis(null);
  S.barang = []; S.peta.clear(); S.jual.clear(); S.lokal.clear(); S.harga = []; S.alias = []; S.beli = null; S.banding = null; S.fBanding = { q: '', a: 'beda', n: 50 }; S.beliLain.clear(); hargaLain.clear();
  S.pengguna = []; S.nota = null; S.tumpuk = []; S.siapLanjut = false; S.notaAkhir = null; S.form = null; S.hal = ''; S.fJual.q = S.fJual.k = S.fCek.q = S.fBarang.q = S.fBarang.k = '';
  $$('.hal').forEach(h => { h.innerHTML = ''; h.classList.remove('aktif'); });
  $('#cetak').innerHTML = '';
  $('#aplikasi').hidden = true;
  $('#layarLogin').hidden = false;
  $('#loginPesan').innerHTML = pesan ? '<div class="info kuning">' + ikon('clock', 'm') + esc(pesan) + '</div>' : '';
}
async function keluar() {
  const n = bacaAntre().filter(o => o.u === S.u.id).length;
  if (await tanya('Keluar dari aplikasi?', n ? n + ' transaksi belum tersimpan di server. Transaksi itu baru dikirim setelah Anda masuk lagi di perangkat ini.' : 'Anda perlu memasukkan PIN lagi untuk masuk.', 'Keluar')) keluarPaksa('');
}
let sinkronJalan = false;
async function sinkron() {
  if (sinkronJalan || !S.token) return;
  sinkronJalan = true;
  try {
    const d = await panggil('sinkron', S.v);
    if (!S.u) return;
    if (d.barang) { S.set = d.pengaturan; pasangBarang(d.barang); pasangMerek(); }
    if (d.stok) S.barang.forEach(b => { if (b.id in d.stok) b.st = d.stok[b.id]; });
    S.v = d.v;
    if ((d.barang || d.stok) && !$('dialog[open]')) gambarTenang();
  } catch (e) { /* dicoba lagi pada putaran berikutnya */ } finally { sinkronJalan = false; }
}
const sinkronNanti = tunda(sinkron, 800);

/* ---------- 6. Navigasi (0 ms, tanpa memanggil server) ---------- */
const MENU = {
  beranda: ['Beranda', 'house'], jual: ['Jual', 'calculator'], foto: ['Foto Nota', 'camera'], barang: ['Barang', 'package'],
  cek: ['Cek Harga', 'tag'], riwayat: ['Riwayat', 'receipt-text'], pembelian: ['Pembelian', 'shopping-cart'], banding: ['Banding Harga', 'store'], laporan: ['Laporan', 'chart-column'],
  pengguna: ['Pengguna', 'users'], pengaturan: ['Pengaturan', 'settings'], lainnya: ['Lainnya', 'menu']
};
const HALAMAN_ADMIN = ['beranda', 'barang', 'form', 'laporan', 'pengguna', 'pengaturan'];
function pasangMenu() {
  const sisi = admin() ? ['beranda', 'jual', 'cek', 'foto', 'barang', 'riwayat', 'pembelian', 'banding', 'laporan', 'pengguna', 'pengaturan', 'lainnya'] : ['jual', 'cek', 'foto', 'riwayat', 'pembelian', 'banding', 'lainnya'];
  const bawah = admin() ? ['beranda', 'jual', 'foto', 'barang', 'lainnya'] : ['jual', 'cek', 'foto', 'riwayat', 'lainnya'];
  const tombol = h => '<button data-hal="' + h + '">' + ikon(MENU[h][1]) + MENU[h][0] + '</button>';
  $('#navSisi').innerHTML = sisi.map(tombol).join('');
  $('#navBawah').innerHTML = bawah.map(h => h === 'foto' ? '<button data-hal="foto" class="tonjol"><span>' + ikon('camera') + '</span>Foto Nota</button>' : tombol(h)).join('');
  $('#sisiNama').textContent = S.u.nama;
  $('#sisiPeran').textContent = admin() ? 'Admin Toko' : 'Kasir';
  $('#sisiInisial').textContent = inisial(S.u.nama);
  pasangMerek();
}
function pasangMerek() {
  $$('[data-nama-toko]').forEach(x => { x.textContent = S.set.nama_toko; });
  $('#atasTgl').textContent = namaHari(hariIni(), 'long') + ', ' + tgl(hariIni());
}
const gulir = {};
function buka(h, opsi) {
  const o = opsi || {};
  if (!GAMBAR[h] || (HALAMAN_ADMIN.includes(h) && !admin())) h = 'jual';
  const isi = $('#isi');
  const pindah = S.hal !== h;
  if (S.hal && pindah) {
    gulir[S.hal] = isi.scrollTop;
    if (!o.kembali) { S.riwayatHal.push(S.hal); if (S.riwayatHal.length > 30) S.riwayatHal.shift(); }
  }
  S.hal = h;
  $$('.hal').forEach(x => x.classList.toggle('aktif', x.id === 'hal-' + h));
  const induk = { nota: 'jual', form: 'barang' }[h] || h;
  $$('#navSisi [data-hal], #navBawah [data-hal]').forEach(b => {
    const cocok = b.dataset.hal === induk || (b.dataset.hal === 'lainnya' && b.closest('#navBawah') && !$('#navBawah [data-hal="' + induk + '"]'));
    if (cocok) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  gambar();
  if (pindah) isi.scrollTop = o.kembali ? gulir[h] || 0 : 0;
  if (pindah && !o.kembali) history.pushState({ h }, '');
}
function kembali() { buka(S.riwayatHal.pop() || (admin() ? 'beranda' : 'jual'), { kembali: true }); }
function gambar() {
  if (!S.u || !S.hal) return;
  const el = $('#hal-' + S.hal);
  GAMBAR[S.hal](el);
  tampilBar();
  // Pilihan yang aktif selalu terlihat walau barisnya bisa digeser.
  $$('.chip-deret', el).forEach(d => {
    const c = $('[aria-pressed="true"],[aria-selected="true"]', d);
    if (c && c.offsetLeft + c.offsetWidth > d.offsetLeft + d.clientWidth) d.scrollLeft = c.offsetLeft - d.offsetLeft - 16;
  });
}
/** Menggambar ulang tanpa mengganggu ketikan dan posisi gulir. */
function gambarTenang() {
  if (S.hal === 'jual') { daftarJual(); if (!(document.activeElement && document.activeElement.dataset.qty)) gambarKrj(); tampilBar(); }
  if (S.hal === 'cek') hasilCek();
  if (S.hal === 'barang') tabelBarang();
}
function tampilLonceng() {
  const n = admin() ? perluSesuai().length : 0;
  $('#lonceng').hidden = !admin();
  $('#lonceng i').hidden = !n;
  $('#lonceng').setAttribute('aria-label', n ? n + ' harga jual perlu disesuaikan' : 'Tidak ada pemberitahuan');
}
function bukaLonceng() {
  const d = perluSesuai();
  dialog('Harga jual perlu disesuaikan', d.length ? '<p class="kecil">Harga beli naik, harga jual belum disesuaikan.</p>' + d.slice(0, 50).map(x =>
    '<button class="kartu" data-aksi="ubahBarang" data-id="' + esc(x.b.id) + '"><span class="baris antara"><b class="pecah">' + esc(x.b.n) + '</b>' + ikon('chevron-right', 'm') + '</span><span class="kecil" style="display:block">Beli ' + rp(x.r.l) + ' → ' + rp(x.b.hb) + ' · Jual ' + rp(x.b.hj) + '</span>' + pil('hijau', 'sparkles', 'Saran ' + rp(saranHarga(x.b.hb))) + '</button>').join('')
    : kosong('circle-check', 'Semua harga sudah sesuai', 'Belum ada harga beli yang naik.'));
}

/* ---------- 7. Jual ---------- */
function halJual(el) {
  if (!$('#cariJual', el)) {
    el.innerHTML = '<div><div class="cari"><div class="masukan ikon-kiri">' + ikon('search') + '<input id="cariJual" type="search" enterkeyhint="search" autocomplete="off" aria-label="Cari nama barang atau scan barcode" placeholder="Cari nama atau scan barcode"><button class="tbl-ikon" data-aksi="scanJual" aria-label="Scan barcode dengan kamera">' + ikon('scan-barcode') + '</button></div></div><div class="chip-deret" id="chipJual"></div><div id="daftarJual"></div></div><aside class="panel-keranjang kartu" id="panelKrj" aria-label="Keranjang"></aside>';
  }
  if (S.fJual.k && !S.kategori.includes(S.fJual.k)) S.fJual.k = '';
  $('#cariJual').value = S.fJual.q;
  $('#chipJual').innerHTML = [''].concat(S.kategori).map(k => '<button class="chip" data-aksi="katJual" data-k="' + esc(k) + '" aria-pressed="' + (S.fJual.k === k) + '">' + esc(k || 'Semua') + '</button>').join('');
  daftarJual();
  gambarKrj();
}
function daftarJual() {
  const el = $('#daftarJual');
  if (!el) return;
  const d = cariBarang(S.fJual.q, S.fJual.k).filter(b => b.a);
  el.innerHTML = d.length ? '<div class="daftar">' + d.slice(0, S.fJual.n).map(b =>
    '<article class="kartu brg"><div><p class="brg-n pecah">' + esc(b.n) + '</p><p class="kecil">' + esc(b.s) + '</p>' + (b.hj ? '' : pil('kuning', 'triangle-alert', 'Harga belum diatur')) + (b.st <= 0 ? pil('kuning', 'triangle-alert', 'Stok kosong') : '') +
    '<p class="brg-h">' + (b.hj ? rp(b.hj) : '—') + '</p></div><button class="kotak-plus" data-aksi="tambah" data-id="' + esc(b.id) + '"' + (b.hj ? '' : ' disabled') + ' aria-label="Tambah ' + esc(b.n) + '">' + ikon('plus') + '</button></article>').join('') + '</div>' +
    (d.length > S.fJual.n ? '<button class="tbl penuh" style="margin-top:12px" data-aksi="lagiJual">Tampilkan lagi (' + (d.length - S.fJual.n) + ')</button>' : '')
    : S.barang.length ? kosong('search', 'Barang tidak ditemukan', 'Coba nama lain atau pilih kategori Semua.')
      : kosong('package', 'Belum ada barang', admin() ? 'Mulai dari foto nota belanja.' : 'Minta admin menambahkan barang.', admin() ? '<button class="tbl kuning" data-hal="foto">' + ikon('camera') + 'Foto Nota Pertama</button>' : '');
}
/** Harga selalu diambil dari data barang terbaru, bukan dari saat barang ditambahkan. */
function isiKrj() { return S.krj.map(k => ({ b: S.peta.get(k.id), q: k.q })).filter(x => x.b && x.b.a && x.b.hj > 0); }
const totalKrj = () => isiKrj().reduce((t, x) => t + Math.round(x.q * x.b.hj), 0);
function ubahKrj(id, q) {
  const i = S.krj.findIndex(k => k.id === id);
  if (q <= 0) { if (i >= 0) S.krj.splice(i, 1); } else if (i >= 0) S.krj[i].q = bulat(q); else S.krj.push({ id, q: bulat(q) });
  simpanL('krj_' + S.u.id, S.krj);
  gambarKrj(); tampilBar();
}
const qKrj = id => (S.krj.find(k => k.id === id) || { q: 0 }).q;
function tambahKrj(id, diam) {
  const b = S.peta.get(id);
  if (!b) return;
  if (!b.hj) { toast('Harga ' + b.n + ' belum diatur', 'awas'); return; }
  ubahKrj(id, qKrj(id) + 1);
  if (navigator.vibrate) { try { navigator.vibrate(20); } catch (e) { /* abaikan */ } }
  if (!diam) toast(b.n + ' ditambahkan');
}
function kosongkanKrj() { S.krj = []; simpanL('krj_' + S.u.id, []); }
function htmlKrj(d) {
  return d.length ? d.map(x => { const id = esc(x.b.id); return '<div class="krj"><div class="baris antara"><b class="pecah tebal">' + esc(x.b.n) + '</b><button class="tbl-ikon merah" data-aksi="hapusKrj" data-id="' + id + '" aria-label="Hapus ' + esc(x.b.n) + '">' + ikon('trash-2', 'm') + '</button></div><div class="baris antara"><span class="stepper"><button data-aksi="kurang" data-id="' + id + '" aria-label="Kurangi ' + esc(x.b.n) + '">' + ikon('minus', 'm') + '</button><input data-qty="' + id + '" inputmode="decimal" value="' + koma(x.q) + '" aria-label="Jumlah ' + esc(x.b.n) + '"><button data-aksi="lebih" data-id="' + id + '" aria-label="Tambah ' + esc(x.b.n) + '">' + ikon('plus', 'm') + '</button></span><span class="tebal">' + rp(Math.round(x.q * x.b.hj)) + '</span></div></div>'; }).join('')
    : kosong('shopping-basket', 'Belum ada barang', 'Cari atau scan barang dulu.');
}
function gambarKrj() {
  const d = isiKrj();
  $$('#panelKrj, #lembarKrj').forEach(p => {
    const a = document.activeElement;
    const fokus = a && p.contains(a) && a.dataset.aksi ? '[data-aksi="' + a.dataset.aksi + '"][data-id="' + a.dataset.id + '"]' : '';
    const panel = p.id === 'panelKrj';
    p.innerHTML = (panel ? '<div class="baris antara"><h2>Keranjang (' + d.length + ' barang)</h2>' + (d.length ? '<button class="tautan merah" data-aksi="kosongkan">Kosongkan</button>' : '') + '</div>' : '') + htmlKrj(d) +
      (d.length ? '<div class="baris antara" style="padding:16px 0 12px"><span>Total Bayar</span><span class="total-besar hijau">' + rp(totalKrj()) + '</span></div><button class="tbl kuning penuh" data-aksi="bayar">' + ikon('banknote') + 'Bayar</button>' + (panel ? '' : '<button class="tautan merah" style="display:block;margin:8px auto 0" data-aksi="kosongkan">Kosongkan keranjang</button>') : '');
    const f = fokus && $(fokus, p);
    if (f) f.focus();
  });
}
function tampilBar() {
  const b = $('#barBayar');
  const n = isiKrj().length;
  b.hidden = !(n && (S.hal === 'jual' || S.hal === 'cek'));
  if (!b.hidden) b.innerHTML = '<button data-aksi="lihatKrj" aria-label="Lihat keranjang, ' + n + ' barang">' + ikon('chevron-up') + '<span class="potong">' + n + ' barang · ' + rp(totalKrj()) + '</span></button><button class="tbl kuning" data-aksi="bayar">Bayar</button>';
}

/* ---------- 8. Pembayaran & nota ---------- */
function bukaBayar() {
  const total = totalKrj();
  if (!total) return;
  tutupSemua();
  S.bayar = 0;
  const pecahan = Array.from(new Set([10000, 20000, 50000, 100000].map(x => Math.ceil(total / x) * x))).filter(x => x > total).sort((a, b) => a - b);
  const d = dialog('Pembayaran', '<div class="tengah"><p class="kecil">Total</p><p class="total-besar" style="font-size:40px;line-height:48px">' + rp(total) + '</p></div><label class="kolom"><span>Uang diterima</span><span class="masukan ikon-kiri">' + ikon('banknote') + '<input id="uang" data-uang inputmode="numeric" autocomplete="off" placeholder="Rp0" style="font-size:20px;font-weight:700"></span></label><div class="pilihan-uang"><button class="tbl" data-uangcepat="' + total + '">Uang Pas</button>' + pecahan.map(p => '<button class="tbl" data-uangcepat="' + p + '">' + rp(p) + '</button>').join('') + '</div><div class="kembalian" id="kembalian" aria-live="polite"></div><div class="tumpuk rapat"><button class="tbl utama" data-selesai="cetak">' + ikon('printer') + 'Simpan & Cetak</button><button class="tbl garis" data-aksi="tutup">Kembali</button><button class="tbl polos" data-selesai="saja">Simpan Saja</button></div>');
  const hitung = () => {
    const u = keAngka($('#uang', d).value);
    S.bayar = u;
    const k = $('#kembalian', d);
    k.classList.toggle('kurang', u > 0 && u < total);
    k.innerHTML = u && u < total ? '<p>Uang masih kurang</p><p class="total-besar">' + rp(total - u) + '</p>' : '<p>Kembalian</p><p class="total-besar">' + rp(Math.max(0, u - total)) + '</p>';
    $$('[data-selesai]', d).forEach(b => { b.disabled = u < total; });
    $$('[data-uangcepat]', d).forEach(b => b.setAttribute('aria-pressed', Number(b.dataset.uangcepat) === u));
  };
  // Pendengar global sudah merapikan format Rp; hitung dijalankan setelahnya.
  d.addEventListener('input', () => setTimeout(hitung));
  d.addEventListener('click', e => {
    const c = e.target.closest('[data-uangcepat]');
    const s = e.target.closest('[data-selesai]');
    if (c) { $('#uang', d).value = rp(Number(c.dataset.uangcepat)); hitung(); }
    if (s && !s.disabled) { hitung(); $$('[data-selesai]', d).forEach(b => { b.disabled = true; }); selesaiJual(total, s.dataset.selesai === 'cetak'); }
  });
  $('#uang', d).addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); hitung(); $('[data-selesai="cetak"]', d).click(); } });
  hitung();
  $('#uang', d).focus();
}
/** Nomor unik per perangkat, jadi nota bisa dicetak tanpa menunggu server. */
function nomorNota() {
  const h = hariIni().replace(/-/g, '');
  let u = bacaL('urut', { h: '', n: 0 });
  if (u.h !== h) u = { h, n: 0 };
  u.n++;
  simpanL('urut', u);
  return 'PJ-' + h + '-' + S.perangkat + String(u.n).padStart(3, '0');
}
function selesaiJual(totalLayar, cetak) {
  const isi = isiKrj();
  const total = totalKrj();
  if (total !== totalLayar) { tutupSemua(); toast('Harga baru saja berubah. Periksa totalnya lagi.', 'awas'); gambar(); return; }
  if (!isi.length || S.bayar < total) return;
  const ms = Date.now();
  const p = {
    id: uuid(), no: nomorNota(), w: waktuToko(ms), idk: S.u.id, kas: S.u.nama, tot: total, byr: S.bayar, kem: S.bayar - total, sts: 'SELESAI',
    it: isi.map(x => ({ id: x.b.id, n: x.b.n, q: x.q, h: x.b.hj, sub: Math.round(x.q * x.b.hj) }))
  };
  if (admin()) p.ut = Math.round(isi.reduce((t, x) => t + (x.b.hb > 0 ? Math.round(x.q * x.b.hj) - x.q * x.b.hb : 0), 0));
  const kirim = Object.assign({}, p);
  delete kirim.ut;
  S.lokal.set(p.id, p);
  isi.forEach(x => { x.b.st = bulat(x.b.st - x.q); });
  tambahAntre({ jenis: 'jual', id: p.id, no: p.no, waktu: ms, bayar: p.byr, total, item: p.it.map(i => ({ id: i.id, q: i.q, h: i.h })), lokal: kirim });
  kosongkanKrj();
  S.notaAkhir = p;
  $('#toast').innerHTML = '';
  tutupSemua();
  S.fJual.q = ''; S.fJual.n = 60;
  buka('nota');
  if (cetak) cetakNota(p);
}
function htmlStruk(p, kelas) {
  const s = S.set;
  const lr = (a, b) => '<div class="lr"><span>' + a + '</span><span>' + b + '</span></div>';
  return '<div class="struk ' + (kelas || '') + '"><p class="t nama"><b>' + esc(s.nama_toko) + '</b></p>' + (s.alamat ? '<p class="t">' + esc(s.alamat) + '</p>' : '') + (s.telepon ? '<p class="t">' + esc(s.telepon) + '</p>' : '') +
    '<hr>' + lr('No:', esc(p.no)) + lr('Tgl:', tgl(p.w) + ' ' + p.w.slice(11, 16)) + lr('Kasir:', esc(p.kas)) + '<hr>' + (p.sts === 'BATAL' ? '<p class="cap">BATAL</p>' : '') +
    (p.it || []).map(i => '<p class="pecah">' + esc(i.n) + '</p>' + lr(qty(i.q) + ' x ' + rp(i.h), rp(i.sub))).join('') +
    '<hr>' + lr('<b>Total:</b>', '<b>' + rp(p.tot) + '</b>') + lr('Bayar:', rp(p.byr)) + lr('Kembalian:', rp(p.kem)) + '<hr><p class="t">' + esc(s.catatan_kaki) + '</p></div>';
}
function halNota(el) {
  const p = S.notaAkhir;
  if (!p) { buka('jual', { kembali: true }); return; }
  el.innerHTML = '<div class="sempit"><div class="tengah" style="margin:8px 0 20px"><div class="sukses">' + ikon('circle-check') + '</div><h1>Transaksi berhasil</h1><p>Kembalian <b>' + rp(p.kem) + '</b></p></div>' + htmlStruk(p) +
    '<div class="tumpuk" style="gap:12px;margin-top:24px"><button class="tbl utama" data-aksi="cetakAkhir">' + ikon('printer') + 'Cetak Nota</button><button class="tbl garis" data-hal="jual">' + ikon('shopping-cart') + 'Transaksi Baru</button></div></div>';
}

/* Cetak: dialog browser (semua printer) atau langsung ke aplikasi RawBT di Android */
const caraCetak = () => bacaL('cetak', 'dialog');
function cetakNota(p, lebar) {
  const l = (lebar || S.set.lebar_kertas) === '80' ? 80 : 58;
  if (caraCetak() === 'rawbt') { cetakRawbt(p, l === 80 ? 48 : 32); return; }
  const c = $('#cetak');
  c.className = 'k' + l;
  c.innerHTML = htmlStruk(p, 'kertas');
  // Tinggi kertas dihitung dari isi supaya printer tidak menggulung kertas kosong.
  c.style.cssText = 'display:block;position:absolute;left:-9999px;top:0;width:' + l + 'mm';
  const mm = Math.ceil(c.firstChild.offsetHeight * 25.4 / 96) + 8;
  c.style.cssText = '';
  let g = $('#gayaCetak');
  if (!g) { g = document.createElement('style'); g.id = 'gayaCetak'; document.head.append(g); }
  g.textContent = '@page{size:' + l + 'mm ' + Math.max(mm, l + 1) + 'mm;margin:0}';
  // Jeda singkat agar layar nota tampil dulu sebelum dialog cetak muncul.
  setTimeout(() => { try { window.print(); } catch (e) { toast('Browser menolak mencetak. Coba lewat Chrome.', 'galat'); } }, 50);
}
function barisStruk(p, w) {
  const bersih = s => String(s).replace(/×/g, 'x').normalize('NFKD').replace(/[^\x20-\x7e]/g, '');
  const bungkus = (s, n) => {
    const o = [];
    let b = '';
    bersih(s).split(' ').forEach(k => {
      while (k.length > n) { if (b) { o.push(b); b = ''; } o.push(k.slice(0, n)); k = k.slice(n); }
      if ((b + ' ' + k).trim().length > n) { o.push(b); b = k; } else b = (b + ' ' + k).trim();
    });
    if (b) o.push(b);
    return o;
  };
  const tengah = s => bungkus(s || '', w).map(x => ' '.repeat(Math.floor((w - x.length) / 2)) + x);
  const lr = (a, b) => { a = bersih(a); b = bersih(b); return a + ' '.repeat(Math.max(1, w - a.length - b.length)) + b; };
  const g = '-'.repeat(w);
  const s = S.set;
  return [].concat(tengah(s.nama_toko), tengah(s.alamat), tengah(s.telepon), g, lr('No:', p.no), lr('Tgl:', tgl(p.w) + ' ' + p.w.slice(11, 16)), lr('Kasir:', p.kas), g,
    p.sts === 'BATAL' ? tengah('*** BATAL ***') : [], ...p.it.map(i => bungkus(i.n, w).concat(lr(qty(i.q) + ' x ' + rp(i.h), rp(i.sub)))), g, lr('Total:', rp(p.tot)), lr('Bayar:', rp(p.byr)), lr('Kembalian:', rp(p.kem)), g, tengah(s.catatan_kaki));
}
function cetakRawbt(p, w) {
  const a = document.createElement('a');
  a.href = 'rawbt:base64,' + btoa('\x1b@' + barisStruk(p, w).join('\n') + '\n\n\n\n');
  a.target = '_top';
  document.body.append(a); a.click(); a.remove();
}

/* ---------- 9. Cek harga ---------- */
function halCek(el) {
  if (!$('#cariCek', el)) {
    el.innerHTML = '<div class="sempit tumpuk"><div><h1>Cek Harga</h1><p class="kecil">Cari barang atau scan barcode untuk melihat harga</p></div><div class="masukan ikon-kiri">' + ikon('search') + '<input id="cariCek" type="search" autocomplete="off" style="min-height:56px" placeholder="Cari nama atau barcode..." aria-label="Cari nama barang atau barcode"></div><button class="tbl kuning" data-aksi="scanCek">' + ikon('scan-barcode') + 'Scan Barcode</button><div id="hasilCek"></div></div>';
  }
  $('#cariCek').value = S.fCek.q;
  hasilCek();
}
/** Isi tiap kemasan diambil dari nota pembelian yang pernah disimpan. */
const SAMA_KEMASAN = { dos: 'dus', doos: 'dus', karton: 'dus', kardus: 'dus', ktn: 'dus', krtn: 'dus', krt: 'dus', ctn: 'dus', carton: 'dus', pack: 'pak', pk: 'pak', renteng: 'renceng', rtg: 'renceng', rcg: 'renceng', bal: 'ball', lsn: 'lusin', bh: 'pcs', biji: 'pcs', buah: 'pcs', pc: 'pcs' };
/** "Karton", "ktn", dan "Dus" dianggap kemasan yang sama. */
const kunciKemasan = k => SAMA_KEMASAN[rapat(k)] || rapat(k);
/** Harga jual per kemasan yang diisi sendiri, bila kemasan dan isinya cocok. */
const jualKemasan = (b, k, i) => b && b.hk > 0 && b.ij === i && kunciKemasan(b.kj) === kunciKemasan(k) ? b.hk : 0;
function kemasanBarang(b) {
  const m = new Map();
  const tambah = (k, i, h) => m.set(kunciKemasan(k) + '|' + i, { k: k ? k[0].toUpperCase() + k.slice(1) : 'Kemasan', i, h });
  S.alias.forEach(a => { if (a.id === b.id && a.i > 1) tambah(a.k, a.i, jualKemasan(b, a.k, a.i) || Math.round(b.hj * a.i)); });
  if (b.hk > 0 && b.ij > 1) tambah(b.kj, b.ij, b.hk);
  return Array.from(m.values()).sort((x, y) => x.i - y.i);
}
/** Harga beli terakhir barang ini dari tiap supplier, termurah di atas. */
let memoSup = {};
function supplierBarang(id) {
  if (memoSup.a !== S.banding) {
    const per = new Map();
    (S.banding || []).forEach(x => {
      if (!per.has(x.id)) per.set(x.id, new Map());
      const m = per.get(x.id);
      const k = kunciSup(x.s);
      if (!m.has(k) || x.t >= m.get(k).t) m.set(k, x);
    });
    const m = new Map();
    per.forEach((v, k) => m.set(k, Array.from(v.values()).sort((x, y) => x.hb - y.hb || y.t.localeCompare(x.t))));
    memoSup = { a: S.banding, m };
  }
  return memoSup.m.get(id) || [];
}
const namaKemasan = (x, s) => x.i === 1 ? 'per ' + esc(s) : esc(x.k ? x.k[0].toUpperCase() + x.k.slice(1) : 'Kemasan') + ' isi ' + qty(x.i);
/** Ringkas untuk tabel Data Barang. */
function selKemasan(b) {
  if (!S.banding) return S.bandingGalat ? '—' : '<span class="kecil">Memuat...</span>';
  const d = supplierBarang(b.id);
  return d.length ? '<span class="kmsn">' + d.slice(0, 3).map(x => '<span><b class="tebal">' + rp(x.h) + '</b> <span class="kecil">' + namaKemasan(x, b.s) + '<br>' + esc(x.s) + '</span></span>').join('') + (d.length > 3 ? '<span class="kecil">+' + (d.length - 3) + ' supplier lagi</span>' : '') + '</span>' : '—';
}
/** Lengkap untuk halaman Ubah Barang. */
function kemasanForm() {
  const el = $('#kemasanForm');
  const b = S.form;
  if (!el || !b) return;
  const d = supplierBarang(b.id);
  el.innerHTML = !S.banding ? (S.bandingGalat ? '<p class="galat">' + esc(S.bandingGalat) + '</p>' : rangka(1)) : !d.length ? '<p class="kecil">Belum ada nota pembelian untuk barang ini.</p>'
    : d.map((x, i) => '<div class="krj"><div class="baris antara"><b class="tebal pecah lebar">' + esc(x.s) + '</b>' + (d.length > 1 && !i ? pil('hijau', 'circle-check', 'Termurah') : '') + '</div><div class="baris antara"><span class="kecil">Beli ' + namaKemasan(x, b.s) + '</span><b class="tebal">' + rp(x.h) + '</b></div>' + (x.i === 1 ? '' : '<div class="baris antara"><span class="kecil">Beli per ' + esc(b.s) + '</span><span>' + rp(x.hb) + '</span></div>' + (b.hj ? '<div class="baris antara"><span class="kecil">Jual ' + namaKemasan(x, b.s) + '</span><span>' + rp(jualKemasan(b, x.k, x.i) || b.hj * x.i) + '</span></div>' : '')) + '<p class="kecil">Nota ' + tgl(x.t) + '</p></div>').join('');
}
/** Harga beli di Cek Harga hanya untuk admin; server juga tidak mengirim harga beli barang ke kasir. */
function beliCek(b, kemasan) {
  if (!admin()) return '';
  const baris = (l, h) => '<div class="baris antara"><span class="pecah">' + l + '</span><b class="tebal">' + rp(h) + '</b></div>';
  return '<div class="tumpuk rapat hj"><b class="tebal">Harga beli</b>' + (b.hb ? baris('per ' + esc(b.s), b.hb) + kemasan.map(x => baris(esc(x.k) + ' <span class="kecil">isi ' + qty(x.i) + ' ' + esc(b.s) + '</span>', b.hb * x.i)).join('') : '<p class="kecil">Belum ada harga beli.</p>') + '</div>';
}
function kartuHarga(b) {
  const kemasan = kemasanBarang(b);
  return '<div class="kartu tumpuk" style="padding:24px"><div class="baris antara">' + (b.st <= 0 ? pil('kuning', 'triangle-alert', 'Stok kosong') : '<span></span>') + '<span class="kecil">' + esc(b.bc) + '</span></div><h1 class="pecah">' + esc(b.n) + '</h1>' +
    (b.hj ? '<div><p class="harga-raksasa">' + rp(b.hj) + '</p><p class="kecil">per ' + esc(b.s) + '</p></div>' + (kemasan.length ? '<div class="tumpuk rapat hj"><b class="tebal">Harga per kemasan</b>' + kemasan.map(x => '<div class="baris antara"><span class="pecah">' + esc(x.k) + ' <span class="kecil">isi ' + qty(x.i) + ' ' + esc(b.s) + '</span></span><span class="brg-h">' + rp(x.h) + '</span></div>').join('') + '</div>' : '') + beliCek(b, kemasan) + '<button class="tbl utama" data-aksi="tambahCek" data-id="' + esc(b.id) + '">' + ikon('shopping-cart') + 'Tambah ke Penjualan</button>' : '<p class="info kuning">Harga jual belum diatur</p>' + beliCek(b, kemasan)) + (S.banding && S.banding.some(x => x.id === b.id) ? '<button class="tbl polos" data-aksi="bandingBarang" data-id="' + esc(b.id) + '">' + ikon('store') + 'Bandingkan harga supplier</button>' : '') + '</div>';
}
function hasilCek() {
  const el = $('#hasilCek');
  if (!el) return;
  const q = S.fCek.q;
  const tepat = q && cariBarcode(q);
  const d = tepat ? [tepat] : q ? cariBarang(q).filter(b => b.a) : [];
  el.innerHTML = !q ? kosong('tag', 'Harga tampil di sini', 'Ketik nama barang atau scan barcodenya.') : !d.length ? kosong('search', 'Barang tidak ditemukan', 'Coba nama lain') : d.length === 1 ? kartuHarga(d[0])
    : '<div class="tumpuk" style="gap:12px">' + d.slice(0, 40).map(b => '<button class="kartu baris antara" data-aksi="lihatHarga" data-id="' + esc(b.id) + '" style="display:flex"><span class="lebar"><b class="tebal pecah">' + esc(b.n) + '</b><br><span class="kecil">' + esc(b.s) + (b.hj ? kemasanBarang(b).map(x => '<br>' + esc(x.k) + ' isi ' + qty(x.i) + ': ' + rp(x.h)).join('') : '') + (admin() && b.hb ? '<br>Harga beli: ' + rp(b.hb) : '') + '</span></span><span class="brg-h">' + (b.hj ? rp(b.hj) : '—') + '</span></button>').join('') + '</div>';
}

/* ---------- 10. Scan barcode kamera ---------- */
const muatSkrip = url => new Promise((ok, no) => { const s = document.createElement('script'); s.src = url; s.onload = ok; s.onerror = no; document.head.append(s); });
/** o.untuk: nama barang yang sedang discan, o.abaikan: barcode sebelumnya, o.lewati: tampilkan tombol Lewati. */
const LEWATI = '\u0000lewati';
function pindaiBarcode(o) {
  o = o || {};
  return new Promise(selesai => {
    let aliran = null;
    let lib = null;
    let hidup = true;
    let hasil = '';
    const d = dialog('Scan Barcode', (o.untuk ? '<p class="tengah pecah">Barcode untuk <b>' + esc(o.untuk) + '</b></p>' : '') + '<div class="kamera" id="kotakKamera"><video playsinline muted></video></div><p class="kecil tengah" id="ketKamera">Arahkan garis kuning ke barcode</p><form class="baris"><input inputmode="numeric" placeholder="Atau ketik barcode" aria-label="Ketik barcode"><button class="tbl utama">' + (o.untuk ? 'Pakai' : 'Cari') + '</button></form>' + (o.lewati ? '<button class="tbl polos penuh" data-lewati>Lewati barang ini</button>' : ''), {
      tutup: () => { hidup = false; if (aliran) aliran.getTracks().forEach(t => t.stop()); if (lib) lib.stop().catch(() => {}); selesai(hasil); }
    });
    // Barcode barang sebelumnya diabaikan, karena bisa jadi masih ada di depan kamera.
    const dapat = k => { if (!hidup || !k || String(k).trim() === o.abaikan) return; hasil = String(k).trim(); if (navigator.vibrate) { try { navigator.vibrate(60); } catch (e) { /* abaikan */ } } d.close(); };
    if (o.lewati) $('[data-lewati]', d).onclick = () => { hasil = LEWATI; d.close(); };
    $('form', d).onsubmit = e => { e.preventDefault(); dapat($('form input', d).value); };
    const bawaan = async format => {
      aliran = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } } });
      if (!hidup) { aliran.getTracks().forEach(t => t.stop()); return; }
      const v = $('video', d);
      v.srcObject = aliran;
      await v.play();
      const det = new BarcodeDetector({ formats: format.filter(f => ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39'].includes(f)) });
      const putar = async () => { if (!hidup) return; try { const r = await det.detect(v); if (r.length) { dapat(r[0].rawValue); if (hasil) return; } } catch (e) { /* bingkai belum siap */ } setTimeout(putar, 120); };
      putar();
    };
    const pustaka = async () => {
      if (!window.Html5Qrcode) await muatSkrip('js/html5-qrcode.min.js');
      if (!hidup) return;
      $('#kotakKamera', d).innerHTML = '<div id="kameraLib"></div>';
      const k = new Html5Qrcode('kameraLib');
      await k.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 260, height: 130 } }, dapat, () => {});
      if (hidup) lib = k; else k.stop().catch(() => {});
    };
    (async () => {
      try {
        const format = 'BarcodeDetector' in window ? await BarcodeDetector.getSupportedFormats() : [];
        if (format.includes('ean_13')) await bawaan(format); else await pustaka();
      } catch (e) {
        if (!hidup) return;
        $('#kotakKamera', d).hidden = true;
        $('#ketKamera', d).textContent = 'Kamera tidak bisa dibuka. Izinkan kamera di browser, pakai alat scanner, atau ketik barcodenya.';
        $('form input', d).focus();
      }
    })();
  });
}
async function scanKe(tuju) {
  const k = await pindaiBarcode();
  if (!k || !S.u) return;
  if (tuju === 'cek') { S.fCek.q = k; $('#cariCek').value = k; hasilCek(); return; }
  const b = cariBarcode(k);
  if (b) tambahKrj(b.id); else toast('Barcode ' + k + ' belum terdaftar', 'awas');
}

/* ---------- 11. Riwayat penjualan ---------- */
const PILIH = [['hari', 'Hari Ini'], ['7', '7 Hari'], ['bulan', 'Bulan Ini'], ['pilih', 'Pilih Tanggal']];
function pilihRentang(f, ruang) {
  const kolom = (n, l) => '<label class="kolom"><span>' + l + '</span><input type="date" data-tgl="' + n + '" data-f="' + ruang + '" value="' + esc(f[n]) + '" max="' + hariIni() + '"></label>';
  return '<div class="chip-deret" role="group" aria-label="Pilih tanggal">' + PILIH.map(p => '<button class="chip" data-aksi="rentang" data-f="' + ruang + '" data-r="' + p[0] + '" aria-pressed="' + (f.r === p[0]) + '">' + (p[0] === 'pilih' ? ikon('calendar', 's') : '') + p[1] + '</button>').join('') + '</div>' +
    (f.r === 'pilih' ? '<div class="dua" style="max-width:480px">' + kolom('dari', 'Dari') + kolom('sampai', 'Sampai') + '</div>' : '');
}
const salahRentang = (a, z) => a > z ? 'Tanggal awal melebihi tanggal akhir.' : geser(a, 370) < z ? 'Rentang tanggal paling lama 1 tahun.' : '';
/** Tampilkan data yang ada sekarang juga, lalu segarkan diam-diam di belakang. */
function denganJual(f, halaman) {
  const [a, z] = rentang(f);
  const d = dataJual(a, z);
  if (!S.siapLanjut && !d) return null;
  muatJual(a, z).then(baru => { if (baru && S.hal === halaman && !$('dialog[open]')) gambar(); })
    .catch(e => { if (!d && S.hal === halaman && e.kode !== 'SESI') toast(e.message, 'galat'); });
  return d;
}
const tombolLagi = (n, f, ruang) => n > f.n ? '<button class="tbl penuh" style="margin-top:12px" data-aksi="lagi" data-f="' + ruang + '">Tampilkan lagi (' + (n - f.n) + ')</button>' : '';
const daftarKasir = d => [['', 'Semua Kasir']].concat(Array.from(new Map(d.baris.map(p => [p.idk, p.kas]))));
function halRiwayat(el) {
  const f = S.fRiwayat;
  const salah = salahRentang(...rentang(f));
  const d = salah ? null : denganJual(f, 'riwayat');
  const baris = d ? d.baris.filter(p => (!f.sts || p.sts === f.sts) && (!f.kas || p.idk === f.kas)) : [];
  el.innerHTML = '<div class="kepala"><h1>Riwayat Penjualan</h1></div><div class="tumpuk">' + pilihRentang(f, 'fRiwayat') +
    '<div class="baris" style="flex-wrap:wrap"><div class="chip-deret" style="margin:0;padding:2px" role="group" aria-label="Status">' + [['', 'Semua'], ['SELESAI', 'Selesai'], ['BATAL', 'Batal']].map(s => '<button class="chip" data-aksi="saring" data-f="fRiwayat" data-n="sts" data-v="' + s[0] + '" aria-pressed="' + (f.sts === s[0]) + '">' + s[1] + '</button>').join('') + '</div>' +
    (admin() && d ? '<select data-saring="kas" data-f="fRiwayat" aria-label="Pilih kasir" style="width:auto">' + opsi(daftarKasir(d), f.kas) + '</select>' : '') + '</div>' +
    (salah ? '<p class="info merah">' + salah + '</p>' : !d ? rangka(4) : !baris.length ? kosong('receipt-text', 'Belum ada transaksi', 'Transaksi pada tanggal ini akan tampil di sini.') :
      '<div class="daftar kisi-kartu" style="margin:0">' + baris.slice(0, f.n).map(p => '<button class="kartu" data-aksi="detailJual" data-id="' + esc(p.id) + '"><span class="baris antara"><b class="tebal pecah">' + esc(p.no) + '</b>' + pilStatus(p.sts) + '</span><span class="kecil">' + tgl(p.w) + ' ' + p.w.slice(11, 16) + ' · Kasir: ' + esc(p.kas) + '</span><span class="baris antara" style="border-top:1px solid var(--garis);margin-top:12px;padding-top:12px"><span class="kecil">Total Belanja</span><b class="' + (p.sts === 'BATAL' ? 'coret' : '') + '" style="font-size:20px">' + rp(p.tot) + '</b></span></button>').join('') + '</div>' + tombolLagi(baris.length, f, 'fRiwayat')) + '</div>';
}
function cariJual(id) { let p = null; S.jual.forEach(c => { p = p || c.baris.find(x => x.id === id); }); const l = S.lokal.get(id); return p || l ? Object.assign({}, p, l) : null; }
async function detailJual(id) {
  let p = cariJual(id);
  if (!p) return;
  const bisaBatal = p.sts !== 'BATAL' && (admin() || (p.idk === S.u.id && p.w.slice(0, 10) === hariIni()));
  const isi = () => (p.sts === 'BATAL' ? '<div class="info merah">' + ikon('circle-x', 'm') + '<span>Dibatalkan ' + esc(p.olh || '') + (p.wb ? ', ' + tgl(p.wb) + ' ' + p.wb.slice(11, 16) : '') + '<br>Alasan: ' + esc(p.als || '-') + '</span></div>' : '') + (p.it ? htmlStruk(p) : rangka(2)) +
    (admin() && p.sts !== 'BATAL' ? '<p class="kecil tengah">Perkiraan untung: <b>' + rp(p.ut) + '</b></p>' : '') +
    '<button class="tbl garis" data-cetak' + (p.it ? '' : ' disabled') + '>' + ikon('printer') + 'Cetak Ulang</button>' + (bisaBatal ? '<button class="tbl bahaya-garis" data-batal' + (p.it ? '' : ' disabled') + '>' + ikon('circle-x') + 'Batalkan Transaksi</button>' : '');
  const d = dialog('Detail Transaksi', isi());
  d.addEventListener('click', e => {
    if (!p.it) return;
    if (e.target.closest('[data-cetak]')) cetakNota(p);
    if (e.target.closest('[data-batal]')) { d.close(); dialogBatal(p); }
  });
  if (p.it) return;
  try {
    const it = await panggil('detailJual', { id, tgl: p.w.slice(0, 10) });
    S.jual.forEach(c => c.baris.forEach(x => { if (x.id === id) x.it = it; }));
    p = Object.assign({}, p, { it });
    $('.dlg-isi', d).innerHTML = isi();
  } catch (e) { if (e.kode !== 'SESI') toast(e.message, 'galat'); }
}
function dialogBatal(p) {
  const d = dialog('Batalkan Transaksi?', '<p>' + esc(p.no) + ' · <b>' + rp(p.tot) + '</b></p><form class="tumpuk rapat"><fieldset style="border:0;padding:0;margin:0"><legend class="kecil">Pilih alasan</legend>' + ['Salah input', 'Pembeli batal', 'Lainnya'].map(a => '<label class="centang"><input type="radio" name="als" value="' + a + '">' + a + '</label>').join('') + '</fieldset><label class="kolom" hidden id="kolKet"><span>Keterangan</span><input id="ketBatal" maxlength="100"></label><p class="galat" id="galatBatal" role="alert"></p><div class="dua"><button type="button" class="tbl" data-aksi="tutup">Tidak Jadi</button><button class="tbl bahaya">Ya, Batalkan</button></div></form>');
  const alasan = () => ($('[name=als]:checked', d) || {}).value;
  d.addEventListener('change', () => { $('#kolKet', d).hidden = alasan() !== 'Lainnya'; $('#galatBatal', d).textContent = ''; });
  $('form', d).onsubmit = e => {
    e.preventDefault();
    const a = alasan();
    const ket = a === 'Lainnya' ? $('#ketBatal', d).value.trim() : '';
    if (!a) { $('#galatBatal', d).textContent = 'Pilih alasan pembatalan.'; return; }
    if (a === 'Lainnya' && !ket) { $('#galatBatal', d).textContent = 'Tulis keterangan alasan.'; return; }
    const baru = Object.assign({}, p, { sts: 'BATAL', als: ket ? a + ': ' + ket : a, olh: S.u.nama, wb: waktuToko(), ut: 0 });
    S.lokal.set(p.id, baru);
    p.it.forEach(i => { const b = S.peta.get(i.id); if (b) b.st = bulat(b.st + i.q); });
    tambahAntre({ jenis: 'batal', id: p.id, no: p.no, waktu: Date.now(), alasan: a, ket, lokal: baru });
    d.close(); toast('Transaksi dibatalkan'); gambar();
  };
}

/* ---------- 12. Beranda ---------- */
function grafik(titik, kini) {
  const m = Math.max(1, ...titik.map(t => t.y));
  return '<div class="grafik" role="img" aria-label="Grafik batang: ' + esc(titik.map(t => (t.judul || t.x) + ' ' + rp(t.y)).join(', ')) + '">' + titik.map(t => '<div class="batang' + (t.k === kini ? ' kini' : '') + '" title="' + esc(t.judul || t.x) + ': ' + rp(t.y) + '"><em>' + (titik.length <= 12 && t.y ? jt(t.y) : '') + '</em><i style="height:' + Math.round(t.y / m * 160) + 'px"></i><span>' + esc(t.x) + '</span></div>').join('') + '</div>';
}
function harian(baris, a, z) {
  const m = {};
  baris.forEach(p => { if (p.sts !== 'BATAL') { const t = p.w.slice(0, 10); m[t] = (m[t] || 0) + p.tot; } });
  const o = [];
  for (let t = a; t <= z; t = geser(t, 1)) o.push({ k: t, y: m[t] || 0 });
  return o;
}
const kartuStat = (l, v, ik, w) => '<div class="kartu"><div class="baris antara"><span class="kecil">' + l + '</span><span class="bulat ' + (w || '') + '">' + ikon(ik, 'm') + '</span></div><b class="' + (w === 'merah' ? 'merah' : l === 'Perkiraan Untung' ? 'hijau' : '') + '">' + v + '</b></div>';
const statPenjualan = (r, omzet) => '<div class="stat">' + kartuStat(omzet, rp(r.omzet), 'banknote') + kartuStat('Perkiraan Untung', rp(r.untung), 'trending-up') + kartuStat('Jumlah Transaksi', r.n, 'receipt-text', 'biru') + kartuStat('Transaksi Batal', r.batal, 'circle-x', 'merah') + '</div>';
const rangkaStat = '<div class="stat">' + '<div class="rangka" style="min-height:110px"></div>'.repeat(4) + '</div>';
function halBeranda(el) {
  const h = hariIni();
  const a = geser(h, -6);
  const d = denganJual({ r: '7' }, 'beranda');
  const jam = Number(waktuToko().slice(11, 13));
  const sapa = jam < 11 ? 'pagi' : jam < 15 ? 'siang' : jam < 18 ? 'sore' : 'malam';
  const n = perluSesuai().length;
  const kepala = '<div class="kepala"><div><h1>Selamat ' + sapa + '!</h1><p class="kecil">Ringkasan toko hari ini</p></div><span class="chip tgl-chip">' + ikon('calendar', 's') + tgl(h) + '</span></div>';
  const foto = '<button class="kartu aksi-foto" data-hal="foto"><span class="bulat">' + ikon('camera') + '</span><span class="lebar"><b>Foto Nota Belanja</b><small>Perbarui harga beli dari nota supplier</small></span>' + ikon('arrow-right') + '</button>';
  if (!d) { el.innerHTML = kepala + '<div class="tumpuk">' + rangkaStat + foto + '<div class="rangka" style="min-height:280px"></div></div>'; return; }
  const tt = harian(d.baris, a, h);
  const rata = tt.reduce((t, x) => t + x.y, 0) / 7;
  el.innerHTML = kepala + '<div class="tumpuk">' + statPenjualan(ringkas(d.baris.filter(p => p.w.slice(0, 10) === h)), 'Omzet Hari Ini') + foto +
    (n ? '<button class="info kuning" style="width:100%;text-align:left;align-items:center" data-aksi="bukaLonceng">' + ikon('triangle-alert') + '<span class="lebar"><b>' + n + ' barang perlu dicek</b><br>Harga beli naik, harga jual belum disesuaikan</span>' + ikon('chevron-right') + '</button>' : '') +
    '<div class="dua-kolom tumpuk"><div class="kartu"><h2>Penjualan 7 Hari Terakhir</h2><p class="kecil">Rata-rata ' + rp(rata) + ' / hari</p>' + grafik(tt.map(t => ({ k: t.k, y: t.y, x: namaHari(t.k), judul: tgl(t.k) })), h) + '</div><div class="kartu"><div class="baris antara"><div><h2>Barang Terlaris</h2><p class="kecil">7 hari terakhir</p></div><button class="tautan" data-aksi="keLaris">Lihat Semua</button></div>' +
    (d.laris.length ? d.laris.slice(0, 5).map((l, i) => '<div class="peringkat"><span class="no">' + (i + 1) + '</span><span class="lebar"><b class="tebal pecah">' + esc(l.n) + '</b><br><span class="kecil">' + qty(l.q) + ' terjual</span></span><span class="tebal">' + rp(l.o) + '</span></div>').join('') : kosong('shopping-basket', 'Belum ada penjualan', 'Penjualan akan tampil di sini.')) + '</div></div></div>';
}

/* ---------- 13. Foto nota -> periksa -> simpan ---------- */
const BIJI = /^(pcs|pc|biji|buah|bh|kg)$/i;
const langkah = n => '<div class="kartu langkah">' + ['Foto', 'Periksa', 'Selesai'].map((t, i) => '<span class="' + (i + 1 <= n ? 'ya' : '') + '"><i>' + (i + 1 < n ? ikon('check', 's') : i + 1) + '</i>' + t + '</span>').join('<hr>') + '</div>';
function halFoto(el) {
  const N = S.nota;
  if (N && N.tahap === 'periksa') { halPeriksa(el); return; }
  if (N && N.tahap === 'selesai') {
    const r = N.hasil;
    el.innerHTML = '<div class="sempit tumpuk">' + langkah(3) + '<div class="kartu tengah tumpuk" style="padding:32px 16px"><div class="sukses">' + ikon('circle-check') + '</div><h1>Nota tersimpan</h1><p>' + (r.ulang ? 'Nota ini sudah tersimpan sebelumnya.' : r.diperbarui + ' harga diperbarui, ' + r.baru + ' barang baru ditambahkan') + '</p>' + (r.notaLama ? '<p class="info kuning">Tanggal nota ini lebih lama, jadi ' + r.notaLama + ' harga beli tidak diubah.</p>' : '') + (sisaNota() ? '<button class="tbl utama" data-aksi="notaLanjut">' + ikon('arrow-right') + 'Lanjut Nota Berikutnya (' + sisaNota() + ' lagi)</button>' : '<button class="tbl kuning" data-aksi="notaBaru">' + ikon('camera') + 'Foto Nota Lagi</button>') + (admin() ? '<button class="tbl garis" data-hal="barang">Lihat Data Barang</button>' : '<button class="tbl garis" data-hal="pembelian">Lihat Riwayat Pembelian</button>') + '</div></div>';
    return;
  }
  let isi;
  if (!N) {
    isi = '<div class="kartu tumpuk"><div class="jatuh">' + ikon('camera') + '<h2>Foto Nota Belanja</h2><p class="kecil">Ambil foto nota supplier untuk memperbarui harga beli dan data barang secara otomatis.</p></div><button class="tbl utama" data-aksi="ambilFoto">' + ikon('camera') + 'Ambil Foto</button><button class="tbl garis" data-aksi="pilihFoto">' + ikon('images') + 'Pilih dari Galeri <span class="kecil">(bisa beberapa)</span></button><button class="tbl polos" data-aksi="manual">Isi Manual tanpa Foto</button></div><div class="info" style="align-items:center"><span class="bulat" style="background:var(--kuning);color:#1F2937">' + ikon('lightbulb') + '</span>Nota rata, terang, dan semua tulisan terlihat</div>' +
      (S.set.ai ? '' : !admin() ? '<div class="info kuning">' + ikon('triangle-alert') + '<span class="lebar">Pembaca Nota AI belum diatur. Minta admin mengaturnya, atau isi nota secara manual.</span></div>' : '<button class="info kuning" style="align-items:center;text-align:left;width:100%" data-hal="pengaturan">' + ikon('triangle-alert') + '<span class="lebar">Pembaca Nota AI belum diatur. Ketuk untuk mengisi kunci API, atau isi nota secara manual.</span></button>');
  } else {
    const baca = N.tahap === 'baca' || N.tahap === 'antre';
    isi = '<div class="kartu tumpuk"><div class="foto-pratinjau ' + (baca ? 'pindai' : '') + '"><img src="' + N.foto + '" alt="Foto nota"></div>' +
      (baca ? '<div class="tengah" role="status"><h2>' + (N.tahap === 'antre' ? 'Menunggu giliran dibaca...' : 'Sedang membaca nota...') + '</h2><p class="kecil">Tunggu sebentar. Anda boleh membuka menu lain.</p></div>'
        : (N.galat ? '<div class="info merah">' + ikon('circle-alert') + '<span><b>Nota gagal dibaca</b><br>' + esc(N.galat) + '</span></div><button class="tbl utama" data-aksi="bacaNota">' + ikon('refresh-cw') + 'Coba Lagi</button><button class="tbl garis" data-aksi="manual">Isi Manual</button>' : '<button class="tbl utama" data-aksi="bacaNota">' + ikon('sparkles') + 'Baca Nota</button>') + '<button class="tbl" data-aksi="gantiFoto">' + (S.tumpuk.length > 1 ? 'Buang Foto Ini' : 'Ganti Foto') + '</button>') + '</div>';
  }
  el.innerHTML = '<div class="sempit tumpuk">' + langkah(1) + isi + '</div>';
}
/* Beberapa foto sekaligus: tiap foto = satu nota, dibaca bergiliran di latar belakang. */
const MAKS_FOTO = 20;
const sisaNota = () => S.tumpuk.filter(n => n.tahap !== 'selesai').length;
function stripNota(el) {
  const lama = $('#stripNota');
  if (lama) lama.remove();
  if (S.tumpuk.length < 2) return;
  const tanda = { antre: ['clock', 'menunggu'], baca: ['refresh-cw', 'dibaca...'], foto: ['camera', 'belum dibaca'], siap: ['circle-check', 'siap diperiksa'], periksa: ['pencil', 'diperiksa'], selesai: ['check', 'tersimpan'] };
  el.insertAdjacentHTML('afterbegin', '<div id="stripNota" class="tumpuk rapat" style="margin-bottom:16px"><p class="kecil" role="status">' + S.tumpuk.filter(n => n.tahap === 'selesai').length + ' dari ' + S.tumpuk.length + ' nota tersimpan</p><div class="chip-deret" role="group" aria-label="Pilih nota">' +
    S.tumpuk.map((n, i) => { const t = n.galat ? ['circle-alert', 'gagal dibaca'] : tanda[n.tahap]; return '<button class="chip" data-aksi="bukaNota" data-i="' + i + '" aria-pressed="' + (n === S.nota) + '">' + ikon(t[0], 's') + 'Nota ' + (i + 1) + ' · ' + t[1] + '</button>'; }).join('') +
    '<button class="chip" data-aksi="pilihFoto">' + ikon('plus', 's') + 'Tambah Foto</button></div></div>');
}
const segarStrip = () => { if (S.hal === 'foto') stripNota($('#hal-foto')); };
/** Hasil bacaan baru dicocokkan saat nota dibuka, supaya barang baru dari nota sebelumnya ikut dikenali. */
function siapkanNota(N) {
  if (N.tahap === 'siap') {
    N.tahap = 'periksa';
    N.baris = N.mentah.map(b => cocokkan({ kunci: uuid(), namaNota: b.nama, bc: b.barcode, jumlah: b.jumlah, kemasan: b.kemasan, isi: b.isi, harga: b.harga, subtotal: b.subtotal }));
    delete N.mentah;
  } else if (N.tahap === 'periksa') {
    N.baris.forEach(x => { const b = x.status === 'BARU' && S.barang.find(y => rapat(y.n) === rapat(x.baru.n)); if (b) { const kode = x.kode; pakaiBarang(x, b); if (kode) x.kode = kode; } });
  }
}
function bukaNota(N) {
  if (!N || N === S.nota) return;
  if (S.nota && S.nota.simpan) { toast('Tunggu, nota sedang disimpan', 'info'); return; }
  S.nota = N;
  siapkanNota(N);
  gambar(); $('#isi').scrollTop = 0;
}
/** Nota berikutnya yang belum tersimpan; yang sudah siap diperiksa didahulukan. */
const notaBerikut = () => S.tumpuk.find(n => n.tahap === 'periksa' || n.tahap === 'siap') || S.tumpuk.find(n => n.tahap !== 'selesai') || null;
/** Membuang nota yang sedang dibuka, lalu pindah ke nota lain bila ada. */
function buangNota() {
  if (S.nota.simpan) { toast('Tunggu, nota sedang disimpan', 'info'); return; }
  lepasFoto();
  const i = S.tumpuk.indexOf(S.nota);
  S.tumpuk = S.tumpuk.filter(n => n !== S.nota);
  S.nota = null;
  if (!sisaNota()) S.tumpuk = [];
  const N = S.tumpuk[i] && S.tumpuk[i].tahap !== 'selesai' ? S.tumpuk[i] : notaBerikut();
  if (N) bukaNota(N); else gambar();
}
async function terimaFoto(berkas) {
  const semua = Array.from(berkas);
  const tambah = S.tumpuk.length > 1;
  const muatan = tambah ? MAKS_FOTO - S.tumpuk.length : MAKS_FOTO;
  if (semua.length > muatan) toast('Paling banyak ' + MAKS_FOTO + ' foto sekaligus. ' + (semua.length - Math.max(muatan, 0)) + ' foto tidak ikut.', 'awas');
  if (semua.length > 1) toast('Menyiapkan foto...', 'info');
  const u = S.u;
  let gagal = 0;
  const baru = [];
  for (const b of semua.slice(0, Math.max(muatan, 0))) {
    try { baru.push({ tahap: 'foto', id: uuid(), foto: await kecilkan(b), idFoto: '' }); } catch (e) { gagal++; }
  }
  if (S.u !== u) return;
  if (gagal) toast(semua.length > 1 ? gagal + ' foto tidak bisa dibuka' : 'Foto tidak bisa dibuka. Pilih foto lain.', 'galat');
  if (!baru.length) return;
  if (tambah && S.tumpuk.length > 1) S.tumpuk = S.tumpuk.concat(baru); else { S.tumpuk = baru; S.nota = baru[0]; }
  if (S.tumpuk.length > 1 && S.set.ai) baru.forEach(n => { n.tahap = 'antre'; });
  if (S.hal === 'foto') { if (S.nota === baru[0] || S.nota.tahap === 'selesai') gambar(); else segarStrip(); }
  jalankanBaca();
}
function pilihBerkas(kamera) {
  const i = document.createElement('input');
  i.type = 'file'; i.accept = 'image/*'; i.id = 'berkasNota'; i.hidden = true;
  if (kamera) i.setAttribute('capture', 'environment'); else i.multiple = true;
  $$('#berkasNota').forEach(x => x.remove());
  document.body.append(i);
  i.onchange = () => { i.remove(); if (i.files.length) terimaFoto(i.files); };
  i.click();
}
function kecilkan(berkas) {
  return new Promise((ok, no) => {
    const u = URL.createObjectURL(berkas);
    const g = new Image();
    g.onload = () => {
      const s = Math.min(1, 1600 / Math.max(g.naturalWidth, g.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(g.naturalWidth * s); c.height = Math.round(g.naturalHeight * s);
      const x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(g, 0, 0, c.width, c.height);
      URL.revokeObjectURL(u);
      ok(c.toDataURL('image/jpeg', 0.82));
    };
    g.onerror = no;
    g.src = u;
  });
}
function bacaNota() { S.nota.tahap = 'antre'; S.nota.galat = ''; jalankanBaca(); gambar(); }
let sedangBaca = false;
async function jalankanBaca() {
  if (sedangBaca) return;
  sedangBaca = true;
  try {
    for (let N = S.tumpuk.find(n => n.tahap === 'antre'); N; N = S.tumpuk.find(n => n.tahap === 'antre')) await bacaSatu(N);
  } finally { sedangBaca = false; }
}
async function bacaSatu(N) {
  N.tahap = 'baca'; N.galat = '';
  if (S.nota === N && S.hal === 'foto') gambar(); else segarStrip();
  const masih = () => S.tumpuk.includes(N) && N.tahap === 'baca';
  try {
    const d = await panggil('bacaNota', { foto: N.foto, idFoto: N.idFoto || '' }, 150000);
    if (!masih()) { if (S.u && !S.tumpuk.includes(N)) panggil('buangFoto', { idFoto: d.idFoto }).catch(() => {}); return; }
    N.idFoto = d.idFoto;
    if (d.gagal) throw new Error(d.gagal);
    const n = d.nota;
    Object.assign(N, { tahap: 'siap', supplier: n.supplier, tgl: n.tanggal && n.tanggal <= hariIni() ? n.tanggal : '', no: n.no, total: n.total, mentah: n.barang });
  } catch (e) {
    if (!masih() || e.kode === 'SESI') return;
    N.tahap = 'foto'; N.galat = e.message;
  }
  if (S.nota === N) siapkanNota(N);
  if (S.hal !== 'foto') {
    if (S.tumpuk.length < 2) { if (N.galat) toast('Nota gagal dibaca', 'galat'); else toast('Nota selesai dibaca. Buka Foto Nota untuk memeriksa.', 'info'); } else if (!S.tumpuk.some(n => n.tahap === 'antre')) {
      const g = S.tumpuk.filter(n => n.galat).length;
      toast('Semua foto nota selesai dibaca' + (g ? ', ' + g + ' gagal' : '') + '. Buka Foto Nota untuk memeriksa.', g ? 'awas' : 'info');
    }
  } else if (S.nota === N) { gambar(); $('#isi').scrollTop = 0; } else segarStrip();
}
function isiManual() {
  const N = S.nota || { id: uuid(), foto: '', idFoto: '' };
  Object.assign(N, { tahap: 'periksa', supplier: '', tgl: hariIni(), no: '', total: 0, baris: [], galat: '' });
  if (!S.tumpuk.includes(N)) S.tumpuk = [N];
  S.nota = N; gambar(); $('#isi').scrollTop = 0;
}
const barisKosong = () => ({ kunci: uuid(), namaNota: '', status: 'CEK', idBarang: '', jumlah: 1, kemasan: '', isi: 0, harga: 0, subtotal: 0, baru: null });

/** Urutan pencocokan: barcode, alias tersimpan, nama sama persis, lalu nama mirip. */
function cocokkan(r) {
  const sup = rapat(S.nota.supplier);
  const nama = rapat(r.namaNota);
  r.baru = null; r.idBarang = '';
  const calon = S.alias.filter(a => rapat(a.n) === nama && S.peta.has(a.id));
  const sesama = calon.filter(a => rapat(a.s) === sup);
  const alias = sesama.find(a => rapat(a.k) === rapat(r.kemasan)) || sesama[0];
  const lain = Array.from(new Set(calon.map(a => a.id)));
  const lama = (r.bc && S.barang.find(b => b.bc === r.bc)) || (alias && S.peta.get(alias.id)) || (lain.length === 1 && S.peta.get(lain[0])) || S.barang.find(b => rapat(b.n) === nama);
  if (lama) { r.idBarang = lama.id; r.status = 'LAMA'; } else {
    const m = S.barang.map(b => ({ b, s: mirip(r.namaNota, b.n) })).sort((a, b) => b.s - a.s)[0];
    if (m && m.s >= 0.5) { r.idBarang = m.b.id; r.status = 'CEK'; } else { r.status = 'BARU'; r.baru = barangBaru(r); }
  }
  ingatIsi(r);
  return r;
}
/**
 * Melengkapi kemasan, isi, dan harga kemasan yang kosong dari pembelian terakhir barang itu.
 * Supplier yang sama didahulukan. Angka dari nota atau yang diketik tidak pernah ditimpa.
 * r.oto mencatat kolom yang terisi otomatis, r.tetap kolom yang sudah diubah pengguna.
 */
function ingatIsi(r) { r.tetap = {}; isiOtomatis(r); }
/** Pembelian barang ini: nota sebulan terakhir (semua kemasan) ditambah harga terakhir tiap supplier. */
function riwayatBeli(id) {
  const d = [];
  (S.beli ? S.beli.baris : []).forEach(n => n.it.forEach(i => { if (i.id === id) d.unshift({ s: n.sup, t: n.tgl, k: i.k, i: i.i, h: i.h }); }));
  return d.concat(supplierBarang(id));
}
function isiOtomatis(r) {
  const o = r.oto || {};
  const tetap = r.tetap || (r.tetap = {});
  if (o.kemasan) r.kemasan = '';
  if (o.isi) r.isi = 0;
  if (o.harga) r.harga = 0;
  r.oto = {};
  const pakai = (n, v) => { if (!r[n] && !tetap[n] && v) { r[n] = v; r.oto[n] = true; } };
  const sup = kunciSup(S.nota.supplier);
  const milik = x => kunciSup(x.s) === sup ? 1 : 0;
  const beli = r.idBarang ? riwayatBeli(r.idBarang).sort((x, y) => milik(y) - milik(x) || y.t.localeCompare(x.t)) : [];
  const x = beli.find(b => (!r.kemasan || kunciKemasan(b.k) === kunciKemasan(r.kemasan)) && (!r.isi || b.i === r.isi));
  if (x && !(tetap.kemasan && !r.kemasan)) { pakai('kemasan', x.k); pakai('isi', x.i); if (r.isi === x.i) pakai('harga', x.h); }
  if (r.oto.kemasan || r.oto.harga || r.oto.isi) r.oto.dari = x;
  const b = S.peta.get(r.idBarang);
  if (b && b.ij > 1 && !beli.length && !r.isi && (!r.kemasan || kunciKemasan(r.kemasan) === kunciKemasan(b.kj)) && !(tetap.kemasan && !r.kemasan)) { pakai('kemasan', b.kj); pakai('isi', b.ij); }
  if (!r.isi && r.kemasan) {
    const a = r.idBarang ? S.alias.filter(y => y.id === r.idBarang && kunciKemasan(y.k) === kunciKemasan(r.kemasan)).pop() : null;
    pakai('isi', a ? a.i : BIJI.test(r.kemasan.trim()) ? 1 : kunciKemasan(r.kemasan) === 'lusin' ? 12 : 0);
  }
  // Belum pernah dibeli lewat nota: pakai harga beli di Data Barang.
  if (b && b.hb && !beli.length && r.isi) { pakai('harga', Math.round(b.hb * r.isi)); if (r.oto.harga) r.oto.data = true; }
}
/** Dipakai saat kemasan atau isi diubah: kolom lain disegarkan tanpa memindah kursor. */
function segarkanOtomatis(r, n) {
  if (n === 'isi' && r.oto) r.oto.kemasan = false; // kemasan yang sudah tampil tetap dipakai
  const rupa = () => JSON.stringify([r.kemasan, r.isi, r.harga, ketOtomatis(r)]);
  const awal = rupa();
  isiOtomatis(r);
  if (rupa() === awal) return; // menggambar ulang tanpa perlu bisa menelan ketukan tombol
  const k = $('#kartuNota [data-kunci="' + r.kunci + '"]');
  if (k) [['kemasan', r.kemasan], ['isi', r.isi ? koma(r.isi) : ''], ['harga', r.harga ? rp(r.harga) : '']].forEach(p => { const i = $('[data-baris="' + p[0] + '"]', k); if (i.value !== p[1]) i.value = p[1]; });
  hitungNota();
}
function ketOtomatis(r) {
  const o = r.oto || {};
  const n = [['kemasan', 'kemasan'], ['isi', 'isi'], ['harga', 'harga']].filter(p => o[p[0]]).map(p => p[1]);
  if (!(o.dari || o.data) || !n.length) return '';
  const t = n.length > 1 ? n.slice(0, -1).join(', ') + ' dan ' + n[n.length - 1] : n[0];
  return '<p class="info">' + ikon('sparkles', 's') + '<span>' + t[0].toUpperCase() + t.slice(1) + ' diisi otomatis dari ' + (o.dari ? 'nota ' + tgl(o.dari.t) + ' (' + esc(o.dari.s) + ')' : 'Data Barang') + '.' + (o.harga ? ' <b>Cek lagi harganya.</b>' : '') + '</span></p>';
}
const barangBaru = r => ({ n: r.namaNota, k: '', s: BIJI.test(r.kemasan.trim()) ? r.kemasan.trim().toLowerCase() : 'pcs', bc: r.bc || '' });
/** Nilai kemiripan 0-1. Mengenali singkatan seperti "Grg" untuk "Goreng". */
const singkat = (p, q) => { if (p.length < 2 || p[0] !== q[0] || /\d/.test(p + q)) return false; let i = 0; for (const c of q) if (c === p[i]) i++; return i === p.length; };
function mirip(a, b) {
  const x = norm(a).split(' ').filter(Boolean);
  const y = norm(b).split(' ').filter(Boolean);
  if (!x.length || !y.length) return 0;
  const sisa = y.slice();
  let n = 0;
  x.forEach(p => {
    let i = sisa.indexOf(p);
    let v = 1;
    if (i < 0) { i = sisa.findIndex(q => singkat(p, q) || singkat(q, p)); v = 0.85; }
    if (i >= 0) { n += v; sisa.splice(i, 1); }
  });
  const ukuran = t => t.find(k => /^\d+(kg|gr|g|ml|l|lt|ltr)$/.test(k));
  let s = 2 * n / (x.length + y.length);
  if (ukuran(x) && ukuran(y) && ukuran(x) !== ukuran(y)) s *= 0.6;
  return s;
}
/* Barcode per baris. r.kode hanya terisi bila diketik atau discan; selain itu dipakai barcode barangnya. */
const bersihKode = k => String(k || '').replace(/\s+/g, '');
function kodeBaris(r) {
  if (r.kode !== undefined && r.kode !== null) return bersihKode(r.kode);
  const b = S.peta.get(r.idBarang);
  return r.status === 'BARU' ? r.baru.bc || '' : b ? b.bc : '';
}
const pemilikKode = r => { const k = bersihKode(r.kode); return k ? S.barang.find(b => b.bc === k && (r.status === 'BARU' || b.id !== r.idBarang)) : null; };
function pakaiBarang(r, b) { r.idBarang = b.id; r.status = 'LAMA'; r.baru = null; r.kode = null; delete r.hjk; if (!r.namaNota) r.namaNota = b.n; ingatIsi(r); }
/** Dijalankan setelah satu barcode selesai diketik atau discan. */
function prosesKode(r) {
  const k = bersihKode(r.kode);
  if (!k) { hitungNota(); return; }
  const milik = S.barang.find(b => b.bc === k);
  if (milik && r.status !== 'LAMA') { pakaiBarang(r, milik); toast('Barcode dikenali: ' + milik.n, 'info'); gantiKartu(r); } else if (!milik && r.status === 'CEK' && !r.idBarang) { r.status = 'BARU'; r.baru = barangBaru(r); gantiKartu(r); } else hitungNota();
}
function keBarcodeBerikut(r) {
  const n = S.nota.baris[S.nota.baris.indexOf(r) + 1];
  const i = n && $('#kartuNota [data-kunci="' + n.kunci + '"] [data-baris="kode"]');
  if (!i) { toast('Barcode terakhir selesai'); return; }
  i.focus({ preventScroll: true });
  i.select();
  i.scrollIntoView({ block: 'center' });
}
function selesaiKode(t) {
  clearTimeout(ketik.tunda);
  ketik = { el: null, n: 0, akhir: 0 };
  const r = barisDari(t);
  prosesKode(r);
  keBarcodeBerikut(r);
}
/* Alat scanner mengetik sangat cepat. Bila alatnya tidak mengirim Enter, jeda sesaat dianggap selesai. */
let ketik = { el: null, n: 0, akhir: 0 };
let kodeOtomatis = 0;
function catatKetikan(t, e) {
  const kini = performance.now();
  clearTimeout(ketik.tunda);
  if (e.inputType !== 'insertText') { ketik = { el: null, n: 0, akhir: 0 }; return; }
  if (ketik.el !== t || kini - ketik.akhir > 80) ketik = { el: t, n: 0, akhir: 0 };
  ketik.n++; ketik.akhir = kini;
  if (ketik.n >= 6) ketik.tunda = setTimeout(() => { if (document.activeElement === t) { kodeOtomatis = performance.now(); selesaiKode(t); } }, 150);
}
/** Kamera: setelah satu barcode terbaca, langsung lanjut ke barang berikutnya sampai ditutup. */
async function scanBaris(r) {
  let abaikan = '';
  while (r) {
    const N = S.nota;
    const i = N.baris.indexOf(r);
    const b = S.peta.get(r.idBarang);
    const k = await pindaiBarcode({ untuk: (r.status === 'BARU' ? r.baru.n : b ? b.n : r.namaNota) || 'Baris ' + (i + 1), abaikan, lewati: i < N.baris.length - 1 });
    if (!k || S.nota !== N || S.hal !== 'foto' || !N.baris.includes(r)) return;
    if (k !== LEWATI) {
      r.kode = abaikan = k;
      const isian = $('#kartuNota [data-kunci="' + r.kunci + '"] [data-baris="kode"]');
      if (isian) isian.value = k;
      prosesKode(r);
      if (pemilikKode(r)) { toast('Barcode ini milik ' + pemilikKode(r).n, 'awas'); return; }
    }
    r = N.baris[i + 1];
    const kartu = r && $('#kartuNota [data-kunci="' + r.kunci + '"]');
    if (kartu) kartu.scrollIntoView({ block: 'center' }); else toast('Barcode terakhir selesai');
  }
}
/* Harga jual per baris: LAMA = tidak diubah, BARU = diisi sendiri. */
const hjLama = r => { const b = r.status !== 'BARU' && S.peta.get(r.idBarang); return b ? b.hj : 0; };
const modeHj = r => hjLama(r) ? r.hjMode || 'LAMA' : 'BARU';
const hbSatuan = r => r.harga > 0 && r.isi > 0 ? Math.round(r.harga / r.isi * 100) / 100 : 0;
const notaLama = b => !!(b && b.tg && S.nota.tgl && S.nota.tgl < b.tg);
function kurangApa(r) {
  if (r.status === 'CEK') return r.idBarang ? 'Pastikan barangnya' : 'Pilih barang';
  if (r.status === 'BARU') {
    if (!r.baru.n.trim()) return 'Isi nama barang';
    if (S.barang.some(b => rapat(b.n) === rapat(r.baru.n))) return 'Nama ini sudah ada, pilih dari barang yang sudah ada';
    if (S.nota.baris.some(x => x !== r && x.status === 'BARU' && rapat(x.baru.n) === rapat(r.baru.n))) return 'Nama barang baru ini tertulis dua kali';
  }
  const kode = kodeBaris(r);
  if (kode) {
    if (r.kode && !/^[A-Za-z0-9._\-]{1,40}$/.test(kode)) return 'Barcode tidak valid';
    const milik = pemilikKode(r);
    if (milik) return 'Barcode ini milik ' + milik.n;
    if (S.nota.baris.some(x => x !== r && kodeBaris(x) === kode && (r.status === 'BARU' || x.status === 'BARU' || x.idBarang !== r.idBarang))) return 'Barcode ini sama dengan baris lain';
  }
  if (!(r.jumlah > 0)) return 'Isi jumlah';
  if (!(r.isi > 0)) return 'Isi jumlah per kemasan';
  if (!(r.harga > 0)) return 'Isi harga kemasan';
  if (hjLama(r) && modeHj(r) === 'BARU' && !(r.hjBaru > 0)) return 'Isi harga jual baru, atau pilih harga lama';
  return '';
}
function halPeriksa(el) {
  const N = S.nota;
  const foto = N.foto ? '<details class="kartu nota-foto"' + (innerWidth >= 1024 ? ' open' : '') + '><summary>' + ikon('receipt-text') + 'Lihat Foto Nota' + ikon('chevron-down') + '</summary><div class="zoom" style="margin-top:8px"><img src="' + N.foto + '" alt="Foto nota supplier" data-aksi="zoom"></div><p class="kecil tengah" style="margin-top:8px">Ketuk foto untuk memperbesar</p></details>' : '';
  const f = (n, l, x) => '<label class="kolom"><span>' + l + '</span><input data-nota="' + n + '" ' + x + '></label>';
  el.innerHTML = '<div class="kepala"><h1>Periksa Hasil Nota</h1></div><div class="tumpuk">' + langkah(2) + '<div class="' + (foto ? 'periksa ' : '') + 'tumpuk">' + foto + '<div class="tumpuk"><div id="awasNota" class="tumpuk rapat"></div><div class="kartu tumpuk"><h2>Informasi Nota</h2><div class="dua">' +
    f('supplier', 'Supplier', 'list="dlPemasok" value="' + esc(N.supplier) + '" maxlength="60"') + f('tgl', 'Tanggal', 'type="date" max="' + hariIni() + '" value="' + esc(N.tgl) + '"') + f('no', 'No. Nota', 'value="' + esc(N.no) + '" maxlength="40"') + f('total', 'Total', 'data-uang inputmode="numeric" value="' + (N.total ? rp(N.total) : '') + '"') +
    '</div></div><div class="baris antara"><h2>Daftar Barang (<span id="nBaris">' + N.baris.length + '</span>)</h2><button class="tautan" data-aksi="semuaSaran">Pakai semua harga saran</button></div><div id="kartuNota" class="tumpuk">' + N.baris.map(kartuBaris).join('') + '</div><button class="tbl garis penuh" data-aksi="tambahBaris">' + ikon('plus') + 'Tambah Baris</button></div></div></div><div class="bar-simpan"><button class="tbl" data-aksi="batalNota">Batal</button><button class="tbl utama" data-aksi="simpanNota" id="tblNota"></button></div>';
  hitungNota();
}
function kartuBaris(r) {
  const b = S.peta.get(r.idBarang);
  const f = (n, l, v, x) => '<label class="kolom"><span>' + l + '</span><input data-baris="' + n + '" value="' + esc(v) + '" ' + (x || '') + '></label>';
  let atas;
  if (r.status === 'BARU') atas = '<div class="tumpuk rapat">' + f('bn', 'Nama barang baru', r.baru.n, 'maxlength="100"') + '<div class="dua">' + f('bk', 'Kategori', r.baru.k, 'list="dlKategori" maxlength="40" placeholder="Lainnya"') + f('bs', 'Satuan jual', r.baru.s, 'list="dlSatuan" maxlength="20"') + '</div><button class="tautan" style="justify-self:start" data-aksi="pilihBrg">Pilih dari barang yang sudah ada</button></div>';
  else if (r.status === 'CEK' && b) atas = '<div class="info kuning" style="display:grid;gap:8px"><span>Apakah ini <b>' + esc(b.n) + '</b>?</span><div class="dua"><button class="tbl utama" data-aksi="yaBarang">Ya, sama</button><button class="tbl" style="color:var(--teks)" data-aksi="pilihBrg">Bukan</button></div></div>';
  else atas = '<button class="pilih-brg" data-aksi="pilihBrg">' + (b ? '<span class="pecah">' + esc(b.n) + ' (' + esc(b.s) + ')</span>' : 'Pilih barang') + ikon('pencil', 'm') + '</button>';
  return '<article class="kartu tumpuk rapat" data-kunci="' + r.kunci + '"><div class="baris antara"><p class="kecil pecah lebar">' + esc(r.namaNota || 'Baris baru') + '</p><span data-pil></span><button class="tbl-ikon" data-aksi="hapusBaris" aria-label="Hapus baris ' + esc(r.namaNota) + '">' + ikon('trash-2', 'm') + '</button></div>' + atas +
    '<label class="kolom"><span>Barcode (opsional)</span><span class="masukan"><input data-baris="kode" value="' + esc(kodeBaris(r)) + '" maxlength="40" autocomplete="off" enterkeyhint="next" placeholder="Scan atau ketik barcode"><button type="button" class="tbl-ikon" data-aksi="scanBaris" aria-label="Scan barcode dengan kamera">' + ikon('scan-barcode') + '</button></span></label>' +
    '<div class="dua empat">' + f('jumlah', 'Jumlah', r.jumlah ? koma(r.jumlah) : '', 'inputmode="decimal"') + f('kemasan', 'Kemasan', r.kemasan, 'maxlength="20" placeholder="Dus"') + f('isi', 'Isi per kemasan', r.isi ? koma(r.isi) : '', 'inputmode="decimal" placeholder="0"') + f('harga', 'Harga kemasan', r.harga ? rp(r.harga) : '', 'data-uang inputmode="numeric" placeholder="Rp0"') + '</div><div data-hitung class="tumpuk rapat"></div>' +
    '<div class="tumpuk rapat hj" role="radiogroup" aria-label="Harga jual"><span class="kecil">Harga jual</span><div class="dua">' + [['LAMA', 'Harga lama', hjLama(r) ? rp(hjLama(r)) : 'Belum ada'], ['BARU', 'Harga baru', 'Isi sendiri']].map(p =>
      '<label class="pilih-hj"><input type="radio" name="hj-' + r.kunci + '" data-baris="hjMode" value="' + p[0] + '"' + (modeHj(r) === p[0] ? ' checked' : '') + (p[0] === 'LAMA' && !hjLama(r) ? ' disabled' : '') + '><span>' + p[1] + '<b>' + p[2] + '</b></span></label>').join('') +
    '</div><div data-isi-hj>' + f('hjBaru', 'Harga jual baru', r.hjBaru ? rp(r.hjBaru) : '', 'data-uang inputmode="numeric" placeholder="Rp0"') + '</div><div data-jual class="tumpuk rapat"></div></div><div class="tumpuk rapat hj" data-jual-kemasan hidden>' + f('hjk', 'Harga jual per kemasan (opsional)', r.hjk ? rp(r.hjk) : '', 'data-uang inputmode="numeric"') + '<p class="kecil" data-ket-kemasan></p></div></article>';
}
/** Hanya bagian hitungan yang diperbarui, supaya kursor ketikan tidak hilang. */
function hitungBaris(k, r) {
  const b = r.status !== 'BARU' ? S.peta.get(r.idBarang) : null;
  const hb = hbSatuan(r);
  const satuan = esc(b ? b.s : r.baru ? r.baru.s : 'satuan');
  const kurang = kurangApa(r);
  k.classList.toggle('cek', !!kurang);
  $('[data-pil]', k).innerHTML = kurang ? pil('kuning', 'triangle-alert', 'Perlu Dicek') : r.status === 'BARU' ? pil('biru', 'circle-plus', 'Barang Baru') : pil('hijau', 'circle-check', 'Barang Lama');
  ['jumlah', 'isi', 'harga'].forEach(n => $('[data-baris="' + n + '"]', k).classList.toggle('kurang', !(r[n] > 0)));
  const lama = notaLama(b);
  const selisih = r.subtotal > 0 && r.jumlah > 0 && r.harga > 0 && Math.abs(r.subtotal - r.jumlah * r.harga) > 1;
  let h = kurang ? '<p class="galat kuning">' + esc(kurang) + '</p>' : '';
  const milik = pemilikKode(r);
  if (milik) h += '<button class="tautan" style="justify-self:start" data-aksi="pakaiMilik">Ganti baris ini ke ' + esc(milik.n) + '</button>';
  else if (b && b.bc && r.kode && kodeBaris(r) !== b.bc) h += '<p class="galat kuning">Barcode lama ' + esc(b.bc) + ' akan diganti.</p>';
  h += ketOtomatis(r);
  if (selisih) h += '<p class="galat kuning">Di nota tertulis ' + rp(r.subtotal) + ', hasil hitung ' + rp(r.jumlah * r.harga) + '</p>';
  if (hb) h += '<div class="hitung">' + rp(r.harga) + ' ÷ ' + qty(r.isi) + ' = ' + rp(hb) + ' per ' + satuan + (b && b.hb && Math.round(b.hb) !== Math.round(hb) ? '<br>' + rp(b.hb) + ' → ' + rp(hb) + (hb > b.hb ? ' ↑ naik' : ' ↓ turun') : '') + '</div>';
  else h += '<div class="hitung belum baris antara"><span>Harga beli per ' + satuan + '</span><span>—</span></div>';
  if (lama) h += '<p class="galat kuning">Nota lebih lama dari harga terakhir (' + tgl(b.tg) + '). Harga beli tidak akan diubah.</p>';
  $('[data-hitung]', k).innerHTML = h;
  const baru = modeHj(r) === 'BARU';
  const saran = hb && !lama ? saranHarga(hb) : 0;
  // Harga saran ikut berubah bila isi atau harga kemasan diperbaiki, sampai diketik sendiri.
  if (r.hjSaran) { r.hjBaru = saran; $('[data-baris="hjBaru"]', k).value = saran ? rp(saran) : ''; }
  $('[data-isi-hj]', k).hidden = !baru;
  const hj = baru ? r.hjBaru || 0 : hjLama(r);
  $('[data-jual]', k).innerHTML = (saran && !(baru && hj === saran) ? '<button type="button" class="chip" style="justify-self:start" data-aksi="saranBaris">' + ikon('sparkles', 's') + 'Pakai saran ' + rp(saran) + '</button>' : '') +
    (hj && hb && !lama && hj < hb ? '<p class="galat">Harga jual di bawah harga beli</p>' : '') + (!hj && !hjLama(r) ? '<p class="galat kuning">Harga jual belum diisi, barang belum bisa dijual.</p>' : '');
  const kj = $('[data-jual-kemasan]', k);
  kj.hidden = !(r.isi > 1);
  if (kj.hidden) return;
  const nk = r.kemasan.trim() || 'kemasan';
  const ada = jualKemasan(b, r.kemasan, r.isi);
  const i = $('input', kj);
  $('span', kj).textContent = 'Harga jual per ' + nk.toLowerCase() + ' (opsional)';
  if (r.hjk === undefined) i.value = ada ? rp(ada) : '';
  i.placeholder = hj ? rp(hj * r.isi) : 'Rp0';
  const nilai = r.hjk === undefined ? ada : r.hjk;
  $('[data-ket-kemasan]', kj).innerHTML = nilai ? '= ' + rp(nilai / r.isi) + ' per ' + satuan + (r.harga && nilai < r.harga ? '<br><span class="merah">Di bawah harga beli per ' + esc(nk.toLowerCase()) + '</span>' : '') + (r.hjk && b && b.hk && !ada ? '<br>Menggantikan harga ' + esc(b.kj) + ' isi ' + qty(b.ij) : '') : hj ? 'Bila kosong, dihitung ' + rp(hj) + ' × ' + qty(r.isi) + '.' : '';
}
function hitungNota() {
  const N = S.nota;
  const t = $('#tblNota');
  if (!N || !t) return;
  $$('#kartuNota [data-kunci]').forEach(k => { const r = N.baris.find(x => x.kunci === k.dataset.kunci); if (r) hitungBaris(k, r); });
  $('#nBaris').textContent = N.baris.length;
  const kurang = N.baris.filter(kurangApa).length;
  const jml = jumlahNota();
  if (!t.classList.contains('muat')) {
    const dasar = !N.baris.length ? 'Tambah barang dahulu' : !N.supplier.trim() ? 'Isi nama supplier' : !N.tgl ? 'Isi tanggal nota' : '';
    t.disabled = !!(kurang || dasar);
    t.textContent = kurang ? kurang + ' barang perlu dilengkapi' : dasar || 'Simpan ' + N.baris.length + ' Barang';
  }
  const ganda = N.no && S.beli && S.beli.baris.some(x => rapat(x.sup) === rapat(N.supplier) && rapat(x.no) === rapat(N.no) && x.tot === N.total);
  const a = $('#awasNota');
  a.innerHTML = (N.total && Math.abs(N.total - jml) > 1 ? '<div class="info kuning">' + ikon('triangle-alert') + '<span><b>Total tidak cocok</b><br>Di nota ' + rp(N.total) + ', hasil hitung ' + rp(jml) + ' (selisih ' + rp(Math.abs(N.total - jml)) + ')</span></div>' : '') + (ganda ? '<div class="info kuning">' + ikon('triangle-alert') + 'Nota ini mungkin sudah pernah dimasukkan</div>' : '');
  a.hidden = !a.innerHTML;
}
const jumlahNota = () => S.nota.baris.reduce((t, r) => t + Math.round((r.jumlah || 0) * (r.harga || 0)), 0);
function gantiKartu(r) { const k = $('#kartuNota [data-kunci="' + r.kunci + '"]'); if (k) k.outerHTML = kartuBaris(r); hitungNota(); }
function pilihBarang(r) {
  const d = dialog('Pilih Barang', '<div class="masukan ikon-kiri">' + ikon('search') + '<input type="search" aria-label="Cari barang" placeholder="Cari nama atau barcode"></div><button class="tbl garis" data-baru>' + ikon('plus') + 'Jadikan Barang Baru</button><div class="tumpuk rapat" data-hasil></div>');
  const isi = () => {
    const q = $('input', d).value;
    const h = q ? cariBarang(q) : S.barang.map(b => ({ b, s: mirip(r.namaNota, b.n) })).sort((a, b) => b.s - a.s).map(x => x.b);
    $('[data-hasil]', d).innerHTML = h.slice(0, 30).map(b => '<button class="tbl" style="justify-content:space-between;text-align:left" data-pilih="' + esc(b.id) + '"><span class="pecah">' + esc(b.n) + '</span><span class="kecil">' + esc(b.s) + '</span></button>').join('') || '<p class="kecil">Tidak ditemukan.</p>';
  };
  isi();
  $('input', d).oninput = isi;
  d.addEventListener('click', e => {
    const p = e.target.closest('[data-pilih]');
    if (p) { r.idBarang = p.dataset.pilih; r.status = 'LAMA'; r.baru = null; if (!r.namaNota) r.namaNota = S.peta.get(r.idBarang).n; } else if (e.target.closest('[data-baru]')) { r.status = 'BARU'; r.idBarang = ''; r.baru = barangBaru(r); if (!r.baru.n) r.baru.n = $('input', d).value.trim(); } else return;
    delete r.hjk;
    ingatIsi(r);
    d.close(); gantiKartu(r);
  });
}
async function simpanNota(paksa) {
  const N = S.nota;
  const t = $('#tblNota');
  if (N.simpan || N.baris.some(kurangApa)) return;
  N.simpan = true;
  muat(t, true);
  try {
    if (N.foto && !N.idFoto) N.idFoto = (await panggil('bacaNota', { foto: N.foto, hanyaSimpan: true })).idFoto;
    const r = await panggil('simpanNota', {
      id: N.id, supplier: N.supplier, tgl: N.tgl, no: N.no, total: N.total || jumlahNota(), idFoto: N.idFoto || '', paksa: !!paksa,
      baris: N.baris.map(b => ({
        idBarang: b.status === 'BARU' ? '' : b.idBarang, baru: b.status === 'BARU' ? Object.assign({}, b.baru, { bc: kodeBaris(b) }) : null, bc: b.status !== 'BARU' && b.kode ? kodeBaris(b) : '', namaNota: b.namaNota || (b.baru ? b.baru.n : ''),
        jumlah: b.jumlah, kemasan: b.kemasan, isi: b.isi, harga: b.harga, hargaJual: modeHj(b) === 'BARU' ? b.hjBaru || 0 : 0, hjk: b.isi > 1 && b.hjk !== undefined ? b.hjk || 0 : null
      }))
    }, 90000);
    if (r.ulang) sinkronNanti(); else {
      gantiBarang(r.barang);
      S.alias = r.alias; S.harga = S.harga.concat(r.harga);
      if (S.beli) S.beli.baris.push(r.nota);
      catatBanding(r.nota);
      S.beliLain.clear(); hargaLain.clear();
      pasangPemasok(); tampilLonceng();
    }
    N.simpan = false; N.tahap = 'selesai'; N.hasil = r; N.foto = '';
    if (S.hal === 'foto') { gambar(); $('#isi').scrollTop = 0; } else toast('Nota tersimpan');
  } catch (e) {
    N.simpan = false;
    if (e.kode === 'SESI') return;
    muat(t, false); hitungNota();
    if (e.kode !== 'GANDA') toast(e.message, 'galat');
    else if (await tanya('Nota ganda?', e.message + ' Supplier, nomor, dan totalnya sama. Tetap simpan?', 'Tetap Simpan')) simpanNota(true);
  }
}
function lepasFoto() { if (S.nota && S.nota.idFoto) panggil('buangFoto', { idFoto: S.nota.idFoto }).catch(() => {}); }

/* ---------- 14. Barang ---------- */
function halBarang(el) {
  if (!$('#cariBrg', el)) {
    el.innerHTML = '<div class="kepala"><div><h1>Data Barang</h1><p class="kecil">Kelola harga beli, harga jual, dan stok toko</p></div><button class="tbl utama" data-aksi="barangBaru">' + ikon('plus') + 'Tambah Barang</button></div><div class="tumpuk"><div class="masukan ikon-kiri" style="max-width:640px">' + ikon('search') + '<input id="cariBrg" type="search" autocomplete="off" placeholder="Cari nama atau barcode..." aria-label="Cari barang"></div><div class="chip-deret" id="chipBrg"></div><div id="tabelBrg"></div></div>';
  }
  $('#cariBrg').value = S.fBarang.q;
  tabelBarang();
}
function tabelBarang() {
  if (!$('#tabelBrg')) return;
  const f = S.fBarang;
  const aktif = f.a === 'aktif';
  const d = cariBarang(f.q, f.k, S.barang.filter(b => b.a === aktif));
  $('#chipBrg').innerHTML = [''].concat(S.kategori).map(k => '<button class="chip" data-aksi="saring" data-f="fBarang" data-n="k" data-v="' + esc(k) + '" aria-pressed="' + (f.k === k && aktif) + '">' + esc(k || 'Semua (' + S.barang.filter(b => b.a).length + ')') + '</button>').join('') + '<button class="chip" data-aksi="saringNonaktif" aria-pressed="' + !aktif + '">Nonaktif</button>';
  $('#tabelBrg').innerHTML = d.length ? '<div class="bungkus-tabel"><table class="tabel tabel-brg"><thead><tr><th>Nama</th><th>Barcode</th><th>Kategori</th><th class="r">Harga Beli</th><th class="r">Harga Jual</th><th>Kemasan & Supplier</th><th>Stok</th><th>Diperbarui</th><th>Aksi</th></tr></thead><tbody>' + d.slice(0, f.n).map(b => '<tr data-aksi="ubahBarang" data-id="' + esc(b.id) + '"><td class="judul pecah">' + esc(b.n) + (b.bc ? '<br><span class="kecil bc-nama">' + esc(b.bc) + '</span>' : '') + (b.hj && b.hj < b.hb ? '<br>' + pil('merah', 'circle-alert', 'Jual di bawah harga beli') : '') + '</td><td data-l="Barcode" class="pecah">' + esc(b.bc || '—') + '</td><td data-l="Kategori"><span class="pil hijau">' + esc(b.k) + '</span></td><td data-l="Harga Beli" class="r">' + (b.hb ? rp(b.hb) : '—') + '</td><td data-l="Harga Jual" class="r tebal">' + (b.hj ? rp(b.hj) : 'Belum diatur') + (b.hk ? '<br><span class="kecil" style="font-weight:400">' + esc(b.kj) + ' isi ' + qty(b.ij) + ': ' + rp(b.hk) + '</span>' : '') + '</td><td data-l="Kemasan & Supplier">' + selKemasan(b) + '</td><td data-l="Stok">' + (b.st <= 0 ? pil('kuning', 'triangle-alert', 'Kosong') : qty(b.st) + ' ' + esc(b.s)) + '</td><td data-l="Diperbarui">' + tgl(b.up) + '</td><td class="kol-aksi"><button class="tbl-ikon" data-aksi="ubahBarang" data-id="' + esc(b.id) + '" aria-label="Ubah ' + esc(b.n) + '">' + ikon('pencil', 'm') + '</button></td></tr>').join('') + '</tbody></table></div>' + tombolLagi(d.length, f, 'fBarang')
    : f.q || f.k || !aktif ? kosong('search', 'Barang tidak ditemukan', 'Coba kata lain.') : kosong('package', 'Belum ada barang', 'Foto nota supplier, barang terisi otomatis.', '<button class="tbl kuning" data-hal="foto">' + ikon('camera') + 'Foto Nota Pertama</button>');
}
function bukaForm(id) {
  const b = S.peta.get(id);
  tutupSemua();
  S.form = b ? Object.assign({}, b, { lama: true }) : { id: uuid(), n: '', bc: '', k: '', s: 'pcs', hb: 0, hj: 0, st: 0, a: true, lama: false };
  $('#hal-form').innerHTML = '';
  buka('form');
}
function halForm(el) {
  const b = S.form;
  if (!b) { buka('barang', { kembali: true }); return; }
  if ($('form', el)) return;
  const kms = b.hk ? { k: b.kj, i: b.ij } : (b.lama && kemasanBarang(b).pop()) || { k: '', i: 0 }; // kemasan & isi yang sudah dikenal langsung terisi
  const f = (n, l, v, x) => '<label class="kolom"><span>' + l + '</span><input name="' + n + '" value="' + esc(v) + '" ' + (x || '') + '></label>';
  el.innerHTML = '<form class="sempit" novalidate><div class="baris" style="margin-bottom:16px"><button type="button" class="tbl-ikon" data-aksi="kembali" aria-label="Kembali">' + ikon('arrow-left') + '</button><h1>' + (b.lama ? 'Ubah Barang' : 'Tambah Barang') + '</h1></div><div class="tumpuk"><div class="kartu tumpuk"><h2>Informasi Utama</h2>' + f('n', 'Nama Barang', b.n, 'maxlength="100"') + '<label class="kolom"><span>Barcode (opsional)</span><span class="masukan"><input name="bc" value="' + esc(b.bc) + '" maxlength="40" autocomplete="off"><button type="button" class="tbl-ikon hijau" data-aksi="scanForm" aria-label="Scan barcode">' + ikon('scan-barcode') + '</button></span></label><div class="dua">' + f('k', 'Kategori', b.k, 'list="dlKategori" maxlength="40"') + f('s', 'Satuan Jual', b.s, 'list="dlSatuan" maxlength="20"') + '</div></div><div class="kartu tumpuk"><h2>Harga & Stok</h2>' + f('hb', 'Harga Beli per Satuan', b.hb ? rp(b.hb) : '', 'data-uang inputmode="numeric" placeholder="Rp0"') + f('hj', 'Harga Jual', b.hj ? rp(b.hj) : '', 'data-uang inputmode="numeric" placeholder="Rp0" style="font-weight:700;font-size:20px"') + '<div id="saranForm"></div><div class="tumpuk rapat hj"><b class="tebal">Harga jual per dus / kemasan (opsional)</b><div class="dua">' + f('kj', 'Kemasan', kms.k, 'maxlength="20" placeholder="Dus"') + f('ij', 'Isi per kemasan', kms.i ? koma(kms.i) : '', 'inputmode="decimal" placeholder="0"') + '</div>' + f('hk', 'Harga jual per kemasan', b.hk ? rp(b.hk) : '', 'data-uang inputmode="numeric" placeholder="Rp0"') + '<p class="kecil" id="ketKemasan"></p></div>' + f('st', 'Stok (info saja)', koma(b.st), 'inputmode="decimal"') + '<p class="kecil">Stok kosong tetap bisa dijual.</p></div><div class="kartu baris antara"><div><b class="tebal">Barang aktif</b><p class="kecil">Tampil di kasir untuk dijual</p></div><span class="saklar"><input type="checkbox" name="a" aria-label="Barang aktif"' + (b.a ? ' checked' : '') + '><i></i></span></div>' + (b.lama ? '<div class="kartu tumpuk"><h2 class="baris">' + ikon('store') + 'Harga per Kemasan & Supplier</h2><div id="kemasanForm"></div></div><div class="kartu tumpuk"><h2 class="baris">' + ikon('history') + 'Riwayat Harga</h2><div id="riwayatForm">' + rangka(1) + '</div></div>' : '') + '<p class="galat" id="galatForm" role="alert"></p></div><div class="bar-simpan"><button type="button" class="tbl" data-aksi="kembali">Batal</button><button class="tbl utama">Simpan</button></div></form>';
  $('form', el).onsubmit = simpanForm;
  $('form', el).addEventListener('input', () => setTimeout(saranForm));
  saranForm();
  if (!b.lama) return;
  kemasanForm();
  const tulis = d => { const r = $('#riwayatForm'); if (r && S.form === b) r.innerHTML = d.length ? '<div class="garis-waktu">' + d.slice().sort((x, y) => y.w.localeCompare(x.w)).slice(0, 12).map(x => '<div><p class="kecil">' + tgl(x.w) + (x.nt ? ' · dari nota' : '') + '</p><p>' + (x.j === 'BELI' ? 'Beli ' : x.j === 'KEMASAN' ? 'Jual per kemasan ' : 'Jual ') + rp(x.l) + ' → <b>' + rp(x.b) + '</b></p></div>').join('') + '</div>' : '<p class="kecil">Belum ada perubahan harga.</p>'; };
  const lokal = S.harga.filter(x => x.id === b.id);
  if (lokal.length) tulis(lokal);
  panggil('riwayatBarang', { id: b.id }).then(tulis).catch(() => { if (!lokal.length) tulis([]); });
}
function saranForm() {
  const el = $('#hal-form form');
  if (!el || !S.form) return;
  const F = el.elements;
  const hb = keAngka(F.hb.value) === Math.round(S.form.hb) ? S.form.hb : keAngka(F.hb.value);
  const hj = keAngka(F.hj.value);
  const s = saranHarga(hb);
  $('#saranForm').innerHTML = (s && s !== hj ? '<button type="button" class="chip" data-aksi="pakaiSaranForm" data-v="' + s + '">' + ikon('sparkles', 's') + 'Saran: ' + rp(s) + '</button>' : '') + (hj && hj < hb ? '<p class="galat">Harga jual di bawah harga beli</p>' : '');
  const ij = keDesimal(F.ij.value);
  const hk = keAngka(F.hk.value);
  F.hk.placeholder = hj && ij > 1 ? rp(hj * ij) : 'Rp0';
  $('#ketKemasan').innerHTML = !(ij > 1) ? '' : hk ? '= ' + rp(hk / ij) + ' per ' + esc(F.s.value || 'satuan') + (hb && hk < hb * ij ? '<br><span class="merah">Di bawah harga beli (' + rp(hb * ij) + ')</span>' : '') : hj ? 'Bila kosong, dihitung ' + rp(hj) + ' × ' + qty(ij) + '.' : '';
}
function simpanForm(e) {
  e.preventDefault();
  const F = e.target.elements;
  const b = S.form;
  const g = t => { $('#galatForm').textContent = t; $('#galatForm').scrollIntoView({ block: 'center' }); };
  const hbBaru = keAngka(F.hb.value);
  const stok = Number(F.st.value.trim().replace(',', '.') || 0);
  if (!isFinite(stok)) { g('Stok harus berupa angka.'); return; }
  const d = { id: b.id, n: F.n.value.trim(), bc: F.bc.value.replace(/\s+/g, ''), k: F.k.value.trim() || 'Lainnya', s: F.s.value.trim() || 'pcs', hb: hbBaru === Math.round(b.hb) ? b.hb : hbBaru, hj: keAngka(F.hj.value), a: F.a.checked, dst: bulat(stok - b.st), hk: keAngka(F.hk.value), kj: F.kj.value.trim(), ij: keDesimal(F.ij.value) };
  if (d.hk && !(d.ij > 1)) { g('Isi per kemasan harus lebih dari 1 untuk harga jual per kemasan.'); F.ij.focus(); return; }
  if (d.hk) d.kj = d.kj || 'Dus'; else { d.kj = ''; d.ij = 0; }
  if (!d.n) { g('Nama barang wajib diisi.'); F.n.focus(); return; }
  const samaBc = d.bc && S.barang.find(x => x.id !== d.id && x.bc === d.bc);
  if (samaBc) { g('Barcode sudah dipakai: ' + samaBc.n); return; }
  const samaNama = S.barang.find(x => x.id !== d.id && rapat(x.n) === rapat(d.n));
  if (samaNama) { g('Nama barang sudah ada: ' + samaNama.n); return; }
  // Layar langsung berubah; bila server menolak, data lama dikembalikan.
  const lama = b.lama ? Object.assign({}, S.peta.get(b.id) || b) : null;
  gantiBarang({ id: d.id, n: d.n, bc: d.bc, k: d.k, s: d.s, hb: d.hb, hj: d.hj, hk: d.hk, kj: d.kj, ij: d.ij, a: d.a, st: bulat((lama ? lama.st : 0) + d.dst), up: waktuToko(), tg: lama && lama.hb === d.hb ? lama.tg : hariIni() });
  S.form = null; e.target.remove();
  kembali();
  toast('Barang disimpan');
  panggil('simpanBarang', d).then(r => { if (!S.u) return; gantiBarang(r.barang); S.harga = S.harga.concat(r.harga); tampilLonceng(); if (S.hal === 'laporan' || S.hal === 'beranda') gambar(); else gambarTenang(); }).catch(x => {
    if (x.kode === 'SESI' || !S.u) return;
    if (lama) gantiBarang(lama); else { S.barang = S.barang.filter(y => y.id !== d.id); segarkanPeta(); }
    if (x.kode === 'JARINGAN') sinkronNanti();
    gambarTenang(); toast(d.n + ' gagal disimpan: ' + x.message, 'galat');
  });
}

/* ---------- 15. Riwayat pembelian ---------- */
function dataBeli(f, halaman) {
  const [a, z] = rentang(f);
  const saring = d => ({ baris: d.baris.filter(n => n.tgl >= a && n.tgl <= z).sort((x, y) => y.tgl.localeCompare(x.tgl)) });
  if (S.beli && S.beli.dari <= a) return saring(S.beli);
  if (!S.siapLanjut) return null;
  const k = kunciR(a, z);
  if (S.beliLain.has(k)) { const c = S.beliLain.get(k); return c ? saring(c) : null; }
  S.beliLain.set(k, null);
  panggil('pembelian', { dari: a, sampai: z }).then(d => { S.beliLain.set(k, d); if (S.hal === halaman) gambar(); }).catch(e => { S.beliLain.delete(k); if (e.kode !== 'SESI') toast(e.message, 'galat'); });
  return null;
}
const daftarSup = d => [['', 'Semua Supplier']].concat(Array.from(new Set(d.baris.map(n => n.sup))).sort().map(s => [s, s]));
function halPembelian(el) {
  const f = S.fBeli;
  const salah = salahRentang(...rentang(f));
  const d = salah ? null : dataBeli(f, 'pembelian');
  const b = d ? d.baris.filter(n => !f.sup || n.sup === f.sup) : [];
  el.innerHTML = '<div class="kepala"><div><h1>Riwayat Pembelian</h1><p class="kecil">Catatan nota belanja dari supplier</p></div>' + (d ? pil('hijau', 'receipt-text', b.length + ' Nota') : '') + '</div><div class="tumpuk">' + pilihRentang(f, 'fBeli') + (d ? '<select data-saring="sup" data-f="fBeli" aria-label="Pilih supplier" style="max-width:320px">' + opsi(daftarSup(d), f.sup) + '</select>' : '') +
    (salah ? '<p class="info merah">' + salah + '</p>' : !d ? rangka(3) : b.length ? '<div class="daftar kisi-kartu" style="margin:0">' + b.slice(0, f.n).map(n => '<button class="kartu baris" style="display:flex" data-aksi="detailBeli" data-id="' + esc(n.id) + '"><span class="lebar"><span class="kecil">' + tgl(n.tgl) + (n.no ? ' · ' + esc(n.no) : '') + '</span><br><b class="tebal pecah">' + esc(n.sup) + '</b><br>' + pil('hijau', 'package', n.it.length + ' barang') + '<br><b class="brg-h">' + rp(n.tot) + '</b></span>' + ikon('chevron-right') + '</button>').join('') + '</div>' + tombolLagi(b.length, f, 'fBeli') : kosong('receipt-text', 'Belum ada nota belanja', 'Nota yang disimpan akan tampil di sini.', '<button class="tbl kuning" data-hal="foto">' + ikon('camera') + 'Foto Nota</button>')) + '</div>';
}
function detailBeli(id) {
  let n = S.beli && S.beli.baris.find(x => x.id === id);
  S.beliLain.forEach(c => { if (!n && c) n = c.baris.find(x => x.id === id); });
  if (!n) return;
  const d = dialog('Nota ' + (n.no || n.sup), '<div class="baris antara"><div><b class="tebal pecah">' + esc(n.sup) + '</b><p class="kecil">' + tgl(n.tgl) + '</p></div><b class="brg-h">' + rp(n.tot) + '</b></div>' + (n.ft ? '<button class="tbl garis" data-foto>' + ikon('images') + 'Lihat Foto Nota</button>' : '') + '<div>' + n.it.map(i => '<div class="krj"><div class="baris antara"><b class="tebal pecah">' + esc((S.peta.get(i.id) || i).n) + '</b><span class="tebal">' + rp(i.sub) + '</span></div><p class="kecil">' + qty(i.q) + ' ' + esc(i.k) + ' × ' + rp(i.h) + ' · isi ' + qty(i.i) + ' · ' + rp(i.hb) + ' per satuan</p></div>').join('') + '</div>' + (n.bh ? '<div class="tumpuk rapat">' + (n.it.length > 1 ? '<button class="tbl garis" data-sebagian>' + ikon('circle-minus') + 'Hapus Sebagian Barang</button>' : '') + '<button class="tbl bahaya-garis" data-hapus>' + ikon('trash-2') + 'Hapus Pembelian Ini</button></div>' : !admin() ? '<p class="kecil">Kasir hanya bisa menghapus pembelian yang dimasukkan sendiri hari ini.</p>' : ''));
  if (n.bh) {
    $('[data-hapus]', d).onclick = () => { d.close(); dialogHapusBeli(n, true); };
    if (n.it.length > 1) $('[data-sebagian]', d).onclick = () => { d.close(); dialogHapusBeli(n, false); };
  }
  const t = $('[data-foto]', d);
  if (t) t.onclick = async () => { muat(t, true, 'Memuat foto...'); try { const f = await panggil('fotoNota', { id }); t.outerHTML = '<div class="zoom"><img alt="Foto nota" data-aksi="zoom" src="' + esc(f) + '"></div>'; } catch (e) { muat(t, false); toast(e.message, 'galat'); } };
}

/** Menghapus seluruh nota, atau hanya barang yang dicentang. */
function dialogHapusBeli(n, semua) {
  const nama = i => esc((S.peta.get(i.id) || i).n);
  const d = dialog(semua ? 'Hapus Pembelian?' : 'Hapus Sebagian Barang', '<p><b class="pecah">' + esc(n.sup) + '</b><br><span class="kecil">' + tgl(n.tgl) + (n.no ? ' · ' + esc(n.no) : '') + ' · ' + rp(n.tot) + '</span></p><form class="tumpuk rapat">' +
    (semua ? '<p>' + n.it.length + ' barang di nota ini akan dihapus.</p>' : '<fieldset style="border:0;padding:0;margin:0"><legend class="kecil">Centang barang yang akan dihapus</legend>' + n.it.map(i => '<label class="centang"><input type="checkbox" value="' + esc(i.d) + '"><span class="lebar pecah">' + nama(i) + '<br><span class="kecil">' + qty(i.q) + ' ' + esc(i.k) + ' · ' + rp(i.sub) + '</span></span></label>').join('') + '</fieldset>') +
    '<p class="info kuning">Stok dikurangi lagi dan harga beli kembali ke harga sebelumnya. Harga jual tidak berubah.</p><p class="galat" id="galatHapus" role="alert"></p><div class="dua"><button type="button" class="tbl" data-aksi="tutup">Tidak Jadi</button><button class="tbl bahaya" id="yaHapus">' + (semua ? 'Ya, Hapus' : 'Hapus') + '</button></div></form>');
  const t = $('#yaHapus', d);
  const dipilih = () => $$('input:checked', d).map(i => i.value);
  if (!semua) d.addEventListener('change', () => { const k = dipilih().length; t.textContent = k === n.it.length ? 'Hapus Semua' : k ? 'Hapus ' + k + ' Barang' : 'Hapus'; $('#galatHapus', d).textContent = ''; });
  $('form', d).onsubmit = async e => {
    e.preventDefault();
    if (t.disabled) return;
    const pilih = semua ? [] : dipilih();
    if (!semua && !pilih.length) { $('#galatHapus', d).textContent = 'Pilih minimal satu barang.'; return; }
    muat(t, true, 'Menghapus...');
    try {
      const r = await panggil('hapusBeli', semua ? { id: n.id, semua: true } : { id: n.id, detail: pilih }, 90000);
      if (!S.u) return;
      gantiBarang(r.barang);
      S.alias = r.alias; S.harga = S.harga.concat(r.harga);
      if (S.beli) S.beli.baris = S.beli.baris.map(x => x.id === n.id ? r.nota : x).filter(Boolean);
      S.beliLain.clear(); hargaLain.clear();
      S.banding = null; S.bandingTs = 0; muatBanding();
      tampilLonceng();
      d.close();
      toast(r.nota ? pilih.length + ' barang dihapus dari pembelian' : 'Pembelian dihapus');
      if (S.hal === 'pembelian' || S.hal === 'laporan' || S.hal === 'beranda') gambar();
    } catch (x) {
      if (x.kode === 'SESI') return;
      muat(t, false); $('#galatHapus', d).textContent = x.message;
    }
  };
}

/* ---------- 15b. Banding harga antar supplier ---------- */
/** "Tk. Grosir Jaya", "Toko Grosir Jaya", dan "GROSIR JAYA" dianggap supplier yang sama. */
const kunciSup = s => rapat(String(s).toLowerCase().replace(/^\s*(toko|tk|ud|cv|pt)\b\.?\s*/, '')) || rapat(s);
const kataNama = s => norm(s).split(' ').filter(Boolean).map(k => k.replace(/^(\d+)gr$/, '$1g').replace(/^(\d+)(lt|ltr)$/, '$1l'));
/** Sama persis, atau semua kata nama yang lebih pendek ada di nama satunya. Ukuran atau varian yang berbeda tidak digabung. */
function namaSerupa(x, y) {
  const [a, b] = x.length <= y.length ? [x, y] : [y, x];
  const angka = k => k.filter(w => /\d/.test(w)).sort().join(' ');
  if (angka(a) !== angka(b)) return false;
  const sisa = b.slice();
  for (const p of a) {
    let i = sisa.indexOf(p);
    if (i < 0) i = sisa.findIndex(q => singkat(p, q) || singkat(q, p));
    if (i < 0) return false;
    sisa.splice(i, 1);
  }
  return a.length === b.length || (a.length >= 2 && 2 * a.length / (a.length + b.length) >= 0.7);
}
let memoGrup = {};
function grupBanding() {
  if (memoGrup.a === S.banding && memoGrup.b === S.barang) return memoGrup.hasil;
  const per = new Map();
  S.banding.forEach(r => {
    let g = per.get(r.id);
    if (!g) { const b = S.peta.get(r.id); per.set(r.id, g = { n: b ? b.n : r.n, s: b ? b.s : '', m: new Map() }); }
    const k = kunciSup(r.s);
    const l = g.m.get(k);
    if (!l || r.t >= l.t) g.m.set(k, r);
  });
  const grup = [];
  const indeks = new Map(); // kata -> grup, supaya tidak membandingkan semua barang satu per satu
  Array.from(per.values()).map(g => Object.assign(g, { kata: kataNama(g.n) })).sort((a, b) => a.kata.length - b.kata.length || urutNama(a, b)).forEach(g => {
    const calon = new Set();
    g.kata.forEach(k => { if (k.length > 2) (indeks.get(k) || []).forEach(x => calon.add(x)); });
    let t = Array.from(calon).find(x => (!x.s || !g.s || rapat(x.s) === rapat(g.s)) && x.semua.every(k => namaSerupa(k, g.kata)));
    if (!t) {
      t = { n: g.n, s: g.s, semua: [], baris: [] };
      grup.push(t);
      g.kata.forEach(k => { if (k.length > 2) { if (!indeks.has(k)) indeks.set(k, []); indeks.get(k).push(t); } });
    }
    t.semua.push(g.kata);
    g.m.forEach(r => t.baris.push(Object.assign({ nb: g.n }, r)));
  });
  grup.forEach(t => {
    t.baris.sort((a, b) => a.hb - b.hb || b.t.localeCompare(a.t));
    t.sup = new Set(t.baris.map(r => kunciSup(r.s))).size;
    t.selisih = t.sup > 1 ? t.baris[t.baris.length - 1].hb / t.baris[0].hb - 1 : 0;
    t.cari = norm(t.baris.map(r => r.nb + ' ' + r.s).join(' ')) + ' ' + t.baris.map(r => rapat(r.nb)).join(' ');
  });
  grup.sort((a, b) => b.selisih - a.selisih || urutNama(a, b));
  memoGrup = { a: S.banding, b: S.barang, hasil: grup };
  return grup;
}
let bandingJalan = false;
async function muatBanding() {
  if (bandingJalan || (S.banding && Date.now() - S.bandingTs < 300000)) return;
  bandingJalan = true;
  const u = S.u;
  try {
    const d = await panggil('bandingHarga');
    if (S.u === u) { S.banding = d; S.bandingTs = Date.now(); S.bandingGalat = ''; }
  } catch (e) { if (S.u === u) S.bandingGalat = e.message; } finally { bandingJalan = false; }
  if (S.hal === 'banding') daftarBanding(); else if (S.hal === 'cek') hasilCek(); else if (S.hal === 'barang') tabelBarang(); else if (S.hal === 'form') kemasanForm();
}
/** Nota yang baru disimpan langsung ikut dibandingkan. */
function catatBanding(n) {
  if (!S.banding) return;
  const m = new Map(S.banding.map(r => [r.id + '|' + rapat(r.s), r]));
  n.it.forEach(i => { const k = i.id + '|' + rapat(n.sup); const l = m.get(k); if (!l || n.tgl >= l.t) m.set(k, { id: i.id, n: i.n, s: n.sup, t: n.tgl, hb: i.hb, h: i.h, k: i.k, i: i.i }); });
  S.banding = Array.from(m.values());
}
function halBanding(el) {
  if (!$('#cariBanding', el)) {
    el.innerHTML = '<div class="kepala"><div><h1>Banding Harga Supplier</h1><p class="kecil">Harga beli terakhir barang yang sama dari tiap supplier</p></div></div><div class="tumpuk"><div class="masukan ikon-kiri" style="max-width:640px">' + ikon('search') + '<input id="cariBanding" type="search" autocomplete="off" placeholder="Cari barang atau supplier..." aria-label="Cari barang atau supplier"></div><div class="chip-deret" id="chipBanding" role="group" aria-label="Saring barang"></div><div id="isiBanding"></div></div>';
  }
  $('#cariBanding').value = S.fBanding.q;
  daftarBanding();
  muatBanding();
}
function daftarBanding() {
  const el = $('#isiBanding');
  if (!el || !S.u) return;
  const f = S.fBanding;
  $('#chipBanding').innerHTML = [['beda', '2 Supplier atau Lebih'], ['semua', 'Semua Barang']].map(p => '<button class="chip" data-aksi="saringBanding" data-v="' + p[0] + '" aria-pressed="' + (f.a === p[0]) + '">' + p[1] + '</button>').join('');
  if (!S.banding) { el.innerHTML = S.bandingGalat ? '<div class="info merah">' + ikon('circle-alert') + '<span class="lebar">' + esc(S.bandingGalat) + '</span></div><button class="tbl garis penuh" style="margin-top:12px" data-aksi="cobaBanding">Coba Lagi</button>' : rangka(3); return; }
  const kata = norm(f.q).split(' ').filter(Boolean);
  const d = grupBanding().filter(g => (f.a === 'semua' || g.sup > 1) && (kata.every(k => g.cari.includes(k)) || (rapat(f.q) && g.cari.includes(rapat(f.q)))));
  el.innerHTML = !d.length ? kosong('store', f.a === 'beda' && !f.q ? 'Belum ada yang bisa dibandingkan' : 'Barang tidak ditemukan', f.a === 'beda' ? 'Perbandingan muncul setelah barang yang sama dibeli dari dua supplier.' : 'Coba nama lain.')
    : '<div class="daftar kisi-kartu" style="margin:0">' + d.slice(0, f.n).map(kartuBanding).join('') + '</div>' + tombolLagi(d.length, f, 'fBanding');
}
function kartuBanding(g) {
  const murah = g.baris[0].hb;
  return '<article class="kartu"><h2 class="pecah">' + esc(g.n) + '</h2><p class="kecil">Harga beli per ' + esc(g.s || 'satuan') + '</p>' + g.baris.map(r => {
    const beda = r.hb - murah;
    return '<div class="krj"><div class="baris antara"><b class="tebal pecah lebar">' + esc(r.s) + '</b><span class="tebal">' + rp(r.hb) + '</span></div><div class="baris antara" style="align-items:start"><span class="kecil pecah lebar">' + tgl(r.t) + (r.i !== 1 ? ' · ' + esc(r.k || 'Kemasan') + ' isi ' + qty(r.i) + ' = ' + rp(r.h) : '') + (r.nb !== g.n ? '<br>Nama mirip: ' + esc(r.nb) : '') + '</span>' +
      (g.sup < 2 ? '' : beda < 0.5 ? pil('hijau', 'circle-check', 'Termurah') : '<span class="kecil merah" style="white-space:nowrap">+' + rp(beda) + ' (' + fmtQ.format(Math.round(beda / murah * 1000) / 10) + '%)</span>') + '</div></div>';
  }).join('') + (g.baris.some(r => r.nb !== g.n) ? '<p class="galat kuning" style="margin-top:8px">Ada nama yang hanya mirip. Pastikan barangnya memang sama.</p>' : '') + '</article>';
}

/* ---------- 16. Laporan ---------- */
const TAB = [['jual', 'Penjualan'], ['beli', 'Pembelian'], ['laris', 'Barang Terlaris'], ['harga', 'Perubahan Harga']];
let ekspor = null;
const hargaLain = new Map();
function dataHarga(a, z) {
  if (S.siapLanjut && a >= geser(hariIni(), -90)) return S.harga.filter(r => r.w.slice(0, 10) >= a && r.w.slice(0, 10) <= z);
  const k = kunciR(a, z);
  if (hargaLain.has(k)) return hargaLain.get(k);
  hargaLain.set(k, null);
  panggil('riwayatHarga', { dari: a, sampai: z }).then(d => { hargaLain.set(k, d); if (S.hal === 'laporan') gambar(); }).catch(e => { hargaLain.delete(k); if (e.kode !== 'SESI') toast(e.message, 'galat'); });
  return null;
}
function tabelLap(kolom, baris, f, klik) {
  return '<div><div class="bungkus-tabel"><table class="tabel"><thead><tr>' + kolom.map(k => '<th class="' + (k[1] || '') + '">' + k[0] + '</th>').join('') + '</tr></thead><tbody>' + baris.slice(0, f.n).map(b => '<tr' + (klik ? ' data-aksi="' + klik + '" data-id="' + esc(b.id) + '"' : '') + '>' + b.sel.map((s, i) => '<td class="' + (kolom[i][1] || '') + (i ? '' : ' judul') + '" data-l="' + kolom[i][0] + '">' + s + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>' + tombolLagi(baris.length, f, 'fLap') + '</div>';
}
const hampaLap = () => kosong('chart-column', 'Tidak ada data pada tanggal ini', 'Pilih rentang tanggal lain.');
function lapJual(f, a, z, periode) {
  const d = denganJual(f, 'laporan');
  if (!d) return rangkaStat + rangka(3);
  if (f.tab === 'laris') {
    const l = d.laris;
    ekspor = { judul: 'Barang Terlaris', periode, ringkas: '', kolom: ['Peringkat', 'Barang', 'Terjual', 'Omzet'], uang: [3], angka: [0, 2], baris: l.slice(0, 50).map((x, i) => [i + 1, x.n, x.q, x.o]) };
    return l.length ? '<div class="kartu"><h2>10 Barang Terlaris</h2><p class="kecil">Berdasarkan omzet, ' + periode + '</p>' + l.slice(0, 10).map((x, i) => '<div class="peringkat"><span class="no">' + (i + 1) + '</span><div class="lebar"><div class="baris antara"><span class="pecah"><b class="tebal">' + esc(x.n) + '</b> <span class="kecil">' + qty(x.q) + ' terjual</span></span><b class="tebal">' + rp(x.o) + '</b></div><div class="bar-h" style="width:' + Math.max(1, x.o / l[0].o * 100) + '%"></div></div></div>').join('') + '</div>' : hampaLap();
  }
  const b = d.baris.filter(p => (!f.kas || p.idk === f.kas) && (!f.sts || p.sts === f.sts));
  const r = ringkas(b);
  let titik = harian(b, a, z).map(t => ({ k: t.k, y: t.y, x: t.k.slice(8, 10) + '/' + t.k.slice(5, 7), judul: tgl(t.k) }));
  if (f.skala === 'bulan') {
    const m = new Map();
    titik.forEach(t => m.set(t.k.slice(0, 7), (m.get(t.k.slice(0, 7)) || 0) + t.y));
    titik = Array.from(m).map(x => ({ k: x[0], y: x[1], x: x[0].slice(5) + '/' + x[0].slice(2, 4) }));
  }
  ekspor = { judul: 'Laporan Penjualan', periode, ringkas: 'Omzet ' + rp(r.omzet) + ', perkiraan untung ' + rp(r.untung) + ', ' + r.n + ' transaksi, ' + r.batal + ' batal', kolom: ['No. Nota', 'Tanggal', 'Jam', 'Kasir', 'Total', 'Untung', 'Status'], uang: [4, 5], baris: b.map(p => [p.no, tgl(p.w), p.w.slice(11, 16), p.kas, p.tot, p.sts === 'BATAL' ? 0 : p.ut || 0, p.sts === 'BATAL' ? 'Batal' : 'Selesai']) };
  return statPenjualan(r, 'Total Omzet') + '<div class="kartu"><div class="baris antara" style="flex-wrap:wrap"><div><h2>Grafik Omzet</h2><p class="kecil">' + periode + '</p></div><div class="segmen">' + [['hari', 'Harian'], ['bulan', 'Bulanan']].map(s => '<button data-aksi="saring" data-f="fLap" data-n="skala" data-v="' + s[0] + '" aria-pressed="' + (f.skala === s[0]) + '">' + s[1] + '</button>').join('') + '</div></div>' + grafik(titik) + '</div><div class="baris" style="flex-wrap:wrap"><select data-saring="kas" data-f="fLap" aria-label="Kasir" style="width:auto">' + opsi(daftarKasir(d), f.kas) + '</select><select data-saring="sts" data-f="fLap" aria-label="Status" style="width:auto">' + opsi([['', 'Semua Status'], ['SELESAI', 'Selesai'], ['BATAL', 'Batal']], f.sts) + '</select></div>' +
    (b.length ? tabelLap([['No. Nota'], ['Tanggal & Waktu'], ['Kasir'], ['Total', 'r'], ['Untung', 'r'], ['Status']], b.map(p => ({ id: p.id, sel: [esc(p.no), tgl(p.w) + ' ' + p.w.slice(11, 16), esc(p.kas), '<span class="' + (p.sts === 'BATAL' ? 'coret' : 'tebal') + '">' + rp(p.tot) + '</span>', p.sts === 'BATAL' ? '—' : rp(p.ut), pilStatus(p.sts)] })), f, 'detailJual') : hampaLap());
}
function lapBeli(f, periode) {
  const d = dataBeli(f, 'laporan');
  if (!d) return rangka(4);
  const b = d.baris.filter(n => !f.sup || n.sup === f.sup);
  const t = b.reduce((x, n) => x + n.tot, 0);
  ekspor = { judul: 'Laporan Pembelian', periode, ringkas: 'Total belanja ' + rp(t) + ' dari ' + b.length + ' nota', kolom: ['Tanggal', 'No. Nota', 'Supplier', 'Jumlah Barang', 'Total'], uang: [4], angka: [3], baris: b.map(n => [tgl(n.tgl), n.no, n.sup, n.it.length, n.tot]) };
  return '<div class="stat">' + kartuStat('Total Belanja', rp(t), 'shopping-cart') + kartuStat('Jumlah Nota', b.length, 'receipt-text', 'biru') + '</div><select data-saring="sup" data-f="fLap" aria-label="Supplier" style="max-width:320px">' + opsi(daftarSup(d), f.sup) + '</select>' + (b.length ? tabelLap([['Supplier'], ['Tanggal'], ['No. Nota'], ['Jumlah Barang', 'r'], ['Total', 'r']], b.map(n => ({ id: n.id, sel: [esc(n.sup), tgl(n.tgl), esc(n.no || '—'), n.it.length, rp(n.tot)] })), f, 'detailBeli') : hampaLap());
}
function lapHarga(f, a, z, periode) {
  const semua = dataHarga(a, z);
  if (!semua) return rangka(4);
  const perlu = new Set(perluSesuai().map(x => x.b.id));
  const b = semua.filter(r => r.j === 'BELI' && r.l > 0).sort((x, y) => y.w.localeCompare(x.w));
  const nama = r => (S.peta.get(r.id) || { n: '(barang dihapus)' }).n;
  const persen = r => Math.round((r.b - r.l) / r.l * 1000) / 10;
  ekspor = { judul: 'Perubahan Harga Beli', periode, ringkas: '', kolom: ['Barang', 'Tanggal', 'Harga Lama', 'Harga Baru', 'Selisih', 'Persen', 'Harga Jual'], uang: [2, 3, 4], angka: [5], baris: b.map(r => [nama(r), tgl(r.w), r.l, r.b, r.b - r.l, persen(r), perlu.has(r.id) ? 'Belum disesuaikan' : 'Sesuai']) };
  return b.length ? tabelLap([['Barang'], ['Tanggal'], ['Harga Lama', 'r'], ['Harga Baru', 'r'], ['Selisih', 'r'], ['Harga Jual']], b.map(r => { const s = r.b - r.l; return { id: r.id, sel: [esc(nama(r)), tgl(r.w), rp(r.l), '<b class="tebal">' + rp(r.b) + '</b>', '<span class="' + (s > 0 ? 'merah' : 'hijau') + '">' + (s > 0 ? '↑ +' : '↓ ') + rp(s) + ' (' + persen(r).toLocaleString('id-ID') + '%)</span>', perlu.has(r.id) ? '<button class="tbl" data-aksi="ubahBarang" data-id="' + esc(r.id) + '">Sesuaikan Harga Jual</button>' : pil('hijau', 'circle-check', 'Sesuai')] }; }), f) : hampaLap();
}
function halLaporan(el) {
  const f = S.fLap;
  const [a, z] = rentang(f);
  const periode = tgl(a) + ' - ' + tgl(z);
  const salah = salahRentang(a, z);
  ekspor = null;
  const isi = salah ? '<p class="info merah">' + salah + '</p>' : f.tab === 'beli' ? lapBeli(f, periode) : f.tab === 'harga' ? lapHarga(f, a, z, periode) : lapJual(f, a, z, periode);
  const mati = ekspor && ekspor.baris.length ? '' : ' disabled';
  el.innerHTML = '<div class="kepala"><div><h1>Laporan</h1><p class="kecil">Penjualan, pembelian, dan perubahan harga</p></div><div class="baris"><button class="tbl" data-aksi="unduhExcel"' + mati + '>' + ikon('file-spreadsheet', 'm') + 'Unduh Excel</button><button class="tbl" data-aksi="unduhPdf"' + mati + '>' + ikon('file-text', 'm') + 'Unduh PDF</button></div></div><div class="tumpuk"><div class="chip-deret" role="tablist" aria-label="Jenis laporan">' + TAB.map(t => '<button class="chip" role="tab" data-aksi="saring" data-f="fLap" data-n="tab" data-v="' + t[0] + '" aria-selected="' + (f.tab === t[0]) + '">' + t[1] + '</button>').join('') + '</div>' + pilihRentang(f, 'fLap') + isi + '</div>';
}
function unduh(blob, nama) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = nama;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
const namaBerkas = x => (x.judul + ' ' + x.periode).replace(/[^\w]+/g, '-');
/** Penulis .xlsx ringkas (ZIP tanpa kompresi), jadi tidak perlu mengunduh pustaka. */
function buatXlsx(x) {
  const enc = new TextEncoder();
  const uang = x.uang || [];
  const angka = uang.concat(x.angka || []);
  const huruf = i => String.fromCharCode(65 + i);
  const teks = (r, c, v, s) => '<c r="' + huruf(c) + r + '" t="inlineStr" s="' + (s || 0) + '"><is><t xml:space="preserve">' + esc(v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '') + '</t></is></c>';
  const brs = ['<row r="1">' + teks(1, 0, x.judul, 1) + '</row><row r="2">' + teks(2, 0, S.set.nama_toko + ' | ' + x.periode) + '</row><row r="3">' + teks(3, 0, x.ringkas) + '</row><row r="5">' + x.kolom.map((k, i) => teks(5, i, k, 1)).join('') + '</row>'];
  x.baris.forEach((b, i) => { const r = i + 6; brs.push('<row r="' + r + '">' + b.map((v, c) => angka.includes(c) ? '<c r="' + huruf(c) + r + '" s="' + (uang.includes(c) ? 2 : 0) + '"><v>' + (Number(v) || 0) + '</v></c>' : teks(r, c, v)).join('') + '</row>'); });
  const ns = 'http://schemas.openxmlformats.org/';
  const kpl = '<' + '?xml version="1.0" encoding="UTF-8" standalone="yes"?' + '>';
  const m = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
  const lebar = x.kolom.map((k, i) => Math.min(45, Math.max(12, k.length + 2, ...x.baris.slice(0, 200).map(b => String(b[i]).length + 3))));
  const berkas = {
    '[Content_Types].xml': '<Types xmlns="' + ns + 'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="' + m + 'sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="' + m + 'worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="' + m + 'styles+xml"/></Types>',
    '_rels/.rels': '<Relationships xmlns="' + ns + 'package/2006/relationships"><Relationship Id="rId1" Type="' + ns + 'officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml': '<workbook xmlns="' + ns + 'spreadsheetml/2006/main" xmlns:r="' + ns + 'officeDocument/2006/relationships"><sheets><sheet name="Laporan" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': '<Relationships xmlns="' + ns + 'package/2006/relationships"><Relationship Id="rId1" Type="' + ns + 'officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="' + ns + 'officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
    'xl/styles.xml': '<styleSheet xmlns="' + ns + 'spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;Rp&quot;#,##0"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>',
    'xl/worksheets/sheet1.xml': '<worksheet xmlns="' + ns + 'spreadsheetml/2006/main"><cols>' + lebar.map((l, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + l + '" customWidth="1"/>').join('') + '</cols><sheetData>' + brs.join('') + '</sheetData></worksheet>'
  };
  const tab = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = d => { let c = 0xFFFFFFFF; for (let i = 0; i < d.length; i++) c = tab[(c ^ d[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  const kepala = (n, isi) => { const v = new DataView(new ArrayBuffer(n)); isi.forEach(x => { if (x[2] === 4) v.setUint32(x[0], x[1], true); else v.setUint16(x[0], x[1], true); }); return v.buffer; };
  const bag = [];
  const pusat = [];
  let pos = 0;
  Object.keys(berkas).forEach(n => {
    const nm = enc.encode(n);
    const dt = enc.encode(kpl + berkas[n]);
    const c = crc(dt);
    bag.push(kepala(30, [[0, 0x04034b50, 4], [4, 20], [12, 33], [14, c, 4], [18, dt.length, 4], [22, dt.length, 4], [26, nm.length]]), nm, dt);
    pusat.push(kepala(46, [[0, 0x02014b50, 4], [4, 20], [6, 20], [14, 33], [16, c, 4], [20, dt.length, 4], [24, dt.length, 4], [28, nm.length], [42, pos, 4]]), nm);
    pos += 30 + nm.length + dt.length;
  });
  const lp = pusat.reduce((t, b) => t + b.byteLength, 0);
  const n = Object.keys(berkas).length;
  return new Blob([...bag, ...pusat, kepala(22, [[0, 0x06054b50, 4], [8, n], [10, n], [12, lp, 4], [16, pos, 4]])], { type: m + 'sheet' });
}
async function unduhPdf(t) {
  const x = ekspor;
  const u = x.uang || [];
  muat(t, true, 'Menyiapkan...');
  try {
    const b = await panggil('buatPdf', { judul: x.judul, periode: x.periode, ringkas: x.ringkas, kolom: x.kolom, kanan: u.concat(x.angka || []), baris: x.baris.map(r => r.map((v, i) => u.includes(i) ? rp(v) : v)) }, 90000);
    unduh(new Blob([Uint8Array.from(atob(b), c => c.charCodeAt(0))], { type: 'application/pdf' }), namaBerkas(x) + '.pdf');
  } catch (e) { if (e.kode !== 'SESI') toast(e.message, 'galat'); } finally { muat(t, false); }
}

/* ---------- 17. Pengguna, pengaturan, lainnya ---------- */
function halPengguna(el) {
  el.innerHTML = '<div class="kepala"><h1>Pengguna</h1><button class="tbl utama" data-aksi="formPengguna">' + ikon('plus') + 'Tambah Pengguna</button></div>' + (S.pengguna.length ? '<div class="daftar kisi-kartu">' + S.pengguna.map(p => '<div class="kartu tumpuk"><div class="baris"><span class="avatar">' + esc(inisial(p.nama)) + '</span><span class="lebar"><b class="tebal pecah">' + esc(p.nama) + '</b><br><span class="kecil">@' + esc(p.username) + '</span></span><span class="tumpuk" style="gap:6px;justify-items:end">' + (p.a ? pil('hijau', 'circle-check', 'Aktif') : pil('', 'circle-minus', 'Nonaktif')) + pil(p.peran === 'ADMIN' ? 'biru' : '', '', p.peran === 'ADMIN' ? 'Admin' : 'Kasir') + '</span></div><div class="dua"><button class="tbl" data-aksi="formPengguna" data-id="' + esc(p.id) + '">' + ikon('pencil', 'm') + 'Ubah</button><button class="tbl" data-aksi="aturPin" data-id="' + esc(p.id) + '">' + ikon('key-round', 'm') + 'Atur Ulang PIN</button></div>' + (p.id === S.u.id ? '' : '<button class="tbl ' + (p.a ? 'bahaya-garis' : 'garis') + '" data-aksi="aktifPengguna" data-id="' + esc(p.id) + '">' + ikon(p.a ? 'user-x' : 'circle-check', 'm') + (p.a ? 'Nonaktifkan' : 'Aktifkan') + '</button>') + '</div>').join('') + '</div>' : rangka(3));
}
async function kirimPengguna(d, t, dlg) {
  muat(t, true);
  try {
    const r = await panggil('simpanPengguna', d);
    S.pengguna = r.daftar;
    if (r.token) { S.token = r.token; sesiTulis({ token: r.token }); }
    if (d.id === S.u.id) { S.u.nama = d.nama; pasangMenu(); buka(S.hal, { kembali: true }); }
    if (dlg) dlg.close();
    toast('Pengguna disimpan');
    if (S.hal === 'pengguna') gambar();
  } catch (e) {
    if (e.kode === 'SESI') return;
    muat(t, false);
    if (dlg) $('.galat', dlg).textContent = e.message; else toast(e.message, 'galat');
  }
}
function formPengguna(id, hanyaPin) {
  const p = S.pengguna.find(x => x.id === id) || { nama: '', username: '', peran: 'KASIR', a: true };
  const pin = '<label class="kolom"><span>' + (hanyaPin ? 'PIN baru (6 angka)' : 'PIN 6 angka') + '</span><input name="pin" inputmode="numeric" maxlength="6" autocomplete="off"></label>';
  const d = dialog(hanyaPin ? 'Atur Ulang PIN ' + p.nama : id ? 'Ubah Pengguna' : 'Tambah Pengguna', '<form class="tumpuk" novalidate>' + (hanyaPin ? pin + '<p class="kecil">Pengguna ini harus masuk lagi dengan PIN baru.</p>' : '<label class="kolom"><span>Nama</span><input name="nama" maxlength="40" value="' + esc(p.nama) + '"></label><label class="kolom"><span>Username</span><input name="username" maxlength="20" autocapitalize="none" autocomplete="off" value="' + esc(p.username) + '"></label><label class="kolom"><span>Peran</span><select name="peran"' + (id === S.u.id ? ' disabled' : '') + '>' + opsi([['KASIR', 'Kasir'], ['ADMIN', 'Admin']], p.peran) + '</select></label>' + (id ? '' : pin)) + '<p class="galat" role="alert"></p><button class="tbl utama">Simpan</button></form>');
  $('form', d).onsubmit = e => {
    e.preventDefault();
    const F = e.target.elements;
    if (F.pin && !/^\d{6}$/.test(F.pin.value)) { $('.galat', d).textContent = 'PIN harus 6 angka.'; return; }
    kirimPengguna({ id: id || '', nama: F.nama ? F.nama.value.trim() : p.nama, username: F.username ? F.username.value.trim() : p.username, peran: F.peran ? F.peran.value : p.peran, a: p.a, pin: F.pin ? F.pin.value : '' }, $('.tbl.utama', d), d);
  };
}
const notaContoh = () => ({ no: 'PJ-CONTOH-001', w: waktuToko(), kas: S.u.nama, tot: 102500, byr: 105000, kem: 2500, sts: 'SELESAI', it: [{ n: 'Beras 5kg', q: 1, h: 68000, sub: 68000 }, { n: 'Minyak 2L', q: 1, h: 34500, sub: 34500 }] });
function halPengaturan(el) {
  const s = S.set;
  const f = (n, l, v, x) => '<label class="kolom"><span>' + l + '</span><input name="' + n + '" value="' + esc(v) + '" ' + (x || '') + '></label>';
  const p = (n, l, d, v) => '<label class="kolom"><span>' + l + '</span><select name="' + n + '">' + opsi(d, v) + '</select></label>';
  el.innerHTML = '<form class="sempit" id="formSet" novalidate><div class="kepala"><h1>Pengaturan</h1></div><div class="tumpuk"><div class="kartu tumpuk"><h2 class="baris">' + ikon('store') + 'Profil Toko</h2>' + f('nama_toko', 'Nama Toko', s.nama_toko, 'maxlength="60"') + f('alamat', 'Alamat', s.alamat, 'maxlength="120"') + f('telepon', 'Telepon', s.telepon, 'maxlength="25" inputmode="tel"') + f('catatan_kaki', 'Tulisan di bawah nota', s.catatan_kaki, 'maxlength="120"') + p('zona', 'Zona waktu', [['Asia/Jakarta', 'WIB'], ['Asia/Makassar', 'WITA'], ['Asia/Jayapura', 'WIT']], s.zona) +
    '</div><div class="kartu tumpuk"><h2 class="baris">' + ikon('banknote') + 'Harga</h2><div class="dua">' + f('persen_untung', 'Persentase Untung (%)', koma(s.persen_untung), 'inputmode="decimal"') + p('pembulatan', 'Pembulatan Harga', [['1', 'Tidak dibulatkan'], ['50', 'Rp50'], ['100', 'Rp100'], ['500', 'Rp500'], ['1000', 'Rp1.000']], s.pembulatan) + '</div><p class="kecil">Dipakai untuk menghitung saran harga jual.</p></div><div class="kartu tumpuk"><h2 class="baris">' + ikon('printer') + 'Printer</h2>' + p('lebar_kertas', 'Lebar kertas', [['58', '58 mm'], ['80', '80 mm']], s.lebar_kertas) + '<label class="kolom"><span>Cara cetak di perangkat ini</span><select id="caraCetak">' + opsi([['dialog', 'Dialog cetak browser'], ['rawbt', 'Langsung ke aplikasi RawBT (Android)']], caraCetak()) + '</select></label><button type="button" class="tbl kuning" data-aksi="tesCetak">' + ikon('printer') + 'Tes Cetak</button></div><div class="kartu tumpuk"><div class="baris antara"><h2 class="baris">' + ikon('sparkles') + 'Pembaca Nota AI</h2><span id="pilAI">' + pilAI() + '</span></div><p class="kecil">Kunci disimpan di server dan tidak pernah ditampilkan lagi.</p><label class="kolom"><span>' + (s.ai ? 'Ganti kunci API Gemini' : 'Kunci API Gemini') + '</span><input id="kunciAI" type="password" autocomplete="off" placeholder="Tempel kunci API"></label><div class="dua"><button type="button" class="tbl garis" data-aksi="simpanKunci">Simpan Kunci</button><button type="button" class="tbl kuning" data-aksi="tesAI"' + (s.ai ? '' : ' disabled') + '>Tes Koneksi</button></div></div><p class="galat" id="galatSet" role="alert"></p></div><div class="bar-simpan"><button class="tbl utama">Simpan Pengaturan</button></div></form>';
  $('#formSet').onsubmit = async e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    d.persen_untung = d.persen_untung.replace(',', '.');
    const t = $('.bar-simpan .tbl', e.target);
    $('#galatSet').textContent = '';
    muat(t, true);
    try { S.set = await panggil('simpanPengaturan', d); pasangMerek(); toast('Pengaturan disimpan'); } catch (x) { if (x.kode !== 'SESI') { $('#galatSet').textContent = x.message; toast(x.message, 'galat'); } } finally { muat(t, false); }
  };
}
const pilAI = () => S.set.ai ? pil('hijau', 'circle-check', 'Terhubung') : pil('kuning', 'triangle-alert', 'Belum diatur');
function halLainnya(el) {
  const m = (atribut, ik, t, panah) => '<button class="kartu menu-lain" style="display:flex" ' + atribut + '>' + ikon(ik) + '<span>' + t + '</span>' + (panah ? ikon('chevron-right') : '') + '</button>';
  const hal = (h, t) => m('data-hal="' + h + '"', MENU[h][1], t || MENU[h][0], true);
  const gelap = document.documentElement.dataset.theme === 'dark';
  el.innerHTML = '<div class="sempit tumpuk" style="gap:12px"><div class="kartu baris"><span class="avatar">' + esc(inisial(S.u.nama)) + '</span><span><b class="tebal">' + esc(S.u.nama) + '</b><br><span class="kecil">' + (admin() ? 'Admin Toko' : 'Kasir') + '</span></span></div>' + (admin() ? hal('cek') + hal('riwayat', 'Riwayat Penjualan') + hal('pembelian', 'Riwayat Pembelian') + hal('banding', 'Banding Harga Supplier') + hal('laporan') + hal('pengguna') + hal('pengaturan') : hal('pembelian', 'Riwayat Pembelian') + hal('banding', 'Banding Harga Supplier')) +
    m('data-aksi="tema"', gelap ? 'sun' : 'moon', gelap ? 'Mode Terang' : 'Mode Gelap') + (admin() ? m('data-aksi="segarkan"', 'refresh-cw', 'Muat Ulang Data<br><span class="kecil">Pakai setelah mengubah Google Sheets langsung</span>') : '') + m('data-aksi="keluar"', 'log-out', '<span class="merah">Keluar</span>') + '</div>';
}
function pasangTema(t) { document.documentElement.dataset.theme = t; simpanL('tema', t); }

/* ---------- 18. Satu pengendali untuk semua ketukan ---------- */
const GAMBAR = {
  jual: halJual, nota: halNota, cek: halCek, riwayat: halRiwayat, beranda: halBeranda, foto: el => { halFoto(el); stripNota(el); }, barang: halBarang, form: halForm,
  pembelian: halPembelian, banding: halBanding, laporan: halLaporan, pengguna: halPengguna, pengaturan: halPengaturan, lainnya: halLainnya
};
const barisDari = t => S.nota.baris.find(r => r.kunci === t.closest('[data-kunci]').dataset.kunci);
const AKSI = {
  tutup: t => t.closest('dialog').close(), kembali: () => kembali(), keluar: () => keluar(), bukaAntrean: () => bukaAntrean(), bukaLonceng: () => bukaLonceng(),
  lihatPin: t => { const i = $('#loginPin'); const b = i.type === 'password'; i.type = b ? 'text' : 'password'; t.innerHTML = ikon(b ? 'eye-off' : 'eye'); t.setAttribute('aria-label', b ? 'Sembunyikan PIN' : 'Tampilkan PIN'); },
  katJual: t => { S.fJual.k = t.dataset.k; S.fJual.n = 60; $$('#chipJual .chip').forEach(c => c.setAttribute('aria-pressed', c === t)); daftarJual(); },
  lagiJual: () => { S.fJual.n += 100; daftarJual(); },
  tambah: t => tambahKrj(t.dataset.id, true),
  tambahCek: t => tambahKrj(t.dataset.id),
  hapusKrj: t => ubahKrj(t.dataset.id, 0),
  lebih: t => ubahKrj(t.dataset.id, qKrj(t.dataset.id) + 1),
  kurang: t => ubahKrj(t.dataset.id, qKrj(t.dataset.id) - 1),
  kosongkan: async () => { if (await tanya('Kosongkan keranjang?', 'Semua barang di keranjang akan dihapus.', 'Kosongkan', true)) { kosongkanKrj(); tutupSemua(); gambarKrj(); tampilBar(); } },
  lihatKrj: () => { dialog('Keranjang', '<div id="lembarKrj"></div>'); gambarKrj(); },
  bayar: () => bukaBayar(),
  cetakAkhir: () => cetakNota(S.notaAkhir),
  scanJual: () => scanKe('jual'),
  scanCek: () => scanKe('cek'),
  saringBanding: t => { S.fBanding.a = t.dataset.v; S.fBanding.n = 50; daftarBanding(); },
  cobaBanding: () => { S.bandingGalat = ''; muatBanding(); daftarBanding(); },
  bandingBarang: t => { S.fBanding = { q: S.peta.get(t.dataset.id).n, a: 'semua', n: 50 }; buka('banding'); },
  scanForm: async () => { const k = await pindaiBarcode(); const i = $('#hal-form [name=bc]'); if (k && i) i.value = k; },
  lihatHarga: t => { dialog('Harga', kartuHarga(S.peta.get(t.dataset.id))); },
  rentang: t => { const f = S[t.dataset.f]; if (t.dataset.r === 'pilih' && f.r !== 'pilih') { const r = rentang(f); f.dari = r[0]; f.sampai = r[1]; } f.r = t.dataset.r; f.n = 50; gambar(); },
  saring: t => { const f = S[t.dataset.f]; f[t.dataset.n] = t.dataset.v; f.n = 50; if (t.dataset.f === 'fBarang') { f.a = 'aktif'; tabelBarang(); } else gambar(); },
  saringNonaktif: () => { S.fBarang.a = S.fBarang.a === 'aktif' ? 'nonaktif' : 'aktif'; S.fBarang.k = ''; tabelBarang(); },
  lagi: t => { S[t.dataset.f].n += 100; if (S.hal === 'barang') tabelBarang(); else gambar(); },
  detailJual: t => detailJual(t.dataset.id),
  detailBeli: t => detailBeli(t.dataset.id),
  keLaris: () => { S.fLap.tab = 'laris'; S.fLap.r = '7'; buka('laporan'); },
  ambilFoto: () => pilihBerkas(true),
  pilihFoto: () => pilihBerkas(false),
  bacaNota: () => bacaNota(),
  manual: () => isiManual(),
  gantiFoto: () => buangNota(),
  notaBaru: () => { S.nota = null; S.tumpuk = []; gambar(); },
  bukaNota: t => bukaNota(S.tumpuk[Number(t.dataset.i)]),
  notaLanjut: () => bukaNota(notaBerikut()),
  batalNota: async () => { if (await tanya('Batalkan nota ini?', 'Hasil bacaan dan perubahan Anda akan dibuang.', 'Buang', true)) buangNota(); },
  simpanNota: () => simpanNota(false),
  tambahBaris: () => { const r = barisKosong(); S.nota.baris.push(r); $('#kartuNota').insertAdjacentHTML('beforeend', kartuBaris(r)); hitungNota(); pilihBarang(r); },
  hapusBaris: t => { const r = barisDari(t); S.nota.baris = S.nota.baris.filter(x => x !== r); t.closest('[data-kunci]').remove(); hitungNota(); },
  pilihBrg: t => pilihBarang(barisDari(t)),
  yaBarang: t => { const r = barisDari(t); r.status = 'LAMA'; ingatIsi(r); gantiKartu(r); },
  semuaSaran: () => { S.nota.baris.forEach(r => { if (!notaLama(S.peta.get(r.idBarang))) { r.hjMode = 'BARU'; r.hjSaran = true; } }); $('#kartuNota').innerHTML = S.nota.baris.map(kartuBaris).join(''); hitungNota(); },
  saranBaris: t => { const r = barisDari(t); r.hjMode = 'BARU'; r.hjSaran = true; gantiKartu(r); },
  scanBaris: t => scanBaris(barisDari(t)),
  pakaiMilik: t => { const r = barisDari(t); pakaiBarang(r, pemilikKode(r)); gantiKartu(r); },
  zoom: t => t.parentElement.classList.toggle('besar'),
  barangBaru: () => bukaForm(''),
  ubahBarang: t => bukaForm(t.dataset.id),
  pakaiSaranForm: t => { $('#hal-form [name=hj]').value = rp(Number(t.dataset.v)); saranForm(); },
  unduhExcel: () => unduh(buatXlsx(ekspor), namaBerkas(ekspor) + '.xlsx'),
  unduhPdf: t => unduhPdf(t),
  formPengguna: t => formPengguna(t.dataset.id),
  aturPin: t => formPengguna(t.dataset.id, true),
  aktifPengguna: async t => { const p = S.pengguna.find(x => x.id === t.dataset.id); if (!p.a || await tanya('Nonaktifkan ' + p.nama + '?', 'Pengguna ini langsung tidak bisa memakai aplikasi.', 'Nonaktifkan', true)) kirimPengguna(Object.assign({}, p, { a: !p.a }), t); },
  tesCetak: () => cetakNota(notaContoh(), $('#formSet [name=lebar_kertas]').value),
  simpanKunci: async t => {
    const i = $('#kunciAI');
    if (!i.value.trim()) { toast('Tempel kunci API dahulu', 'awas'); return; }
    muat(t, true, 'Memeriksa...');
    try { await panggil('simpanKunciAI', { kunci: i.value.trim() }); S.set.ai = true; i.value = ''; $('#pilAI').innerHTML = pilAI(); $('[data-aksi="tesAI"]').disabled = false; toast('Pembaca Nota AI terhubung'); } catch (e) { if (e.kode !== 'SESI') toast(e.message, 'galat'); } finally { muat(t, false); }
  },
  tesAI: async t => { muat(t, true, 'Menguji...'); try { const r = await panggil('tesKoneksi'); toast('Terhubung, model ' + r.model); } catch (e) { toast(e.message, 'galat'); } finally { muat(t, false); } },
  tema: () => { pasangTema(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); gambar(); },
  segarkan: async t => {
    t.disabled = true;
    toast('Memuat ulang data...', 'info');
    try { const d = await panggil('segarkan', { perangkat: S.perangkat }); S.set = d.pengaturan; S.v = d.v; pasangBarang(d.barang); pasangMerek(); S.jual.clear(); S.beliLain.clear(); hargaLain.clear(); await muatLanjutan(); toast('Data sudah terbaru'); } catch (e) { if (e.kode !== 'SESI') toast(e.message, 'galat'); } finally { t.disabled = false; }
  }
};

document.addEventListener('click', e => {
  const t = e.target.closest('[data-aksi],[data-hal]');
  if (!t || t.disabled) return;
  if (t.dataset.hal) { tutupSemua(); buka(t.dataset.hal); return; }
  const fn = AKSI[t.dataset.aksi];
  if (fn) fn(t);
});
const tundaJual = tunda(daftarJual, 80);
const tundaBarang = tunda(tabelBarang, 80);
const tundaBanding = tunda(daftarBanding, 80);
document.addEventListener('input', e => {
  const t = e.target;
  if ('uang' in t.dataset) { const n = keAngka(t.value); t.value = n ? rp(n) : ''; }
  if (t.id === 'cariCek') { S.fCek.q = t.value; hasilCek(); }
  if (t.id === 'cariJual') { S.fJual.q = t.value; S.fJual.n = 60; tundaJual(); }
  if (t.id === 'cariBanding') { S.fBanding.q = t.value; S.fBanding.n = 50; tundaBanding(); }
  if (t.id === 'cariBrg') { S.fBarang.q = t.value; S.fBarang.n = 50; tundaBarang(); }
  if (t.id === 'loginPin' || t.name === 'pin') t.value = t.value.replace(/\D/g, '');
  if (t.dataset.nota) { S.nota[t.dataset.nota] = t.dataset.nota === 'total' ? keAngka(t.value) : t.value; hitungNota(); }
  if (t.dataset.baris && t.type !== 'radio') {
    const r = barisDari(t);
    const n = t.dataset.baris;
    if (n === 'kemasan' || n === 'isi' || n === 'harga') { r.oto = Object.assign({}, r.oto, { [n]: false }); r.tetap = Object.assign({}, r.tetap, { [n]: true }); }
    if (n === 'jumlah' || n === 'isi') r[n] = keDesimal(t.value); else if (n === 'harga') r.harga = keAngka(t.value); else if (n === 'kemasan') r.kemasan = t.value; else if (n === 'hjBaru') { r.hjBaru = keAngka(t.value); r.hjSaran = false; } else if (n === 'hjk') r.hjk = keAngka(t.value); else if (n === 'kode') { r.kode = t.value; catatKetikan(t, e); } else r.baru[{ bn: 'n', bk: 'k', bs: 's' }[n]] = t.value;
    hitungNota();
  }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.qty) ubahKrj(t.dataset.qty, keDesimal(t.value) || qKrj(t.dataset.qty));
  if (t.dataset.baris === 'hjMode') { const r = barisDari(t); r.hjMode = t.value; hitungNota(); if (r.hjMode === 'BARU') $('[data-baris="hjBaru"]', t.closest('[data-kunci]')).focus(); }
  if (t.dataset.baris === 'kode' && t.isConnected) prosesKode(barisDari(t));
  if ((t.dataset.baris === 'kemasan' || t.dataset.baris === 'isi') && t.isConnected) segarkanOtomatis(barisDari(t), t.dataset.baris);
  if (t.dataset.nota === 'supplier') S.nota.baris.forEach(r => { if (r.status !== 'LAMA' && r.namaNota && S.alias.some(x => rapat(x.s) === rapat(S.nota.supplier) && rapat(x.n) === rapat(r.namaNota))) { cocokkan(r); gantiKartu(r); } else if (r.idBarang) segarkanOtomatis(r); });
  if (t.dataset.tgl && t.value) { S[t.dataset.f][t.dataset.tgl] = t.value; gambar(); }
  if (t.dataset.saring) { S[t.dataset.f][t.dataset.saring] = t.value; S[t.dataset.f].n = 50; gambar(); }
  if (t.id === 'caraCetak') simpanL('cetak', t.value);
});
document.addEventListener('focusin', e => { if (e.target.dataset && e.target.dataset.baris === 'kode') e.target.select(); });
/* Alat scanner fisik mengetik barcode lalu menekan Enter (sebagian memakai Tab). */
document.addEventListener('keydown', e => {
  if (!S.u) return;
  if (e.target.dataset && e.target.dataset.baris === 'kode' && !e.isComposing) {
    const t = e.target;
    if (e.key === 'Enter') { e.preventDefault(); if (performance.now() - kodeOtomatis > 400) selesaiKode(t); return; }
    if (e.key === 'Tab' && !e.shiftKey && ketik.el === t && ketik.n >= 6 && performance.now() - ketik.akhir < 150) { e.preventDefault(); selesaiKode(t); return; }
  }
  if (e.key === 'Enter' && e.target.id === 'cariJual') {
    e.preventDefault();
    const q = e.target.value.trim();
    const b = cariBarcode(q);
    if (b) { tambahKrj(b.id); e.target.value = ''; S.fJual.q = ''; daftarJual(); } else if (/^\d{8,14}$/.test(q)) toast('Barcode ' + q + ' belum terdaftar', 'awas');
  } else if (e.key === 'Enter' && e.target.id === 'cariCek') e.target.select();
  else if ((S.hal === 'jual' || S.hal === 'cek') && /^[\w]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && !$('dialog[open]')) {
    const i = $(S.hal === 'jual' ? '#cariJual' : '#cariCek');
    if (S.hal === 'cek') i.select();
    i.focus();
  }
});
$('#formLogin').addEventListener('submit', masuk);
window.addEventListener('online', () => { jeda = 0; kirimAntre(); });
window.addEventListener('beforeunload', e => { if (S.tumpuk.some(n => n.tahap === 'periksa' || n.tahap === 'siap') || (S.tumpuk.length > 1 && sisaNota())) e.preventDefault(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.token) { sinkron(); kirimAntre(); } });
setInterval(() => { if (!document.hidden && S.token) { sinkron(); pasangMerek(); } }, 90000);
/* Tombol kembali Android: tutup dialog dulu, lalu mundur satu halaman. */
window.addEventListener('popstate', e => {
  if (!S.u) return;
  const d = $$('dialog[open]').pop();
  if (d) { d.close(); history.pushState({ h: S.hal }, ''); return; }
  const h = e.state && e.state.h;
  if (!h || h === S.hal || h === 'nota' || h === 'form') return;
  if (S.riwayatHal[S.riwayatHal.length - 1] === h) S.riwayatHal.pop();
  buka(h, { kembali: true });
});

pasangTema(bacaL('tema', 'light'));
(function lanjutSesi() {
  const s = sesiBaca();
  if (!s || !s.token) { bangunkan(); return; }
  S.token = s.token;
  const t = $('#tblMasuk');
  muat(t, true, 'Membuka toko...');
  panggil('mulai', { perangkat: bacaL('perangkat', '') }).then(mulai).catch(e => {
    if (e.kode === 'SESI') return;
    S.token = '';
    $('#loginPesan').innerHTML = '<div class="info merah">' + ikon('circle-alert', 'm') + esc(e.message) + '</div>';
  }).finally(() => muat(t, false));
})();
