const fs = require('fs');
const path = require('path');

let pendingDTKS = {};
let sudahKirimDTKS = {}; // KUNCI ANTI DOBLE

function bacaKamusOcu() {
  try {
    const kamusPath = path.join(__dirname, 'kamusocu.txt');
    if (!fs.existsSync(kamusPath)) return '';
    return fs.readFileSync(kamusPath, 'utf8').trim();
  } catch (e) {
    return '';
  }
}

async function kirimMenuDTKS(pengirim, kirimPesan) {
  bacaKamusOcu();
  await kirimPesan(pengirim, `📊 *MENU DTKS / DTSN*

1. Cek Desil
2. Daftar Keluarga Baru DTSN
3. Tambah Anggota Keluarga Baru DTSN
4. Pindah Domisili
5. Ajukan PKH / BPNT / PBI-JK
6. Pembaharuan Keluarga DTSN
0. Kembali ke Menu Utama

Cubo ketik angkonyo se yo.`);
}

async function tanyaDesil(pengirim, kirimPesan) {
  await kirimPesan(pengirim, `📊 *CEK DESIL*

Cubo ketik-an No KK + Namo Kapalo Kalurago yo.
Contoh:
1234567890123456 Budi Santoso

Data akan dicek di SIKS-NG. Ketik *0* kalau nak batal.`);
}

async function tanyaDaftarDTKS(pengirim, kirimPesan) {
  await kirimPesan(pengirim, `📊 *CEK DAFTAR DTKS*

Cubo ketik-an No KK + Namo Kapalo Kalurago yo.
Contoh:
1234567890123456 Budi Santoso

Akan dicek apo lah tadapta DTKS atau balun. Ketik *0* kalau nak batal.`);
}

async function tanyaDaftarKeluargaBaru(pengirim, kirimPesan) {
  await kirimPesan(pengirim, `📝 *DAFTAR KELUARGA BARU DTSN*

Cubo ketik-an:
No KK + Namo Kapalo Kalurago + Alamat Langkok
Contoh:
1234567890123456 Budi Santoso, Dusun 1 Sungai Jalau

Data akan awak taruihkan ka operator. Ketik *0* kalau nak batal.`);
}

async function tanyaTambahAnggota(pengirim, kirimPesan) {
  await kirimPesan(pengirim, `👨‍👩‍👧 *TAMBAH ANGGOTA KELUARGA BARU DTSN*

Cubo ketik-an:
No KK + Namo Anggota Baru + Hubungan (Anak/Istri/Suami)
Contoh:
1234567890123456 Ani Santoso, Anak

Data akan awak taruihkan ka operator. Ketik *0* kalau nak batal.`);
}

async function tanyaPindahDomisili(pengirim, kirimPesan) {
  await kirimPesan(pengirim, `🏠 *PINDAH DOMISILI*

Cubo ketik-an:
No KK + Namo Kapalo Kalurago + Alamat Baru
Contoh:
1234567890123456 Budi Santoso, Pindah ka Dusun 2 Sungai Jalau

Data akan awak taruihkan ka operator. Ketik *0* kalau nak batal.`);
}

async function tanyaPKH(pengirim, kirimPesan) {
  await kirimPesan(pengirim, `💰 *AJUKAN PKH / BPNT / PBI-JK*

Cubo ketik-an:
No KK + Namo Kapalo Kalurago + Janih Bantuan (PKH / BPNT / PBI-JK)
Contoh:
1234567890123456 Budi Santoso, PKH

Data akan awak taruihkan ka operator. Ketik *0* kalau nak batal.`);
}

async function tanyaPembaharuan(pengirim, kirimPesan) {
  await kirimPesan(pengirim, `🔄 *PEMBAHARUAN KELUARGA DTSN*

Cubo ketik-an:
No KK + Namo Kapalo Kalurago + Apo nan barubah
Contoh:
1234567890123456 Budi Santoso, Anak lah sakolah / Pindah karajo

Data akan awak taruihkan ka operator. Ketik *0* kalau nak batal.`);
}

async function prosesDTKS(pengirim, teks, jenis, kirimPesan, NO_BOS, NO_KANTOR) {
  const bersih = (teks || '').trim();
  pendingDTKS[pengirim] = { teks: bersih, jenis };
  await kirimPesan(pengirim, `Data nan dikirim:

*${jenis}*
No KK / Data: ${bersih}

Apo data ko lah batul?
Kalau lah batul, ketik *YA* untuak awak taruihkan ka operator DTKS Sungai Jalau.
Kalau salah, ketik *TIDAK* untuak mangetik baliak.`);
}

async function konfirmasiDTKS(pengirim, teks, kirimPesan, NO_BOS, NO_KANTOR) {
  let data = pendingDTKS[pengirim];
  if (!data) return false;
  let kecil = (teks || '').toLowerCase().trim();
  if (["ya", "y", "iya", "betul", "batul", "benar"].includes(kecil)) {
    // === ANTI DOBLE: HAPUS PENDING DULU, SEBELUM KIRIM ===
    delete pendingDTKS[pengirim];

    // === ANTI DOBLE 2: Kalo laporan yang sama udah dikirim 10 detik terakhir, buang ===
    let kunci = pengirim + "|" + data.jenis + "|" + data.teks;
    if (sudahKirimDTKS[kunci] && Date.now() - sudahKirimDTKS[kunci] < 10000) {
      console.log("Doble laporan DTKS, dibuang: " + kunci);
      return true;
    }
    sudahKirimDTKS[kunci] = Date.now();
    setTimeout(() => delete sudahKirimDTKS[kunci], 10000);

    if (NO_BOS) await kirimPesan(NO_BOS, `LAPORAN ${data.jenis} dari ${pengirim}: ${data.teks}`);
    if (NO_KANTOR && NO_KANTOR !== NO_BOS) await kirimPesan(NO_KANTOR, `LAPORAN ${data.jenis} dari ${pengirim}: ${data.teks}`);
    await kirimPesan(pengirim, `Tarimo kasih, data alah awak taruihkan ka operator DTKS Sungai Jalau.
*${data.jenis}*
Data: ${data.teks}

Operator akan mancek dan mangabari baliak yo. Ketik *0* untuak maliek menu lai.`);
    return true;
  }
  if (["tidak", "indak", "salah", "bukan", "batal", "0"].includes(kecil)) {
    delete pendingDTKS[pengirim];
    await kirimPesan(pengirim, `Baik, cubo ketik-an baliak datanyo yo.`);
    return "ulang";
  }
  return false;
}

module.exports = {
  kirimMenuDTKS, tanyaDesil, tanyaDaftarDTKS,
  tanyaDaftarKeluargaBaru, tanyaTambahAnggota, tanyaPindahDomisili, tanyaPKH, tanyaPembaharuan,
  prosesDTKS, konfirmasiDTKS
};
