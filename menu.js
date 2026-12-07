// menu.js - DIGITAL SUNGAI JALAU
async function kirimMenu(pengirim, kirimPesan) {
  await kirimPesan(pengirim, `
┌─────────────────────────┐
│  DIGITAL SUNGAI JALAU   │
│  DESA SUNGAI JALAU      │
├─────────────────────────┤
│ 1. 📄 SURAT             │
│ 2. 📊 DTKS              │
│ 3. 👶 POSYANDU          │
│ 4. 🏛️ PELAYANAN DESA   │
├─────────────────────────┤
│ Ketik angka nya aja     │
└─────────────────────────┘`);
}
async function kirimMenuSurat(pengirim, kirimPesan) {
  await kirimPesan(pengirim, `
┌─────────────────────────┐
│  📄 MENU SURAT          │
├─────────────────────────┤
│ 1. Surat SKTM           │
│ 2. Surat Domisili       │
│ 3. Surat Usaha          │
│ 4. Surat Keterangan     │
│ 0. ⬅️ Kembali           │
└─────────────────────────┘`);
}
async function kirimMenuDTKS(pengirim, kirimPesan) {
  await kirimPesan(pengirim, `
┌─────────────────────────┐
│  📊 MENU DTKS           │
├─────────────────────────┤
│ 1. Cek Desil            │
│ 2. Cek Daftar DTKS      │
│ 0. ⬅️ Kembali           │
└─────────────────────────┘`);
}
async function kirimMenuPosyandu(pengirim, kirimPesan) {
  await kirimPesan(pengirim, `
┌─────────────────────────┐
│  👶 MENU POSYANDU       │
├─────────────────────────┤
│ 1. Jadwal Posyandu      │
│ 2. Cek Gizi Anak        │
│ 0. ⬅️ Kembali           │
└─────────────────────────┘`);
}
async function kirimMenuPelayanan(pengirim, kirimPesan) {
  await kirimPesan(pengirim, `
┌─────────────────────────┐
│  🏛️ PELAYANAN DESA     │
├─────────────────────────┤
│ 1. Jadwal Pelayanan     │
│ 2. Hubungi Perangkat    │
│ 0. ⬅️ Kembali           │
└─────────────────────────┘`);
}
module.exports = { kirimMenu, kirimMenuSurat, kirimMenuDTKS, kirimMenuPosyandu, kirimMenuPelayanan };