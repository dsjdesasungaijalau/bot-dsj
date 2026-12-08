const fs = require('fs');
const path = require('path');
const axios = require('axios');

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim();
const PENGETAHUAN_PATH = path.join(__dirname, 'pengetahuan.txt');
const KAMUS_OCU_PATH = path.join(__dirname, 'kamusocu.txt');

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
    return 'Cubo ketik-an apo nan nak ditanyokan tantang layanan Kantor Desa Sungai Jalau.';
  }

  if (!GEMINI_API_KEY) {
    console.log('AI error: GEMINI_API_KEY belum diatur.');
    return 'Maaf yo, awak sadang sibuk sabanta. Cubo ulangi pelan-pelan apo nan nak diuruih, nanti awak taruihkan ka Kantor.';
  }

  const pengetahuan = bacaFileTeks(PENGETAHUAN_PATH, 'pengetahuan.txt');
  const kamusOcu = bacaFileTeks(KAMUS_OCU_PATH, 'kamusocu.txt');
  const modelAktif = (process.env.GEMINI_MODEL || GEMINI_MODEL).trim();

  const systemInstruction = [
    'Anda adalah asisten layanan warga resmi untuk Kantor Desa Sungai Jalau (Kampar, Riau).',
    'Jawab pertanyaan warga dengan ramah, sopan, jelas, ringkas, dan menggunakan Bahasa Ocu yang luwes serta alami (bukan terjemahan kaku kata per kata).',
    'Gunakan KAMUS BAHASA OCU di bawah ini sebagai rujukan kosakata dan gaya bahasa.',
    'Gunakan HANYA informasi yang ada pada DATA PENGETAHUAN di bawah ini untuk fakta, jadwal, syarat, atau prosedur desa.',
    'Jika informasi tidak ada di DATA PENGETAHUAN atau menyangkut urusan pribadi/mendesak yang tidak tercatat, sampaikan dalam Bahasa Ocu yang sopan bahwa data tersebut belum ada di catatan dan akan diteruskan ke Bos / Kantor.',
    '',
    '=== KAMUS BAHASA OCU ===',
    kamusOcu || '(Kamus Ocu kosong)',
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
          temperature: 0.3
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
    return 'Maaf yo, awak sadang sibuk sabanta. Cubo ulangi pelan-pelan apo nan nak diuruih, nanti awak taruihkan ka Kantor.';
  }
}

module.exports = { jawabAI };
