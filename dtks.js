const draftDTKS = {};

function ambilAngka16Digit(teks) {
  const bersih = String(teks || '').replace(/[^0-9]/g, '');
  return /^\d{16}$/.test(bersih) ? bersih : null;
}

function deteksiJenisId(teks) {
  const k = String(teks || '').toLowerCase();
  if (k.includes('kk') || k.includes('keluarga')) return 'No. KK';
  if (k.includes('nik')) return 'NIK';
  return 'NIK / No. KK';
}

async function kirimMenuDTKS(pengirim, kirim) {
  return kirim(
    pengirim,
    `📊 *MENU LAYANAN DTKS / DTSN*

1. Cek Desil
2. Pendaftaran Keluarga Baru DTSN
3. Penambahan Anggota Keluarga Baru DTSN
4. Pindah Domisili
5. Pengajuan PKH / BPNT / PBI-JK
6. Pembaruan Data Keluarga DTSN
0. Kembali ke Menu Utama

Silakan ketik nomor pilihan menu.`
  );
}

async function tanyaDesil(pengirim, kirim) {
  return kirim(
    pengirim,
    '🔍 *CEK DESIL*\n\nSilakan ketik *16 digit NIK atau No. KK* Anda (hanya angka), atau ketik *0* untuk kembali.'
  );
}

async function tanyaDaftarKeluargaBaru(pengirim, kirim) {
  return kirim(
    pengirim,
    '📝 *PENDAFTARAN KELUARGA BARU DTSN*\n\nSilakan ketik *16 digit No. KK* Anda (hanya angka), atau ketik *0* untuk kembali.'
  );
}

async function tanyaTambahAnggota(pengirim, kirim) {
  return kirim(
    pengirim,
    '➕ *PENAMBAHAN ANGGOTA KELUARGA BARU DTSN*\n\nSilakan ketik *16 digit No. KK atau NIK* yang akan didaftarkan (hanya angka), atau ketik *0* untuk kembali.'
  );
}

async function tanyaPindahDomisili(pengirim, kirim) {
  return kirim(
    pengirim,
    '🚚 *PINDAH DOMISILI*\n\nSilakan ketik *16 digit NIK atau No. KK* Anda (hanya angka), atau ketik *0* untuk kembali.'
  );
}

async function tanyaPKH(pengirim, kirim) {
  return kirim(
    pengirim,
    '💳 *PENGAJUAN PKH / BPNT / PBI-JK*\n\nSilakan ketik *16 digit NIK atau No. KK* Anda (hanya angka), atau ketik *0* untuk kembali.'
  );
}

async function tanyaPembaharuan(pengirim, kirim) {
  return kirim(
    pengirim,
    '🔄 *PEMBARUAN DATA KELUARGA DTSN*\n\nSilakan ketik *16 digit No. KK atau NIK* Anda (hanya angka), atau ketik *0* untuk kembali.'
  );
}

async function prosesDTKS(pengirim, pesan, jenis, kirim) {
  const nomor16 = ambilAngka16Digit(pesan);
  if (!nomor16) {
    return kirim(
      pengirim,
      'Mohon maaf, nomor NIK atau No. KK harus terdiri dari *16 digit angka*. Silakan ketik ulang atau ketik *0* untuk kembali.'
    );
  }

  const labelId = deteksiJenisId(pesan);
  draftDTKS[pengirim] = {
    jenis: jenis || 'CEK DESIL',
    labelId,
    nomor: nomor16
  };

  return kirim(
    pengirim,
    `Data yang akan dikirim:

*${draftDTKS[pengirim].jenis}*
${labelId}: ${nomor16}

Apakah data tersebut sudah benar?
Ketik *YA* untuk meneruskan ke operator DTKS, atau ketik *TIDAK* untuk memasukkan ulang.`
  );
}

async function konfirmasiDTKS(pengirim, pesan, kirim, NO_BOS, NO_KANTOR) {
  const k = String(pesan || '').trim().toLowerCase();
  const draft = draftDTKS[pengirim];

  if (['tidak', 'batal', '0'].includes(k)) {
    delete draftDTKS[pengirim];
    await kirim(pengirim, 'Pengiriman data dibatalkan.');
    return 'ulang';
  }

  if (['ya', 'iya', 'y', 'betul', 'benar'].includes(k)) {
    if (!draft) {
      await kirim(pengirim, 'Data konfirmasi tidak ditemukan. Silakan pilih menu DTKS kembali.');
      return true;
    }

    const teksLaporan = `LAPORAN ${draft.jenis} dari (${pengirim})\n${draft.labelId}: ${draft.nomor}`;
    const tujuan = [NO_BOS, NO_KANTOR].filter(Boolean);

    for (const adminNo of tujuan) {
      await kirim(adminNo, teksLaporan);
    }

    delete draftDTKS[pengirim];
    await kirim(pengirim, '✅ Data telah diteruskan ke operator DTKS. Silakan tunggu informasi selanjutnya.');
    return true;
  }

  await kirim(pengirim, 'Silakan ketik *YA* jika data sudah benar, atau *TIDAK* untuk mengulang.');
  return false;
}

module.exports = {
  kirimMenuDTKS,
  tanyaDesil,
  tanyaDaftarKeluargaBaru,
  tanyaTambahAnggota,
  tanyaPindahDomisili,
  tanyaPKH,
  tanyaPembaharuan,
  prosesDTKS,
  konfirmasiDTKS
};

