// ai.js - OTAK PINTAR + INGAT KONTEKS
function artikan(pesan) {
  const t = pesan.toLowerCase();
  if (t.includes("halo") || t.includes("hai") || t.includes("assalam") || t.includes("salam")) return "salam";
  return "";
}
function isNasional(pesan) { return true; }

function jawabanLokal(pesan, pengirim, riwayat, topik) {
  const t = pesan.toLowerCase();
  const konteks = riwayat && riwayat.length ? `\n(Konteks tadi: ${riwayat.join(" | ")})` : "";
  if (t === "iya" || t === "ya" || t === "mau" || t === "lanjut" || t === "oke") {
    if (topik === "sktm") return "Siap Bos! Lanjut bikin SKTM Bos. Kirim Nama Lengkap lu Bos, sesuai KTP Bos.";
    if (topik === "sku") return "Siap Bos! Lanjut bikin SKU Bos. Kirim Nama Lengkap lu Bos.";
    if (topik === "cek desil") return "Siap Bos! Lanjut cek desil Bos. Kirim No KK lu Bos, 16 angka Bos.";
    if (topik === "surat") return "Siap Bos! Lu mau lanjut surat yang mana Bos? Ketik SKTM / SKU / Surat Pindah Bos.";
    return "Siap Bos! Lanjut Bos, mau lanjut yang mana Bos?" + konteks;
  }
  if (t.includes("ai lu mana") || t.includes("kamu siapa") || t.includes("lu siapa")) {
    return "Gua di sini Bos! Gua Bot Desa Sungai Jalau Bos, siap bantu lu 24 jam Bos.\n\nMau yang mana Bos?\n1. Ketik *cek desil*\n2. Ketik *surat*\n3. Ketik *posyandu*\n4. Ketik *mau chat bos*\n\nAtau tanya aja langsung Bos!";
  }
  if (t.includes("desil")) return "Desil itu peringkat kesejahteraan 1-10 Bos. Desil 1 paling miskin, Desil 10 paling mampu. Desil 1-4 bisa ajukan PKH / BPNT / PBI-JK Bos.\n\nMau cek desil? Ketik *cek desil* Bos.";
  if (t.includes("dtsn")) return "DTSN itu Data Tunggal Sosial Nasional Bos, data buat nentuin siapa yang berhak dapet bantuan Bos.";
  if (t.includes("posyandu")) return "Jadwal Posyandu Desa Sungai Jalau:\n\n📅 Setiap hari Rabu minggu ke-2 & ke-4\n🕘 Jam 09.00 - 11.00 WIB\n📍 Posyandu Balai Desa\n\nBawa KMS / Buku KIA ya Bos.";
  if (t.includes("pkh") || t.includes("bpnt") || t.includes("bantuan")) return "Bantuan yang ada Bos: PKH, BPNT, PBI-JK Bos. Syaratnya Desil 1-4 Bos. Mau ajukan? Ketik *cek desil* dulu Bos.";
  if (t.includes("kantor") || t.includes("buka")) return "Kantor Desa Sungai Jalau buka Senin - Jumat Bos, jam 08.00 - 15.00 WIB Bos.";
  return `Siap Bos, gua tangkep Bos: "${pesan}" Bos.${konteks}\n\nGua Bot Desa Sungai Jalau Bos. Coba ceritain lebih detail Bos, lu mau urus apa Bos? Atau ketik *mau chat bos* kalo mau ngomong langsung sama Bos Bos.`;
}

async function tanyaAI(pesan, pengirim, riwayat, topik) {
  const API_KEY = process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY_3 || process.env.GEMINI_API_KEY_2 || process.env.GEMINI_API_KEY_1 || process.env.OPENAI_API_KEY || "";
  if (!API_KEY) return jawabanLokal(pesan, pengirim, riwayat, topik);
  try {
    const konteksText = riwayat && riwayat.length ? `Chat sebelumnya warga: ${riwayat.join(" | ")}. Topik terakhir: ${topik || "belum ada"}.` : "";
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${API_KEY}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: `Kamu adalah Bot Desa Sungai Jalau, asisten desa ramah gaya "Bos", Bahasa Indonesia. ${konteksText} Tugas kamu bantu warga soal: surat (SKTM, SKU, Surat Pindah), desil/DTSN (Desil 1-10, Desil 1-4 bisa ajukan PKH/BPNT/PBI-JK), posyandu (Rabu minggu ke-2 & ke-4 jam 09.00-11.00 di Balai Desa), bantuan, kantor desa. PENTING: Ingat chat sebelumnya, jangan ulangi pertanyaan yang sudah dijawab, lanjutkan topik terakhir. Jawab singkat max 4 paragraf, gaya Bos. Jangan pernah bilang "saya tidak paham". Pertanyaan terbaru warga: ${pesan}` }] }]
      })
    });
    const data = await res.json();
    const jawab = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (jawab) return jawab;
    return jawabanLokal(pesan, pengirim, riwayat, topik);
  } catch (e) {
    console.log("AI ERROR BOS:", e);
    return jawabanLokal(pesan, pengirim, riwayat, topik);
  }
}
module.exports = { tanyaAI, artikan, isNasional };