// surat.js - DESA SUNGAI JALAU
async function prosesSurat(pesan, pengirim, kirimPesan, dataWarga) {
  if (pesan === "1") { await kirimPesan(pengirim, `Kamu pilih SKTM. Kirim NIK kamu:`); dataWarga[pengirim].posisi = "surat-sktm"; return; }
  if (pesan === "2") { await kirimPesan(pengirim, `Kamu pilih Domisili. Kirim NIK kamu:`); dataWarga[pengirim].posisi = "surat-domisili"; return; }
  if (pesan === "3") { await kirimPesan(pengirim, `Kamu pilih Usaha. Kirim Nama Usaha kamu:`); dataWarga[pengirim].posisi = "surat-usaha"; return; }
  if (pesan === "4") { await kirimPesan(pengirim, `Kamu pilih Keterangan. Ketik keperluan kamu:`); dataWarga[pengirim].posisi = "surat-keterangan"; return; }
  await kirimPesan(pengirim, `Ketik 1-4 atau 0 untuk kembali`);
}
module.exports = { prosesSurat };