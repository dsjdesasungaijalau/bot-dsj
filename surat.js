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

function ekstrakNIK16(teks) {
  const cocok = String(teks || '').match(/\b\d{16}\b/);
  return cocok ? cocok[0] : null;
}

function terlihatSepertiPertanyaan(teks) {
  const s = String(teks || '').trim().toLowerCase();
  if (!s) return false;
  if (s.includes('?')) return true;
  return /\b(apa|apo|siapa|siapo|kapan|kpn|dimana|dimano|bagaimana|gimana|cakmano|syarat|berapa|bara|kenapa|ngapo)\b/i.test(s);
}

async function kirimMenuSurat(pengirim, kirimPesan) {
  bacaKamusOcu();
  await kirimPesan(
    pengirim,
    `📄 *MENU SURAT DESA SUNGAI JALAU*

1. Surat Keterangan Tidak Mampu (SKTM)
2. Surat Keterangan Domisili
3. Surat Keterangan Usaha
4. Surat Lainnya
0. Kembali ke Menu Utama

Silakan ketik nomor pilihan menu.`
  );
}

async function handleSurat(pengirim, teks, state, kirimPesan, NO_BOS, NO_KANTOR, kirimMenuUtama) {
  const s = state[pengirim] || { menu: 'surat' };
  const bersih = (teks || '').trim();
  const kecil = bersih.toLowerCase();

  // Tombol kembali / batal di menu surat atau saat mengisi data surat
  if (['0', 'kembali', 'batal', 'cancel'].includes(kecil)) {
    state[pengirim] = { menu: 'utama' };
    if (typeof kirimMenuUtama === 'function') {
      return await kirimMenuUtama(pengirim);
    }
    return await kirimMenuSurat(pengirim, kirimPesan);
  }

  // Lagi di menu utama Surat
  if (s.menu === 'surat') {
    if (bersih === '1') {
      state[pengirim] = { menu: 'surat_sktm' };
      await kirimPesan(
        pengirim,
        `📄 *SURAT KETERANGAN TIDAK MAMPU (SKTM)*

Ketik Nama + NIK (16 digit) + Keperluan.
Contoh:
Budi 1234567890123456 Untuk sekolah anak

Data akan diteruskan ke Kantor Desa. Ketik *0* untuk batal.`
      );
      return;
    }
    if (bersih === '2') {
      state[pengirim] = { menu: 'surat_domisili' };
      await kirimPesan(
        pengirim,
        `📄 *SURAT KETERANGAN DOMISILI*

Ketik Nama + NIK (16 digit) + Alamat Lengkap.
Contoh:
Budi 1234567890123456 Dusun 1 Sungai Jalau

Data akan diteruskan ke Kantor Desa. Ketik *0* untuk batal.`
      );
      return;
    }
    if (bersih === '3') {
      state[pengirim] = { menu: 'surat_usaha' };
      await kirimPesan(
        pengirim,
        `📄 *SURAT KETERANGAN USAHA*

Ketik Nama + NIK (16 digit) + Jenis Usaha.
Contoh:
Budi 1234567890123456 Warung Sembako

Data akan diteruskan ke Kantor Desa. Ketik *0* untuk batal.`
      );
      return;
    }
    if (bersih === '4') {
      state[pengirim] = { menu: 'surat_lainnya' };
      await kirimPesan(
        pengirim,
        `📄 *SURAT LAINNYA*

Ketik Nama + NIK (16 digit) + Jenis Surat yang Dibutuhkan.
Contoh:
Budi 1234567890123456 Surat Pengantar Nikah

Data akan diteruskan ke Kantor Desa. Ketik *0* untuk batal.`
      );
      return;
    }
    await kirimMenuSurat(pengirim, kirimPesan);
    return;
  }

  // Lagi isi semua jenis surat - wajib mengandung NIK 16 digit agar kalimat tanya/acak tidak terkirim
  if (['surat_sktm', 'surat_domisili', 'surat_usaha', 'surat_lainnya'].includes(s.menu)) {
    const nik16 = ekstrakNIK16(bersih);
    if (!nik16) {
      const catatanTanya = terlihatSepertiPertanyaan(bersih)
        ? 'Untuk pertanyaan umum, silakan ketik *0* lalu ajukan pertanyaan di menu utama. '
        : '';
      await kirimPesan(
        pengirim,
        `${catatanTanya}Mohon sertakan *16 digit NIK* yang valid sesuai format (contoh: Budi 1234567890123456 Keperluan), atau ketik *0* untuk kembali.`
      );
      return;
    }

    let jenis = 'SURAT';
    if (s.menu === 'surat_sktm') jenis = 'SKTM';
    if (s.menu === 'surat_domisili') jenis = 'DOMISILI';
    if (s.menu === 'surat_usaha') jenis = 'USAHA';
    if (s.menu === 'surat_lainnya') jenis = 'LAINNYA';

    if (NO_BOS) await kirimPesan(NO_BOS, `LAPORAN ${jenis} dari ${pengirim}: ${bersih}`);
    if (NO_KANTOR) await kirimPesan(NO_KANTOR, `LAPORAN ${jenis} dari ${pengirim}: ${bersih}`);
    await kirimPesan(
      pengirim,
      `Pengajuan ${jenis} telah diteruskan ke Kantor Desa.
Data: ${bersih}

Pihak kantor akan menghubungi untuk proses selanjutnya. Ketik *surat* untuk melihat menu utama.`
    );
    state[pengirim] = { menu: 'utama' };
    return;
  }

  await kirimMenuSurat(pengirim, kirimPesan);
  state[pengirim] = { menu: 'surat' };
}

module.exports = { kirimMenuSurat, handleSurat };
