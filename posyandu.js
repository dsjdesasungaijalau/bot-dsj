// posyandu.js - DESA SUNGAI JALAU
async function prosesPosyandu(pesan, pengirim, kirimPesan, dataWarga) {
  if (pesan === "1") { await kirimPesan(pengirim, `JADWAL POSYANDU DESA SUNGAI JALAU\nSetiap tanggal 10, jam 08.00 di Posyandu Melati.`); return; }
  if (pesan === "2") { await kirimPesan(pengirim, `CEK GIZI ANAK\nKirim Nama + Umur + Berat anak:`); dataWarga[pengirim].posisi = "posyandu-gizi"; return; }
  await kirimPesan(pengirim, `Ketik 1 atau 2, atau 0 untuk kembali`);
}
module.exports = { prosesPosyandu };