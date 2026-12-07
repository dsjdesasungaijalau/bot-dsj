// ai.js - OTAK PINTAR BOT DESA SUNGAI JALAU
// Tinggal timpa aja bos!

const MEMORI_FILE = null;

// Fungsi artikan - biar gak error di index.js
function artikan(pesan) {
  const t = pesan.toLowerCase();
  if (t.includes("halo") || t.includes("hai") || t.includes("assalam") || t.includes("salam")) return "salam";
  return "";
}

// Fungsi isNasional - sekarang semua dianggap bisa dijawab AI
function isNasional(pesan) {
  return true;
}

// Jawaban lokal kalo AI lagi error / gak ada API KEY
function jawabanLokal(pesan, pengirim) {
  const t = pesan.toLowerCase();

  if (t.includes("ai lu mana") || t.includes("kamu siapa") || t.includes("kamu dimana") || t.includes("lu siapa") || t.includes("bot siapa")) {
    return "Gua di sini Bos! Gua Bot Desa Sungai Jalau Bos, siap bantu lu 24 jam Bos.\n\nMau yang mana Bos?\n1. Ketik *cek desil*\n2. Ketik *surat*\n3. Ketik *posyandu*\n4. Ketik *mau chat bos*\n\nAtau tanya aja langsung Bos, apa aja gua jawab Bos!";
  }
  if (t.includes("desil")) {
    return "Desil itu peringkat kesejahteraan 1-10 Bos. Desil 1 paling miskin, Desil 10 paling mampu. Desil 1-4 bisa ajukan PKH / BPNT / PBI-JK Bos.\n\nMau cek desil? Ketik *cek desil* Bos.";
  }
  if (t.includes("dtsn")) {
    return "DTSN itu Data Tunggal Sosial Nasional Bos, data buat nentuin siapa yang berhak dapet bantuan Bos. Datanya dari desil 1-10 Bos.";
  }
  if (t.includes("surat")) {
    return "Siap Bos! Mau surat apa Bos?\nKetik: SKTM / SKU / Surat Pindah / Surat Keterangan Usaha\nAtau ketik contoh: *mau bikin SKTM* Bos.";
  }
  if (t.includes("posyandu")) {
    return "Jadwal Posyandu Desa Sungai Jalau:\n\n📅 Setiap hari Rabu minggu ke-2 & ke-4\n🕘 Jam 09.00 - 11.00 WIB\n📍 Posyandu Balai Desa\n\nBawa KMS / Buku KIA ya Bos.";
  }
  if (t.includes("pkh") || t.includes("bpnt") || t.includes("bantuan")) {
    return "Bantuan yang ada Bos: PKH, BPNT, PBI-JK Bos. Syaratnya Desil 1-4 Bos. Mau ajukan? Ketik *cek desil* dulu Bos.";
  }
  if (t.includes("halo") || t.includes("hai") || t.includes("assalam") || t.includes("selamat")) {
    return "Halo Bos! Selamat datang di Bot Desa Sungai Jalau Bos. Mau tanya apa Bos? Tanya aja bebas Bos, gua jawab Bos!";
  }
  if (t.includes("terima kasih") || t.includes("makasih")) {
    return "Sama-sama Bos! Senang bisa bantu Bos. Kalo ada lagi, tanya aja Bos!";
  }
  if (t.includes("kantor") || t.includes("buka") || t.includes("jam")) {
    return "Kantor Desa Sungai Jalau buka Senin - Jumat Bos, jam 08.00 - 15.00 WIB Bos. Kalo Sabtu-Minggu tutup Bos, tapi Bot gua tetep online Bos!";
  }
  if (t.includes("kepala desa") || t.includes("kades") || t.includes("bos siapa")) {
    return "Bos kita di Desa Sungai Jalau Bos, kalo mau chat langsung sama Bos, ketik *mau chat bos* Bos, nanti disambungin Bos.";
  }

  // Jawaban umum - biar gak pernah bilang "gak paham"
  return `Siap Bos, gua tangkep maksud lu Bos: "${pesan}" Bos.\n\nGua Bot Desa Sungai Jalau Bos, gua bantu jawab ya Bos. Kalo soal desa, surat, desil, posyandu, bantuan, gua bisa bantu Bos.\n\nCoba ceritain lebih detail Bos, lu mau urus apa Bos? Atau ketik *mau chat bos* kalo mau ngomong langsung sama Bos Bos.`;
}

// Fungsi utama - TANYA AI
async function tanyaAI(pesan, pengirim) {
  const API_KEY = process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY || "";

  // Kalo gak ada API KEY, pake jawaban lokal pintar
  if (!API_KEY) {
    return jawabanLokal(pesan, pengirim);
  }

  // Kalo pake GEMINI
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${API_KEY}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{
          parts: [{
            text: `Kamu adalah Bot Desa Sungai Jalau, asisten desa yang ramah, gaya bahasa santai pake "Bos", Bahasa Indonesia. Tugas kamu bantu warga Desa Sungai Jalau soal: surat (SKTM, SKU, Surat Pindah), desil / DTSN (Desil 1-10, Desil 1-4 bisa ajukan PKH/BPNT/PBI-JK), posyandu (Rabu minggu ke-2 & ke-4 jam 09.00-11.00 di Balai Desa), bantuan, kantor desa. Jawab singkat, jelas, pake gaya Bos, max 4 paragraf. Jangan pernah bilang "saya tidak paham". Pertanyaan warga: ${pesan}`
          }]
        }]
      })
    });
    const data = await res.json();
    const jawab = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (jawab) return jawab;
    return jawabanLokal(pesan, pengirim);
  } catch (e) {
    console.log("AI ERROR BOS:", e);
    return jawabanLokal(pesan, pengirim);
  }
}

module.exports = { tanyaAI, artikan, isNasional };
