// surat.js - DIGITAL SUNGAI JALAU
// Menu Surat - Teruskan ke kantor, sama kayak DTKS

async function kirimMenuSurat(pengirim, kirimPesan) {
  await kirimPesan(pengirim, `📄 MENU SURAT

1. Surat Keterangan Tidak Mampu (SKTM)
2. Surat Keterangan Domisili
3. Surat Keterangan Usaha
4. Surat Lainnya
0. Kembali

Ketik angka nya aja kak`);
}

async function handleSurat(pengirim, teks, state, kirimPesan, NO_BOS, NO_KANTOR, kirimMenuUtama) {
  const s = state[pengirim] || { menu: 'surat' };

  // Lagi di menu utama Surat
  if (s.menu === 'surat') {
    if (teks === '1') {
      state[pengirim] = { menu: 'surat_sktm' };
      await kirimPesan(pengirim, `📄 SURAT KETERANGAN TIDAK MAMPU (SKTM)

Ketik Nama + NIK + Keperluan kak
Contoh:
Budi 1234567890123456 Untuk sekolah anak

Nanti diteruskan ke kantor desa ya kak 🙏`);
      return;
    }
    if (teks === '2') {
      state[pengirim] = { menu: 'surat_domisili' };
      await kirimPesan(pengirim, `📄 SURAT KETERANGAN DOMISILI

Ketik Nama + NIK + Alamat Lengkap kak
Contoh:
Budi 1234567890123456 Dusun 1 Sungai Jalau

Nanti diteruskan ke kantor desa ya kak 🙏`);
      return;
    }
    if (teks === '3') {
      state[pengirim] = { menu: 'surat_usaha' };
      await kirimPesan(pengirim, `📄 SURAT KETERANGAN USAHA

Ketik Nama + NIK + Jenis Usaha kak
Contoh:
Budi 1234567890123456 Warung Sembako

Nanti diteruskan ke kantor desa ya kak 🙏`);
      return;
    }
    if (teks === '4') {
      state[pengirim] = { menu: 'surat_lainnya' };
      await kirimPesan(pengirim, `📄 SURAT LAINNYA

Ketik Nama + NIK + Jenis Surat Yang Dibutuhkan kak
Contoh:
Budi 1234567890123456 Surat Pengantar Nikah

Nanti diteruskan ke kantor desa ya kak 🙏`);
      return;
    }
    await kirimMenuSurat(pengirim, kirimPesan);
    return;
  }

  // Lagi isi semua jenis surat - format sama, diteruskan ke kantor
  if (['surat_sktm','surat_domisili','surat_usaha','surat_lainnya'].includes(s.menu)) {
    let jenis = 'SURAT';
    if (s.menu === 'surat_sktm') jenis = 'SKTM';
    if (s.menu === 'surat_domisili') jenis = 'DOMISILI';
    if (s.menu === 'surat_usaha') jenis = 'USAHA';
    if (s.menu === 'surat_lainnya') jenis = 'LAINNYA';

    if (NO_BOS) await kirimPesan(NO_BOS, `LAPORAN ${jenis} dari ${pengirim}: ${teks}`);
    if (NO_KANTOR) await kirimPesan(NO_KANTOR, `LAPORAN ${jenis} dari ${pengirim}: ${teks}`);
    await kirimPesan(pengirim, `Siap kak, pengajuan ${jenis} kakak udah diteruskan ke kantor desa 🙏
Data: ${teks}

Kantor akan hubungi kakak untuk pengambilan suratnya ya kak.

Ketik 0 untuk menu lagi.`);
    state[pengirim] = { menu: 'utama' };
    return;
  }

  await kirimMenuSurat(pengirim, kirimPesan);
  state[pengirim] = { menu: 'surat' };
}

module.exports = { kirimMenuSurat, handleSurat };