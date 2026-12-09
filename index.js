const fs = require('fs');
const path = require('path');
const {
  kirimMenu,
  kirimMenuSurat,
  kirimMenuDTKS,
  kirimMenuPosyandu,
  kirimMenuPelayanan
} = require('./menu');
const { jawabAI, bacaRingkasanPerangkat, bacaRingkasanSinonimKata } = require('./ai');
const { jawabLLM } = require('./llmfallback');

const statePengguna = {};
const modeBahasa = {};
const pesanDiproses = new Set();
const kataOcu = ['awak', 'ado', 'nan', 'untuak', 'ka', 'cubo', 'nak', 'lai', 'indak', 'bilo', 'dimano', 'buek', 'mambuek', 'caliak', 'tulih'];
const TIMEOUT_MENU_MS = 2 * 60 * 1000;

// ===== BACA perangkat.json + pengetahuan.txt =====
const PATH_PERANGKAT = path.join(__dirname, 'perangkat.json');
const PATH_PENGETAHUAN = path.join(__dirname, 'pengetahuan.txt');
function bacaPerangkat() {
  try { return JSON.parse(fs.readFileSync(PATH_PERANGKAT, 'utf8')); }
  catch (e) { console.log('Gagal baca perangkat.json:', e.message); return {}; }
}
function simpanPerangkat(data) {
  try { fs.writeFileSync(PATH_PERANGKAT, JSON.stringify(data, null, 2)); return true; }
  catch (e) { console.log('Gagal simpan perangkat.json:', e.message); return false; }
}
function bacaPengetahuan() {
  try { return fs.readFileSync(PATH_PENGETAHUAN, 'utf8'); }
  catch (e) { return ''; }
}
// Ambil tugas dari pengetahuan.txt berdasarkan nama, biar jawaban lengkap
function cariTugasDariPengetahuan(nama) {
  const teks = bacaPengetahuan();
  if (!teks || !nama) return '';
  const baris = teks.split('\n').filter((b) => b.toLowerCase().includes(nama.toLowerCase().split(' ')[0]));
  // Cari baris yang ada nama + 'Tugas:'
  for (const b of baris) {
    const m = b.match(/Tugas:\s*(.+)/i);
    if (m) return m[1].trim().replace(/\.$/, '');
  }
  return '';
}

