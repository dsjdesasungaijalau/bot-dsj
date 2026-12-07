const axios = require('axios');
const GEMINI_KEY = process.env.GEMINI_KEY;

function artikan(pesan) {
  let p = pesan.toLowerCase();
  if (p.includes("assalam") || p.includes("mikum") || p.includes("salam") || p.includes("halo") || p.includes("hai") || p.includes("pagi") || p.includes("siang") || p.includes("sore") || p.includes("malam")) return "salam";
  return "";
}
function isNasional(pesan) {
  let p = pesan.toLowerCase();
  return p.includes("indonesia") || p.includes("presiden") || p.includes("pancasila") || p.includes("jakarta") || p.includes("siapa");
}
async function tanyaAI(pesan, pengirim) {
  if (!GEMINI_KEY) return "Maaf, AI lagi off. Coba tanya soal surat, cek desil, atau jadwal posyandu.";
  try {
    let res = await axios.post(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_KEY}`, {
      contents: [{ parts: [{ text: `Kamu Bot Desa Sungai Jalau, ramah, jawab singkat bahasa Indonesia. Pertanyaan warga: ${pesan}` }] }]
    });
    return res.data.candidates?.[0]?.content?.parts?.[0]?.text || "Maaf, saya belum paham.";
  } catch (e) { return "Maaf, saya belum paham. Coba tanya soal surat, jadwal posyandu, cek desil."; }
}
module.exports = { tanyaAI, artikan, isNasional };
