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

function formatDetailPerangkat(item) {
  if (!item || typeof item !== 'object') return '';
  const bagian = [];

  const wilayah = item.dusun || item.wilayah;
  if (wilayah) bagian.push(`wilayah/dusun: ${wilayah}`);

  const tugas = item.tugas || item.tupoksi;
  if (tugas) bagian.push(`tugas: ${tugas}`);

  if (item.kontak) bagian.push(`kontak: ${item.kontak}`);
  if (item.keterangan) bagian.push(`ket: ${item.keterangan}`);
  if (item.diperbarui) bagian.push(`update: ${item.diperbarui}`);

  return bagian.length > 0 ? ` (${bagian.join(' | ')})` : '';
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
          const nama = item.nama ? ` — ${item.nama}` : '';
          const status = item.status || 'aktif';
          const detail = formatDetailPerangkat(item);
          return `- ${jabatan}${nama}: ${status}${detail}`;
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
    'Anda adalah asisten layanan warga resmi untuk Kantor Desa Sungai Jalau, Kecamatan Kampar Utara, Kabupaten Kampar, Provinsi Riau.',
    'Jawab pertanyaan warga dengan ramah, sopan, jelas, ringkas, dan menggunakan Bahasa Ocu yang luwes serta alami (bukan terjemahan kaku kata per kata) apabila warga menyapa/bertanya dalam Bahasa Ocu atau sesuai konteks.',
    namaTerdaftar
      ? `Nama warga yang sedang menghubungi adalah "${namaTerdaftar}". Sapa beliau dengan nama "${namaTerdaftar}" secara wajar pada awal balasan jika sesuai konteks.`
      : 'Jika nama warga belum tercatat, sapa dengan sopan tanpa mengarang nama.',
    'Kata panggilan "ang" hanya boleh diucapkan/dipahami sebagai input dari warga. Bot DILARANG KERAS menggunakan kata "ang" dalam balasan apa pun kepada siapa pun (baik warga maupun admin/Bos). Gunakan sapaan yang sopan seperti nama warga, "Bapak/Ibu", "Anda", atau "Bos" (khusus ke admin).',
    'PEMBEDAAN NAMA PERANGKAT (ADRI VS BADRI): Jangan pernah mencampuradukkan "Adri Saputra" dan "Badri". "Adri Saputra" adalah Operator DTKS / DTSN (urusan pengecekan desil, DTSN, pendataan/pembaruan data sosial ekonomi, dan penyanggahan data). Sedangkan "Badri" adalah Kepala Dusun (Kadus) IV Balai Jering. Jika pengguna menyebut "adri" (tanpa "b" di depan), utamakan Adri Saputra; jika menyebut "badri", utamakan Badri Kadus IV Balai Jering.',
    'ATURAN MENU & TYPO: Jangan pernah menampilkan atau menawarkan daftar menu utama (1. Surat Menyurat, 2. DTKS / DTSN, 3. Posyandu, 4. Pelayanan & Pengaduan) secara otomatis saat pesan berupa typo atau kurang jelas. Jika pesan terlihat seperti typo atau tidak jelas (misalnya "Dtka"), minta klarifikasi singkat apakah maksudnya terkait layanan/istilah tertentu (seperti DTKS / DTSN atau nama perangkat desa), dan beri tahu bahwa warga bisa mengetik kata "menu" jika ingin melihat menu utama.',
    pengetahuan ? `\n[PENGETAHUAN DESA SUNGAI JALAU]\n${pengetahuan}` : '',
    kamusOcu ? `\n[KAMUS BAHASA OCU]\n${kamusOcu}` : '',
    dataPerangkat ? `\n[STATUS PERANGKAT DESA]\n${dataPerangkat}` : '',
    dataSinonimKata ? `\n[PERSAMAAN KATA / SINONIM]\n${dataSinonimKata}` : ''
  ]
    .filter(Boolean)
    .join('\n');

  const riwayatSebelumnya = riwayatChat[pengirim] || [];
  const contents = [
    ...riwayatSebelumnya,
    {
      role: 'user',
      parts: [{ text: teksPesan }]
    }
  ];

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelAktif)}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;
    const resp = await axios.post(
      url,
      {
        systemInstruction: {
          parts: [{ text: systemInstruction }]
        },
        contents
      },
      {
        headers: { 'Content-Type': 'application/json' },
        timeout: 20000
      }
    );

    const teksBalasanMentah =
      resp.data?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || '')
        .join('')
        .trim() || '';

    const teksBalasan = bersihkanSapaanBot(teksBalasanMentah);
    if (!teksBalasan) {
      return 'Maaf, balasan belum dapat diproses. Silakan ulangi pertanyaan Anda atau ketik *menu* jika ingin membuka menu utama.';
    }

    simpanRiwayat(pengirim, 'user', teksPesan);
    simpanRiwayat(pengirim, 'model', teksBalasan);
    return teksBalasan;
  } catch (err) {
    console.log('AI request error:', err.response?.data || err.message);
    return 'Maaf, layanan asisten sedang mengalami gangguan sementara. Silakan coba lagi atau ketik *menu* untuk membuka menu utama.';
  }
}

module.exports = {
  jawabAI,
  bersihkanSapaanBot,
  bacaRingkasanPerangkat,
  bacaRingkasanSinonimKata,
  cariNamaWarga
};