function normalisasiNomor(n) { return String(n || '').replace(/[^0-9]/g, ''); }
function apakahNomorBos(pengirim) {
  const noBos = normalisasiNomor(process.env.NO_BOS || '');
  if (!noBos) return false;
  const p = normalisasiNomor(pengirim);
  return p === noBos || p.endsWith(noBos.slice(-10)) || noBos.endsWith(p.slice(-10));
}
function escapeRegex(teks) { return String(teks).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function cocokkanKataUtuh(teksBaris, kueri) {
  const q = String(kueri || '').trim().toLowerCase();
  if (!q) return false;
  const pola = new RegExp(`(^|[^a-z0-9])${escapeRegex(q)}([^a-z0-9]|$)`, 'i');
  return pola.test(String(teksBaris || '').toLowerCase());
}
function tandaiPesanDiproses(kunci) {
  if (pesanDiproses.has(kunci)) return true;
  pesanDiproses.add(kunci);
  setTimeout(() => pesanDiproses.delete(kunci), 60000);
  return false;
}
function resetStatePengguna(pengirim) {
  statePengguna[pengirim] = { menuAktif: null, langkah: null, terakhirAktif: Date.now() };
}
function ambilState(pengirim) {
  if (!statePengguna[pengirim]) resetStatePengguna(pengirim);
  return statePengguna[pengirim];
}
function tentukanModeOcu(pengirim, teksAsli) {
  if (modeBahasa[pengirim]) return modeBahasa[pengirim] === 'ocu';
  const s = String(teksAsli || '').toLowerCase();
  const ketemuOcu = kataOcu.some((k) => new RegExp(`\\b${k}\\b`, 'i').test(s));
  if (ketemuOcu) modeBahasa[pengirim] = 'ocu';
  else modeBahasa[pengirim] = 'id';
  return modeBahasa[pengirim] === 'ocu';
}
function cariStatusPerangkat(teksBersih) {
  const q = String(teksBersih || '').trim().toLowerCase();
  if (!q) return null;
  const qNorm = q.replace(/\bdusun\s+1\b/g, 'dusun i').replace(/\bdusun\s+2\b/g, 'dusun ii').replace(/\bdusun\s+3\b/g, 'dusun iii').replace(/\bdusun\s+4\b/g, 'dusun iv').replace(/\badar\s+ahmadi\b/g, 'asdar ahmadi');
  const ringkasan = bacaRingkasanPerangkat();
  if (!ringkasan) return null;
  const barisList = ringkasan.split('\n').map((b) => b.trim()).filter(Boolean);
  for (const b of barisList) {
    if (cocokkanKataUtuh(b, q) || (qNorm !== q && cocokkanKataUtuh(b, qNorm))) return b;
  }
  return null;
}

const KAMUS_OCU = {
  'buek': 'buat', 'mambuek': 'buat', 'bikin': 'buat', 'bikinkan': 'buat',
  'nak': 'mau', 'ndak': 'mau', 'hendak': 'mau',
  'caliak': 'lihat', 'caliek': 'lihat', 'maliek': 'lihat', 'liat': 'lihat',
  'tulih': 'tulis', 'bilo': 'kapan', 'dimano': 'dimana', 'dima': 'dimana',
  'cubo': 'coba', 'untuak': 'untuk', 'jo': 'dan', 'nan': 'yang',
  'ado': 'ada', 'indak': 'tidak', 'ngadu': 'lapor', 'usao': 'usaha', 'usaho': 'usaha'
};
function normalisasiTeks(t) {
  let s = String(t || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  return s.split(' ').map((k) => KAMUS_OCU[k] || k).join(' ');
}
function mengandung(teksNorm, daftar) { return daftar.some((k) => teksNorm.includes(k)); }

const PETA_PERANGKAT = [
  { key: 'kades', kata: ['kades', 'kepala desa', 'nirwan', 'pak kades'] },
  { key: 'sekdes', kata: ['sekdes', 'sekretaris desa', 'suryadi', 'pak suryadi'] },
  { key: 'kasi_pelayanan', kata: ['kasi pelayanan', 'anreanura'] },
  { key: 'kasi_pemerintahan', kata: ['kasi pemerintahan', 'patmawati'] },
  { key: 'operator', kata: ['operator', 'adri saputra', 'kasi kesejahteraan', 'kesejahteraan'] },
  { key: 'kaur_umum', kata: ['kaur umum', 'mutia', 'kaur'] },
  { key: 'bendahara', kata: ['bendahara', 'bukben', 'arista'] },
  { key: 'staf', kata: ['staf', 'kikon', 'riskon'] },
  { key: 'kadus_ujung_padang', kata: ['kadus ujung padang', 'ujung padang', 'kamaruddin'] },
  { key: 'kadus_1', kata: ['kadus 1', 'kadus i', 'kadus satu', 'asdar', 'asdar ahmadi'] },
  { key: 'kadus_2', kata: ['kadus 2', 'kadus ii', 'kadus dua', 'irwansyah'] },
  { key: 'kadus_3', kata: ['kadus 3', 'kadus iii', 'kadus tiga', 'sri ayu', 'ayu amelia'] },
  { key: 'kadus_4', kata: ['kadus 4', 'kadus iv', 'kadus empat', 'badri'] },
  { key: 'kadus_santul', kata: ['kadus santul', 'santul', 'hendri'] },
];
function cariKeyPerangkat(teksBersih) {
  const t = normalisasiTeks(teksBersih);
  const tAsli = String(teksBersih || '').toLowerCase();
  const semua = [];
  for (const p of PETA_PERANGKAT) for (const k of p.kata) semua.push({ key: p.key, kata: k });
  semua.sort((a, b) => b.kata.length - a.kata.length);
  for (const s of semua) {
    if (s.kata === 'adri saputra' || s.kata === 'badri') {
      if (cocokkanKataUtuh(tAsli, s.kata)) return s.key;
      continue;
    }
    if (t.includes(s.kata)) return s.key;
  }
  if (cocokkanKataUtuh(tAsli, 'adri')) return 'operator';
  if (cocokkanKataUtuh(tAsli, 'badri')) return 'kadus_4';
  return null;
}

// Jawaban perangkat: STATUS dari perangkat.json + TUGAS dari pengetahuan.txt, bahasa ngikutin penanya, TANPA sebut Bos
function buatJawabanPerangkat(data, gunakanOcu) {
  const nama = data.nama || '';
  const jabatan = data.jabatan || '';
  const status = String(data.status || '').toLowerCase();
  const ket = data.keterangan || '';
  const upd = data.diperbarui || '';
  const tugas = cariTugasDariPengetahuan(nama);
  if (gunakanOcu) {
    let statusOcu = status;
    if (status.includes('di kantor')) statusOcu = 'ado di kantor';
    else if (status.includes('tidak di kantor')) statusOcu = 'indak di kantor';
    else if (status.includes('di luar kantor')) statusOcu = 'di lua kantor';
    else if (status.includes('belum terkonfirmasi')) statusOcu = 'alun bisa dipastikan';
    let ketOcu = ket.replace(/Sedang/gi, 'Sadng').replace(/Melayani/gi, 'Malayani');
    let teks = `👨‍💼 *${nama}* (${jabatan})\nKini ${statusOcu}. ${ketOcu}`;
    if (tugas) teks += `\nTugasnyo: ${tugas}.`;
    if (upd) teks += `\nUpdate: ${upd}`;
    teks += `\n\nKetik *menu* untuak layanan lain.`;
    return teks.trim();
  } else {
    let teks = `👨‍💼 *${nama}* (${jabatan})\nSaat ini ${status}. ${ket}`;
    if (tugas) teks += `\nTugasnya: ${tugas}.`;
    if (upd) teks += `\nUpdate: ${upd}`;
    teks += `\n\nKetik *menu* untuk layanan lain.`;
    return teks.trim();
  }
}
function apakahTanyaPerangkat(teksBersih) {
  const t = normalisasiTeks(teksBersih);
  const tAsli = String(teksBersih || '').toLowerCase();
  const kataTanya = ['dimana', 'dimano', 'kapan', 'bilo', 'ada', 'ado', 'di kantor', 'mano', 'kini', 'sekarang', 'ada gak', 'ado ndak', 'tugas', 'tugasnyo', 'siapa', 'siapo', 'apa tugas'];
  const adaKataTanya = kataTanya.some((k) => t.includes(k) || tAsli.includes(k));
  const key = cariKeyPerangkat(teksBersih);
  if (!key) return null;
  if (adaKataTanya) return key;
  if (t.split(' ').length <= 2) return key;
  return null;
}

async function tanganiTambahIngatan(pengirim, teksBersih, kirimPesan, gunakanOcu) {
  const lower = String(teksBersih || '').toLowerCase().trim();
  if (!lower.startsWith('tambah ingatan')) return false;
  if (!apakahNomorBos(pengirim)) {
    await kirimPesan(pengirim, gunakanOcu ? 'Maaf, tambah ingatan cuma bisa dari nomor BOS.' : 'Maaf, tambah ingatan hanya bisa dari nomor BOS.');
    return true;
  }
  const isi = teksBersih.slice('tambah ingatan'.length).trim();
  if (!isi) {
    await kirimPesan(pengirim, gunakanOcu ? 'Tulih ingatannyo Bos, contoh: tambah ingatan kades ado di kantor.' : 'Tulis ingatannya Bos, contoh: tambah ingatan kades di kantor.');
    return true;
  }
  const key = cariKeyPerangkat(isi);
  if (!key) {
    await kirimPesan(pengirim, gunakanOcu ? 'Siapo nan nak di-update Bos? Cubo sebut namo / jabatannyo, misal: tambah ingatan kades ado di kantor.' : 'Siapa yang mau di-update Bos? Coba sebut nama / jabatannya, misal: tambah ingatan kades di kantor.');
    return true;
  }
  const data = bacaPerangkat();
  if (!data[key]) data[key] = { jabatan: key, nama: key, status: '', keterangan: '', diperbarui: '' };
  const isiLower = isi.toLowerCase();
  let statusBaru = data[key].status || '';
  if (isiLower.includes('tidak di kantor') || isiLower.includes('indak di kantor') || isiLower.includes('tidak ada') || isiLower.includes('indak ado')) statusBaru = 'tidak di kantor';
  else if (isiLower.includes('di luar kantor') || isiLower.includes('di lua kantor') || isiLower.includes('keluar') || isiLower.includes('di lapangan')) statusBaru = 'di luar kantor';
  else if (isiLower.includes('di kantor') || isiLower.includes('ado di kantor') || isiLower.includes('ada di kantor')) statusBaru = 'di kantor';
  const now = new Date();
  const tgl = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  data[key].status = statusBaru || data[key].status;
  data[key].keterangan = isi;
  data[key].diperbarui = tgl;
  simpanPerangkat(data);
  await kirimPesan(pengirim, gunakanOcu ? `✅ Siap Bos, udah gw simpan.\n${data[key].nama} (${data[key].jabatan}) - ${data[key].status}\n${isi}` : `✅ Siap Bos, sudah saya simpan.\n${data[key].nama} (${data[key].jabatan}) - ${data[key].status}\n${isi}`);
  return true;
}

const SUB_MENU_AKSI = {
  surat: {
    '1': { langkah: 'surat_sktm', konteks: 'SURAT SKTM', pesan: (ocu) => ocu ? '📄 *Surat SKTM* — Silakan tulih namo lengkap, NIK, alamat dusun, jo keperluan. (Ketik *0* untuak baliak ka menu).' : '📄 *Surat SKTM* — Silakan kirim nama lengkap, NIK, alamat dusun, dan keperluan. (Ketik *0* untuk kembali ke menu).' },
    '2': { langkah: 'surat_domisili', konteks: 'SURAT DOMISILI', pesan: (ocu) => ocu ? '📄 *Surat Domisili* — Silakan tulih namo lengkap, NIK, jo alamat dusun. (Ketik *0* untuak baliak ka menu).' : '📄 *Surat Domisili* — Silakan kirim nama lengkap, NIK, dan alamat dusun. (Ketik *0* untuk kembali ke menu).' },
    '3': { langkah: 'surat_usaha', konteks: 'SURAT USAHA', pesan: (ocu) => ocu ? '📄 *Surat Usaha* — Silakan tulih namo lengkap, NIK, alamat dusun, jo jenis usaho. (Ketik *0* untuak baliak ka menu).' : '📄 *Surat Usaha* — Silakan kirim nama lengkap, NIK, alamat dusun, dan jenis usaha. (Ketik *0* untuk kembali ke menu).' },
    '4': { langkah: 'surat_keterangan', konteks: 'SURAT KETERANGAN', pesan: (ocu) => ocu ? '📄 *Surat Keterangan* — Silakan tulih namo lengkap, NIK, jo keperluan surat keterangan. (Ketik *0* untuak baliak ka menu).' : '📄 *Surat Keterangan* — Silakan kirim nama lengkap, NIK, dan keperluan surat keterangan. (Ketik *0* untuk kembali ke menu).' }
  },
  dtks: {
    '1': { langkah: 'dtks_cek_desil', konteks: 'CEK DESIL DTKS', pesan: (ocu) => ocu ? '📊 *Cek Desil* — Silakan tulih NIK atau namo lengkap warga untuak pengecekan desil. (Ketik *0* untuak baliak ka menu).' : '📊 *Cek Desil* — Silakan kirim NIK atau nama lengkap warga untuk pengecekan desil. (Ketik *0* untuk kembali ke menu).' },
    '2': { langkah: 'dtks_cek_daftar', konteks: 'CEK DAFTAR DTKS / DTSN', pesan: (ocu) => ocu ? '📊 *Cek Daftar DTKS / DTSN* — Silakan tulih NIK atau namo lengkap warga untuak mangcek daftar DTKS / DTSN. (Ketik *0* untuak baliak ka menu).' : '📊 *Cek Daftar DTKS / DTSN* — Silakan kirim NIK atau nama lengkap warga untuk mengecek daftar DTKS / DTSN. (Ketik *0* untuk kembali ke menu).' },
    '3': { langkah: 'dtks_penyanggahan_judol', konteks: 'PENYANGGAHAN DATA / JUDOL', pesan: (ocu) => ocu ? '📊 *Penyanggahan Data / Judol* — Silakan tulih NIK, namo lengkap, jo keterangan sanggahan data/judol. (Ketik *0* untuak baliak ka menu).' : '📊 *Penyanggahan Data / Judol* — Silakan kirim NIK, nama lengkap, dan keterangan sanggahan data/judol. (Ketik *0* untuk kembali ke menu).' }
  },
  posyandu: {
    '1': { langkah: 'posyandu_jadwal', konteks: 'JADWAL POSYANDU', pesan: (ocu) => ocu ? '👶 *Jadwal Posyandu* — Silakan tulih namo dusun (Ujung Padang, Dusun I–IV, atau Santul) untuak maliek jadwal Posyandu. (Ketik *0* untuak baliak ka menu).' : '👶 *Jadwal Posyandu* — Silakan kirim nama dusun (Ujung Padang, Dusun I–IV, atau Santul) untuk melihat jadwal Posyandu. (Ketik *0* untuk kembali ke menu).' },
    '2': { langkah: 'posyandu_cek_gizi_anak', konteks: 'CEK GIZI ANAK', pesan: (ocu) => ocu ? '👶 *Cek Gizi Anak* — Silakan tulih namo anak, usia, dusun, jo keluhan/informasi gizi nan nak ditanyokan. (Ketik *0* untuak baliak ka menu).' : '👶 *Cek Gizi Anak* — Silakan kirim nama anak, usia, dusun, dan informasi/pertanyaan cek gizi anak. (Ketik *0* untuk kembali ke menu).' }
  },
  pelayanan: {
    '1': { langkah: 'pelayanan_jam_kantor', konteks: 'JAM PELAYANAN KANTOR', pesan: (ocu) => ocu ? '🏛️ *Jam Pelayanan Kantor* — Pelayanan kantor desa bukak pado hari karajo. Ketik *0* untuak baliak ka menu.' : '🏛️ *Jam Pelayanan Kantor* — Pelayanan kantor desa buka pada hari kerja. Ketik *0* untuk kembali ke menu.' },
    '2': { langkah: 'pelayanan_lapor_pengaduan', konteks: 'LAPOR / PENGADUAN', pesan: (ocu) => ocu ? '🏛️ *Lapor / Pengaduan* — Silakan tulih uraian laporan atau pengaduan warga beserta lokasi dusunnyo. (Ketik *0* untuak baliak ka menu).' : '🏛️ *Lapor / Pengaduan* — Silakan tulis uraian laporan atau pengaduan warga beserta lokasi dusunnya. (Ketik *0* untuk kembali ke menu).' },
    '3': { langkah: 'pelayanan_tanya_info_desa', konteks: 'TANYA PELAYANAN / INFO DESA', pesan: (ocu) => ocu ? '🏛️ *Tanya Pelayanan / Info Desa* — Silakan tulih pertanyaan tantang pelayanan atau informasi Desa Sungai Jalau. (Ketik *0* untuak baliak ka menu).' : '🏛️ *Tanya Pelayanan / Info Desa* — Silakan tulis pertanyaan mengenai pelayanan atau informasi Desa Sungai Jalau. (Ketik *0* untuk kembali ke menu).' }
  }
};

async function tanganiDeteksiKataKunci(pengirim, teksBersih, kirimPesan, gunakanOcu) {
  const t = normalisasiTeks(teksBersih);
  const st = ambilState(pengirim);
  if (mengandung(t, ['sktm', 'surat tidak mampu', 'surat miskin'])) {
    st.menuAktif = 'surat'; st.langkah = 'surat_sktm'; st.terakhirAktif = Date.now();
    await kirimPesan(pengirim, SUB_MENU_AKSI.surat['1'].pesan(gunakanOcu)); return true;
  }
  if (mengandung(t, ['domisili'])) {
    st.menuAktif = 'surat'; st.langkah = 'surat_domisili'; st.terakhirAktif = Date.now();
    await kirimPesan(pengirim, SUB_MENU_AKSI.surat['2'].pesan(gunakanOcu)); return true;
  }
  if (mengandung(t, ['surat usaha', 'usaha', 'sku'])) {
    if (t.includes('surat') || t.includes('usaha') || t.includes('buat') || t.includes('sku')) {
      st.menuAktif = 'surat'; st.langkah = 'surat_usaha'; st.terakhirAktif = Date.now();
      await kirimPesan(pengirim, SUB_MENU_AKSI.surat['3'].pesan(gunakanOcu)); return true;
    }
  }
  if (mengandung(t, ['surat keterangan'])) {
    st.menuAktif = 'surat'; st.langkah = 'surat_keterangan'; st.terakhirAktif = Date.now();
    await kirimPesan(pengirim, SUB_MENU_AKSI.surat['4'].pesan(gunakanOcu)); return true;
  }
  if (mengandung(t, ['desil', 'cek bansos', 'cek bantuan'])) {
    st.menuAktif = 'dtks'; st.langkah = 'dtks_cek_desil'; st.terakhirAktif = Date.now();
    await kirimPesan(pengirim, SUB_MENU_AKSI.dtks['1'].pesan(gunakanOcu)); return true;
  }
  if (mengandung(t, ['daftar dtks', 'daftar dtsn', 'terdaftar dtks', 'terdaftar dtsn'])) {
    st.menuAktif = 'dtks'; st.langkah = 'dtks_cek_daftar'; st.terakhirAktif = Date.now();
    await kirimPesan(pengirim, SUB_MENU_AKSI.dtks['2'].pesan(gunakanOcu)); return true;
  }
  if (mengandung(t, ['sanggah', 'penyanggahan', 'judol', 'judi online', 'salah data'])) {
    st.menuAktif = 'dtks'; st.langkah = 'dtks_penyanggahan_judol'; st.terakhirAktif = Date.now();
    await kirimPesan(pengirim, SUB_MENU_AKSI.dtks['3'].pesan(gunakanOcu)); return true;
  }
  if (mengandung(t, ['posyandu'])) {
    if (t.includes('jadwal') || t.includes('kapan')) {
      st.menuAktif = 'posyandu'; st.langkah = 'posyandu_jadwal'; st.terakhirAktif = Date.now();
      await kirimPesan(pengirim, SUB_MENU_AKSI.posyandu['1'].pesan(gunakanOcu)); return true;
    }
  }
  if (mengandung(t, ['gizi', 'stunting', 'timbang', 'berat badan anak', 'anak kurus'])) {
    st.menuAktif = 'posyandu'; st.langkah = 'posyandu_cek_gizi_anak'; st.terakhirAktif = Date.now();
    await kirimPesan(pengirim, SUB_MENU_AKSI.posyandu['2'].pesan(gunakanOcu)); return true;
  }
  if (mengandung(t, ['lapor', 'pengaduan', 'jalan rusak', 'lampu mati', 'air mati'])) {
    st.menuAktif = 'pelayanan'; st.langkah = 'pelayanan_lapor_pengaduan'; st.terakhirAktif = Date.now();
    await kirimPesan(pengirim, SUB_MENU_AKSI.pelayanan['2'].pesan(gunakanOcu)); return true;
  }
  if (mengandung(t, ['jam kantor', 'jam buka', 'kantor buka', 'jam pelayanan', 'buka jam'])) {
    st.menuAktif = 'pelayanan'; st.langkah = 'pelayanan_jam_kantor'; st.terakhirAktif = Date.now();
    await kirimPesan(pengirim, SUB_MENU_AKSI.pelayanan['1'].pesan(gunakanOcu)); return true;
  }
  if (t === 'surat' || mengandung(t, ['surat menyurat', 'buat surat', 'mau surat', 'urus surat'])) {
    statePengguna[pengirim] = { menuAktif: 'surat', langkah: null, terakhirAktif: Date.now() };
    await kirimMenuSurat(pengirim, kirimPesan, { gunakanOcu }); return true;
  }
  if (t === 'dtks' || t === 'dtsn' || mengandung(t, ['dtks', 'dtsn'])) {
    statePengguna[pengirim] = { menuAktif: 'dtks', langkah: null, terakhirAktif: Date.now() };
    await kirimMenuDTKS(pengirim, kirimPesan, { gunakanOcu }); return true;
  }
  if (t === 'posyandu' || mengandung(t, ['posyandu'])) {
    statePengguna[pengirim] = { menuAktif: 'posyandu', langkah: null, terakhirAktif: Date.now() };
    await kirimMenuPosyandu(pengirim, kirimPesan, { gunakanOcu }); return true;
  }
  if (t === 'pelayanan' || mengandung(t, ['pelayanan', 'info desa', 'tanya desa'])) {
    statePengguna[pengirim] = { menuAktif: 'pelayanan', langkah: null, terakhirAktif: Date.now() };
    await kirimMenuPelayanan(pengirim, kirimPesan, { gunakanOcu }); return true;
  }
  return false;
}
function cariKonteksLangkah(langkah) {
  for (const menu of Object.values(SUB_MENU_AKSI)) {
    for (const aksi of Object.values(menu)) {
      if (aksi.langkah === langkah) return aksi.konteks || langkah;
    }
  }
  return langkah;
}
async function tanganiPilihanSubMenu(pengirim, menuAktif, teksLower, kirimPesan, gunakanOcu) {
  if (teksLower === '0') {
    statePengguna[pengirim] = { menuAktif: 'utama', langkah: null, terakhirAktif: Date.now() };
    await kirimMenu(pengirim, kirimPesan, { gunakanOcu }); return true;
  }
  const daftarAksi = SUB_MENU_AKSI[menuAktif];
  if (!daftarAksi) return false;
  const aksi = daftarAksi[teksLower];
  if (!aksi) return false;
  const st = ambilState(pengirim);
  st.langkah = aksi.langkah; st.terakhirAktif = Date.now();
  await kirimPesan(pengirim, typeof aksi.pesan === 'function' ? aksi.pesan(gunakanOcu) : aksi.pesan);
  return true;
}
async function prosesJawabanAI(pengirim, teksBersih, namaWarga) {
  try {
    const balasanAI = await jawabAI(pengirim, teksBersih, namaWarga);
    if (balasanAI && !balasanAI.includes('mengalami gangguan sementara')) return balasanAI;
    return await jawabLLM(pengirim, teksBersih);
  } catch (err) { console.log('Fallback jawabLLM:', err.message); return await jawabLLM(pengirim, teksBersih); }
}
async function tanganiJawabanLangkah(pengirim, teksBersih, namaWarga, kirimPesan, gunakanOcu) {
  const st = ambilState(pengirim);
  if (teksBersih.trim().toLowerCase() === '0') {
    st.langkah = null; st.menuAktif = 'utama'; st.terakhirAktif = Date.now();
    await kirimMenu(pengirim, kirimPesan, { gunakanOcu }); return true;
  }
  const konteks = cariKonteksLangkah(st.langkah);
  const teksUntukAI = `[Konteks: ${konteks}] ${teksBersih}`;
  const langkahSelesai = st.langkah;
  st.langkah = null; st.menuAktif = null; st.terakhirAktif = Date.now();
  const balasan = await prosesJawabanAI(pengirim, teksUntukAI, namaWarga);
  const penutup = gunakanOcu ? '\n\nKetik *menu* untuak baliak ka menu.' : '\n\nKetik *menu* untuk kembali ke menu.';
  await kirimPesan(pengirim, balasan + penutup);
  console.log(`Langkah selesai: ${langkahSelesai} dari ${pengirim}`);
  return true;
}
async function tanganiPesanMasuk(pengirim, teksMasuk, kirimPesan, namaWarga = null) {
  const teksBersih = String(teksMasuk || '').trim();
  if (!teksBersih) return;
  const kunciUnik = `${pengirim}:${teksBersih}`;
  if (tandaiPesanDiproses(kunciUnik)) return;
  const teksLower = teksBersih.toLowerCase();
  const gunakanOcu = tentukanModeOcu(pengirim, teksBersih);
  const st = ambilState(pengirim);
  if (teksLower.startsWith('tambah ingatan')) {
    await tanganiTambahIngatan(pengirim, teksBersih, kirimPesan, gunakanOcu);
    return;
  }
  if (teksLower === 'menu') {
    resetStatePengguna(pengirim);
    statePengguna[pengirim].menuAktif = 'utama';
    statePengguna[pengirim].terakhirAktif = Date.now();
    await kirimMenu(pengirim, kirimPesan, { gunakanOcu });
    return;
  }
  if (st.menuAktif === 'utama' && Date.now() - (st.terakhirAktif || 0) > TIMEOUT_MENU_MS) {
    st.menuAktif = null; st.langkah = null;
  }
  if (st.menuAktif === 'utama' && teksLower === '0') {
    st.menuAktif = null; st.langkah = null;
    await kirimPesan(pengirim, gunakanOcu ? 'Siap, silakan tanyo bebas se. Ketik *menu* kalau nak baliak ka menu.' : 'Siap, silakan tanya bebas saja. Ketik *menu* kalau mau kembali ke menu.');
    return;
  }
  if (st.langkah) {
    await tanganiJawabanLangkah(pengirim, teksBersih, namaWarga, kirimPesan, gunakanOcu);
    return;
  }
  if (st.menuAktif && st.menuAktif !== 'utama') {
    const ditangani = await tanganiPilihanSubMenu(pengirim, st.menuAktif, teksLower, kirimPesan, gunakanOcu);
    if (ditangani) return;
  }
  if (st.menuAktif === 'utama') {
    if (teksLower === '1') { statePengguna[pengirim] = { menuAktif: 'surat', langkah: null, terakhirAktif: Date.now() }; await kirimMenuSurat(pengirim, kirimPesan, { gunakanOcu }); return; }
    if (teksLower === '2') { statePengguna[pengirim] = { menuAktif: 'dtks', langkah: null, terakhirAktif: Date.now() }; await kirimMenuDTKS(pengirim, kirimPesan, { gunakanOcu }); return; }
    if (teksLower === '3') { statePengguna[pengirim] = { menuAktif: 'posyandu', langkah: null, terakhirAktif: Date.now() }; await kirimMenuPosyandu(pengirim, kirimPesan, { gunakanOcu }); return; }
    if (teksLower === '4') { statePengguna[pengirim] = { menuAktif: 'pelayanan', langkah: null, terakhirAktif: Date.now() }; await kirimMenuPelayanan(pengirim, kirimPesan, { gunakanOcu }); return; }
  }
  const keyPerangkat = apakahTanyaPerangkat(teksBersih);
  if (keyPerangkat) {
    const data = bacaPerangkat();
    if (data[keyPerangkat]) {
      await kirimPesan(pengirim, buatJawabanPerangkat(data[keyPerangkat], gunakanOcu));
      return;
    }
  }
  const infoPerangkat = cariStatusPerangkat(teksBersih);
  if (infoPerangkat) { await kirimPesan(pengirim, infoPerangkat); return; }
  if (!st.menuAktif || st.menuAktif === 'utama') {
    const ketemuKataKunci = await tanganiDeteksiKataKunci(pengirim, teksBersih, kirimPesan, gunakanOcu);
    if (ketemuKataKunci) return;
  }
  const balasanFinal = await prosesJawabanAI(pengirim, teksBersih, namaWarga);
  await kirimPesan(pengirim, balasanFinal);
}
module.exports = { tanganiPesanMasuk, resetStatePengguna, cariStatusPerangkat, bacaRingkasanSinonimKata };
const express = require('express');
require('dotenv').config();
const app = express();
app.use(express.json());
app.get('/', (req, res) => res.send('Bot Desa Sungai Jalau JALAN ✅'));
app.post('/webhook', async (req, res) => {
  try {
    const body = req.body || {};
    const pengirim = body.pengirim || body.from || 'unknown';
    const teks = body.teks || body.text || body.message || '';
    const nama = body.nama || null;
    const kirimPesan = async (to, pesan) => { console.log(`Kirim ke ${to}: ${pesan}`); };
    if (teks) await tanganiPesanMasuk(pengirim, teks, kirimPesan, nama);
    res.json({ ok: true });
  } catch (e) { console.log('Webhook error:', e.message); res.json({ ok: false, error: e.message }); }
});
const PORT = process.env.PORT || 3000;
if (require.main === module) {
  app.listen(PORT, () => console.log(`Server jalan di port ${PORT}`));
}