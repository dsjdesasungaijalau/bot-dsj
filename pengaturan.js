// pengaturan.js - INI FILE YANG SERING LU GANTI-GANTI BOS!
// LU EDIT FILE INI AJA BOS, GAK USAH UTIK-UTIK index.js LAGI BOS!

const PENGATURAN = {

  // === 1. NAMA BOT BOS ===
  NAMA_BOT: "Digital Sungai Jalau",
  // Contoh ganti: "Bot Desa Pintar", "Asisten Desa Sungai Jalau"

  // === 2. PERKENALAN BOT BOS - PAS WARGA KETIK HALO BOS ===
  SAPAAN_AWAL: "Saya Digital Sungai Jalau. Mau buat surat, atau cek desil? Silahkan ketik saja.",
  // Contoh ganti: "Saya  Digital Sungai Jalau, siap membantu . Ada Yang Bisa Saya Bantu"

  // === 3. MENU UTAMA BOS ===
  MENU_UTAMA: `Mau yang mana Bos?

1. Ketik *cek desil* buat cek desil
2. Ketik *surat* buat bikin surat
3. Ketik *posyandu* buat jadwal posyandu
4. Ketik *mau chat bos* buat chat sama Bos langsung`,

  // === 4. JADWAL POSYANDU BOS - TINGGAL GANTI HARI / JAM NYA BOS ===
  JADWAL_POSYANDU: `Jadwal Posyandu Desa Sungai Jalau:

📅 Setiap hari Rabu minggu ke-2 & ke-4
🕘 Jam 09.00 - 11.00 WIB
📍 Posyandu Balai Desa

Bawa KMS / Buku KIA ya.`,
  // Kalo pindah hari, ganti aja Rabu nya jadi Kamis Bos!

  // === 5. JAM KANTOR DESA BOS ===
  JAM_KANTOR: "Senin - Jumat jam 08.00 - 15.00 WIB, Sabtu Minggu tutup. Istirahat jam 12.00 - 13.00.",

  // === 6. KATA-KATA KALO WARGA BATALIN SURAT BOS ===
  PESAN_BATAL_SURAT: `Siap Bos! Udah dibatalin ya Bos.

Mau yang mana Bos?

1. Ketik *cek desil*
2. Ketik *surat* buat bikin surat
3. Ketik *posyandu*
4. Ketik *mau chat bos*`,

  // === 7. KATA-KATA KALO SURAT BERHASIL BOS ===
  PESAN_SURAT_BERHASIL: "TERIMA KASIH! Surat Sudah diteruskan ke Desa. Tunggu Hingga Proses Suratnya Selesai.",

  // === 8. KATA-KATA KALO WARGA BILANG MAKASIH BOS ===
  PESAN_MAKASIH: "Sama-sama! Senang bisa membantu. Kalo ada lagi, ketik *halo* ya.",

  // === 9. KATA-KATA KALO BOT GAK NGERTI BOS ===
  PESAN_GAK_NGERTI: `Hmm, gua gak ngerti Bos, maksud lu YA atau TIDAK Bos?

Ketik YA kalo Nama & NIK lu udah bener.
Ketik TIDAK kalo mau ulang.
Ketik MENU kalo mau batalin.`,

  // === 10. DESIL - PENJELASAN SINGKAT BOS ===
  PENJELASAN_DESIL: "Desil itu peringkat kesejahteraan 1-10 Bos. Desil 1 paling miskin, Desil 10 paling mampu. Desil 1-4 bisa ajukan PKH / BPNT / PBI-JK.",

  // === 11. NAMA DESA BOS ===
  NAMA_DESA: "Desa Sungai Jalau",
  KECAMATAN: "Rumbia",
  KABUPATEN: "Indragiri Hilir",
};

module.exports = { PENGATURAN };