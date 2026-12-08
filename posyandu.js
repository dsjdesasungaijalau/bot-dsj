const fs = require('fs');
const path = require('path');

function bacaKamusOcu() {
  try {
    const kamusPath = path.join(__dirname, 'kamusocu.txt');
    if (!fs.existsSync(kamusPath)) return '';
    return fs.readFileSync(kamusPath, 'utf8').trim();
  } catch (e) {
    return '';
  }
}

async function kirimMenuPosyandu(pengirim, kirimPesan) {
  bacaKamusOcu();
  await kirimPesan(pengirim, `👶 *MENU POSYANDU DESA SUNGAI JALAU*

1. Jadwal Posyandu
2. Daftar Balita Baru
3. Tanya Gizi / Imunisasi
0. Kembali ke Menu Utama

Cubo ketik angkonyo se yo.`);
}

async function handlePosyandu(pengirim, teks, state, kirimPesan, NO_BOS, NO_KANTOR, kirimMenuUtama) {
  const s = state[pengirim] || { menu: 'posyandu' };
  const bersih = (teks || '').trim();
  const kecil = bersih.toLowerCase();

  // Tombol kembali / batal di menu Posyandu atau saat mengisi data/pertanyaan
  if (['0', 'kembali', 'batal', 'cancel'].includes(kecil)) {
    state[pengirim] = { menu: 'utama' };
    if (typeof kirimMenuUtama === 'function') {
      return await kirimMenuUtama(pengirim);
    }
    return await kirimMenuPosyandu(pengirim, kirimPesan);
  }

  // Lagi di menu utama Posyandu
  if (s.menu === 'posyandu') {
    if (bersih === '1') {
      await kirimPesan(pengirim, `👶 *JADWAL POSYANDU DESA SUNGAI JALAU*

📅 Jadwal rutin tiok bulan di Posyandu masiang-masiang dusun yo.

Untuak jadwal pasti bulan ko, cubo hubungi kader atau Kantor Desa.

Ketik *0* untuak baliak ka menu utama.`);
      state[pengirim] = { menu: 'utama' };
      return;
    }

    if (bersih === '2') {
      state[pengirim] = { menu: 'posyandu_daftar' };
      await kirimPesan(pengirim, `👶 *DAFTAR BALITA BARU*

Ketik Namo Ibu + NIK + Namo Balita + Tanggal Lahia Balita yo.
Contoh:
Siti 1234567890123456 Budi 12-01-2024

Nanti awak taruihkan ka Kantor / kader posyandu. Ketik *0* kalau nak batal.`);
      return;
    }

    if (bersih === '3') {
      state[pengirim] = { menu: 'posyandu_tanya' };
      await kirimPesan(pengirim, `👶 *TANYA GIZI / IMUNISASI*

Cubo ketik-an patanyaan nan nak ditanyokan yo.
Contoh:
Anak awak lah sataun balun bajalan, cak mano tu?

Nanti awak taruihkan ka kader posyandu. Ketik *0* kalau nak batal.`);
      return;
    }

    await kirimMenuPosyandu(pengirim, kirimPesan);
    return;
  }

  // Lagi isi Daftar Balita
  if (s.menu === 'posyandu_daftar') {
    if (NO_BOS) await kirimPesan(NO_BOS, `LAPORAN DAFTAR BALITA BARU dari ${pengirim}: ${bersih}`);
    if (NO_KANTOR) await kirimPesan(NO_KANTOR, `LAPORAN DAFTAR BALITA BARU dari ${pengirim}: ${bersih}`);
    await kirimPesan(pengirim, `Siap, data balita alah awak taruihkan ka Kantor / kader posyandu.
Data: ${bersih}

Kader akan manghubungi baliak yo. Ketik *0* untuak maliek menu lai.`);
    state[pengirim] = { menu: 'utama' };
    return;
  }

  // Lagi Tanya Gizi
  if (s.menu === 'posyandu_tanya') {
    if (NO_BOS) await kirimPesan(NO_BOS, `LAPORAN TANYA POSYANDU dari ${pengirim}: ${bersih}`);
    if (NO_KANTOR) await kirimPesan(NO_KANTOR, `LAPORAN TANYA POSYANDU dari ${pengirim}: ${bersih}`);
    await kirimPesan(pengirim, `Siap, patanyaan alah awak taruihkan ka kader posyandu.
Patanyaan: ${bersih}

Kader akan mambalehnyo yo. Ketik *0* untuak maliek menu lai.`);
    state[pengirim] = { menu: 'utama' };
    return;
  }

  await kirimMenuPosyandu(pengirim, kirimPesan);
  state[pengirim] = { menu: 'posyandu' };
}

module.exports = { kirimMenuPosyandu, handlePosyandu };
