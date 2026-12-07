// posyandu.js - DIGITAL SUNGAI JALAU
// Menu Posyandu - Teruskan ke kantor, sama kayak DTKS

async function kirimMenuPosyandu(pengirim, kirimPesan) {
  await kirimPesan(pengirim, `👶 MENU POSYANDU

1. Jadwal Posyandu
2. Daftar Balita Baru
3. Tanya Gizi / Imunisasi
0. Kembali

Ketik angka nya aja kak`);
}

async function handlePosyandu(pengirim, teks, state, kirimPesan, NO_BOS, NO_KANTOR, kirimMenuUtama) {
  const s = state[pengirim] || { menu: 'posyandu' };

  // Lagi di menu utama Posyandu
  if (s.menu === 'posyandu') {
    if (teks === '1') {
      await kirimPesan(pengirim, `👶 JADWAL POSYANDU DESA SUNGAI JALAU

📅 Jadwal rutin setiap bulan di Posyandu masing-masing dusun ya kak.

Untuk jadwal pasti bulan ini, silahkan hubungi kader / kantor desa ya kak 🙏

Ketik 0 untuk kembali ke menu utama.`);
      state[pengirim] = { menu: 'utama' };
      return;
    }
    if (teks === '2') {
      state[pengirim] = { menu: 'posyandu_daftar' };
      await kirimPesan(pengirim, `👶 DAFTAR BALITA BARU

Ketik Nama Ibu + NIK + Nama Balita + Tanggal Lahir Balita kak
Contoh:
Siti 1234567890123456 Budi 12-01-2024

Nanti diteruskan ke kantor / kader posyandu ya kak 🙏`);
      return;
    }
    if (teks === '3') {
      state[pengirim] = { menu: 'posyandu_tanya' };
      await kirimPesan(pengirim, `👶 TANYA GIZI / IMUNISASI

Silahkan ketik pertanyaan kakak kak
Contoh:
Anak saya 1 tahun belum jalan, gimana ya?

Nanti diteruskan ke kader posyandu ya kak 🙏`);
      return;
    }
    await kirimMenuPosyandu(pengirim, kirimPesan);
    return;
  }

  // Lagi isi Daftar Balita
  if (s.menu === 'posyandu_daftar') {
    if (NO_BOS) await kirimPesan(NO_BOS, `LAPORAN DAFTAR BALITA BARU dari ${pengirim}: ${teks}`);
    if (NO_KANTOR) await kirimPesan(NO_KANTOR, `LAPORAN DAFTAR BALITA BARU dari ${pengirim}: ${teks}`);
    await kirimPesan(pengirim, `Siap kak, data balita kakak udah diteruskan ke kantor / kader posyandu 🙏
Data: ${teks}

Kader akan hubungi kakak ya kak.

Ketik 0 untuk menu lagi.`);
    state[pengirim] = { menu: 'utama' };
    return;
  }

  // Lagi Tanya Gizi
  if (s.menu === 'posyandu_tanya') {
    if (NO_BOS) await kirimPesan(NO_BOS, `LAPORAN TANYA POSYANDU dari ${pengirim}: ${teks}`);
    if (NO_KANTOR) await kirimPesan(NO_KANTOR, `LAPORAN TANYA POSYANDU dari ${pengirim}: ${teks}`);
    await kirimPesan(pengirim, `Siap kak, pertanyaan kakak udah diteruskan ke kader posyandu 🙏
Pertanyaan: ${teks}

Kader akan jawab ya kak.

Ketik 0 untuk menu lagi.`);
    state[pengirim] = { menu: 'utama' };
    return;
  }

  await kirimMenuPosyandu(pengirim, kirimPesan);
  state[pengirim] = { menu: 'posyandu' };
}

module.exports = { kirimMenuPosyandu, handlePosyandu };