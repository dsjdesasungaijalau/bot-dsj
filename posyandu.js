// posyandu.js - PINAL (PAKE BALAI JERING AJA)
// Melati = Balai Jering (Dusun I-IV), Kenanga = Ujung Padang, Melur = Santul

const fs = require('fs');
const path = require('path');
const draftPosyandu = {};

function levenshtein(a, b) {
  const m = a.length, n = b.length;
  const d = Array.from({length: m+1}, (_, i) => [i]);
  for (let j=0;j<=n;j++) d[0][j]=j;
  for (let i=1;i<=m;i++) for (let j=1;j<=n;j++) {
    d[i][j] = Math.min(d[i-1][j]+1, d[i][j-1]+1, d[i-1][j-1] + (a[i-1]===b[j-1]?0:1));
  }
  return d[m][n];
}

function normalisasiOcu(teks) {
  let k = String(teks || '').toLowerCase().trim();
  const kamus = { 'buek':'buat','nak':'mau','namo':'nama','lahia':'lahir','balai joyong':'balai jering','joyong':'jering' };
  for (let [o,i] of Object.entries(kamus)) k = k.replaceAll(o,i);
  return k;
}

// === RUMUS NAMA POSYANDU - PAKE BALAI JERING AJA ===
function detekPosyanduByDusun(teksAsli) {
  const k = normalisasiOcu(teksAsli);
  // 1. Dusun I-IV / Balai Jering (joyong cuma alias detek) -> MELATI
  if (k.includes('balai jering') || k.includes('balai joyong') || k.includes('joyong') || k.includes('jering')
    || k.includes('dusun 1') || k.includes('dusun i') || k.includes('dusun 2') || k.includes('dusun ii')
    || k.includes('dusun 3') || k.includes('dusun iii') || k.includes('dusun 4') || k.includes('dusun iv')
    || k.includes('melati')) {
    return { nama: 'Posyandu Dusun Balai Jering (Melati)', dusun: 'Dusun I, II, III, IV Balai Jering', kode: 'MELATI' };
  }
  // 2. Ujung Padang -> KENANGA
  if (k.includes('ujung padang') || k.includes('ujung') || k.includes('padang') || k.includes('kenanga')) {
    return { nama: 'Posyandu Dusun Ujung Padang (Kenanga)', dusun: 'Dusun Ujung Padang', kode: 'KENANGA' };
  }
  // 3. Santul -> MELUR
  if (k.includes('santul') || k.includes('melur')) {
    return { nama: 'Posyandu Dusun Santul (Melur)', dusun: 'Dusun Santul', kode: 'MELUR' };
  }
  return null;
}

function detekMenuPosyandu(teksAsli) {
  const k = normalisasiOcu(teksAsli).trim();
  const byDusun = detekPosyanduByDusun(teksAsli);
  if (byDusun) return { type: 'POSYANDU', menu: 'INFO_POSYANDU', info: byDusun };
  const words = k.split(' ').filter(Boolean);
  for (let w of words) {
    if (levenshtein(w, 'posyandu') <= 2) return { type: 'POSYANDU', menu: 'MENU_POSYANDU' };
  }
  if (k.includes('jadwal')) return { type: 'POSYANDU', menu: 'JADWAL' };
  if (k.includes('daftar balita') || k.includes('daftar')) return { type: 'POSYANDU', menu: 'DAFTAR_BALITA' };
  if (k.includes('gizi') || k.includes('imunisasi') || k.includes('tanya')) return { type: 'POSYANDU', menu: 'TANYA_GIZI' };
  if (k === 'posyandu' || k === 'posyadu') return { type: 'POSYANDU', menu: 'MENU_POSYANDU' };
  return { type: 'NOT_POSYANDU' };
}

function cekKurangDaftarBalita(teks) {
  const angka = String(teks || '').replace(/[^0-9]/g, '');
  const huruf = String(teks || '').replace(/[0-9]/g, '').replace(/[,.;:]/g, ' ').trim();
  const punyaTanggal = /\d{1,2}[-/]\d{1,2}[-/]\d{2,4}/.test(teks);
  const kurang = [];
  if (!huruf) kurang.push('Nama Ibu + Nama Balita');
  if (!angka || angka.length < 16) kurang.push('NIK');
  if (!punyaTanggal) kurang.push('Tanggal Lahir Balita');
  return { kurang };
}

async function kirimMenuPosyandu(pengirim, kirimPesan) {
  await kirimPesan(pengirim, `👶 *MENU POSYANDU DESA SUNGAI JALAU*

1. Jadwal Posyandu
2. Daftar Balita Baru
3. Tanya Gizi / Imunisasi
0. Kembali ke Menu Utama

Cubo ketik angkonyo se yo.`);
}

async function kirimInfoPosyandu(pengirim, kirimPesan, info) {
  return kirimPesan(pengirim, `👶 *${info.nama}*

📍 Untuk ${info.dusun}
Desa Sungai Jalau

Jadwal rutin tiap bulan di Posyandu masing-masing dusun.
Untuk jadwal pasti bulan ini, silakan hubungi kader atau Kantor Desa.

Ketik *0* untuk kembali ke menu utama.`);
}

