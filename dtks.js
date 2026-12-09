// dtks.js - REVISI OPSI 3 (GAK PAKE CONTOH) + LANGSUNG DETEK KURANG
// Rumus: Opsi A tetep cek lagi YA/TIDAK, Ocu, Typo, Validasi Nama+KK

const draftDTKS = {};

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
  const kamusOcu = {
    'buek': 'buat',
    'nak': 'mau',
    'tolong buekkan': 'tolong buatkan',
    'cekkan': 'cek',
    'dimano': 'dimana',
    'apo': 'apa',
    'nak cek': 'mau cek',
    'nak daftar': 'mau daftar',
    'nak pindah': 'mau pindah',
  };
  for (let [ocu, indo] of Object.entries(kamusOcu)) k = k.replaceAll(ocu, indo);
  return k;
}

function pisahNamaDanKK(teks) {
  const angka = String(teks || '').replace(/[^0-9]/g, '');
  const nama = String(teks || '').replace(/[0-9]/g, '').replace(/[,.;:]/g, ' ').trim().replace(/\s+/g, ' ');
  return { nama, angka, angkaValid: /^\d{16}$/.test(angka) };
}

function deteksiJenisId(teks) {
  const k = String(teks || '').toLowerCase();
  if (k.includes('kk') || k.includes('keluarga')) return 'No. KK';
  if (k.includes('nik')) return 'NIK';
  return 'No. KK';
}

function detekMenuDTKS(teksAsli) {
  const k = normalisasiOcu(teksAsli);
  if (k.trim() === 'domisili' || k.trim() === 'domisil') return { type: 'AI', reason: 'KATA_KBBI_DOMISILI' };
  if (k.includes('surat domisili') || k.includes('surat domisil')) return { type: 'REDIRECT_SURAT', menu: 'SURAT_DOMISILI' };
  if (k.includes('pindah domisili') || k.includes('pindah domisil') || k.includes('mau pindah')) return { type: 'DTKS', menu: 'PINDAH_DOMISILI' };
  const words = k.split(' ').filter(Boolean);
  for (let w of words) {
    if (levenshtein(w, 'desil') <= 2) return { type: 'DTKS', menu: 'CEK_DESIL' };
    if (levenshtein(w, 'dtsn') <= 1 || w === 'dtks') return { type: 'DTKS', menu: 'MENU_DTKS' };
  }
  if (k.includes('cek desil') || k.includes('mau cek')) return { type: 'DTKS', menu: 'CEK_DESIL' };
  if (k.includes('daftar') || k.includes('keluarga baru')) return { type: 'DTKS', menu: 'DAFTAR_KELUARGA_BARU' };
  if (k.includes('tambah anggota') || k.includes('penambahan anggota')) return { type: 'DTKS', menu: 'TAMBAH_ANGGOTA' };
  if (k.includes('pkh') || k.includes('phk') || k.includes('bpnt') || k.includes('bnt') || k.includes('pbi')) return { type: 'DTKS', menu: 'PKH_BPNT_PBI' };
  if (k.includes('pembaruan') || k.includes('perbaruan') || k.includes('update data')) return { type: 'DTKS', menu: 'PEMBAHARUAN_DATA' };
  if (k === 'dtks' || k === 'dtsn') return { type: 'DTKS', menu: 'MENU_DTKS' };
  return { type: 'NOT_DTKS' };
}

async function kirimMenuDTKS(pengirim, kirim) {
  return kirim(pengirim, `📊 *MENU LAYANAN DTKS / DTSN*

1. Cek Desil
2. Pendaftaran Keluarga Baru DTSN
3. Penambahan Anggota Keluarga Baru DTSN
4. Pindah Domisili
5. Pengajuan PKH / BPNT / PBI-JK
6. Pembaruan Data Keluarga DTSN
0. Kembali ke Menu Utama

Silakan ketik nomor pilihan menu.`);
}

