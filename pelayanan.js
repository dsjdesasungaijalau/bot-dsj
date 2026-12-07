// pelayanan.js - DESA SUNGAI JALAU
async function prosesPelayanan(pesan, pengirim, kirimPesan, dataWarga) {
  if (pesan === "1") { await kirimPesan(pengirim, `JADWAL PELAYANAN DESA SUNGAI JALAU\nSenin-Jumat 08.00-14.00\nSabtu 08.00-11.00`); return; }
  if (pesan === "2") { await kirimPesan(pengirim, `HUBUNGI PERANGKAT\nKades Sungai Jalau: 08xx-xxxx-xxxx\nKetik keluhan kamu, nanti diteruskan.`); dataWarga[pengirim].posisi = "pelayanan-hubungi"; return; }
  await kirimPesan(pengirim, `Ketik 1 atau 2, atau 0 untuk kembali`);
}
module.exports = { prosesPelayanan };