async function handlePosyandu(pengirim, teks, state, kirimPesan, NO_BOS, NO_KANTOR, kirimMenuUtama) {
  const s = state[pengirim] || { menu: 'posyandu' };
  const bersih = (teks || '').trim();
  const kecil = bersih.toLowerCase();
  const normal = normalisasiOcu(bersih);

  if (['0', 'kembali', 'batal', 'cancel'].includes(kecil)) {
    state[pengirim] = { menu: 'utama' };
    if (typeof kirimMenuUtama === 'function') return await kirimMenuUtama(pengirim);
    return await kirimMenuPosyandu(pengirim, kirimPesan);
  }

  const infoDusun = detekPosyanduByDusun(bersih);
  if (infoDusun && s.menu === 'posyandu') {
    await kirimInfoPosyandu(pengirim, kirimPesan, infoDusun);
    state[pengirim] = { menu: 'utama' };
    return;
  }

  if (s.menu === 'posyandu_konfirmasi') {
    if (['ya','iya','y','betul','benar','iyo','yo'].includes(kecil)) {
      const draft = draftPosyandu[pengirim];
      if (!draft) { state[pengirim] = { menu: 'utama' }; return await kirimPesan(pengirim, 'Data tidak ditemukan. Silakan pilih menu Posyandu kembali.'); }
      const label = draft.jenis === 'DAFTAR_BALITA' ? 'LAPORAN DAFTAR BALITA BARU' : 'LAPORAN TANYA POSYANDU';
      const teksLaporan = `${label} dari ${pengirim}: ${draft.data}`;
      if (NO_BOS) await kirimPesan(NO_BOS, teksLaporan);
      if (NO_KANTOR) await kirimPesan(NO_KANTOR, teksLaporan);
      delete draftPosyandu[pengirim];
      await kirimPesan(pengirim, `Siap, data alah awak taruihkan ka Kantor / kader posyandu.\nData: ${draft.data}\n\nKader akan manghubungi baliak yo. Ketik *0* untuak maliek menu lai.`);
      state[pengirim] = { menu: 'utama' };
      return;
    }
    if (['tidak','batal','0'].includes(kecil)) {
      delete draftPosyandu[pengirim];
      await kirimPesan(pengirim, 'Pengiriman data dibatalkan.');
      state[pengirim] = { menu: 'posyandu' };
      return await kirimMenuPosyandu(pengirim, kirimPesan);
    }
    return await kirimPesan(pengirim, 'Silakan ketik *YA* jika data sudah benar, atau *TIDAK* untuk mengulang.');
  }

  if (s.menu === 'posyandu') {
    if (bersih === '1' || normal.includes('jadwal')) {
      await kirimPesan(pengirim, `👶 *JADWAL POSYANDU DESA SUNGAI JALAU*

Ada 3 Posyandu:
1. Posyandu Dusun Balai Jering (Melati) - Dusun I-IV Balai Jering
2. Posyandu Dusun Ujung Padang (Kenanga)
3. Posyandu Dusun Santul (Melur)

Posyandu yang mana? Ketik nama dusunnya, contoh: Balai Jering / Ujung Padang / Santul.

Ketik *0* untuk kembali.`);
      state[pengirim] = { menu: 'posyandu_jadwal_pilih' };
      return;
    }
    if (bersih === '2' || normal.includes('daftar balita')) {
      state[pengirim] = { menu: 'posyandu_daftar' };
      await kirimPesan(pengirim, `👶 *DAFTAR BALITA BARU*

Ketik Namo Ibu + NIK + Namo Balita + Tanggal Lahia Balita yo.

Ketik *0* kalau nak batal.`);
      return;
    }
    if (bersih === '3' || normal.includes('gizi') || normal.includes('imunisasi')) {
      state[pengirim] = { menu: 'posyandu_tanya' };
      await kirimPesan(pengirim, `👶 *TANYA GIZI / IMUNISASI*

Cubo ketik-an patanyaan nan nak ditanyokan yo.

Ketik *0* kalau nak batal.`);
      return;
    }
    await kirimMenuPosyandu(pengirim, kirimPesan);
    return;
  }

  if (s.menu === 'posyandu_jadwal_pilih') {
    const info = detekPosyanduByDusun(bersih);
    if (info) {
      await kirimInfoPosyandu(pengirim, kirimPesan, info);
      state[pengirim] = { menu: 'utama' };
      return;
    }
    return await kirimPesan(pengirim, 'Posyandu yang mana? Ketik: Balai Jering / Ujung Padang / Santul.');
  }

  if (s.menu === 'posyandu_daftar') {
    const cek = cekKurangDaftarBalita(bersih);
    if (cek.kurang.length > 0) {
      return await kirimPesan(pengirim, `Masih kurang: *${cek.kurang.join(', ')}*.\n\nSilakan ketik lengkap: Namo Ibu + NIK + Namo Balita + Tanggal Lahia Balita yo.`);
    }
    draftPosyandu[pengirim] = { jenis: 'DAFTAR_BALITA', data: bersih };
    state[pengirim] = { menu: 'posyandu_konfirmasi' };
    return await kirimPesan(pengirim, `Data yang akan dikirim:

*DAFTAR BALITA BARU*
Data: ${bersih}

Apakah data tersebut sudah benar?
Ketik *YA* untuk meneruskan ke Kantor / kader, atau ketik *TIDAK* untuk memasukkan ulang.`);
  }

  if (s.menu === 'posyandu_tanya') {
    if (!bersih) return await kirimPesan(pengirim, 'Cubo ketik-an patanyaannyo yo.');
    draftPosyandu[pengirim] = { jenis: 'TANYA_GIZI', data: bersih };
    state[pengirim] = { menu: 'posyandu_konfirmasi' };
    return await kirimPesan(pengirim, `Pertanyaan yang akan dikirim:

*TANYA GIZI / IMUNISASI*
Pertanyaan: ${bersih}

Apakah sudah benar?
Ketik *YA* untuk meneruskan ke kader, atau ketik *TIDAK* untuk mengulang.`);
  }

  await kirimMenuPosyandu(pengirim, kirimPesan);
  state[pengirim] = { menu: 'posyandu' };
}

module.exports = { kirimMenuPosyandu, handlePosyandu, detekMenuPosyandu, detekPosyanduByDusun };