// === OPSI 3: GAK PAKE CONTOH, LANGSUNG TO THE POINT ===
async function tanyaDesil(pengirim, kirim) {
  return kirim(pengirim, '🔍 *CEK DESIL*\n\nSilakan ketik *Nama Kepala Keluarga + 16 digit No. KK* Anda.\n\nAtau ketik *0* untuk kembali.');
}
async function tanyaDaftarKeluargaBaru(pengirim, kirim) {
  return kirim(pengirim, '📝 *PENDAFTARAN KELUARGA BARU DTSN*\n\nSilakan ketik *Nama Kepala Keluarga + 16 digit No. KK* Anda.\n\nAtau ketik *0* untuk kembali.');
}
async function tanyaTambahAnggota(pengirim, kirim) {
  return kirim(pengirim, '➕ *PENAMBAHAN ANGGOTA KELUARGA BARU DTSN*\n\nSilakan ketik *Nama Kepala Keluarga + 16 digit No. KK / NIK* Anda.\n\nAtau ketik *0* untuk kembali.');
}
async function tanyaPindahDomisili(pengirim, kirim) {
  return kirim(pengirim, '🚚 *PINDAH DOMISILI*\n\nSilakan ketik *Nama Kepala Keluarga + 16 digit NIK / No. KK* Anda.\n\nAtau ketik *0* untuk kembali.');
}
async function tanyaPKH(pengirim, kirim) {
  return kirim(pengirim, '💳 *PENGAJUAN PKH / BPNT / PBI-JK*\n\nSilakan ketik *Nama Kepala Keluarga + 16 digit NIK / No. KK* Anda.\n\nAtau ketik *0* untuk kembali.');
}
async function tanyaPembaharuan(pengirim, kirim) {
  return kirim(pengirim, '🔄 *PEMBARUAN DATA KELUARGA DTSN*\n\nSilakan ketik *Nama Kepala Keluarga + 16 digit No. KK / NIK* Anda.\n\nAtau ketik *0* untuk kembali.');
}

// === LANGSUNG DETEK KURANG ===
async function prosesDTKS(pengirim, pesan, jenis, kirim) {
  const { nama, angka, angkaValid } = pisahNamaDanKK(pesan);

  // Kurang Nama -> Langsung detek, langsung tanya Nama
  if (!nama && angka) {
    return kirim(pengirim, 'Nama Kepala Keluarganya siapa? Silakan ketik *Nama + No. KK*.');
  }
  // Kurang No KK -> Langsung detek, langsung tanya No KK
  if (nama && !angka) {
    return kirim(pengirim, `Nama *${nama}* sudah dicatat. Sekarang No. KK-nya berapa? Silakan ketik *16 digit No. KK*.`);
  }
  // No KK kurang 16 digit -> Langsung detek
  if (!angkaValid) {
    return kirim(pengirim, 'Mohon maaf, No. KK / NIK harus terdiri dari *16 digit angka*. Silakan ketik ulang atau ketik *0* untuk kembali.');
  }

  const labelId = deteksiJenisId(pesan);
  draftDTKS[pengirim] = { jenis: jenis || 'CEK DESIL', labelId, nomor: angka, nama };

  return kirim(pengirim, `Data yang akan dikirim:

*${draftDTKS[pengirim].jenis}*
Nama Kepala Keluarga: ${nama}
${labelId}: ${angka}

Apakah data tersebut sudah benar?
Ketik *YA* untuk meneruskan ke operator DTKS, atau ketik *TIDAK* untuk memasukkan ulang.`);
}

async function konfirmasiDTKS(pengirim, pesan, kirim, NO_BOS, NO_KANTOR) {
  const k = String(pesan || '').trim().toLowerCase();
  const draft = draftDTKS[pengirim];
  if (['tidak', 'batal', '0'].includes(k)) {
    delete draftDTKS[pengirim];
    await kirim(pengirim, 'Pengiriman data dibatalkan.');
    return 'ulang';
  }
  if (['ya', 'iya', 'y', 'betul', 'benar', 'iyo', 'yo'].includes(k)) {
    if (!draft) {
      await kirim(pengirim, 'Data konfirmasi tidak ditemukan. Silakan pilih menu DTKS kembali.');
      return true;
    }
    const teksLaporan = `LAPORAN ${draft.jenis} dari (${pengirim})\nNama Kepala Keluarga: ${draft.nama || '-'}\n${draft.labelId}: ${draft.nomor}`;
    const tujuan = [NO_BOS, NO_KANTOR].filter(Boolean);
    for (const adminNo of tujuan) { await kirim(adminNo, teksLaporan); }
    delete draftDTKS[pengirim];
    await kirim(pengirim, '✅ Data telah diteruskan ke operator DTKS. Silakan tunggu informasi selanjutnya.');
    return true;
  }
  await kirim(pengirim, 'Silakan ketik *YA* jika data sudah benar, atau *TIDAK* untuk mengulang.');
  return false;
}

module.exports = {
  kirimMenuDTKS, tanyaDesil, tanyaDaftarKeluargaBaru, tanyaTambahAnggota,
  tanyaPindahDomisili, tanyaPKH, tanyaPembaharuan,
  prosesDTKS, konfirmasiDTKS, detekMenuDTKS, normalisasiOcu
};