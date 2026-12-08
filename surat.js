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

async function kirimMenuSurat(pengirim, kirimPesan) {
  bacaKamusOcu();
  await kirimPesan(pengirim, `📄 *MENU SURAT DESA SUNGAI JALAU*

1. Surat Keterangan Tidak Mampu (SKTM)
2. Surat Keterangan Domisili
3. Surat Keterangan Usaha
4. Surat Lainnya
0. Kembali ke Menu Utama

Cubo ketik angkonyo se yo.`);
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
      await kirimPesan(pengirim, `📄 *SURAT KETERANGAN TIDAK MAMPU (SKTM)*

Ketik Namo + NIK + Kaparluan yo.
Contoh:
Budi 1234567890123456 Untuak sakolah anak

Nanti awak taruihkan ka Kantor Desa. Ketik *0* kalau nak batal.`);
      return;
    }
    if (bersih === '2') {
      state[pengirim] = { menu: 'surat_domisili' };
      await kirimPesan(pengirim, `📄 *SURAT KETERANGAN DOMISILI*

Ketik Namo + NIK + Alamat Langkok yo.
Contoh:
Budi 1234567890123456 Dusun 1 Sungai Jalau

Nanti awak taruihkan ka Kantor Desa. Ketik *0* kalau nak batal.`);
      return;
    }
    if (bersih === '3') {
      state[pengirim] = { menu: 'surat_usaha' };
      await kirimPesan(pengirim, `📄 *SURAT KETERANGAN USAHA*

Ketik Namo + NIK + Janih Usaho yo.
Contoh:
Budi 1234567890123456 Warung Sembako

Nanti awak taruihkan ka Kantor Desa. Ketik *0* kalau nak batal.`);
      return;
    }
    if (bersih === '4') {
      state[pengirim] = { menu: 'surat_lainnya' };
      await kirimPesan(pengirim, `📄 *SURAT LAINNYA*

Ketik Namo + NIK + Janih Surek Nan Dibutuhkan yo.
Contoh:
Budi 1234567890123456 Surek Panganta Nikah

Nanti awak taruihkan ka Kantor Desa. Ketik *0* kalau nak batal.`);
      return;
    }
    await kirimMenuSurat(pengirim, kirimPesan);
    return;
  }

  // Lagi isi semua jenis surat - format sama, diteruskan ke kantor
  if (['surat_sktm', 'surat_domisili', 'surat_usaha', 'surat_lainnya'].includes(s.menu)) {
    let jenis = 'SURAT';
    if (s.menu === 'surat_sktm') jenis = 'SKTM';
    if (s.menu === 'surat_domisili') jenis = 'DOMISILI';
    if (s.menu === 'surat_usaha') jenis = 'USAHA';
    if (s.menu === 'surat_lainnya') jenis = 'LAINNYA';

    if (NO_BOS) await kirimPesan(NO_BOS, `LAPORAN ${jenis} dari ${pengirim}: ${bersih}`);
    if (NO_KANTOR) await kirimPesan(NO_KANTOR, `LAPORAN ${jenis} dari ${pengirim}: ${bersih}`);
    await kirimPesan(pengirim, `Siap, pangajuan ${jenis} alah awak taruihkan ka Kantor Desa.
Data: ${bersih}

Pihak kantor akan manghubungi untuak pangambilan sureknyo yo. Ketik *0* untuak maliek menu lai.`);
    state[pengirim] = { menu: 'utama' };
    return;
  }

  await kirimMenuSurat(pengirim, kirimPesan);
  state[pengirim] = { menu: 'surat' };
}

module.exports = { kirimMenuSurat, handleSurat };
