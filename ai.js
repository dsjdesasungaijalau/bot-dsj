const fs = require('fs');
const path = require('path');
const axios = require('axios');

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim();
const PENGETAHUAN_PATH = path.join(__dirname, 'pengetahuan.txt');
const KAMUS_OCU_PATH = path.join(__dirname, 'kamusocu.txt');
const NAMA_NOMOR_PATH = path.join(__dirname, 'nama_nomor.json');
const PERANGKAT_PATH = path.join(__dirname, 'perangkat.json');
const STATUS_PERANGKAT_PATH = path.join(__dirname, 'status_perangkat.json');
const SINONIM_KATA_PATH = path.join(__dirname, 'sinonimkata.json');

const riwayatChat = {};
const MAKS_RIWAYAT = 6;

function bersihkanSapaanBot(teks) {
  if (!teks || typeof teks !== 'string') return teks;
  return teks.replace(/\bang\b/gi, (match) =>
    match[0] === match[0].toUpperCase() ? 'Anda' : 'anda'
  );
}

function bacaFileTeks(filePath, label) {
  try {
    if (!fs.existsSync(filePath)) {
      console.log(`PERINGATAN: ${label} tidak ditemukan di`, filePath);
      return '';
    }
    return fs.readFileSync(filePath, 'utf8').trim();
  } catch (e) {
    console.log(`GAGAL BACA ${label}:`, e.message);
    return '';
  }
}

function bacaRingkasanPerangkat(customPath = null) {
  const kandidatPaths = [
    customPath,
    STATUS_PERANGKAT_PATH,
    PERANGKAT_PATH
  ].filter(Boolean);

  for (const p of kandidatPaths) {
    try {
      if (!fs.existsSync(p)) continue;
      const isi = fs.readFileSync(p, 'utf8').trim();
      if (!isi) continue;
      const data = JSON.parse(isi);
      const entries = Object.entries(data);
      if (entries.length === 0) continue;

      return entries
        .map(([key, item]) => {
          const jabatan = item.jabatan || key;
          const nama = item.nama ? ` (${item.nama})` : '';
          const status = item.status || 'belum tercatat';
          const ket = item.keterangan ? ` - ${item.keterangan}` : '';
          const upd = item.diperbarui ? ` [update: ${item.diperbarui}]` : '';
          return `- ${jabatan}${nama}: ${status}${ket}${upd}`;
        })
        .join('\n');
    } catch (e) {
      console.log(`GAGAL BACA ${path.basename(p)}:`, e.message);
    }
  }
  return '';
}

function bacaRingkasanSinonimKata(customPath = null) {
  const targetPath = customPath || SINONIM_KATA_PATH;
  try {
    if (!fs.existsSync(targetPath)) return '';
    const isi = fs.readFileSync(targetPath, 'utf8').trim();
    if (!isi) return '';
    const data = JSON.parse(isi);
    const entries = Object.entries(data);
    if (entries.length === 0) return '';

    return entries
      .map(([key, item]) => {
        const arti = item.arti ? ` — ${item.arti}` : '';
        const sinonim = Array.isArray(item.sinonim) && item.sinonim.length > 0
          ? ` | persamaan: ${item.sinonim.join(', ')}`
          : '';
        const hindari = Array.isArray(item.hindariJikaAda) && item.hindariJikaAda.length > 0
          ? ` | kecualikan jika ada: ${item.hindariJikaAda.join(', ')}`
          : '';
        return `- [${key}]${arti}${sinonim}${hindari}`;
      })
      .join('\n');
  } catch (e) {
    console.log('GAGAL BACA sinonimkata.json:', e.message);
    return '';
  }
}

function cariNamaWarga(pengirim, namaWarga) {
  if (namaWarga && String(namaWarga).trim()) {
    return String(namaWarga).trim();
  }
  try {
    if (!fs.existsSync(NAMA_NOMOR_PATH)) return null;
    const isi = fs.readFileSync(NAMA_NOMOR_PATH, 'utf8').trim();
    if (!isi) return null;
    const data = JSON.parse(isi);
    const bersih = String(pengirim || '').replace(/[^0-9]/g, '');
    const alt = bersih.startsWith('0') ? '62' + bersih.slice(1) : bersih;
    return data[bersih] || data[alt] || null;
  } catch (e) {
    return null;
  }
}

function simpanRiwayat(pengirim, role, teks) {
  if (!riwayatChat[pengirim]) {
    riwayatChat[pengirim] = [];
  }
  riwayatChat[pengirim].push({
    role,
    parts: [{ text: teks }]
  });
  if (riwayatChat[pengirim].length > MAKS_RIWAYAT) {
    riwayatChat[pengirim] = riwayatChat[pengirim].slice(-MAKS_RIWAYAT);
  }
}

async function jawabAI(pengirim, pesan, namaWarga = null, opts = {}) {
  const teksPesan = (pesan || '').trim();
  if (!teksPesan) {
    return 'Cubo ketik-an apo nan nak ditanyokan tantang layanan Kantor Desa Sungai Jalau.';
  }

  if (!GEMINI_API_KEY) {
    console.log('AI error: GEMINI_API_KEY belum diatur.');
    return 'Maaf yo, awak sadang sibuk sabanta. Cubo ulangi pelan-pelan apo nan nak diuruih, nanti awak taruihkan ka Kantor.';
  }

  const pengetahuan = bacaFileTeks(opts.pengetahuanPath || PENGETAHUAN_PATH, 'pengetahuan.txt');
  const kamusOcu = bacaFileTeks(opts.kamusOcuPath || KAMUS_OCU_PATH, 'kamusocu.txt');
  const dataPerangkat = bacaRingkasanPerangkat(opts.statusPerangkatPath || null);
  const dataSinonimKata = bacaRingkasanSinonimKata(opts.sinonimKataPath || null);
  const namaTerdaftar = cariNamaWarga(pengirim, namaWarga);
  const modelAktif = (process.env.GEMINI_MODEL || GEMINI_MODEL).trim();

  const systemInstruction = [
    'Anda adalah asisten layanan warga resmi untuk Kantor Desa Sungai Jalau (Kampar, Riau).',
    'Jawab pertanyaan warga dengan ramah, sopan, jelas, ringkas, dan menggunakan Bahasa Ocu yang luwes serta alami (bukan terjemahan kaku kata per kata) apabila warga menyapa/bertanya dalam Bahasa Ocu atau sesuai konteks.',
    namaTerdaftar
      ? `Nama warga yang sedang menghubungi adalah "${namaTerdaftar}". Sapa beliau dengan nama "${namaTerdaftar}" secara wajar pada awal balasan jika sesuai konteks.`
      : 'Jika nama warga belum tercatat, sapa dengan sopan tanpa mengarang nama.',
    'Kata panggilan "ang" hanya boleh diucapkan/dipahami sebagai input dari warga. Bot DILARANG KERAS menggunakan kata "ang" dalam balasan apa pun kepada siapa pun (baik warga maupun admin/Bos). Gunakan sapaan yang sopan seperti nama warga, "Bapak/Ibu", "Anda", atau "Bos" (khusus ke admin).',
    'Gunakan KAMUS BAHASA OCU dan PERSAMA
