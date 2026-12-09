const {
  kirimMenu,
  kirimMenuSurat,
  kirimMenuDTKS,
  kirimMenuPosyandu,
  kirimMenuPelayanan
} = require('./menu');
const { jawabAI, bacaRingkasanPerangkat, bacaRingkasanSinonimKata } = require('./ai');
const { jawabLLM } = require('./llmfallback');

const statePengguna = {}; // { [pengirim]: { menuAktif, langkah, terakhirAktif } }
const modeBahasa = {};    // { [pengirim]: 'ocu' | 'id' }
const pesanDiproses = new Set();

const kataOcu = ['awak', 'ado', 'nan', 'untuak', 'ka', 'cubo', 'nak', 'lai', 'indak', 'bilo', 'dimano'];
const TIMEOUT_MENU_MS = 2 * 60 * 1000; // 2 menit

function escapeRegex(teks) {
  return String(teks).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function cocokkanKataUtuh(teksBaris, kueri) {
  const q = String(kueri || '').trim().toLowerCase();
  if (!q) return false;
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
  statePengguna[pengirim] = { menuAktif: null, langkah: null, terakhirAktif: Date.now() };
}

function ambilState(pengirim) {
  if (!statePengguna[pengirim]) resetStatePengguna(pengirim);
  return statePengguna[pengirim];
}

// FIX 2: Mode Ocu dikunci sekali kedeteksi
function tentukanModeOcu(pengirim, teksAsli) {
  if (modeBahasa[pengirim]) return modeBahasa[pengirim] === 'ocu';
  const s = String(teksAsli || '').toLowerCase();
  const ketemuOcu = kataOcu.some((k) => new RegExp(`\\b${k}\\b`, 'i').test(s));
  if (ketemuOcu) modeBahasa[pengirim] = 'ocu';
  else if (!modeBahasa[pengirim]) modeBahasa[pengirim] = 'id';
  return modeBahasa[pengirim] === 'ocu';
}

function cariStatusPerangkat(teksBersih) {
  const q = String(teksBersih || '').trim().toLowerCase();
  if (!q) return null;
  const qNorm = q
    .replace(/\bdusun\s+1\b/g, 'dusun i')
    .replace(/\bdusun\s+2\b/g, 'dusun ii')
    .replace(/\bdusun\s+3\b/g, 'dusun iii')
    .replace(/\bdusun\s+4\b/g, 'dusun iv')
    .replace(/\badar\s+ahmadi\b/g, 'asdar ahmadi');
  const ringkasan = bacaRingkasanPerangkat();
  if (!ringkasan) return null;
  const barisList = ringkasan.split('\n').map((b) => b.trim()).filter(Boolean);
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
      konteks: 'SURAT SKTM',
      pesan: (ocu) =>
        ocu
          ? '📄 *Surat SKTM* — Silakan tulih namo lengkap, NIK, alamat dusun, jo keperluan. (Ketik *0* untuak baliak ka menu).'
          : '📄 *Surat SKTM* — Silakan kirim nama lengkap, NIK, alamat dusun, dan keperluan. (Ketik *0* untuk kembali ke menu).'
    },
    '2': {
      langkah: 'surat_domisili',
      konteks: 'SURAT DOMISILI',
      pesan: (ocu) =>
        ocu
          ? '📄 *Surat Domisili* — Silakan tulih namo lengkap, NIK, jo alamat dusun. (Ketik *0* untuak baliak ka menu).'
          : '📄 *Surat Domisili* — Silakan kirim nama lengkap, NIK, dan alamat dusun. (Ketik *0* untuk kembali ke menu).'
    },
    '3': {
      langkah: 'surat_usaha',
      konteks: 'SURAT USAHA',
      pesan: (ocu) =>
        ocu
          ? '📄 *Surat Usaha* — Silakan tulih namo lengkap, NIK, alamat dusun, jo jenis usaho. (Ketik *0* untuak baliak ka menu).'
          : '📄 *Surat Usaha* — Silakan kirim nama lengkap, NIK, alamat dusun, dan jenis usaha. (Ketik *0* untuk kembali ke menu).'
    },
    '4': {
      langkah: 'surat_keterangan',
      konteks: 'SURAT KETERANGAN',
      pesan: (ocu) =>
        ocu
          ? '📄 *Surat Keterangan* — Silakan tulih namo lengkap, NIK, jo keperluan surat keterangan. (Ketik *0* untuak baliak ka menu).'
          : '📄 *Surat Keterangan* — Silakan kirim nama lengkap, NIK, dan keperluan surat keterangan. (Ketik *0* untuk kembali ke menu).'
    }
  },
  dtks: {
    '1': {
      langkah: 'dtks_cek_desil',
      konteks: 'CEK DESIL DTKS',
      pesan: (ocu) =>
        ocu
          ? '📊 *Cek Desil* — Silakan tulih NIK atau namo lengkap warga untuak pengecekan desil. (Ketik *0* untuak baliak ka menu).'
          : '📊 *Cek Desil* — Silakan kirim NIK atau nama lengkap warga untuk pengecekan desil. (Ketik *0* untuk kembali ke menu).'
    },
    '2': {
      langkah: 'dtks_cek_daftar',
      konteks: 'CEK DAFTAR DTKS / DTSN',
      pesan: (ocu) =>
        ocu
          ? '📊 *Cek Daftar DTKS / DTSN* — Silakan tulih NIK atau namo lengkap warga untuak mangcek daftar DTKS / DTSN. (Ketik *0* untuak baliak ka menu).'
          : '📊 *Cek Daftar DTKS / DTSN* — Silakan kirim NIK atau nama lengkap warga untuk mengecek daftar DTKS / DTSN. (Ketik *0* untuk kembali ke menu).'
    },
    '3': {
      langkah: 'dtks_penyanggahan_judol',
      konteks: 'PENYANGGAHAN DATA / JUDOL',
      pesan: (ocu) =>
        ocu
          ? '📊 *Penyanggahan Data / Judol* — Silakan tulih NIK, namo lengkap, jo keterangan sanggahan data/judol. (Ketik *0* untuak baliak ka menu).'
          : '📊 *Penyanggahan Data / Judol* — Silakan kirim NIK, nama lengkap, dan keterangan sanggahan data/judol. (Ketik *0* untuk kembali ke menu).'
    }
  },
  posyandu: {
    '1': {
      langkah: 'posyandu_jadwal',
      konteks: 'JADWAL POSYANDU',
      pesan: (ocu) =>
        ocu
          ? '👶 *Jadwal Posyandu* — Silakan tulih namo dusun (Ujung Padang, Dusun I–IV, atau Santul) untuak maliek jadwal Posyandu. (Ketik *0* untuak baliak ka menu).'
          : '👶 *Jadwal Posyandu* — Silakan kirim nama dusun (Ujung Padang, Dusun I–IV, atau Santul) untuk melihat jadwal Posyandu. (Ketik *0* untuk kembali ke menu).'
    },
    '2': {
      langkah: 'posyandu_cek_gizi_anak',
      konteks: 'CEK GIZI ANAK',
      pesan: (ocu) =>
        ocu
          ? '👶 *Cek Gizi Anak* — Silakan tulih namo anak, usia, dusun, jo keluhan/informasi gizi nan nak ditanyokan. (Ketik *0* untuak baliak ka menu).'
          : '👶 *Cek Gizi Anak* — Silakan kirim nama anak, usia, dusun, dan informasi/pertanyaan cek gizi anak. (Ketik *0* untuk kembali ke menu).'
    }
  },
  pelayanan: {
    '1': {
      langkah: 'pelayanan_jam_kantor',
      konteks: 'JAM PELAYANAN KANTOR',
      pesan: (ocu) =>
        ocu
          ? '🏛️ *Jam Pelayanan Kantor* — Pelayanan kantor desa bukak pado hari karajo. Ketik *0* untuak baliak ka menu.'
          : '🏛️ *Jam Pelayanan Kantor* — Pelayanan kantor desa buka pada hari kerja. Ketik *0* untuk kembali ke menu.'
    },
    '2': {
      langkah: 'pelayanan_lapor_pengaduan',
      konteks: 'LAPOR / PENGADUAN',
      pesan: (ocu) =>
        ocu
          ? '🏛️ *Lapor / Pengaduan* — Silakan tulih uraian laporan atau pengaduan warga beserta lokasi dusunnyo. (Ketik *0* untuak baliak ka menu).'
          : '🏛️ *Lapor / Pengaduan* — Silakan tulis uraian laporan atau pengaduan warga beserta lokasi dusunnya. (Ketik *0* untuk kembali ke menu).'
    },
    '3': {
      langkah: 'pelayanan_tanya_info_desa',
      konteks: 'TANYA PELAYANAN / INFO DESA',
      pesan: (ocu) =>
        ocu
          ? '🏛️ *Tanya Pelayanan / Info Desa* — Silakan tulih pertanyaan tantang pelayanan atau informasi Desa Sungai Jalau. (Ketik *0* untuak baliak ka menu).'
          : '🏛️ *Tanya Pelayanan / Info Desa* — Silakan tulis pertanyaan mengenai pelayanan atau informasi Desa Sungai Jalau. (Ketik *0* untuk kembali ke menu).'
    }
  }
};

