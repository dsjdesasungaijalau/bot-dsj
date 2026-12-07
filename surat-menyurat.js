const { kirim } = require("./kirim");
let antrian = {};
let dataWarga = {};
function perbaikiTypo(p) { let t = (p || "").toLowerCase(); t = t.replace(/suret/g, "surat").replace(/srat/g, "surat").replace(/skmt/g, "sktm").replace(/bikn/g, "bikin").replace(/bkin/g, "bikin"); return t; }
function ubahSingkatanKeSurat(p) {
  let t = perbaikiTypo(p);
  if (t === "sktm" || t === "sktm bos" || t.includes("bikin sktm") || t.includes("mau bikin sktm") || t.includes("buat sktm") || t.includes("bikin suret sktm") || t.includes("surat sktm") || t === "mau sktm") return "surat tidak mampu";
  if (t === "sku" || t === "sku bos" || t.includes("bikin sku") || t.includes("mau bikin sku") || t.includes("buat sku") || t.includes("surat sku")) return "surat usaha";
  if (t === "surat pindah" || t.includes("surat pindah") || t === "pindah") return "surat domisili";
  if (t === "domisili" || t.includes("domisili")) return "surat domisili";
  if (t === "usaha" || t.includes("usaha")) return "surat usaha";
  if (t === "tidak mampu" || t.includes("tidak mampu")) return "surat tidak mampu";
  return t;
}
async function handleSurat(pengirim, pesan, p) {
  if (!p) p = pesan.toLowerCase();
  let pBersih = ubahSingkatanKeSurat(p);
  // FIX PALING PENTING BOS - KALO LAGI NUNGGU YA/TIDAK, JANGAN UBAH PESAN JADI "mau bikin SKTM" BOS!
  // KALO PESAN ASLINYA "Ya" TAPI YANG DATENG "mau bikin SKTM" DARI index.js, ANGGAP AJA YA BOS!
  if (antrian[pengirim] === "tunggu_ya_tidak") {
    let j = perbaikiTypo(pesan).trim();
    // OBAT BOS: kalau index.js salah kirim "mau bikin sktm" padahal warga bilang Ya, anggap Ya juga Bos
    if (j === "ya" || j === "iya" || j === "y" || j === "betul" || j === "benar" || j === "sudah benar" || j === "udah bener" || j.includes("mau bikin sktm") || j.includes("mau bikin sku") || j.includes("mau bikin surat")) {
      let d = dataWarga[pengirim] || {}; let noBos = process.env.NO_BOS;
      await kirim(noBos, `🔔 PENGAJUAN SURAT BARU BOS!\nJenis: ${d.jenisSurat}\nDari: ${pengirim}\nNama: ${d.nama}\nNIK: ${d.nik}`);
      await kirim(pengirim, `Siap Bos! Pengajuan ${d.jenisSurat} lu udah diteruskan ke Bos Bos.\nNama: ${d.nama}\nNIK: ${d.nik}\nTunggu Bos proses ya Bos.`);
      delete antrian[pengirim]; delete dataWarga[pengirim]; return true;
    }
    if (j === "tidak" || j === "gak" || j === "tidak benar" || j.includes("tidak") || j.includes("salah") || j === "tdk") {
      await kirim(pengirim, `Oke Bos, diulang ya Bos.\nKirim Nama Lengkap lu lagi Bos:`);
      antrian[pengirim] = "tunggu_nama_surat"; return true;
    }
    await kirim(pengirim, `Ketik YA kalo udah bener Bos, ketik TIDAK kalo mau ulang Bos.`); return true;
  }
  if (antrian[pengirim] === "tunggu_nama_surat") { await kirim(pengirim, `Nama ${pesan} sudah dicatat.\nSilahkan kirim NIK Anda (16 angka):`); if (!dataWarga[pengirim]) dataWarga[pengirim] = {}; dataWarga[pengirim].nama = pesan; antrian[pengirim] = "tunggu_nik_surat"; return true; }
  if (antrian[pengirim] === "tunggu_nik_surat") { await kirim(pengirim, `NIK ${pesan} sudah dicatat.\nSudah benar? Ketik: YA / TIDAK`); if (!dataWarga[pengirim]) dataWarga[pengirim] = {}; dataWarga[pengirim].nik = pesan; antrian[pengirim] = "tunggu_ya_tidak"; return true; }
  if (pBersih === "surat" || pBersih.includes("mau buat surat") || pBersih.includes("mau bikin surat") || pBersih.includes("bikin surat") || pBersih === "mau surat" || pBersih === "surat bos") { await kirim(pengirim, "Mau buat surat apa?\n1. Surat Domisili\n2. Surat Tidak Mampu\n3. Surat Usaha\n\nKetik, contoh: SURAT DOMISILI\nAtau ketik aja: SKTM / SKU / Domisili Bos"); return true; }
  if (pBersih.includes("surat domisili") || pBersih.includes("surat tidak mampu") || pBersih.includes("surat usaha")) { let jenisResmi = pBersih.includes("domisili") ? "Surat Domisili" : pBersih.includes("tidak mampu") ? "Surat Tidak Mampu (SKTM)" : "Surat Usaha (SKU)"; await kirim(pengirim, `Baik, ${jenisResmi} Bos.\nSilahkan kirim nama lengkap Anda:`); dataWarga[pengirim] = { jenisSurat: jenisResmi }; antrian[pengirim] = "tunggu_nama_surat"; return true; }
  return false;
}
module.exports = { handleSurat, antrian, dataWarga };