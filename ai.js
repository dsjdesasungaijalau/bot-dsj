const fs = require('fs');
const path = require('path');
const axios = require('axios');

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim();
const PENGETAHUAN_PATH = path.join(__dirname, 'pengetahuan.txt');
const KAMUS_OCU_PATH = path.join(__dirname, 'kamusocu.txt');
const NAMA_NOMOR_PATH = path.join(__dirname, 'nama_nomor.json');

// Riwayat percakapan per nomor pengirim (maksimal 6 pesan terakhir)
const riwayatChat = {};
const MAKS_RIWAYAT = 6;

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

async function jawabAI(pengirim, pesan, namaWarga = null) {
  const teksPesan = (pesan || '').trim();
  if (!teksPesan) {
    return 'Cubo ketik-an apo nan nak ditanyokan tantang layanan Kantor Desa Sungai Jalau.';
  }

  if (!GEMINI_API_KEY) {
    console.log('AI error: GEMINI_API_KEY belum diatur.');
    return 'Maaf yo, awak sadang sibuk sabanta. Cubo ulangi pelan-pelan apo nan nak diuruih, nanti awak taruihkan ka Kantor.';
  }

  const pengetahuan = bacaFileTeks(PENGETAHUAN_PATH, 'pengetahuan.txt');
  const kamusOcu = bacaFileTeks(KAMUS_OCU_PATH
