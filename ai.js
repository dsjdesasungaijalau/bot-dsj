// ===== AI.JS - OTAK BUAT WARGA BAR-BAR + YANG GAK KEPAHAM BOT =====
// Ini yang pake GEMINI_API_KEY yang udah lu set di screenshot tadi
// Lu gak usah update index.js lagi, soalnya index.js auto udah baca file ini sendiri

const axios = require('axios');

async function jawabAI(pesanWarga) {
  try {
    // BUKA
    const res = await axios.post(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
      {
        contents: [{
          parts: [{
            text: `
Kamu adalah pegawai Kelurahan Digital Sungai Jalau yang SABAR banget.
Tugas kamu: jawab warga yang marah-marah / bar-bar / bingung, tetap sopan, tegas, gak ikut emosi.
Jangan ngarang soal desil, bantuan, surat. Kalo gak tau, bilang: "Nanti saya teruskan ke Bos / Kantor ya."
Bahasa: santai, sopan, pake Bahasa Indonesia.
Pesan warga: "${pesanWarga}"
Jawab singkat, max 3 kalimat.
            `
          }]
        }]
      }
    );
    // TUTUP

    // Ambil jawabannya
    let jawaban = res.data.candidates[0].content.parts[0].text;
    return jawaban;

  } catch (e) {
    console.log("AI error:", e.message);
    // Kalo AI error, balik ke jawaban aman, gak bikin bot mati
    return "Maaf ya, saya lagi sibuk dikit. Boleh ulangi pelan-pelan mau urus apa? Nanti saya teruskan ke Kantor.";
  }
}

module.exports = { jawabAI };