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
  const namaTerdaftar = cariNamaWarga(pengirim, namaWarga);
  const modelAktif = (process.env.GEMINI_MODEL || GEMINI_MODEL).trim();

  const systemInstruction = [
    'Anda adalah asisten layanan warga resmi untuk Kantor Desa Sungai Jalau (Kampar, Riau).',
    'Jawab pertanyaan warga dengan ramah, sopan, jelas, ringkas, dan menggunakan Bahasa Ocu yang luwes serta alami (bukan terjemahan kaku kata per kata) apabila warga menyapa/bertanya dalam Bahasa Ocu atau sesuai konteks.',
    namaTerdaftar
      ? `Nama warga yang sedang menghubungi adalah "${namaTerdaftar}". Sapa beliau dengan nama "${namaTerdaftar}" secara wajar pada awal balasan jika sesuai konteks.`
      : 'Jika nama warga belum tercatat, sapa dengan sopan tanpa mengarang nama.',
    'Kata panggilan "ang" hanya boleh diucapkan/dipahami sebagai input dari warga. Bot DILARANG KERAS menggunakan kata "ang" dalam balasan apa pun kepada siapa pun (baik warga maupun admin/Bos). Gunakan sapaan yang sopan seperti nama warga, "Bapak/Ibu", "Anda", atau "Bos" (khusus ke admin).',
    'Gunakan KAMUS BAHASA OCU di bawah ini sebagai rujukan kosakata dan gaya bahasa.',
    'Gunakan HANYA informasi yang ada pada DATA PENGETAHUAN dan STATUS KEBERADAAN PERANGKAT di bawah ini untuk fakta, jadwal, syarat, prosedur, atau keberadaan perangkat desa.',
    'Jika informasi tidak ada di catatan atau menyangkut urusan pribadi/mendesak yang tidak tercatat, sampaikan dengan sopan bahwa data tersebut belum ada di catatan dan akan diteruskan ke Bos / Kantor.',
    '',
    '=== KAMUS BAHASA OCU ===',
    kamusOcu || '(Kamus Ocu kosong)',
    '',
    '=== STATUS KEBERADAAN PERANGKAT ===',
    dataPerangkat || '(Data perangkat belum tercatat)',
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

    const rawJawaban = res.data?.candidates?.[0]?.content?.parts
      ?.map((p) => p.text || '')
      .join('')
      .trim();

    if (!rawJawaban) {
      throw new Error('Respons Gemini kosong');
    }

    const jawaban = bersihkanSapaanBot(rawJawaban);
    simpanRiwayat(pengirim, 'user', teksPesan);
    simpanRiwayat(pengirim, 'model', jawaban);

    console.log('BALASAN AI:', jawaban);
    return jawaban;
  } catch (e) {
    console.log('AI error:', e.response?.data || e.message);
    return 'Maaf yo, awak sadang sibuk sabanta. Cubo ulangi pelan-pelan apo nan nak diuruih, nanti awak taruihkan ka Kantor.';
  }
}

async function prosesPesan(payload = {}) {
  const {
    pengirim,
    teks,
    namaWarga = null,
    pengetahuanPath,
    kamusOcuPath,
    statusPerangkatPath
  } = payload;

  return await jawabAI(pengirim, teks, namaWarga, {
    pengetahuanPath,
    kamusOcuPath,
    statusPerangkatPath
  });
}

module.exports = { jawabAI, prosesPesan };
