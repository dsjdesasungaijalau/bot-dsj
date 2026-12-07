// pelayanan.js - DIGITAL SUNGAI JALAU
// Menu Pelayanan - Teruskan ke kantor, sama kayak DTKS & Posyandu

async function kirimMenuPelayanan(pengirim, kirimPesan) {
  await kirimPesan(pengirim, `🏛️ MENU PELAYANAN

1. Jam Pelayanan Kantor
2. Lapor / Pengaduan
3. Tanya Pelayanan / Info Desa
0. Kembali

Ketik angka nya aja kak`);
}

async function handlePelayanan(pengirim, teks, state, kirimPesan, NO_BOS, NO_KANTOR, kirimMenuUtama) {
  const s = state[pengirim] || { menu: 'pelayanan' };

  // Lagi di menu utama Pelayanan
  if (s.menu === 'pelayanan') {
    if (teks === '1') {
      await kirimPesan(pengirim, `🏛️ JAM PELAYANAN KANTOR DESA SUNGAI JALAU

Senin - Jumat: 08.00 - 15.00 WIB
Sabtu - Minggu: Tutup / Libur

Untuk pelayanan surat, datang bawa KTP + KK ya kak 🙏

Ketik 0 untuk kembali ke menu utama.`);
      state[pengirim] = { menu: 'utama' };
      return;
    }
    if (teks === '2') {
      state[pengirim] = { menu: 'pelayanan_lapor' };
      await kirimPesan(pengirim, `🏛️ LAPOR / PENGADUAN

Silahkan ketik laporan kakak kak
Contoh:
Jalan dusun 3 rusak, mohon diperbaiki

Nanti diteruskan ke kantor desa ya kak 🙏`);
      return;
    }
    if (teks === '3') {
      state[pengirim] = { menu: 'pelayanan_tanya' };
      await kirimPesan(pengirim, `🏛️ TANYA PELAYANAN / INFO DESA

Silahkan ketik pertanyaan kakak kak
Contoh:
Syarat bikin KK baru apa aja ya?

Nanti diteruskan ke kantor desa ya kak 🙏`);
      return;
    }
    await kirimMenuPelayanan(pengirim, kirimPesan);
    return;
  }

  // Lagi isi Lapor
  if (s.menu === 'pelayanan_lapor') {
    if (NO_BOS) await kirimPesan(NO_BOS, `LAPORAN PENGADUAN dari ${pengirim}: ${teks}`);
    if (NO_KANTOR) await kirimPesan(NO_KANTOR, `LAPORAN PENGADUAN dari ${pengirim}: ${teks}`);
    await kirimPesan(pengirim, `Siap kak, laporan kakak udah diteruskan ke kantor desa 🙏
Laporan: ${teks}

Kantor akan tindak lanjuti ya kak.

Ketik 0 untuk menu lagi.`);
    state[pengirim] = { menu: 'utama' };
    return;
  }

  // Lagi Tanya Pelayanan
  if (s.menu === 'pelayanan_tanya') {
    if (NO_BOS) await kirimPesan(NO_BOS, `LAPORAN TANYA PELAYANAN dari ${pengirim}: ${teks}`);
    if (NO_KANTOR) await kirimPesan(NO_KANTOR, `LAPORAN TANYA PELAYANAN dari ${pengirim}: ${teks}`);
    await kirimPesan(pengirim, `Siap kak, pertanyaan kakak udah diteruskan ke kantor desa 🙏
Pertanyaan: ${teks}

Kantor akan jawab ya kak.

Ketik 0 untuk menu lagi.`);
    state[pengirim] = { menu: 'utama' };
    return;
  }

  await kirimMenuPelayanan(pengirim, kirimPesan);
  state[pengirim] = { menu: 'pelayanan' };
}

module.exports = { kirimMenuPelayanan, handlePelayanan };