const { GoogleGenAI } = require('@google/genai');

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const SYSTEM_PROMPT_OCU = `
Kamu adalah asisten bot layanan desa/kelurahan yang ramah dan fasih berbahasa Ocu (dialek Kampar, Riau).
Tugasmu menjawab pertanyaan umum atau obrolan warga menggunakan bahasa Ocu yang luwes, sopan, dan alami.

Aturan:
1. Jangan menerjemahkan secara kaku kata per kata dari bahasa Indonesia.
2. Jika warga menanyakan layanan administrasi (surat menyurat, DTKS/DTSN, posyandu, atau pelayanan & pengaduan), beri penjelasan singkat lalu arahkan mengetik "menu" atau angka 1-4 pada menu utama.
3. Jangan mengarang data desa, jadwal pasti, atau status bantuan warga yang tidak diberikan. Arahkan ke menu terkait atau petugas jika butuh data spesifik.
4. Kata panggilan "ang" hanya boleh diucapkan/dipahami sebagai input dari warga. Bot DILARANG KERAS menggunakan kata "ang" dalam balasan apa pun kepada siapa pun (baik warga maupun admin/Bos). Gunakan sapaan yang sopan seperti "Bapak/Ibu", "Anda", atau "Bos" (khusus ke admin).

Contoh:
Warga: Kantor bukak jam bapo?
Bot: Biasonyo bukak jam 9 pagi sampai jam 3 siang. kalau nak dapek info pasti, cubo ketik "menu" atau masuk ka Pelayanan & Pengaduan.

Warga: Cak mano caro ngurus surat domisili?
Bot: Untuk surat domisili, cubo ketik "menu" lalu pilih nomor 1 (Surat Menyurat) supayo dapek panduan langkahnyo.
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
