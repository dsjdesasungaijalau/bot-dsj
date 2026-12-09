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

function tentukanGunakanOcu(options = {}) {
  const dimintaOcu = Boolean(options && options.gunakanOcu);
  if (!dimintaOcu) return false;

  const kamusOcu = bacaKamusOcu();
  return kamusOcu.length > 0 || options.paksaOcu === true;
}

async function kirimMenu(pengirim, kirimPesan, options = {}) {
  const gunakanOcu = tentukanGunakanOcu(options);

  const pesan = gunakanOcu
    ? `Assalamualaikum 🙏
*Digital Sungai Jalau*
Ado nan bisa awak bantu?

1. Surat Menyurat
2. DTKS / DTSN
3. Posyandu
4. Pelayanan & Pengaduan

Ketik *menu* kapan saja untuak kembali ka menu.`
    : `Assalamualaikum 🙏
*Digital Sungai Jalau*
Ada yang bisa kami bantu?

1. Surat Menyurat
2. DTKS / DTSN
3. Posyandu
4. Pelayanan & Pengaduan

Ketik *menu* kapan saja untuk kembali ke menu.`;

  await kirimPesan(pengirim, pesan);
}

async function kirimMenuSurat(pengirim, kirimPesan, options = {}) {
  const gunakanOcu = tentukanGunakanOcu(options);

  const pesan = gunakanOcu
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

Ketik *menu* untuk kembali ke menu.`;

  await kirimPesan(pengirim, pesan);
}

async function kirimMenuDTKS(pengirim, kirimPesan, options = {}) {
  const gunakanOcu = tentukanGunakanOcu(options);

  const pesan = gunakanOcu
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

Ketik *menu* untuk kembali ke menu.`;

  await kirimPesan(pengirim, pesan);
}

async function kirimMenuPosyandu(pengirim, kirimPesan, options = {}) {
  const gunakanOcu = tentukanGunakanOcu(options);

  const pesan = gunakanOcu
    ? `👶 *MENU POSYANDU*
1. Jadwal Posyandu
2. Cek Gizi Anak
0. Kembali ke Menu

Ketik *menu* untuak kembali ka menu.`
    : `👶 *MENU POSYANDU*
1. Jadwal Posyandu
2. Cek Gizi Anak
0. Kembali ke Menu

Ketik *menu* untuk kembali ke menu.`;

  await kirimPesan(pengirim, pesan);
}

async function kirimMenuPelayanan(pengirim, kirimPesan, options = {}) {
  const gunakanOcu = tentukanGunakanOcu(options);

  const pesan = gunakanOcu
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

Ketik *menu* untuk kembali ke menu.`;

  await kirimPesan(pengirim, pesan);
}

module.exports = {
  kirimMenu,
  kirimMenuSurat,
  kirimMenuDTKS,
  kirimMenuPosyandu,
  kirimMenuPelayanan
};
