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

async function kirimMenu(pengirim, kirimPesan, options = {}) {
  const kamusOcu = bacaKamusOcu();
  const gunakanOcu = Boolean(options && options.gunakanOcu && kamusOcu !== undefined);

  if (gunakanOcu) {
    await kirimPesan(
      pengirim,
      `Assalamualaikum 🙏
*Digital Sungai Jalau*
Ado nan bisa awak bantu?

1. Surat Menyurat
2. DTKS / DTSN
3. Posyandu
4. Pelayanan & Pengaduan

Ketik *menu* kapan saja untuak kembali ka menu.`
    );
    return;
  }

  await kirimPesan(
    pengirim,
    `Assalamualaikum 🙏
*Digital Sungai Jalau*
Ada yang bisa kami bantu?

1. Surat Menyurat
2. DTKS / DTSN
3. Posyandu
4. Pelayanan & Pengaduan

Ketik *menu* kapan saja untuk kembali ke menu.`
  );
}

async function kirimMenuSurat(pengirim, kirimPesan, options = {}) {
  const gunakanOcu = Boolean(options && options.gunakanOcu);
  await kirimPesan(
    pengirim,
    gunakanOcu
      ? `📄 *MENU SURAT*
1. Surat SKTM
2. Surat Domisili
3. Surat Usaha
4. Surat Keterangan
0. Kembali ke Menu

Ketik *menu* untuak kembali ka menu.`
      : `📄 *MENU SURAT*
1. Surat SKTM
2. Surat Domisili
3. Surat Usaha
4. Surat Keterangan
0. Kembali ke Menu

Ketik *menu* untuk kembali ke menu.`
  );
}

async function kirimMenuDTKS(pengirim, kirimPesan, options = {}) {
  const gunakanOcu = Boolean(options && options.gunakanOcu);
  await kirimPesan(
    pengirim,
    gunakanOcu
      ? `📊 *MENU DTKS / DTSN*
1. Cek Desil
2. Cek Daftar DTKS / DTSN
3. Penyanggahan Data / Judol
0. Kembali ke Menu

Ketik *menu* untuak kembali ka menu.`
      : `📊 *MENU DTKS / DTSN*
1. Cek Desil
2. Cek Daftar DTKS / DTSN
3. Penyanggahan Data / Judol
0. Kembali ke Menu

Ketik *menu* untuk kembali ke menu.`
  );
}

async function kirimMenuPosyandu(pengirim, kirimPesan, options = {}) {
  const gunakanOcu = Boolean(options && options.gunakanOcu);
  await kirimPesan(
    pengirim,
    gunakanOcu
      ? `👶 *MENU POSYANDU*
1. Jadwal Posyandu
2. Cek Gizi Anak
0. Kembali ke Menu

Ketik *menu* untuak kembali ka menu.`
      : `👶 *MENU POSYANDU*
1. Jadwal Posyandu
2. Cek Gizi Anak
0. Kembali ke Menu

Ketik *menu* untuk kembali ke menu.`
  );
}

async function kirimMenuPelayanan(pengirim, kirimPesan, options = {}) {
  const gunakanOcu = Boolean(options && options.gunakanOcu);
  await kirimPesan(
    pengirim,
    gunakanOcu
      ? `🏛️ *MENU PELAYANAN DESA*
1. Jam Pelayanan Kantor
2. Lapor / Pengaduan
3. Tanya Pelayanan / Info Desa
0. Kembali ke Menu

Ketik *menu* untuak kembali ka menu.`
      : `🏛️ *MENU PELAYANAN DESA*
1. Jam Pelayanan Kantor
2. Lapor / Pengaduan
3. Tanya Pelayanan / Info Desa
0. Kembali ke Menu

Ketik *menu* untuk kembali ke menu.`
  );
}

module.exports = {
  kirimMenu,
  kirimMenuSurat,
  kirimMenuDTKS,
  kirimMenuPosyandu,
  kirimMenuPelayanan
};
