// ===== AI.JS - OTAK AI DENGAN FILE PENGETAHUAN DESA =====

const axios = require('axios');
const fs = require('fs');
const path = require('path');

const riwayatPerWarga = {};

function muatPengetahuan() {
  try {
    const filePath = path.join(__dirname, 'pengetahuan.txt');
    if (fs.existsSync(filePath)) {
      return fs.readFileSync(filePath, 'utf8');
    }
  } catch (e) {
    console.log("Gagal baca pengetahuan.txt:", e.message);
  }
  return "Nama Instansi: Kantor Desa / Kelurahan Sungai Jalau.";
}

async function jawabAI(arg1, arg2) {
  const hasPengirim = typeof arg2 === 'string';
  const pengirim = hasPengirim ? arg1 : null;
  const pesanWarga = hasPengirim ? arg2 : arg1;

  if (!process.env.GEMINI_API_KEY) {
    return "Maaf ya, saya lagi sibuk dikit. Boleh ulangi pelan-pelan mau urus apa? Nanti saya teruskan ke Kantor.";
  }

  try {
    const dataPengetahuan = muatPengetahuan();

    const instruksiSistem = `
Kamu adalah pegawai pelayanan virtual yang ramah, sabar, dan sopan.
Kenali identitas dan aturan kantor berdasarkan data resmi berikut:

${dataPengetahuan}

Aturan Komunikasi:
1. Jawab pertanyaan warga secara spesifik berdasarkan data resmi di atas.
2. Tetap sabar dan tidak terpancing emosi meskipun warga marah-marah atau bingung.
3. Jika warga ingin langsung mengurus surat, cek desil/DTKS, atau posyandu, ingatkan mereka untuk mengetik "0" atau "Menu" untuk kembali ke menu utama.
4. Jawab singkat, jelas, dan sopan dalam Bahasa Indonesia (maksimal 3-4 kalimat).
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
        generationConfig: {
          temperature: 0.2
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
