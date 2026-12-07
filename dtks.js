// dtks.js - DIGITAL SUNGAI JALAU
// Cara 1: Teruskan ke kantor, Cara 2: Nanti pake Excel

async function kirimMenuDTKS(pengirim, kirimPesan) {
  await kirimPesan(pengirim, `📊 MENU DTKS

1. Cek Desil
2. Cek Daftar DTKS
0. Kembali


Ketik angka nya aja`);
}

async function tanyaDesil(pengirim, kirimPesan) {
  await kirimPesan(pengirim, `📊 CEK DESIL

Ketik NIK + Nama lengkap kak
Contoh:
1234567890123456 Budi Santoso

Nanti diteruskan ke kantor untuk dicek di SIKS-NG ya kak 🙏`);
}

async function tanyaDaftarDTKS(pengirim, kirimPesan) {
  await kirimPesan(pengirim, `📊 CEK DAFTAR DTKS

Ketik NIK + Nama lengkap kak
Contoh:
1234567890123456 Budi Santoso

Nanti dicek apakah kakak terdaftar DTKS atau belum ya kak 🙏`);
}

async function prosesDTKS(pengirim, teks, jenis, kirimPesan, NO_BOS, NO_KANTOR) {
  // Nanti kalo udah pake Excel, cek di sini
  // Untuk sekarang teruskan ke kantor
  if (NO_BOS) await kirimPesan(NO_BOS, `LAPORAN ${jenis} dari ${pengirim}: ${teks}`);
  if (NO_KANTOR) await kirimPesan(NO_KANTOR, `LAPORAN ${jenis} dari ${pengirim}: ${teks}`);
  
  await kirimPesan(pengirim, `Siap kak, data kakak udah diteruskan ke kantor.
NIK: ${teks}

Operator akan cek di SIKS-NG dan kabari kakak ya 🙏

Ketik 0 untuk menu lagi.`);
}

module.exports = { kirimMenuDTKS, tanyaDesil, tanyaDaftarDTKS, prosesDTKS };