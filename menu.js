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

async function kirimMenu(pengirim, kirimPesan) {
  bacaKamusOcu();
  await kirimPesan(pengirim, `Assalamualaikum 🙏
Selamat datang di *Digital Sungai Jalau*
Ado nan bisa awak bantu?

1. 📄 SURAT MENYURAT
2. 📊 DTKS / DTSN
3. 👶 POSYANDU
4. 🏛️ PELAYANAN & PENGADUAN

Cubo ketik angkonyo se yo.
Contoh: ketik *1* untuak SURAT MENYURAT`);
}

async function kirimMenuSurat(pengirim, kirimPesan) {
  await kirimPesan(pengirim, `📄 *MENU SURAT*

1. Surat SKTM
2. Surat Domisili
3. Surat Usaha
4. Surat Keterangan
0. Kembali

Cubo ketik angkonyo se yo.`);
}

async function kirimMenuDTKS(pengirim, kirimPesan) {
  await kirimPesan(pengirim, `📊 *MENU DTKS / DTSN*

1. Cek Desil
2. Cek Daftar DTKS / DTSN
0. Kembali

Cubo ketik angkonyo se yo.`);
}

async function kirimMenuPosyandu(pengirim, kirimPesan) {
  await kirimPesan(pengirim, `👶 *MENU POSYANDU*

1. Jadwal Posyandu
2. Cek Gizi Anak
0. Kembali

Cubo ketik angkonyo se yo.`);
}

async function kirimMenuPelayanan(pengirim, kirimPesan) {
  await kirimPesan(pengirim, `🏛️ *MENU PELAYANAN DESA*

1. Jam Pelayanan Kantor
2. Lapor / Pengaduan
3. Tanya Pelayanan / Info Desa
0. Kembali

Cubo ketik angkonyo se yo.`);
}

module.exports = { kirimMenu, kirimMenuSurat, kirimMenuDTKS, kirimMenuPosyandu, kirimMenuPelayanan };
