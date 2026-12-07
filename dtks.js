// dtks.js - DESA SUNGAI JALAU
async function prosesDTKS(pesan, pengirim, kirimPesan, dataWarga) {
  if (pesan === "1") { await kirimPesan(pengirim, `CEK DESIL\nKirim NIK kamu, nanti aku cek Desil 1-5 kamu:`); dataWarga[pengirim].posisi = "dtks-desil"; return; }
  if (pesan === "2") { await kirimPesan(pengirim, `CEK DAFTAR DTKS\nKirim NIK kamu, nanti aku cek udah terdaftar DTKS apa belum:`); dataWarga[pengirim].posisi = "dtks-daftar"; return; }
  await kirimPesan(pengirim, `Ketik 1 atau 2, atau 0 untuk kembali`);
}
module.exports = { prosesDTKS };