// Cari konteks dari langkah yang aktif
function cariKonteksLangkah(langkah) {
  for (const menu of Object.values(SUB_MENU_AKSI)) {
    for (const aksi of Object.values(menu)) {
      if (aksi.langkah === langkah) return aksi.konteks || langkah;
    }
  }
  return langkah;
}

async function tanganiPilihanSubMenu(pengirim, menuAktif, teksLower, kirimPesan, gunakanOcu) {
  if (teksLower === '0') {
    statePengguna[pengirim] = { menuAktif: 'utama', langkah: null, terakhirAktif: Date.now() };
    await kirimMenu(pengirim, kirimPesan, { gunakanOcu });
    return true;
  }
  const daftarAksi = SUB_MENU_AKSI[menuAktif];
  if (!daftarAksi) return false;
  const aksi = daftarAksi[teksLower];
  if (!aksi) return false;
  const st = ambilState(pengirim);
  st.langkah = aksi.langkah;
  st.terakhirAktif = Date.now();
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

// FIX 1: Proses jawaban sesuai langkah yang dipilih warga
async function tanganiJawabanLangkah(pengirim, teksBersih, namaWarga, kirimPesan, gunakanOcu) {
  const st = ambilState(pengirim);

  // Warga batal, balik ke menu utama
  if (teksBersih.trim().toLowerCase() === '0') {
    st.langkah = null;
    st.menuAktif = 'utama';
    st.terakhirAktif = Date.now();
    await kirimMenu(pengirim, kirimPesan, { gunakanOcu });
    return true;
  }

  const konteks = cariKonteksLangkah(st.langkah);
  const teksUntukAI = `[Konteks: ${konteks}] ${teksBersih}`;

  // Reset dulu biar gak nyangkut, baru proses
  const langkahSelesai = st.langkah;
  st.langkah = null;
  st.menuAktif = null;
  st.terakhirAktif = Date.now();

  const balasan = await prosesJawabanAI(pengirim, teksUntukAI, namaWarga);
  const penutup = gunakanOcu
    ? '\n\nKetik *menu* untuak baliak ka menu.'
    : '\n\nKetik *menu* untuk kembali ke menu.';
  await kirimPesan(pengirim, balasan + penutup);
  console.log(`Langkah selesai: ${langkahSelesai} dari ${pengirim}`);
  return true;
}

async function tanganiPesanMasuk(pengirim, teksMasuk, kirimPesan, namaWarga = null) {
  const teksBersih = String(teksMasuk || '').trim();
  if (!teksBersih) return;

  const kunciUnik = `${pengirim}:${teksBersih}`;
  if (tandaiPesanDiproses(kunciUnik)) return;

  const teksLower = teksBersih.toLowerCase();
  const gunakanOcu = tentukanModeOcu(pengirim, teksBersih);
  const st = ambilState(pengirim);

  // 1. MENU UTAMA HANYA MUNCUL JIKA DIKIRIM KATA "menu"
  if (teksLower === 'menu') {
    resetStatePengguna(pengirim);
    statePengguna[pengirim].menuAktif = 'utama';
    statePengguna[pengirim].terakhirAktif = Date.now();
    await kirimMenu(pengirim, kirimPesan, { gunakanOcu });
    return;
  }

  // FIX 3: Timeout menu utama 2 menit, biar gak nyangkut
  if (st.menuAktif === 'utama' && Date.now() - (st.terakhirAktif || 0) > TIMEOUT_MENU_MS) {
    st.menuAktif = null;
    st.langkah = null;
  }

  // FIX 4: Ketik 0 dari menu utama = keluar dari menu, bebas nanya
  if (st.menuAktif === 'utama' && teksLower === '0') {
    st.menuAktif = null;
    st.langkah = null;
    await kirimPesan(
      pengirim,
      gunakanOcu
        ? 'Siap, silakan tanyo bebas se. Ketik *menu* kalau nak baliak ka menu.'
        : 'Siap, silakan tanya bebas saja. Ketik *menu* kalau mau kembali ke menu.'
    );
    return;
  }

  // 2. Kalau lagi nunggu jawaban langkah (misal udah pilih SKTM), proses itu dulu
  if (st.langkah) {
    await tanganiJawabanLangkah(pengirim, teksBersih, namaWarga, kirimPesan, gunakanOcu);
    return;
  }

  // 