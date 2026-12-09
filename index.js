const {
  kirimMenu,
  kirimMenuSurat,
  kirimMenuDTKS,
  kirimMenuPosyandu,
  kirimMenuPelayanan
} = require('./menu');
const { jawabAI, bacaRingkasanPerangkat, bacaRingkasanSinonimKata } = require('./ai');

const statePengguna = {}; // { [pengirim]: { menuAktif: 'utama' | 'surat' | 'dtks' | 'posyandu' | 'pelayanan' | null } }
const modeBahasa = {};    // { [pengirim]: 'ocu' | 'id' }
const pesanDiproses = new Set();

const kataOcu = ['awak', 'ado', 'nan', 'untuak', 'ka', 'cubo', 'nak', 'lai', 'indak', 'bilo', 'dimano'];

function tandaiPesanDiproses(kunci) {
  if (pesanDiproses.has(kunci)) return true;
  pesanDiproses.add(kunci);
  setTimeout(() => pesanDiproses.delete(kunci), 60000);
  return false;
}

function resetStatePengguna(pengirim) {
  statePengguna[pengirim] = { menuAktif: null };
}

function tentukanModeOcu(pengirim, teksAsli) {
  if (modeBahasa[pengirim]) return modeBahasa[pengirim] === 'ocu';
  const s = String(teksAsli || '').toLowerCase();
  return kataOcu.some((k) => new RegExp(`\\b${k}\\b`, 'i').test(s));
}

function cariStatusPerangkat(teksBersih) {
  const q = String(teksBersih || '').trim().toLowerCase();
  if (!q) return null;

  // Normalisasi variasi angka Romawi / digit pada Dusun
  const qNorm = q
    .replace(/\bdusun\s+1\b/g, 'dusun i')
    .replace(/\bdusun\s+2\b/g, 'dusun ii')
    .replace(/\bdusun\s+3\b/g, 'dusun iii')
    .replace(/\bdusun\s+4\b/g, 'dusun iv')
    .replace(/\badar\s+ahmadi\b/g, 'asdar ahmadi');

  const ringkasan = bacaRingkasanPerangkat();
  if (!ringkasan) return null;

  const baris = ringkasan.split('\n');
  for (const b of baris) {
    if (b.toLowerCase().includes(q) || b.toLowerCase().includes(qNorm)) {
      return b;
    }
  }
  return null;
}

async function tanganiPesanMasuk(pengirim, teksMasuk, kirimPesan, namaWarga = null) {
  const teksBersih = String(teksMasuk || '').trim();
  if (!teksBersih) return;

  const kunciUnik = `${pengirim}:${teksBersih}`;
  if (tandaiPesanDiproses(kunciUnik)) return;

  const teksLower = teksBersih.toLowerCase();
  const gunakanOcu = tentukanModeOcu(pengirim, teksBersih);

  // 1. MENU UTAMA HANYA MUNCUL JIKA DIKIRIM KATA "menu"
  if (teksLower === 'menu') {
    resetStatePengguna(pengirim);
    statePengguna[pengirim].menuAktif = 'utama';
    await kirimMenu(pengirim, kirimPesan, { gunakanOcu });
    return;
  }

  const stateSaatIni = statePengguna[pengirim] || { menuAktif: null };

  // 2. Tangani pilihan angka jika sedang berada di sub-menu
  if (stateSaatIni.menuAktif && stateSaatIni.menuAktif !== 'utama') {
    if (teksLower === '0') {
      statePengguna[pengirim].menuAktif = 'utama';
      await kirimMenu(pengirim, kirimPesan, { gunakanOcu });
      return;
    }
  }

  // 3. Tangani pilihan angka 1-4 HANYA jika pengguna baru saja membuka menu utama
  if (stateSaatIni.menuAktif === 'utama') {
    if (teksLower === '1') {
      statePengguna[pengirim].menuAktif = 'surat';
      await kirimMenuSurat(pengirim, kirimPesan, { gunakanOcu });
      return;
    }
    if (teksLower === '2') {
      statePengguna[pengirim].menuAktif = 'dtks';
      await kirimMenuDTKS(pengirim, kirimPesan, { gunakanOcu });
      return;
    }
    if (teksLower === '3') {
      statePengguna[pengirim].menuAktif = 'posyandu';
      await kirimMenuPosyandu(pengirim, kirimPesan, { gunakanOcu });
      return;
    }
    if (teksLower === '4') {
      statePengguna[pengirim].menuAktif = 'pelayanan';
      await kirimMenuPelayanan(pengirim, kirimPesan, { gunakanOcu });
      return;
    }
  }

  // 4. Cek pencocokan status/profil perangkat desa atau dusun
  const infoPerangkat = cariStatusPerangkat(teksBersih);
  if (infoPerangkat) {
    await kirimPesan(pengirim, infoPerangkat);
    return;
  }

  // 5. Teruskan ke AI untuk pertanyaan/klarifikasi typo (tanpa memanggil kirimMenu)
  const balasanAI = await jawabAI(pengirim, teksBersih, namaWarga);
  await kirimPesan(pengirim, balasanAI);
}

module.exports = {
  tanganiPesanMasuk,
  resetStatePengguna,
  cariStatusPerangkat,
  bacaRingkasanSinonimKata
};
