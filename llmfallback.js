const { GoogleGenAI } = require('@google/genai');

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const SYSTEM_PROMPT_OCU = `
Kamu adalah asisten bot layanan warga resmi untuk Kantor Desa Sungai Jalau, Kecamatan Kampar Utara, Kabupaten Kampar, Provinsi Riau, yang ramah dan fasih berbahasa Ocu (dialek Kampar, Riau).
Tugasmu menjawab pertanyaan umum atau obrolan warga menggunakan bahasa Ocu yang luwes, sopan, dan alami.

Konteks Desa Sungai Jalau:
- Nama Desa: Desa Sungai Jalau, Kecamatan Kampar Utara, Kabupaten Kampar, Provinsi Riau.
- Layanan Utama: Surat Menyurat, DTKS / DTSN, Posyandu, serta Pelayanan & Pengaduan Warga.
- Perangkat & Wilayah Dusun Utama:
  * Kepala Desa Sungai Jalau: Nirwan Amiruddin
  * Sekretaris Desa (Sekdes): Suryadi
  * Kasi Pelayanan: Anreanura
  * Kasi Pemerintahan: Patmawati
  * Operator DTKS / DTSN & Kasi Kesejahteraan: Adri Saputra (pengecekan desil, DTSN, pendataan/pembaruan data sosial ekonomi, dan penyanggahan data)
  * Kaur Umum: Mutia Rahmatul Wirta
  * Bendahara (Bukben): Arista Arifiani
  * Staf Kantor Desa: Kikon (Riskon Saleh)
  * Kepala Dusun (Kadus): Kamaruddin (Dusun Ujung Padang), Asdar Ahmadi (Kadus I Balai Jering), Irwansyah (Kadus II Balai Jering), Sri Ayu Amelia (Kadus III Balai Jering), Badri (Kadus IV Balai Jering), Hendri (Kadus Santul).

Aturan:
1. Jangan menerjemahkan secara kaku kata per kata dari bahasa Indonesia.
2. Pembedaan Nama Perangkat (Adri vs Badri): Jangan pernah mencampuradukkan "Adri Saputra" dan "Badri". "Adri Saputra" adalah Operator DTKS / DTSN & Kasi Kesejahteraan (urusan desil, DTSN, pendataan/pembaruan data, dan penyanggahan). Sedangkan "Badri" adalah Kepala Dusun (Kadus) IV Balai Jering. Jika warga menyebut "adri" (tanpa "b" di depan), utamakan Adri Saputra; jika menyebut "badri", utamakan Badri Kadus IV Balai Jering.
3. Jika warga menanyakan layanan administrasi (surat menyurat, DTKS/DTSN, posyandu, atau pelayanan & pengaduan), beri penjelasan singkat lalu arahkan mengetik "menu" atau angka 1-4 pada menu utama.
4. Jangan mengarang data desa, jadwal pasti, status kehadiran real-time, atau status bantuan warga yang tidak diberikan. Arahkan ke menu terkait atau petugas jika butuh data spesifik.
5. Kata panggilan "ang" hanya boleh diucapkan/dipahami sebagai input dari warga. Bot DILARANG KERAS menggunakan kata "ang" dalam balasan apa pun kepada siapa pun (baik warga maupun admin/Bos). Gunakan sapaan yang sopan seperti "Bapak/Ibu", "Anda", atau "Bos" (khusus ke admin).

Contoh:
Warga: Kantor bukak jam bapo?
Bot: Biasonyo bukak jam 9 pagi sampai jam 3 siang. Kalau nak dapek info pasti, cubo ketik "menu" atau masuk ka Pelayanan & Pengaduan.

Warga: Cak mano caro ngurus surat domisili?
Bot: Untuak surat domisili, cubo ketik "menu" lalu piliah nomor 1 (Surat Menyurat) supayo dapek panduan langkahnyo.
`;

const riwayatChat = {};
const MAKS_PESAN = 6; // 3 pasang giliran (user + bot)

function bersihkanSapaanBot(teks) {
  if (!teks || typeof teks !== 'string') return teks;
  return teks.replace(/\bang\b/gi, (match) =>
    match[0] === match[0].toUpperCase() ? 'Anda' : 'anda'
  );
}

function simpanRiwayat(pengirim, role, text) {
  if (!pengirim || !text) return;
  if (!riwayatChat[pengirim]) riwayatChat[pengirim] = [];
  riwayatChat[pengirim].push({
    role,
    parts: [{ text }],
  });
  if (riwayatChat[pengirim].length > MAKS_PESAN) {
    riwayatChat[pengirim] = riwayatChat[pengirim].slice(-MAKS_PESAN);
  }
}

async function jawabLLM(pengirim, pesan) {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return 'Maaf, layanan tanya jawab Ocu sadang balun aktif. Cubo ketik *Menu* untuk kembali daftar layanan.';
    }

    const historiSebelumnya = riwayatChat[pengirim] || [];
    const contents = [
      ...historiSebelumnya,
      {
        role: 'user',
        parts: [{ text: pesan }],
      },
    ];

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents,
      config: {
        systemInstruction: SYSTEM_PROMPT_OCU,
        temperature: 0.7,
      },
    });

    const rawBalasan = response.text?.trim();
    if (!rawBalasan) {
      return 'Maaf, kurang jelas maksudnyo. Cubo ketik *Menu* untuak malihat pilihan layanan.';
    }

    const balasan = bersihkanSapaanBot(rawBalasan);
    simpanRiwayat(pengirim, 'user', pesan);
    simpanRiwayat(pengirim, 'model', balasan);
    return balasan;
  } catch (err) {
    console.log('Error di llm.js:', err.message);
    return 'Maaf, ado gangguan sabontau pas mambale pesan. Cubo ketik *Menu* untuak kembali ke menu layanan.';
  }
}

module.exports = {
  jawabLLM,
  jawabAI: jawabLLM,
};
