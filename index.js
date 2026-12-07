// index.js - DIGITAL SUNGAI JALAU - DESA SUNGAI JALAU
const { kirimMenu, kirimMenuSurat, kirimMenuDTKS, kirimMenuPosyandu, kirimMenuPelayanan } = require('./menu.js');
const { prosesSurat } = require('./surat.js');
const { prosesDTKS } = require('./dtks.js');
const { prosesPosyandu } = require('./posyandu.js');
const { prosesPelayanan } = require('./pelayanan.js');

let dataWarga = {};

async function botMasuk(pesanMasuk, pengirim, kirimPesan) {
  let pesan = pesanMasuk.toLowerCase().trim();

  if (pesan === "halo" || pesan === "menu" || pesan === "hai") {
    dataWarga[pengirim] = { posisi: "menu" };
    await kirimMenu(pengirim, kirimPesan);
    return;
  }

  // MENU DEPAN 1-4
  if (dataWarga[pengirim]?.posisi === "menu") {
    if (pesan === "1") { dataWarga[pengirim].posisi = "surat"; await kirimMenuSurat(pengirim, kirimPesan); return; }
    if (pesan === "2") { dataWarga[pengirim].posisi = "dtks"; await kirimMenuDTKS(pengirim, kirimPesan); return; }
    if (pesan === "3") { dataWarga[pengirim].posisi = "posyandu"; await kirimMenuPosyandu(pengirim, kirimPesan); return; }
    if (pesan === "4") { dataWarga[pengirim].posisi = "pelayanan"; await kirimMenuPelayanan(pengirim, kirimPesan); return; }
  }

  // KALO KETIK 0 = BALIK KE MENU DEPAN
  if (pesan === "0") {
    dataWarga[pengirim].posisi = "menu";
    await kirimMenu(pengirim, kirimPesan);
    return;
  }

  // LEMPAR KE FILE MASING-MASING
  if (dataWarga[pengirim]?.posisi === "surat") { await prosesSurat(pesan, pengirim, kirimPesan, dataWarga); return; }
  if (dataWarga[pengirim]?.posisi === "dtks") { await prosesDTKS(pesan, pengirim, kirimPesan, dataWarga); return; }
  if (dataWarga[pengirim]?.posisi === "posyandu") { await prosesPosyandu(pesan, pengirim, kirimPesan, dataWarga); return; }
  if (dataWarga[pengirim]?.posisi === "pelayanan") { await prosesPelayanan(pesan, pengirim, kirimPesan, dataWarga); return; }

  await kirimMenu(pengirim, kirimPesan);
}
module.exports = { botMasuk };