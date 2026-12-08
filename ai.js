// ===== AI.JS - OTAK BUAT WARGA BAR-BAR + YANG GAK KEPAHAM BOT =====

const axios = require('axios');

const riwayatPerWarga = {};

async function jawabAI(arg1, arg2) {
  const hasPengirim = typeof arg2 === 'string';
  const pengirim = hasPengirim ? arg1 : null;
  const pesanWarga = hasPengirim ? arg2 : arg1;

  if (!process.env.GEMINI_API_KEY) {
    return "Maaf ya, saya lagi sibuk dikit. Boleh ulangi pelan-pelan mau urus apa? Nanti saya teruskan ke Kantor.";
  }

  try {
    const instruksiSistem = `
Kamu adalah pegawai Kelurahan Digital Sungai Jalau yang SABAR banget.
Tugas kamu: jawab warga yang marah-marah / bar-bar / bingung, tetap sopan, tegas, gak ikut emosi.
Jangan ngarang soal desil, bantuan, surat. Kalo gak tau, bilang: "Nanti saya teruskan ke Bos / Kantor ya."
Bahasa: santai, sopan, pake Bahasa Indonesia.
Jawab singkat, maksimal 3 kalimat.
    `.trim();

    let contents;
    if (pengirim) {
      if (!riwayatPerWarga[pengirim]) riwayatPerWarga[pengirim] = [];
      riwayatPerWarga[pengirim].push({
        role: "user",
        parts: [{ text: pesanWarga }]
      });
      if (riwayatPerWarga[pengirim].length > 6) {
        riwayatPerWarga[pengirim].shift();
      }
      contents = riwayatPerWarga[pengirim];
    } else {
      contents = [{
        role: "user",
        parts: [{ text: pesanWarga }]
      }];
    }

    const res = await axios.post(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
      {
        system_instruction: {
          parts: [{ text: instruksiSistem }]
        },
        contents
      }
    );

    const jawaban = res.data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!jawaban) {
      return "Maaf ya, saya lagi sibuk dikit. Boleh ulangi pelan-pelan mau urus apa? Nanti saya teruskan ke Kantor.";
    }

    if (pengirim) {
      riwayatPerWarga[pengirim].push({
        role: "model",
        parts: [{ text: jawaban }]
      });
    }

    return jawaban;
  } catch (e) {
    console.log("AI error:", e.response?.data || e.message);
    return "Maaf ya, saya lagi sibuk dikit. Boleh ulangi pelan-pelan mau urus apa? Nanti saya teruskan ke Kantor.";
  }
}

module.exports = { jawabAI };
