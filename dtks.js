// dtks.js - DIGITAL SUNGAI JALAU - MENU DTKS / DTSN LENGKAP - UDAH ANTI DOBLE

let pendingDTKS = {};
let sudahKirimDTKS = {}; // KUNCI ANTI DOBLE

async function kirimMenuDTKS(pengirim, kirimPesan) {
  await kirimPesan(pengirim, `📊 MENU DTKS / DTSN

1. Cek Desil
2. Daftar Keluarga Baru DTSN
3. Tambah Anggota Keluarga Baru DTSN
4. Pindah Domisili
5. Ajukan PKH / BPNT / PBI-JK
6. Pembaharuan Keluarga DTSN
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

async function tanyaDaftarKeluargaBaru(pengirim, kirimPesan) {
  await kirimPesan(pengirim, `📝 DAFTAR KELUARGA BARU DTSN

Silahkan ketik:
No KK + Nama Kepala Keluarga + Alamat Lengkap
Contoh:
1234567890123456 Budi Santoso, Dusun 1 Sungai Jalau

Data akan diteruskan ke operator.`);
}

async function tanyaTambahAnggota(pengirim, kirimPesan) {
  await kirimPesan(pengirim, `👨‍👩‍👧 TAMBAH ANGGOTA KELUARGA BARU DTSN

Silahkan ketik:
No KK + Nama Anggota Baru + Hubungan (Anak/Istri/Suami)
Contoh:
1234567890123456 Ani Santoso, Anak

Data akan diteruskan ke operator.`);
}

async function tanyaPindahDomisili(pengirim, kirimPesan) {
  await kirimPesan(pengirim, `🏠 PINDAH DOMISILI

Silahkan ketik:
No KK + Nama Kepala Keluarga + Alamat Baru
Contoh:
1234567890123456 Budi Santoso, Pindah ke Dusun 2 Sungai Jalau

Data akan diteruskan ke operator.`);
}

async function tanyaPKH(pengirim, kirimPesan) {
  await kirimPesan(pengirim, `💰 AJUKAN PKH / BPNT / PBI-JK

Silahkan ketik:
No KK + Nama Kepala Keluarga + Jenis Bantuan (PKH / BPNT / PBI-JK)
Contoh:
1234567890123456 Budi Santoso, PKH

Data akan diteruskan ke operator.`);
}

async function tanyaPembaharuan(pengirim, kirimPesan) {
  await kirimPesan(pengirim, `🔄 PEMBAHARUAN KELUARGA DTSN

Silahkan ketik:
No KK + Nama Kepala Keluarga + Apa yang berubah
Contoh:
1234567890123456 Budi Santoso, Anak sudah sekolah / Pindah kerja

Data akan diteruskan ke operator.`);
}

async function prosesDTKS(pengirim, teks, jenis, kirimPesan, NO_BOS, NO_KANTOR) {
  pendingDTKS[pengirim] = { teks, jenis };
  await kirimPesan(pengirim, `Data yang dikirim:

${jenis}
No KK / Data: ${teks}

Apakah data sudah benar?
Jika sudah benar, ketik YA untuk diteruskan ke operator DTKS Sungai Jalau.
Jika salah, ketik TIDAK untuk ketik ulang.`);
}

async function konfirmasiDTKS(pengirim, teks, kirimPesan, NO_BOS, NO_KANTOR) {
  let data = pendingDTKS[pengirim];
  if (!data) return false;
  let kecil = teks.toLowerCase().trim();
  if (kecil === "ya" || kecil === "y" || kecil === "iya" || kecil === "betul" || kecil === "benar") {
    // === ANTI DOBLE: HAPUS PENDING DULU, SEBELUM KIRIM ===
    // Jadi kalo WhatsApp ngirim YA 2x, YA kedua udah gak punya data lagi
    delete pendingDTKS[pengirim];

    // === ANTI DOBLE 2: Kalo laporan yang sama udah dikirim 10 detik terakhir, buang ===
    let kunci = pengirim + "|" + data.jenis + "|" + data.teks;
    if (sudahKirimDTKS[kunci] && Date.now() - sudahKirimDTKS[kunci] < 10000) {
      console.log("Doble laporan DTKS, dibuang: " + kunci);
      return true;
    }
    sudahKirimDTKS[kunci] = Date.now();
    setTimeout(() => delete sudahKirimDTKS[kunci], 10000);

    if (NO_BOS) await kirimPesan(NO_BOS, `LAPORAN ${data.jenis} dari ${pengirim}: ${data.teks}`);
    if (NO_KANTOR && NO_KANTOR !== NO_BOS) await kirimPesan(NO_KANTOR, `LAPORAN ${data.jenis} dari ${pengirim}: ${data.teks}`);
    await kirimPesan(pengirim, `Terima kasih, data sudah diteruskan ke operator DTKS Sungai Jalau.
${data.jenis}
Data: ${data.teks}

Operator akan cek dan mengabari kembali.

Ketik 0 untuk menu lagi.`);
    return true;
  }
  if (kecil === "tidak" || kecil === "salah" || kecil === "bukan") {
    delete pendingDTKS[pengirim];
    await kirimPesan(pengirim, `Baik, silahkan ketik ulang datanya.`);
    return "ulang";
  }
  return false;
}

module.exports = {
  kirimMenuDTKS, tanyaDesil, tanyaDaftarDTKS,
  tanyaDaftarKeluargaBaru, tanyaTambahAnggota, tanyaPindahDomisili, tanyaPKH, tanyaPembaharuan,
  prosesDTKS, konfirmasiDTKS
};