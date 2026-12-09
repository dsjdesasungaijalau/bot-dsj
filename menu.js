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
Selamat datang di *Digital Sungai Jalau*
Ado nan bisa awak bantu?

1. 📄 SURAT MENYURAT
2. 📊 DTKS / DTSN
3. 👶 POSYANDU
4. 🏛️ PELAYANAN & PENGADUAN

Cubo ketik angkonyo se yo.
Contoh: ketik *1* untuak SURAT MENYURAT`
    );
    return;
  }

  await kirimPesan(
    pengirim,
    `Assalamualaikum 🙏
Selamat datang di *Digital Sungai Jalau*
Ada yang bisa kami bantu?

1. 📄 SURAT MENYURAT
2. 📊 DTKS / DTSN
3. 👶 POSYANDU
4. 🏛️ PELAYANAN & PENGADUAN

Silakan ketik nomor pilihan menu.
Contoh: ketik *1* untuk SURAT MENYURAT`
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
0. Kembali

Cubo ketik angkonyo se yo.`
      : `📄 *MENU SURAT*

1. Surat SKTM
2. Surat Domisili
3. Surat Usaha
4. Surat Keterangan
0. Kembali

Silakan ketik nomor pilihan menu.`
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
0. Kembali

Cubo ketik angkonyo se yo.`
      : `📊 *MENU DTKS / DTSN*

1. Cek Desil
2. Cek Daftar DTKS / DTSN
0. Kembali

Silakan ketik nomor pilihan menu.`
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
0. Kembali

Cubo ketik angkonyo se yo.`
      : `👶 *MENU POSYANDU*

1. Jadwal Posyandu
2. Cek Gizi Anak
0. Kembali

Silakan ketik nomor pilihan menu.`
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
0. Kembali

Cubo ketik angkonyo se yo.`
      : `🏛️ *MENU PELAYANAN DESA*

1. Jam Pelayanan Kantor
2. Lapor / Pengaduan
3. Tanya Pelayanan / Info Desa
0. Kembali

Silakan ketik nomor pilihan menu.`
  );
}

module.exports = {
  kirimMenu,
  kirimMenuSurat,
  kirimMenuDTKS,
  kirimMenuPosyandu,
  kirimMenuPelayanan
};
