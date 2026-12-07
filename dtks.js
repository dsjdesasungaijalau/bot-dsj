const { kirim } = require("./kirim");
let antrian = {};
let dataWarga = {};

async function mulaiPengajuanDesilDTSN(pengirim, jenis) {
  await kirim(pengirim, `Siap! Untuk ${jenis}, silahkan kirim No KK Anda (16 angka):`);
  antrian[pengirim] = "tunggu_kk_desil";
}

async function handleDtks(pengirim, pesan, p) {
  if (p.includes("cek desil") || p.includes("cek dtks")) {
    await kirim(pengirim, "Silahkan kirim NIK Anda (16 angka):");
    antrian[pengirim] = "tunggu_nik_desil";
    return true;
  }
  if (antrian[pengirim] === "tunggu_nik_desil") {
    await kirim(pengirim, `NIK ${pesan} sudah dicatat.\nSudah benar? Ketik: YA / TIDAK`);
    dataWarga[pengirim] = { nik: pesan };
    antrian[pengirim] = "tunggu_ya_tidak";
    return true;
  }
  return false;
}
module.exports = { handleDtks, mulaiPengajuanDesilDTSN, antrian, dataWarga };
