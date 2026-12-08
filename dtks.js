// dtks.js - DIGITAL SUNGAI JALAU
// Cara 1: Teruskan ke kantor, Cara 2: Nanti pake Excel

let pendingDTKS = {};

async function kirimMenuDTKS(pengirim, kirimPesan) {
  await kirimPesan(pengirim, `📊 MENU DTKS

1. Cek Desil
2. Cek Daftar DTKS
0. Kembali

Ketik angka nya aja`);
}

async function tanyaDesil(pengirim, kirimPesan) {
  await kirimPesan(pengirim, `📊 CEK DESIL

Silahkan ketik No KK + Nama Kepala Keluarga
Contoh:
1234567890123456 Budi Santoso

Data akan dicek di SIKS-NG.`);
}

async function tanyaDaftarDTKS(pengirim, kirimPesan) {
  await kirimPesan(pengirim, `📊 CEK DAFTAR DTKS

Silahkan ketik No KK + Nama Kepala Keluarga
Contoh:
1234567890123456 Budi Santoso

Akan dicek apakah terdaftar DTKS atau belum.`);
}

async function prosesDTKS(pengirim, teks, jenis, kirimPesan, NO_BOS, NO_KANTOR) {
  // SIMPAN DULU, JANGAN LANGSUNG TERUSKAN - TAMPILKAN LAGI + TANYA KONFIRMASI
  pendingDTKS[pengirim] = { teks, jenis };
  await kirimPesan(pengirim, `Data yang dikirim:

No KK / NIK: ${teks}

Apakah No KK dan Nama sudah benar?
Jika sudah benar, ketik YA untuk diteruskan ke operator DTKS Sungai Jalau.
Jika salah, ketik TIDAK untuk ketik ulang.`);
}

async function konfirmasiDTKS(pengirim, teks, kirimPesan, NO_BOS, NO_KANTOR) {
  let data = pendingDTKS[pengirim];
  if (!data) return false;
  let kecil = teks.toLowerCase().trim();
  if (kecil === "ya" || kecil === "y" || kecil === "iya" || kecil === "betul" || kecil === "benar") {
    // BARU TERUSKAN KE KANTOR KALO UDAH KETIK YA
    // Nanti kalo udah pake Excel, cek di sini
    // Untuk sekarang teruskan ke kantor
    if (NO_BOS) await kirimPesan(NO_BOS, `LAPORAN ${data.jenis} dari ${pengirim}: ${data.teks}`);
    if (NO_KANTOR) await kirimPesan(NO_KANTOR, `LAPORAN ${data.jenis} dari ${pengirim}: ${data.teks}`);
    
    await kirimPesan(pengirim, `Terima kasih, data sudah diteruskan ke operator DTKS Sungai Jalau.
No KK / NIK: ${data.teks}

Operator akan cek di SIKS-NG dan mengabari kembali.

Ketik 0 untuk menu lagi.`);
    delete pendingDTKS[pengirim];
    return true;
  }
  if (kecil === "tidak" || kecil === "salah" || kecil === "bukan") {
    delete pendingDTKS[pengirim];
    await kirimPesan(pengirim, `Baik, silahkan ketik ulang No KK + Nama Kepala Keluarga.
Contoh:
1234567890123456 Budi Santoso`);
    return "ulang";
  }
  return false;
}

module.exports = { kirimMenuDTKS, tanyaDesil, tanyaDaftarDTKS, prosesDTKS, konfirmasiDTKS };