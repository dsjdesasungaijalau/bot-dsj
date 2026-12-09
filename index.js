const {
  kirimMenu,
  kirimMenuSurat,
  kirimMenuDTKS,
  kirimMenuPosyandu,
  kirimMenuPelayanan
} = require('./menu');
const { jawabAI, bacaRingkasanPerangkat, bacaRingkasanSinonimKata } = require('./ai');
const { jawabLLM } = require('./llmfallback');

const statePengguna = {}; // { [pengirim]: { menuAktif: 'utama' | 'surat' | 'dtks' | 'posyandu' | 'pelayanan' | null, langkah?: string | null } }
const modeBahasa = {};    // { [pengirim]: 'ocu' | 'id' }
const pesanDiproses = new Set();

const kataOcu = ['awak', 'ado', 'nan', 'untuak', 'ka', 'cubo', 'nak', 'lai', 'indak', 'bilo', 'dimano'];

function escapeRegex(teks) {
  return String(teks).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function cocokkanKataUtuh(teksBaris, kueri) {
  const q = String(kueri || '').trim().toLowerCase();
  if (!q) return false;

  // Cocokkan sebagai kata atau frasa utuh, bukan potongan kata (misalnya "adri" tidak cocok ke "badri")
  const pola = new RegExp(`(^|[^a-z0-9])${escapeRegex(q)}([^a-z0-9]|$)`, 'i');
  return pola.test(String(teksBaris || '').toLowerCase());
}

function tandaiPesanDiproses(kunci) {
  if (pesanDiproses.has(kunci)) return true;
  pesanDiproses.add(kunci);
  setTimeout(() => pesanDiproses.delete(kunci), 60000);
  return false;
}

function resetStatePengguna(pengirim) {
  statePengguna[pengirim] = { menuAktif: null, langkah: null };
}

function tentukanModeOcu(pengirim, teksAsli) {
  if (modeBahasa[pengirim]) return modeBahasa[pengirim] === 'ocu';
  const s = String(teksAsli || '').toLowerCase();
  return kataOcu.some((k) => new RegExp(`\\b${k}\\b`, 'i').test(s));
}

function cariStatusPerangkat(teksBersih) {
  const q = String(teksBersih || '').trim().toLowerCase();
  if (!q) return null;

  // Normalisasi variasi angka Romawi / digit pada Dusun dan typo nama umum
  const qNorm = q
    .replace(/\bdusun\s+1\b/g, 'dusun i')
    .replace(/\bdusun\s+2\b/g, 'dusun ii')
    .replace(/\bdusun\s+3\b/g, 'dusun iii')
    .replace(/\bdusun\s+4\b/g, 'dusun iv')
    .replace(/\badar\s+ahmadi\b/g, 'asdar ahmadi');

  const ringkasan = bacaRingkasanPerangkat();
  if (!ringkasan) return null;

  const barisList = ringkasan
    .split('\n')
    .map((b) => b.trim())
    .filter(Boolean);

  for (const b of barisList) {
    if (cocokkanKataUtuh(b, q) || (qNorm !== q && cocokkanKataUtuh(b, qNorm))) {
      return b;
    }
  }
  return null;
}

const SUB_MENU_AKSI = {
  surat: {
    '1': {
      langkah: 'surat_sktm',
      pesan: (ocu) =>
        ocu
          ? '📄 *Surat SKTM* — Silakan tulih namo lengkap, NIK, alamat dusun, jo keperluan. (Ketik *0* untuak baliak ka menu).'
          : '📄 *Surat SKTM* — Silakan kirim nama lengkap, NIK, alamat dusun, dan keperluan. (Ketik *0* untuk kembali ke menu).'
    },
    '2': {
      langkah: 'surat_domisili',
      pesan: (ocu) =>
        ocu
          ? '📄 *Surat Domisili* — Silakan tulih namo lengkap, NIK, jo alamat dusun. (Ketik *0* untuak baliak ka menu).'
          : '📄 *Surat Domisili* — Silakan kirim nama lengkap, NIK, dan alamat dusun. (Ketik *0* untuk kembali ke menu).'
    },
    '3': {
      langkah: 'surat_usaha',
      pesan: (ocu) =>
        ocu
          ? '📄 *Surat Usaha* — Silakan tulih namo lengkap, NIK, alamat dusun, jo jenis usaho. (Ketik *0* untuak baliak ka menu).'
          : '📄 *Surat Usaha* — Silakan kirim nama lengkap, NIK, alamat dusun, dan jenis usaha. (Ketik *0* untuk kembali ke menu).'
    },
    '4': {
      langkah: 'surat_keterangan',
      pesan: (ocu) =>
        ocu
          ? '📄 *Surat Keterangan* — Silakan tulih namo lengkap, NIK, jo keperluan surat keterangan. (Ketik *0* untuak baliak ka menu).'
          : '📄 *Surat Keterangan* — Silakan kirim nama lengkap, NIK, dan keperluan surat keterangan. (Ketik *0* untuk kembali ke menu).'
    }
  },
  dtks: {
    '1': {
      langkah: 'dtks_cek_desil',
      pesan: (ocu) =>
        ocu
          ? '📊 *Cek Desil* — Silakan tulih NIK atau namo lengkap warga untuak pengecekan desil. (Ketik *0* untuak baliak ka menu).'
          : '📊 *Cek Desil* — Silakan kirim NIK atau nama lengkap warga untuk pengecekan desil. (Ketik *0* untuk kembali ke menu).'
    },
    '2': {
      langkah: 'dtks_cek_daftar',
      pesan: (ocu) =>
        ocu
          ? '📊 *Cek Daftar DTKS / DTSN* — Silakan tulih NIK atau namo lengkap warga untuak mangcek daftar DTKS / DTSN. (Ketik *0* untuak baliak ka menu).'
          : '📊 *Cek Daftar DTKS / DTSN* — Silakan kirim NIK atau nama lengkap warga untuk mengecek daftar DTKS / DTSN. (Ketik *0* untuk kembali ke menu).'
    },
    '3': {
      langkah: 'dtks_penyanggahan_judol',
      pesan: (ocu) =>
        ocu
          ? '📊 *Penyanggahan Data / Judol* — Silakan tulih NIK, namo lengkap, jo keterangan sanggahan data/judol. (Ketik *0* untuak baliak ka menu).'
          : '📊 *Penyanggahan Data / Judol* — Silakan kirim NIK, nama lengkap, dan keterangan sanggahan data/judol. (Ketik *0* untuk kembali ke menu).'
    }
  },
  posyandu: {
    '1': {
      langkah: 'posyandu_jadwal',
      pesan: (ocu) =>
        ocu
          ? '👶 *Jadwal Posyandu* — Silakan tulih namo dusun (Ujung Padang, Dusun I–IV, atau Santul) untuak maliek jadwal Posyandu. (Ketik *0* untuak baliak ka menu).'
          : '👶 *Jadwal Posyandu* — Silakan kirim nama dusun (Ujung Padang, Dusun I–IV, atau Santul) untuk melihat jadwal Posyandu. (Ketik *0* untuk kembali ke menu).'
    },
    '2': {
      langkah: 'posyandu_cek_gizi_anak',
      pesan: (ocu) =>
        ocu
          ? '👶 *Cek Gizi Anak* — Silakan tulih namo anak, usia, dusun, jo keluhan/informasi gizi nan nak ditanyokan. (Ketik *0* untuak baliak ka menu).'
          : '👶 *Cek Gizi Anak* — Silakan kirim nama anak, usia, dusun, dan informasi/pertanyaan cek gizi anak. (Ketik *0* untuk kembali ke menu).'
    }
  },
  pelayanan: {
    '1': {
      langkah: 'pelayanan_jam_kantor',
      pesan: (ocu) =>
        ocu
          ? '🏛️ *Jam Pelayanan Kantor* — Pelayanan kantor desa bukak pado hari karajo. Ketik *0* untuak baliak ka menu.'
          : '🏛️ *Jam Pelayanan Kantor* — Pelayanan kantor desa buka pada hari kerja. Ketik *0* untuk kembali ke menu.'
    },
    '2': {
      langkah: 'pelayanan_lapor_pengaduan',
      pesan: (ocu) =>
        ocu
          ? '🏛️ *Lapor / Pengaduan* — Silakan tulih uraian laporan atau pengaduan warga beserta lokasi dusunnyo. (Ketik *0* untuak baliak ka menu).'
          : '🏛️ *Lapor / Pengaduan* — Silakan tulis uraian laporan atau pengaduan warga beserta lokasi dusunnya. (Ketik *0* untuk kembali ke menu).'
    },
    '3': {
      langkah: 'pelayanan_tanya_info_desa',
      pesan: (ocu) =>
        ocu
          ? '🏛️ *Tanya Pelayanan / Info Desa* — Silakan tulih pertanyaan tantang pelayanan atau informasi Desa Sungai Jalau. (Ketik *0* untuak baliak ka menu).'
          : '🏛️ *Tanya Pelayanan / Info Desa* — Silakan tulis pertanyaan mengenai pelayanan atau informasi Desa Sungai Jalau. (Ketik *0* untuk kembali ke menu).'
    }
  }
};

async function tanganiPilihanSubMenu(pengirim, menuAktif, teksLower, kirimPesan, gunakanOcu) {
  if (teksLower === '0') {
    statePengguna[pengirim] = { menuAktif: 'utama', langkah: null };
    await kirimMenu(pengirim, kirimPesan, { gunakanOcu });
    return true;
  }

  const daftarAksi = SUB_MENU_AKSI[menuAktif];
  if (!daftarAksi) return false;

  const aksi = daftarAksi[teksLower];
  if (!aksi) return false;

  statePengguna[pengirim].langkah = aksi.langkah;
  const teksBalasan = typeof aksi.pesan === 'function' ? aksi.pesan(gunakanOcu) : aksi.pesan;
  await kirimPesan(pengirim, teksBalasan);
  return true;
}

async function prosesJawabanAI(pengirim, teksBersih, namaWarga) {
  try {
    const balasanAI = await jawabAI(pengirim, teksBersih, namaWarga);
    if (balasanAI && !balasanAI.includes('mengalami gangguan sementara')) {
      return balasanAI;
    }
    return await jawabLLM(pengirim, teksBersih);
  } catch (err) {
    console.log('Fallback ke jawabLLM karena error jawabAI:', err.message);
    return await jawabLLM(pengirim, teksBersih);
  }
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

  const stateSaatIni = statePengguna[pengirim] || { menuAktif: null, langkah: null };

  // 2. Tangani pilihan angka jika sedang berada di sub-menu
  if (stateSaatIni.menuAktif && stateSaatIni.menuAktif !== 'utama') {
    const ditangani = await tanganiPilihanSubMenu(
      pengirim,
      stateSaatIni.menuAktif,
      teksLower,
      kirimPesan,
      gunakanOcu
    );
    if (ditangani) return;
  }

  // 3. Tangani pilihan angka 1-4 HANYA jika pengguna baru saja membuka menu utama
  if (stateSaatIni.menuAktif === 'utama') {
    if (teksLower === '1') {
      statePengguna[pengirim] = { menuAktif: 'surat', langkah: null };
      await kirimMenuSurat(pengirim, kirimPesan, { gunakanOcu });
      return;
    }
    if (teksLower === '2') {
      statePengguna[pengirim] = { menuAktif: 'dtks', langkah: null };
      await kirimMenuDTKS(pengirim, kirimPesan, { gunakanOcu });
      return;
    }
    if (teksLower === '3') {
      statePengguna[pengirim] = { menuAktif: 'posyandu', langkah: null };
      await kirimMenuPosyandu(pengirim, kirimPesan, { gunakanOcu });
      return;
    }
    if (teksLower === '4') {
      statePengguna[pengirim] = { menuAktif: 'pelayanan', langkah: null };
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

  // 5. Teruskan ke AI (dengan cadangan jawabLLM bila jawabAI error/gangguan)
  const balasanFinal = await prosesJawabanAI(pengirim, teksBersih, namaWarga);
  await kirimPesan(pengirim, balasanFinal);
}

module.exports = {
  tanganiPesanMasuk,
  resetStatePengguna,
  cariStatusPerangkat,
  bacaRingkasanSinonimKata
};
