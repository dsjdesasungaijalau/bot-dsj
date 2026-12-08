const fs = require('fs');
const path = require('path');
const axios = require('axios');

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();
const PENGETAHUAN_PATH = path.join(__dirname, 'pengetahuan.txt');

// Riwayat percakapan per nomor pengirim (maksimal 6 pesan terakhir)
const riwayatChat = {};
const MAKS_RIWAYAT = 6;

function bacaPengetahuan() {
  try {
    if (!fs.existsSync(PENGETAHUAN_PATH)) {
      console.log('PERINGATAN: pengetahuan.txt tidak ditemukan di', PENGETAHUAN_PATH);
      return '';
    }
    return fs.readFileSync(PENGETAHUAN_PATH, 'utf8').trim();
  } catch (e) {
    console.log('GAGAL BACA pengetahuan.txt:', e.message);
    return '';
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

async function jawabAI(pengirim, pesan) {
  const teksPesan = (pesan || '').trim();
  if (!teksPesan) {
    return 'Silakan ketik pertanyaan Anda terkait layanan Kantor Desa Sungai Jalau.';
  }

  if (!GEMINI_API_KEY) {
    console.log('AI error: GEMINI_API_KEY belum diatur.');
    return 'Maaf ya, saya lagi sibuk dikit. Boleh ulangi pelan-pelan mau urus apa? Nanti saya teruskan ke Kantor.';
  }

  const pengetahuan = bacaPengetahuan();
  const modelAktif = (process.env.GEMINI_MODEL || GEMINI_MODEL).trim();

  const systemInstruction = [
    'Anda adalah asisten layanan warga resmi untuk Kantor Desa Sungai Jalau.',
    'Jawab pertanyaan warga secara sopan, jelas, ringkas, dan berbahasa Indonesia alami.',
    'Gunakan HANYA informasi yang ada pada DATA PENGETAHUAN di bawah ini.',
    'Jika pertanyaan berada di luar DATA PENGETAHUAN atau menyangkut urusan pribadi/mendesak yang tidak tercatat, jawab persis: "Untuk hal tersebut belum ada di catatan saya, nanti saya teruskan ke Bos / Kantor ya."',
    '',
    '=== DATA PENGETAHUAN ===',
    pengetahuan || '(Data pengetahuan kosong)'
  ].join('\n');

  const historiSebelumnya = riwayatChat[pengirim] || [];
  const contents = [
    ...historiSebelumnya,
    {
      role: 'user',
      parts: [{ text: teksPesan }]
    }
  ];

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelAktif)}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;

  try {
    const res = await axios.post(
      url,
      {
        systemInstruction: {
          parts: [{ text: systemInstruction }]
        },
        contents,
        generationConfig: {
          temperature: 0.2
        }
      },
      {
        headers: { 'Content-Type': 'application/json' },
        timeout: 20000
      }
    );

    const jawaban = res.data?.candidates?.[0]?.content?.parts
      ?.map(p => p.text || '')
      .join('')
      .trim();

    if (!jawaban) {
      throw new Error('Respons Gemini kosong');
    }

    simpanRiwayat(pengirim, 'user', teksPesan);
    simpanRiwayat(pengirim, 'model', jawaban);

    console.log('BALASAN AI:', jawaban);
    return jawaban;
  } catch (e) {
    console.log('AI error:', e.response?.data || e.message);
    return 'Maaf ya, saya lagi sibuk dikit. Boleh ulangi pelan-pelan mau urus apa? Nanti saya teruskan ke Kantor.';
  }
}

module.exports = { jawabAI };
