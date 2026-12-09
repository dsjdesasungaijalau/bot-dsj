// menu.js - VERSI TERBAIK - Ngembalin Teks

function getMenu(gunakanOcu = false) {
  if (gunakanOcu) {
    return `Assalamualaikum 🙏
*Digital Sungai Jalau*
Ado nan bisa awak bantu?

1. Surat Menyurat
2. DTKS / DTSN
3. Posyandu
4. Pelayanan & Pengaduan

Ketik *menu* kapan saja untuak kembali ka menu.`;
  }
  return `Assalamualaikum 🙏
*Digital Sungai Jalau*
Ada yang bisa kami bantu?

1. Surat Menyurat
2. DTKS / DTSN
3. Posyandu
4. Pelayanan & Pengaduan

Ketik *menu* kapan saja untuk kembali ke menu.`;
}

function getMenuSurat() {
  return `📄 *MENU SURAT*
1. Surat SKTM
2. Surat Domisili
3. Surat Usaha
4. Surat Keterangan
0. Kembali ke Menu`;
}

function getMenuDTKS() {
  return `📊 *MENU DTKS / DTSN*
1. Cek Desil
2. Cek Daftar DTKS / DTSN
3. Penyanggahan Data / Judol
0. Kembali ke Menu`;
}

function getMenuPosyandu() {
  return `👶 *MENU POSYANDU*
1. Jadwal Posyandu
2. Cek Gizi Anak
0. Kembali ke Menu`;
}

function getMenuPelayanan() {
  return `🏛️ *MENU PELAYANAN DESA*
1. Jam Pelayanan Kantor
2. Lapor / Pengaduan
3. Tanya Pelayanan / Info Desa
0. Kembali ke Menu`;
}

// Biar kepanggil sama index.js lu
async function handle(text, ctx) {
  if (text.includes('surat')) return getMenuSurat();
  if (text.includes('dtks') || text.includes('desil')) return getMenuDTKS();
  if (text.includes('posyandu')) return getMenuPosyandu();
  if (text.includes('pelayanan')) return getMenuPelayanan();
  return getMenu();
}

module.exports = { handle, getMenu, getMenuSurat, getMenuDTKS, getMenuPosyandu, getMenuPelayanan };