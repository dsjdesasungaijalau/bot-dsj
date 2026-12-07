const { getBukuLengkap } = require('./pengetahuan-desa');
function artikan(p) { return ""; }
function isNasional(p) { return true; }
async function pahamiMaksud(pesan, riwayat, topik) {
  const API_KEY = process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY_3 || process.env.GEMINI_API_KEY_2 || process.env.GEMINI_API_KEY_1 || "";
  if (!API_KEY) return { intent: "ngobrol", jawab: "Siap Bos, gua di sini Bos." };
  try {
    const konteks = riwayat && riwayat.length ? `Chat sebelumnya: ${riwayat.join(" | ")}. Topik terakhir: ${topik || "-"}.` : "";
    const prompt = `Kamu adalah Bot Desa Sungai Jalau, asisten desa yang tau desa ini luar dalam.

INI BUKU PINTAR DESA, WAJIB DIPAKE, JANGAN NGARANG:
${getBukuLengkap()}

${konteks}
Pesan baru warga: "${pesan}"

Jawab HANYA JSON:
{"intent": "sktm / sku / surat_domisili / surat_pindah / cek_desil / posyandu / chat_bos / tanya_desa / ngobrol / iya / tidak", "jawab": "jawaban singkat gaya Bos, pakai info buku desa"}

Aturan:
- "sktm, bikin suret sktm, butuh surat miskin, surat buat sekolah" = sktm
- "sku, surat usaha, mau jualan" = sku
- "domisili, pindah" = surat_domisili
- "cek desil, desil saya berapa" = cek_desil
- "posyandu kapan, imunisasi" = posyandu
- "mau chat bos" = chat_bos
- "iya, mau, lanjut" = iya
- Selain itu = tanya_desa / ngobrol, jawab pake buku desa.`;
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${API_KEY}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }) });
    const data = await res.json();
    let teks = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    teks = teks.replace(/```json/g, "").replace(/```/g, "").trim();
    return JSON.parse(teks);
  } catch (e) { console.log("AI ERROR BOS:", e); return { intent: "ngobrol", jawab: null }; }
}
async function tanyaAI(pesan, pengirim, riwayat, topik) {
  let p = await pahamiMaksud(pesan, riwayat, topik);
  return p.jawab || "Siap Bos, coba ceritain lagi Bos, lu mau urus apa Bos?";
}
module.exports = { tanyaAI, artikan, isNasional, pahamiMaksud };