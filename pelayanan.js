const fs = require('fs');
const path = require('path');

function bacaRingkasanKamusOcu() {
  try {
    const kamusPath = path.join(__dirname, 'kamusocu.txt');
    if (!fs.existsSync(kamusPath)) return '';
    return fs.readFileSync(kamusPath, 'utf8').trim();
  } catch (e) {
    return '';
  }
}

async function kirimMenuPelayanan(pengirim, kirimPesan) {
  bacaRingkasanKamusOcu();
  await kirimPesan(pengirim, `🏛️ *MENU PELAYANAN DESA SUNGAI JALAU*

1. Jam Pelayanan Kantor
2. Lapor / Pengaduan
3. Tanya Pelayanan / Info Desa
0. Kembali ke Menu Utama

Cubo ketik angkonyo se yo.`);
}

async function handlePelayanan(pengirim, teks, state, kirimPesan, NO_BOS, NO_KANTOR, kirimMenuUtama) {
  const s = state[pengirim] || { menu: 'pelayanan' };
  const bersih = (teks || '').trim();
  const kecil = bersih.toLowerCase();

  // Tombol kembali / batal di menu pelayanan atau saat mengisi form
  if (['0', 'kembali', 'batal', 'cancel'].includes(kecil)) {
    state[pengirim] = { menu: 'utama' };
    if (typeof kirimMenuUtama === 'function') {
      return await kirimMenuUtama(pengirim);
    }
    return await kirimMenuPelayanan(pengirim, kirimPesan);
  }

  // Lagi di menu utama Pelayanan
  if (s.menu === 'pelayanan') {
    if (bersih === '1') {
      await kirimPesan(pengirim, `🏛️ *JAM PELAYANAN KANTOR DESA SUNGAI JALAU*

Senin - Jumat: 08.00 - 15.00 WIB
Sabtu - Minggu: Tutuik / Libur

Untuak urusan surat, datang bawak KTP jo KK yo.

Ketik *0* untuak baliak ka menu utama.`);
      state[pengirim] = { menu: 'utama' };
      return;
    }

    if (bersih === '2') {
      state[pengirim] = { menu: 'pelayanan_lapor' };
      await kirimPesan(pengirim, `🏛️ *LAPOR / PENGADUAN*

Cubo ketik-an laporan nan nak disampaian yo.
Contoh:
Jalan dusun 3 rusak, mohon diperbaiki

Nanti awak taruihkan ka Kantor Desa. Ketik *0* kalau nak batal.`);
      return;
    }

    if (bersih === '3') {
      state[pengirim] = { menu: 'pelayanan_tanya' };
      await kirimPesan(pengirim, `🏛️ *TANYA PELAYANAN / INFO DESA*

Cubo ketik-an apo nan nak ditanyokan yo.
Contoh:
Apo se syarat bikin KK baru?

Nanti awak taruihkan ka Kantor Desa. Ketik *0* kalau nak batal.`);
      return;
    }

    await kirimMenuPelayanan(pengirim, kirimPesan);
    return;
  }

  // Lagi isi Lapor
  if (s.menu === 'pelayanan_lapor') {
    if (NO_BOS) await kirimPesan(NO_BOS, `LAPORAN PENGADUAN dari ${pengirim}: ${bersih}`);
    if (NO_KANTOR) await kirimPesan(NO_KANTOR, `LAPORAN PENGADUAN dari ${pengirim}: ${bersih}`);
    await kirimPesan(pengirim, `Siap, laporan alah awak taruihkan ka Kantor Desa.
Laporan: ${bersih}

Pihak kantor akan menindaklanjuti. Ketik *0* untuak maliek menu lai.`);
    state[pengirim] = { menu: 'utama' };
    return;
  }

  // Lagi Tanya Pelayanan
  if (s.menu === 'pelayanan_tanya') {
    if (NO_BOS) await kirimPesan(NO_BOS, `LAPORAN TANYA PELAYANAN dari ${pengirim}: ${bersih}`);
    if (NO_KANTOR) await kirimPesan(NO_KANTOR, `LAPORAN TANYA PELAYANAN dari ${pengirim}: ${bersih}`);
    await kirimPesan(pengirim, `Siap, patanyaan alah awak taruihkan ka Kantor Desa.
Patanyaan: ${bersih}

Pihak kantor akan mambalehnyo. Ketik *0* untuak maliek menu lai.`);
    state[pengirim] = { menu: 'utama' };
    return;
  }

  await kirimMenuPelayanan(pengirim, kirimPesan);
  state[pengirim] = { menu: 'pelayanan' };
}

module.exports = { kirimMenuPelayanan, handlePelayanan };
