const express = require('express');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const app = express();
app.use(express.json());

const VERIFY_TOKEN = process.env.VERIFY_TOKEN;
const WHATSAPP_TOKEN = process.env.WHATSAPP_TOKEN;
const PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_ID;
const NO_BOS = process.env.NO_BOS;
const NO_KANTOR = process.env.NO_KANTOR;

const PENGETAHUAN_PATH = path.join(__dirname, 'pengetahuan.txt');
const KAMUS_OCU_PATH = path.join(__dirname, 'kamusocu.txt');
const NAMA_NOMOR_PATH = path.join(__dirname, 'nama_nomor.json');

const DAUN = {};
for (let file of fs.readdirSync(__dirname).filter(f => f.endsWith('.js') && f !== 'index.js')) {
  try {
    DAUN[file.replace('.js', '')] = require('./' + file);
    console.log("Berhasil narik: " + file);
  } catch (e) {
    console.log("GAGAL NARIK " + file + " : " + e.message);
  }
}

let lastChatWarga = {};
let pendingMap = {};
let ingatan = {};
let statePelayanan = {};
let statePosyandu = {};
let stateSurat = {};
let dtksJenis = {};
let stateTambahPengetahuan = {};
let stateSimpanNama = {};

let laporanMap = {};
let lastDesilWarga = null;

function normalisasiNomorWA(no) {
  let bersih = (no || '').replace(/[^0-9]/g, '');
  if (bersih.startsWith('0')) bersih = '62' + bersih.slice(1);
  return bersih;
}

function bacaNamaNomor() {
  try {
    if (!fs.existsSync(NAMA_NOMOR_PATH)) return {};
    const isi = fs.readFileSync(NAMA_NOMOR_PATH, 'utf8').trim();
    if (!isi) return {};
    return JSON.parse(isi);
  } catch (e) {
    console.log("Gagal baca nama_nomor.json:", e.message);
    return {};
  }
}

function simpanNamaNomor(data) {
  fs.writeFileSync(NAMA_NOMOR_PATH, JSON.stringify(data, null, 2), 'utf8');
}

function ambilNamaWarga(no) {
  const bersih = normalisasiNomorWA(no);
  const data = bacaNamaNomor();
  return data[bersih] || null;
}

function ambilKataDariKamusOcu() {
  try {
    if (!fs.existsSync(KAMUS_OCU_PATH)) return [];
    const isi = fs.readFileSync(KAMUS_OCU_PATH, 'utf8');
    const kataSet = new Set();

    for (let baris of isi.split(/\r?\n/)) {
      const bersih = baris.trim();
      if (!bersih || bersih.startsWith('#') || bersih.startsWith('[')) continue;
      const bagianKiri = bersih.split('=')[0] || '';
      for (let alias of bagianKiri.split('/')) {
        for (let kata of alias.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/)) {
          if (kata.length >= 2) kataSet.add(kata);
        }
      }
    }
    return Array.from(kataSet);
  } catch (e) {
    return [];
  }
}

function jarakKata(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;

  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const biaya = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + biaya
      );
    }
  }
  return dp[a.length][b.length];
}

function miripKata(teks, targetList, maxBeda = 2) {
  const kataKata = teks
    .toLowerCase()
    .replace(/(.)\1+/g, '$1')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  return kataKata.some((kata) =>
    targetList.some((target) => {
      if (kata === target) return true;
      const batas = target.length <= 4 ? 1 : maxBeda;
      return jarakKata(kata, target) <= batas;
    })
  );
}

function bisaKirimGratis(no) {
  if (!lastChatWarga[no]) return false;
  return (Date.now() - lastChatWarga[no]) < 24 * 60 * 60 * 1000;
}

