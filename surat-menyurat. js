const { kirim } = require("./kirim");
let antrian = {};
let dataWarga = {};

async function handleSurat(pengirim, pesan, p) {
  if (!p) p = pesan.toLowerCase();
  if (p === "surat" || p.includes("mau buat surat")) {
    await kirim(pengirim, "Mau buat surat apa?\n1. Surat Domisili\n2. Surat Tidak Mampu\n3. Surat Usaha\n\nKetik, contoh: SURAT DOMISILI");
    return true;
  }
  if (p.includes("surat domisili") || p.includes("surat tidak mampu") || p.includes("surat usaha")) {
    await kirim(pengirim, `Baik, ${pesan}.\nSilahkan kirim nama lengkap Anda:`);
    dataWarga[pengirim] = { jenisSurat: pesan };
    antrian[pengirim] = "tunggu_nama_surat";
    return true;
  }
  if (antrian[pengirim] === "tunggu_nama_surat") {
    await kirim(pengirim, `Nama ${pesan} sudah dicatat.\nSilahkan kirim NIK Anda (16 angka):`);
    if (!dataWarga[pengirim]) dataWarga[pengirim] = {};
    dataWarga[pengirim].nama = pesan;
    antrian[pengirim] = "tunggu_nik_surat";
    return true;
  }
  if (antrian[pengirim] === "tunggu_nik_surat") {
    await kirim(pengirim, `NIK ${pesan} sudah dicatat.\nSudah benar? Ketik: YA / TIDAK`);
    if (!dataWarga[pengirim]) dataWarga[pengirim] = {};
    dataWarga[pengirim].nik = pesan;
    antrian[pengirim] = "tunggu_ya_tidak";
    return true;
  }
  return false;
}
module.exports = { handleSurat, antrian, dataWarga };