async function kirim(no, teks) {
  try {
    const res = await axios.post(
      `https://graph.facebook.com/v21.0/${PHONE_NUMBER_ID}/messages`,
      {
        messaging_product: "whatsapp",
        to: no,
        type: "text",
        text: { body: teks }
      },
      { headers: { Authorization: `Bearer ${WHATSAPP_TOKEN}` } }
    );
    console.log("Berhasil kirim ke " + no);
    const msgId = res.data?.messages?.[0]?.id;
    if (
      msgId &&
      teks.includes('LAPORAN') &&
      (teks.includes('DESIL') ||
        teks.includes('DTKS') ||
        teks.includes('DTSN') ||
        teks.includes('PKH') ||
        teks.includes('BPNT') ||
        teks.includes('PBI') ||
        teks.includes('DOMISILI') ||
        teks.includes('KELUARGA') ||
        teks.includes('PEMBAHARUAN'))
    ) {
      const m = teks.match(/dari\s+(?:\S+\s+)?\((\d{10,15})\)/) || teks.match(/dari\s+(\d+)/) || teks.match(/(\d{10,15})/);
      if (m) {
        laporanMap[msgId] = { no: m[1], jenis: teks.includes('DAFTAR') ? 'DAFTAR' : 'DESIL' };
        lastDesilWarga = m[1];
      }
    }
    return msgId;
  } catch (e) {
    console.log("Gagal kirim:", e.response?.data || e.message);
  }
}

async function kirimGambar(no, mediaId, caption) {
  try {
    await axios.post(
      `https://graph.facebook.com/v21.0/${PHONE_NUMBER_ID}/messages`,
      {
        messaging_product: "whatsapp",
        to: no,
        type: "image",
        image: { id: mediaId, caption: caption || "" }
      },
      { headers: { Authorization: `Bearer ${WHATSAPP_TOKEN}` } }
    );
    console.log("Berhasil kirim gambar ke " + no);
  } catch (e) {
    console.log("Gagal kirim gambar:", e.response?.data || e.message);
  }
}

async function kirimMenuUtama(pengirim) {
  ingatan[pengirim] = "menu";
  if (DAUN.menu && DAUN.menu.kirimMenu) {
    return await DAUN.menu.kirimMenu(pengirim, kirim);
  }
  return kirim(
    pengirim,
    `📋 *MENU UTAMA*
1. Surat Menyurat
2. DTKS / DTSN
3. Posyandu
4. Pelayanan & Pengaduan

Ketik angka nya aja`
  );
}

async function kirimMenuDTKSKeWarga(noWarga) {
  await kirim(noWarga, `📊 MENU DTKS / DTSN

1. Cek Desil
2. Daftar Keluarga Baru DTSN
3. Tambah Anggota Keluarga Baru DTSN
4. Pindah Domisili
5. Ajukan PKH / BPNT / PBI-JK
6. Pembaharuan Keluarga DTSN
0. Kembali

Ketik angka nya aja`);
  ingatan[noWarga] = "dtks_menu";
}

function ambilIsi(isi) {
  if (!isi) return null;
  if (typeof isi === 'string') return isi;
  if (typeof isi === 'function') return null;
  if (isi.jawab) return isi.jawab;
  if (isi.menu) return isi.menu;
  if (isi.teks) return isi.teks;
  if (isi.text) return isi.text;
  if (Array.isArray(isi)) {
    for (let x of isi) {
      let h = ambilIsi(x);
      if (h) return h;
    }
    return null;
  }
  if (typeof isi === 'object') {
    for (let k of Object.keys(isi)) {
      if (typeof isi[k] === 'string') return isi[k];
      if (typeof isi[k] === 'object') {
        let d = ambilIsi(isi[k]);
        if (d) return d;
      }
    }
  }
  return null;
}

app.get('/webhook', (req, res) => {
  if (req.query['hub.mode'] === 'subscribe' && req.query['hub.verify_token'] === VERIFY_TOKEN) {
    res.status(200).send(req.query['hub.challenge']);
  } else {
    res.sendStatus(403);
  }
});

app.post('/webhook', async (req, res) => {
  res.sendStatus(200);
  try {
    const msg = req.body.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
    if (!msg) return;
    const pengirim = msg.from;
    const namaWarga = ambilNamaWarga(pengirim);
    const labelPengirim = namaWarga ? `${namaWarga} (${pengirim})` : pengirim;

    console.log("PESAN MASUK dari " + labelPengirim + " : " + (msg.text?.body || msg.type || "bukan teks"));
    lastChatWarga[pengirim] = Date.now();
    const isAdmin = (pengirim === NO_BOS || pengirim === NO_KANTOR);

    // === 1. ADMIN KIRIM FOTO SAMBIL REPLY/GESER LAPORAN ===
    if (msg.type === "image" && isAdmin && msg.context?.id && laporanMap[msg.context.id]) {
      let noWarga = laporanMap[msg.context.id].no;
      let jenisLaporan = laporanMap[msg.context.id].jenis;
      let caption = msg.image.caption || "";
      if (/^[0-9]{1,2}$/.test(caption.trim())) {
        caption = jenisLaporan === 'DAFTAR'
          ? `Hasil cek DAFTAR DTKS kamu: ${caption.trim()}`
          : `Hasil cek desil kamu: DESIL ${caption.trim()}`;
      } else if (!caption) {
        caption = "Ini hasil cek dari operator ya, silahkan dilihat fotonya.";
      }
      if (!bisaKirimGratis(noWarga)) {
        pendingMap[pengirim] = { no: noWarga, desil: caption, jenis: jenisLaporan, isGambar: true, mediaId: msg.image.id };
        return kirim(pengirim, `STOP BOS! ${noWarga} udah lewat 24 jam. Ketik: lanjut kirim / batal kirim`);
      }
      await kirimGambar(noWarga, msg.image.id, caption);
      await kirimMenuDTKSKeWarga(noWarga);
      delete laporanMap[msg.context.id];
      return kirim(pengirim, `✅ Potonya udah diterusin ke ${noWarga}`);
    }

    if (msg.type === "image" && isAdmin && !msg.context?.id && lastDesilWarga) {
      return kirim(pengirim, "Bos, potonya harus sambil GESER laporan warga-nya ya, biar gak salah kirim. Coba geser lagi + kirim poto.");
    }

    if (!msg.text) return;
    let pesan = msg.text.body.trim();
    let kecil = pesan.toLowerCase();

    // === 2. PERINTAH ANTREAN ADMIN ===
    if (isAdmin && kecil === "lanjut kirim" && pendingMap[pengirim]) {
      let p = pendingMap[pengirim];
      delete pendingMap[pengirim];
      if (p.isGambar) {
        await kirimGambar(p.no, p.mediaId, p.desil);
      } else {
        const teksHasil = p.jenis === 'DAFTAR'
          ? `Hasil cek DAFTAR DTKS kamu: ${p.desil}`
          : `Hasil cek desil kamu: DESIL ${p.desil}`;
        await kirim(p.no, teksHasil);
      }
      await kirimMenuDTKSKeWarga(p.no);
      return kirim(pengirim, `✅ Udah diterusin ke ${p.no}`);
    }
    if (isAdmin && kecil === "batal kirim" && pendingMap[pengirim]) {
      delete pendingMap[pengirim];
      return kirim(pengirim, "Siap Bos, dibatalin.");
    }
    if (isAdmin && kecil.startsWith("kirim desil")) {
      let parts = pesan.replace(/kirim desil/i, "").trim().split(/\s+/);
      if (parts.length < 2) {
        return kirim(pengirim, "Format salah Bos. Contoh: kirim desil 62812xxxx 2");
      }
      let noWarga = normalisasiNomorWA(parts[0]);
      let desil = parseInt(parts[1], 10);
      if (!noWarga || isNaN(desil)) {
        return kirim(pengirim, "Format salah Bos. Contoh: kirim desil 62812xxxx 2");
      }
      if (!bisaKirimGratis(noWarga)) {
        pendingMap[pengirim] = { no: noWarga, desil, jenis: 'DESIL' };
        return kirim(pengirim, `STOP BOS! ${noWarga} udah lewat 24 jam. Ketik: lanjut kirim / batal kirim`);
      }
      await kirim(noWarga, `Hasil cek desil kamu: DESIL ${desil}`);
      await kirimMenuDTKSKeWarga(noWarga);
      return kirim(pengirim, `✅ Udah diterusin ke ${noWarga}: DESIL ${desil}`);
    }

    // === 2B. TAMBAH PENGETAHUAN LEWAT CHAT OLEH NO_BOS ===
    if (NO_BOS && pengirim === NO_BOS) {
      if (stateTambahPengetahuan[pengirim]) {
        if (["batal", "cancel", "0"].includes(kecil)) {
          delete stateTambahPengetahuan[pengirim];
          return kirim(pengirim, "Siap Bos, tambah pengetahuan dibatalin.");
        }
        const isiBaru = pesan.trim();
        if (!isiBaru) {
          return kirim(pengirim, "Bos, ketik isi pengetahuan yang mau ditambahin ya (atau ketik *batal*).");
        }
        try {
          const tgl = new Date().toISOString().slice(0, 10);
          fs.appendFileSync(PENGETAHUAN_PATH, `\n- [${tgl}] ${isiBaru}`, 'utf8');
          delete stateTambahPengetahuan[pengirim];
          return kirim(pengirim, `✅ Pengetahuan baru udah ditambahin ke pengetahuan.txt:\n${isiBaru}`);
        } catch (err) {
          console.log("Gagal tambah pengetahuan:", err.message);
          return kirim(pengirim, "❌ Gagal nyimpen ke pengetahuan.txt, cek log server Bos.");
        }
      }

      if (kecil === "tambah pengetahuan" || kecil === "tambah info") {
        stateTambahPengetahuan[pengirim] = true;
        return kirim(pengirim, "📝 Silahkan ketik pengetahuan/info baru yang mau ditambahin Bos.\n(Ketik *batal* kalau mau batal)");
      }

      const matchLangsung = pesan.match(/^(?:tambah\s+(?:pengetahuan|info))\s+([\s\S]+)/i);
      if (matchLangsung && matchLangsung[1].trim()) {
        const isiBaru = matchLangsung[1].trim();
        try {
          const tgl = new Date().toISOString().slice(0, 10);
          fs.appendFileSync(PENGETAHUAN_PATH, `\n- [${tgl}] ${isiBaru}`, 'utf8');
          return kirim(pengirim, `✅ Pengetahuan baru udah ditambahin ke pengetahuan.txt:\n${isiBaru}`);
        } catch (err) {
          console.log("Gagal tambah pengetahuan:", err.message);
          return kirim(pengirim, "❌ Gagal nyimpen ke pengetahuan.txt, cek log server Bos.");
        }
      }

      // === 2C. SIMPAN / KELOLA NAMA NOMOR WARGA (nama_nomor.json) ===
      if (stateSimpanNama[pengirim]) {
        if (["batal", "cancel", "0"].includes(kecil)) {
          delete stateSimpanNama[pengirim];
          return kirim(pengirim, "Siap Bos, simpan nama warga dibatalin.");
        }
        const m = pesan.trim().match(/^([+0-9\s\-]{8,20})\s+([\s\S]+)/);
        if (!m) {
          return kirim(pengirim, "Formatnya: <Nomor WA> <Nama Warga>\nContoh: 6281234567890 Pak Ahmad\n(Ketik *batal* kalau mau batal)");
        }
        const noTarget = normalisasiNomorWA(m[1]);
        const namaBaru = m[2].trim();
        if (!noTarget || !namaBaru) {
          return kirim(pengirim, "Nomor atau nama belum lengkap Bos. Contoh: 6281234567890 Pak Ahmad");
        }
        try {
          const data = bacaNamaNomor();
          data[noTarget] = namaBaru;
          simpanNamaNomor(data);
          delete stateSimpanNama[pengirim];
          return kirim(pengirim, `✅ Nama tersimpan di nama_nomor.json!\nNomor: ${noTarget}\nNama: *${namaBaru}*`);
        } catch (err) {
          console.log("Gagal simpan nama warga:", err.message);
          return kirim(pengirim, "❌ Gagal nyimpen ke nama_nomor.json, cek log server Bos.");
        }
      }

      if (kecil === "simpan nama" || kecil === "beri nama") {
        stateSimpanNama[pengirim] = true;
        return kirim(pengirim, "👤 Ketik nomor WA dan namanya Bos.\nContoh: 6281234567890 Pak Ahmad\n(Ketik *batal* kalau mau batal)");
      }

      const matchSimpanLangsung = pesan.match(/^(?:simpan|beri|set)\s+nama\s+([+0-9\s\-]{8,20})\s+([\s\S]+)/i);
      if (matchSimpanLangsung) {
        const noTarget = normalisasiNomorWA(matchSimpanLangsung[1]);
        const namaBaru = matchSimpanLangsung[2].trim();
        if (!noTarget || !namaBaru) {
          return kirim(pengirim, "Format salah Bos. Contoh: simpan nama 6281234567890 Pak Ahmad");
        }
        try {
          const data = bacaNamaNomor();
          data[noTarget] = namaBaru;
          simpanNamaNomor(data);
          return kirim(pengirim, `✅ Nama tersimpan di nama_nomor.json!\nNomor: ${noTarget}\nNama: *${namaBaru}*`);
        } catch (err) {
          console.log("Gagal simpan nama warga:", err.message);
          return kirim(pengirim, "❌ Gagal nyimpen ke nama_nomor.json, cek log server Bos.");
        }
      }

      if (kecil === "daftar nama") {
        const data = bacaNamaNomor();
        const daftar = Object.entries(data);
        if (daftar.length === 0) {
          return kirim(pengirim, "Belum ada nama nomor warga yang tersimpan di nama_nomor.json Bos.");
        }
        const rincian = daftar.map(([no, nm], idx) => `${idx + 1}. ${no} -> *${nm}*`).join('\n');
        return kirim(pengirim, `📒 *DAFTAR NAMA WARGA TERSIMPAN*\n\n${rincian}`);
      }

      const matchHapusNama = pesan.match(/^hapus\s+nama\s+([+0-9\s\-]{8,20})/i);
      if (matchHapusNama) {
        const noTarget = normalisasiNomorWA(matchHapusNama[1]);
        const data = bacaNamaNomor();
        if (!data[noTarget]) {
          return kirim(pengirim, `Nomor ${noTarget} belum ada di nama_nomor.json Bos.`);
        }
        const namaLama = data[noTarget];
        delete data[noTarget];
        simpanNamaNomor(data);
        return kirim(pengirim, `🗑️ Nama *${namaLama}* (${noTarget}) udah dihapus dari nama_nomor.json.`);
      }
    }

    // === 3. TOMBOL KEMBALI DI DTKS ===
    if (
      (ingatan[pengirim] === "dtks_desil" || ingatan[pengirim] === "dtks_daftar" || ingatan[pengirim] === "dtks_konfirmasi") &&
      ["kembali", "0", "menu", "batal", "cancel"].includes(kecil)
    ) {
      delete dtksJenis[pengirim];
      if (DAUN.dtks && DAUN.dtks.konfirmasiDTKS) {
        try {
          await DAUN.dtks.konfirmasiDTKS(pengirim, "tidak", kirim, NO_BOS, NO_KANTOR);
        } catch (e) {}
      }
      ingatan[pengirim] = "dtks_menu";
      return await DAUN.dtks.kirimMenuDTKS(pengirim, kirim);
    }

    // === 4. ADMIN REPLY/GESER LAPORAN TEKS / DESIL ===
    if (isAdmin && msg.context?.id && laporanMap[msg.context.id] && /^[0-9]{1,2}$/.test(pesan)) {
      let noWarga = laporanMap[msg.context.id].no;
      let jenisLaporan = laporanMap[msg.context.id].jenis;
      if (!bisaKirimGratis(noWarga)) {
        pendingMap[pengirim] = { no: noWarga, desil: pesan, jenis: jenisLaporan };
        return kirim(pengirim, `STOP BOS! ${noWarga} udah lewat 24 jam. Ketik: lanjut kirim / batal kirim`);
      }
      const teksHasil = jenisLaporan === 'DAFTAR'
        ? `Hasil cek DAFTAR DTKS kamu: ${pesan}`
        : `Hasil cek desil kamu: DESIL ${pesan}`;
      await kirim(noWarga, teksHasil);
      await kirimMenuDTKSKeWarga(noWarga);
      delete laporanMap[msg.context.id];
      return kirim(pengirim, `✅ Udah diterusin ke ${noWarga}: ${teksHasil}`);
    }

    if (isAdmin && msg.context?.id && laporanMap[msg.context.id] && pesan.length < 100) {
      let noWarga = laporanMap[msg.context.id].no;
      let jenisLaporan = laporanMap[msg.context.id].jenis;
      if (!["kembali", "menu", "0", "lanjut kirim", "batal kirim"].includes(kecil)) {
        if (!bisaKirimGratis(noWarga)) {
          pendingMap[pengirim] = { no: noWarga, desil: pesan, jenis: jenisLaporan };
          return kirim(pengirim, `STOP BOS! ${noWarga} udah lewat 24 jam. Ketik: lanjut kirim / batal kirim`);
        }
        await kirim(noWarga, pesan);
        await kirimMenuDTKSKeWarga(noWarga);
        delete laporanMap[msg.context.id];
        return kirim(pengirim, `✅ Udah diterusin ke ${noWarga}: ${pesan}`);
      }
    }

    const daftarTanya = [
      'siapa', 'apa', 'apo', 'siapo', 'kapan', 'kpn', 'jam', 'syarat', 'berapa', 'bara',
      'dimana', 'dimano', 'bagaimana', 'gimana', 'cakmano', 'info', 'jadwal', 'lokasi',
      'alamat', 'biaya', 'kantor', 'kepala', 'sekdes', 'lurah', 'operator', 'buka', 'bukak',
      'tutup', 'gratis', ...ambilKataDariKamusOcu()
    ];

    const isPertanyaanInfo = pesan.includes('?') || miripKata(pesan, daftarTanya);

    if (isPertanyaanInfo && (!ingatan[pengirim] || ingatan[pengirim] === "menu")) {
      delete ingatan[pengirim];
      delete stateSurat[pengirim];
      delete statePosyandu[pengirim];
      delete statePelayanan[pengirim];
    }

    // === 5. STATE SUB-MENU AKTIF ===
    if (["surat_menu", "surat_sktm", "surat_domisili", "surat_usaha", "surat_lainnya"].includes(ingatan[pengirim])) {
      if (DAUN.surat && DAUN.surat.handleSurat) {
        if (!stateSurat[pengirim]) stateSurat[pengirim] = { menu: 'surat' };
        if (ingatan[pengirim] === "surat_menu") stateSurat[pengirim] = { menu: 'surat' };
        if (ingatan[pengirim] === "surat_sktm") stateSurat[pengirim] = { menu: 'surat_sktm' };
        if (ingatan[pengirim] === "surat_domisili") stateSurat[pengirim] = { menu: 'surat_domisili' };
        if (ingatan[pengirim] === "surat_usaha") stateSurat[pengirim] = { menu: 'surat_usaha' };
        if (ingatan[pengirim] === "surat_lainnya") stateSurat[pengirim] = { menu: 'surat_lainnya' };
        await DAUN.surat.handleSurat(pengirim, pesan, stateSurat, kirim, NO_BOS, NO_KANTOR, kirimMenuUtama);
        let s = stateSurat[pengirim];
        if (s && s.menu === 'surat') ingatan[pengirim] = "surat_menu";
        if (s && s.menu === 'surat_sktm') ingatan[pengirim] = "surat_sktm";
        if (s && s.menu === 'surat_domisili') ingatan[pengirim] = "surat_domisili";
        if (s && s.menu === 'surat_usaha') ingatan[pengirim] = "surat_usaha";
        if (s && s.menu === 'surat_lainnya') ingatan[pengirim] = "surat_lainnya";
        if (s && s.menu === 'utama') ingatan[pengirim] = "menu";
        return;
      }
    }

    if (["posyandu_menu", "posyandu_daftar", "posyandu_tanya"].includes(ingatan[pengirim])) {
      if (DAUN.posyandu && DAUN.posyandu.handlePosyandu) {
        if (!statePosyandu[pengirim]) statePosyandu[pengirim] = { menu: 'posyandu' };
        if (ingatan[pengirim] === "posyandu_menu") statePosyandu[pengirim] = { menu: 'posyandu' };
        if (ingatan[pengirim] === "posyandu_daftar") statePosyandu[pengirim] = { menu: 'posyandu_daftar' };
        if (ingatan[pengirim] === "posyandu_tanya") statePosyandu[pengirim] = { menu: 'posyandu_tanya' };
        await DAUN.posyandu.handlePosyandu(pengirim, pesan, statePosyandu, kirim, NO_BOS, NO_KANTOR, kirimMenuUtama);
        let s = statePosyandu[pengirim];
        if (s && s.menu === 'posyandu') ingatan[pengirim] = "posyandu_menu";
        if (s && s.menu === 'posyandu_daftar') ingatan[pengirim] = "posyandu_daftar";
        if (s && s.menu === 'posyandu_tanya') ingatan[pengirim] = "posyandu_tanya";
        if (s && s.menu === 'utama') ingatan[pengirim] = "menu";
        return;
      }
    }

    if (["pelayanan_menu", "pelayanan_lapor", "pelayanan_tanya"].includes(ingatan[pengirim])) {
      if (DAUN.pelayanan && DAUN.pelayanan.handlePelayanan) {
        if (!statePelayanan[pengirim]) statePelayanan[pengirim] = { menu: 'pelayanan' };
        if (ingatan[pengirim] === "pelayanan_menu") statePelayanan[pengirim] = { menu: 'pelayanan' };
        if (ingatan[pengirim] === "pelayanan_lapor") statePelayanan[pengirim] = { menu: 'pelayanan_lapor' };
        if (ingatan[pengirim] === "pelayanan_tanya") statePelayanan[pengirim] = { menu: 'pelayanan_tanya' };
        await DAUN.pelayanan.handlePelayanan(pengirim, pesan, statePelayanan, kirim, NO_BOS, NO_KANTOR, kirimMenuUtama);
        let s = statePelayanan[pengirim];
        if (s && s.menu === 'pelayanan') ingatan[pengirim] = "pelayanan_menu";
        if (s && s.menu === 'pelayanan_lapor') ingatan[pengirim] = "pelayanan_lapor";
        if (s && s.menu === 'pelayanan_tanya') ingatan[pengirim] = "pelayanan_tanya";
        if (s && s.menu === 'utama') ingatan[pengirim] = "menu";
        return;
      }
    }

    if (["dtks_menu", "dtks_desil", "dtks_daftar", "dtks_konfirmasi"].includes(ingatan[pengirim])) {
      if (ingatan[pengirim] === "dtks_menu") {
        if (kecil === "1" && DAUN.dtks && DAUN.dtks.tanyaDesil) {
          ingatan[pengirim] = "dtks_desil";
          dtksJenis[pengirim] = "CEK DESIL";
          return await DAUN.dtks.tanyaDesil(pengirim, kirim);
        }
        if (kecil === "2" && DAUN.dtks && DAUN.dtks.tanyaDaftarKeluargaBaru) {
          ingatan[pengirim] = "dtks_daftar";
          dtksJenis[pengirim] = "DAFTAR KELUARGA BARU DTSN";
          return await DAUN.dtks.tanyaDaftarKeluargaBaru(pengirim, kirim);
        }
        if (kecil === "3" && DAUN.dtks && DAUN.dtks.tanyaTambahAnggota) {
          ingatan[pengirim] = "dtks_daftar";
          dtksJenis[pengirim] = "TAMBAH ANGGOTA KELUARGA BARU DTSN";
          return await DAUN.dtks.tanyaTambahAnggota(pengirim, kirim);
        }
        if (kecil === "4" && DAUN.dtks && DAUN.dtks.tanyaPindahDomisili) {
          ingatan[pengirim] = "dtks_daftar";
          dtksJenis[pengirim] = "PINDAH DOMISILI";
          return await DAUN.dtks.tanyaPindahDomisili(pengirim, kirim);
        }
        if (kecil === "5" && DAUN.dtks && DAUN.dtks.tanyaPKH) {
          ingatan[pengirim] = "dtks_daftar";
          dtksJenis[pengirim] = "AJUKAN PKH / BPNT / PBI-JK";
          return await DAUN.dtks.tanyaPKH(pengirim, kirim);
        }
        if (kecil === "6" && DAUN.dtks && DAUN.dtks.tanyaPembaharuan) {
          ingatan[pengirim] = "dtks_daftar";
          dtksJenis[pengirim] = "PEMBAHARUAN KELUARGA DTSN";
          return await DAUN.dtks.tanyaPembaharuan(pengirim, kirim);
        }
      }
      if (ingatan[pengirim] === "dtks_konfirmasi" && DAUN.dtks && DAUN.dtks.konfirmasiDTKS) {
        let hasil = await DAUN.dtks.konfirmasiDTKS(pengirim, pesan, kirim, NO_BOS, NO_KANTOR);
        if (hasil === true) {
          ingatan[pengirim] = "dtks_menu";
          delete dtksJenis[pengirim];
          return;
        }
        if (hasil === "ulang") {
          ingatan[pengirim] = dtksJenis[pengirim] ? "dtks_daftar" : "dtks_desil";
          return;
        }
        return;
      }
      if (ingatan[pengirim] === "dtks_desil" || ingatan[pengirim] === "dtks_daftar") {
        let jenis = dtksJenis[pengirim] || (ingatan[pengirim] === "dtks_desil" ? "CEK DESIL" : "CEK DAFTAR DTKS");
        if (DAUN.dtks && DAUN.dtks.prosesDTKS) {
          await DAUN.dtks.prosesDTKS(pengirim, pesan, jenis, kirim, NO_BOS, NO_KANTOR);
          ingatan[pengirim] = "dtks_konfirmasi";
          return;
        }
      }
    }

    // === 6. PILIHAN MENU UTAMA (1-4) ===
    if (ingatan[pengirim] === "menu" || !ingatan[pengirim]) {
      if (kecil === "1" && DAUN.surat && DAUN.surat.kirimMenuSurat) {
        ingatan[pengirim] = "surat_menu";
        stateSurat[pengirim] = { menu: 'surat' };
        return await DAUN.surat.kirimMenuSurat(pengirim, kirim);
      }
      if (kecil === "1" && DAUN.menu && DAUN.menu.kirimMenuSurat) {
        ingatan[pengirim] = "surat_menu";
        return await DAUN.menu.kirimMenuSurat(pengirim, kirim);
      }
      if (kecil === "2" && DAUN.dtks && DAUN.dtks.kirimMenuDTKS) {
        ingatan[pengirim] = "dtks_menu";
        return await DAUN.dtks.kirimMenuDTKS(pengirim, kirim);
      }
      if (kecil === "2" && DAUN.menu && DAUN.menu.kirimMenuDTKS) {
        ingatan[pengirim] = "dtks_menu";
        return await DAUN.menu.kirimMenuDTKS(pengirim, kirim);
      }
      if (kecil === "3" && DAUN.posyandu && DAUN.posyandu.kirimMenuPosyandu) {
        ingatan[pengirim] = "posyandu_menu";
        statePosyandu[pengirim] = { menu: 'posyandu' };
        return await DAUN.posyandu.kirimMenuPosyandu(pengirim, kirim);
      }
      if (kecil === "3" && DAUN.menu && DAUN.menu.kirimMenuPosyandu) {
        ingatan[pengirim] = "posyandu_menu";
        return await DAUN.menu.kirimMenuPosyandu(pengirim, kirim);
      }
      if (kecil === "4" && DAUN.pelayanan && DAUN.pelayanan.kirimMenuPelayanan) {
        ingatan[pengirim] = "pelayanan_menu";
        statePelayanan[pengirim] = { menu: 'pelayanan' };
        return await DAUN.pelayanan.kirimMenuPelayanan(pengirim, kirim);
      }
      if (kecil === "4" && DAUN.menu && DAUN.menu.kirimMenuPelayanan) {
        ingatan[pengirim] = "pelayanan_menu";
        return await DAUN.menu.kirimMenuPelayanan(pengirim, kirim);
      }
    }

    // === 7. PERINTAH SAPAAN & KATA KUNCI LAYANAN ===
    if (["halo", "hai", "hello", "hallo", "assalamualaikum", "menu", "mulai", "0"].includes(kecil)) {
      return await kirimMenuUtama(pengirim);
    }

    if (!isPertanyaanInfo && miripKata(pesan, ['bantuan', 'lapor', 'ngadu', 'aduan', 'pengaduan'])) {
      ingatan[pengirim] = "pelayanan_menu";
      statePelayanan[pengirim] = { menu: 'pelayanan' };
      return await DAUN.pelayanan.kirimMenuPelayanan(pengirim, kirim);
    }
    if (!isPertanyaanInfo && miripKata(pesan, ['surat', 'sktm', 'domisili', 'usaha'])) {
      ingatan[pengirim] = "surat_menu";
      stateSurat[pengirim] = { menu: 'surat' };
      return await DAUN.surat.kirimMenuSurat(pengirim, kirim);
    }
    if (!isPertanyaanInfo && miripKata(pesan, ['desil', 'dtks', 'dtsn', 'pkh', 'bpnt', 'pbi'])) {
      ingatan[pengirim] = "dtks_menu";
      return await DAUN.dtks.kirimMenuDTKS(pengirim, kirim);
    }
    if (!isPertanyaanInfo && miripKata(pesan, ['posyandu', 'bayi', 'balita', 'anak'])) {
      ingatan[pengirim] = "posyandu_menu";
      statePosyandu[pengirim] = { menu: 'posyandu' };
      return await DAUN.posyandu.kirimMenuPosyandu(pengirim, kirim);
    }

    // === 8. FALLBACK OTOMATIS KE AI (BAHASA OCU) ===
    if (DAUN.ai && typeof DAUN.ai.jawabAI === 'function') {
      const balasanAI = await DAUN.ai.jawabAI(pengirim, pesan);
      if (balasanAI) {
        return kirim(pengirim, balasanAI);
      }
    }

    let t = ambilIsi(DAUN.menu);
    if (t && ["menu", "info"].includes(kecil)) return kirim(pengirim, t);
    return kirim(pengirim, "Maaf, awak kurang jaleh maksudnyo. Cubo ketik *Menu* untuak maliek daftar layanan.");

  } catch (e) {
    console.log("ERROR WEBHOOK: " + e.message);
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log("Bot jalan di port " + PORT));
