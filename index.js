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
for (const file of fs.readdirSync(__dirname).filter((f) => f.endsWith('.js') && f !== 'index.js')) {
  try {
    DAUN[file.replace('.js', '')] = require('./' + file);
    console.log('Berhasil memuat modul: ' + file);
  } catch (e) {
    console.log('Gagal memuat modul ' + file + ': ' + e.message);
  }
}

const lastChatWarga = {};
const pendingMap = {};
const ingatan = {};
const statePelayanan = {};
const statePosyandu = {};
const stateSurat = {};
const dtksJenis = {};
const stateTambahPengetahuan = {};
const stateSimpanNama = {};
const laporanMap = {};
const modeBahasa = {}; // { [nomor]: 'ocu' | 'id' }
const processedMsgIds = new Set();
let lastDesilWarga = null;
let cachedKamusOcu = null;

const sapaanAtauKataOcu = [
  'apo kaba', 'baa kaba', 'kaba', 'awak', 'den', 'ang', 'lai', 'indak', 'ndk',
  'buliah', 'bulio', 'buek', 'buekkan', 'untuak', 'untak', 'maliek', 'taruihkan',
  'cakmano', 'dimano', 'siapo', 'apo', 'kpn', 'bara', 'bukak'
];

function tandaiPesanDiproses(msgId) {
  if (!msgId) return false;
  if (processedMsgIds.has(msgId)) return true;
  processedMsgIds.add(msgId);
  if (processedMsgIds.size > 2000) {
    const firstKey = processedMsgIds.values().next().value;
    processedMsgIds.delete(firstKey);
  }
  return false;
}

function normalisasiNomorWA(no) {
  let bersih = (no || '').replace(/[^0-9]/g, '');
  if (bersih.startsWith('0')) bersih = '62' + bersih.slice(1);
  return bersih;
}

function ekstrakDigit16(teks) {
  const angkaSaja = String(teks || '').replace(/[^0-9]/g, '');
  return /^\d{16}$/.test(angkaSaja) ? angkaSaja : null;
}

function terlihatSepertiPertanyaan(teks) {
  const s = String(teks || '').trim().toLowerCase();
  if (!s) return false;
  if (s.includes('?')) return true;
  return /\b(apa|apo|siapa|siapo|kapan|kpn|dimana|dimano|bagaimana|gimana|cakmano|syarat|desil|berapa|bara|kenapa|ngapo)\b/i.test(s);
}

function bacaNamaNomor() {
  try {
    if (!fs.existsSync(NAMA_NOMOR_PATH)) return {};
    const isi = fs.readFileSync(NAMA_NOMOR_PATH, 'utf8').trim();
    if (!isi) return {};
    return JSON.parse(isi);
  } catch (e) {
    console.log('Gagal membaca nama_nomor.json:', e.message);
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

function ambilKataDariKamusOcu(forceReload = false) {
  if (cachedKamusOcu && !forceReload) return cachedKamusOcu;
  try {
    if (!fs.existsSync(KAMUS_OCU_PATH)) {
      cachedKamusOcu = [];
      return cachedKamusOcu;
    }
    const isi = fs.readFileSync(KAMUS_OCU_PATH, 'utf8');
    const kataSet = new Set();

    for (const baris of isi.split(/\r?\n/)) {
      const bersih = baris.trim();
      if (!bersih || bersih.startsWith('#') || bersih.startsWith('[')) continue;
      const bagianKiri = bersih.split('=')[0] || '';
      for (const alias of bagianKiri.split('/')) {
        for (const kata of alias.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/)) {
          if (kata.length >= 2) kataSet.add(kata);
        }
      }
    }
    cachedKamusOcu = Array.from(kataSet);
    return cachedKamusOcu;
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

function pakaiBahasaOcu(pengirim, teks) {
  const k = String(teks || '').toLowerCase();
  const dariKamus = ambilKataDariKamusOcu();
  const terdeteksi =
    sapaanAtauKataOcu.some((frasa) => k.includes(frasa)) ||
    miripKata(teks, [...sapaanAtauKataOcu, ...dariKamus]);

  if (terdeteksi) {
    modeBahasa[pengirim] = 'ocu';
    return true;
  }
  if (/\b(selamat pagi|selamat siang|selamat sore|selamat malam|mohon maaf|silakan|terima kasih)\b/i.test(k)) {
    modeBahasa[pengirim] = 'id';
    return false;
  }
  return modeBahasa[pengirim] === 'ocu';
}

function bisaKirimGratis(no) {
  if (!lastChatWarga[no]) return false;
  return Date.now() - lastChatWarga[no] < 24 * 60 * 60 * 1000;
}

// Kata "ang" hanya boleh diucapkan warga dan tidak boleh dipakai bot dalam balasan
function bersihkanSapaanBot(teks) {
  if (!teks || typeof teks !== 'string') return teks;
  return teks.replace(/\bang\b/gi, (match) =>
    match[0] === match[0].toUpperCase() ? 'Anda' : 'anda'
  );
}

async function kirim(no, teks) {
  try {
    const teksBersih = bersihkanSapaanBot(teks);
    const res = await axios.post(
      `https://graph.facebook.com/v21.0/${PHONE_NUMBER_ID}/messages`,
      {
        messaging_product: 'whatsapp',
        to: no,
        type: 'text',
        text: { body: teksBersih }
      },
      { headers: { Authorization: `Bearer ${WHATSAPP_TOKEN}` } }
    );
    console.log('Berhasil mengirim pesan ke ' + no);
    const msgId = res.data?.messages?.[0]?.id;
    if (
      msgId &&
      teksBersih.includes('LAPORAN') &&
      /(DESIL|DTKS|DTSN|PKH|BPNT|PBI|DOMISILI|KELUARGA|PEMBAHARUAN)/.test(teksBersih)
    ) {
      const m = teksBersih.match(/dari\s+(?:\S+\s+)?\((\d{10,15})\)/) || teksBersih.match(/dari\s+(\d{10,15})/);
      if (m) {
        laporanMap[msgId] = { no: m[1], jenis: teksBersih.includes('DAFTAR') ? 'DAFTAR' : 'DESIL' };
        lastDesilWarga = m[1];
      }
    }
    return msgId;
  } catch (e) {
    console.log('Gagal mengirim pesan:', e.response?.data || e.message);
  }
}

async function kirimGambar(no, mediaId, caption) {
  try {
    const captionBersih = bersihkanSapaanBot(caption || '');
    await axios.post(
      `https://graph.facebook.com/v21.0/${PHONE_NUMBER_ID}/messages`,
      {
        messaging_product: 'whatsapp',
        to: no,
        type: 'image',
        image: { id: mediaId, caption: captionBersih }
      },
      { headers: { Authorization: `Bearer ${WHATSAPP_TOKEN}` } }
    );
    console.log('Berhasil mengirim gambar ke ' + no);
  } catch (e) {
    console.log('Gagal mengirim gambar:', e.response?.data || e.message);
  }
}

async function kirimMenuUtama(pengirim, gunakanOcu = false) {
  ingatan[pengirim] = 'menu';
  if (DAUN.menu && DAUN.menu.kirimMenu) {
    return await DAUN.menu.kirimMenu(pengirim, kirim, { gunakanOcu });
  }
  if (gunakanOcu) {
    return kirim(
      pengirim,
      `📋 *MENU UTAMA LAYANAN DESA*
1. Surat Menyurat
2. DTKS / DTSN
3. Posyandu
4. Pelayanan & Pengaduan

Cubo ketik angkonyo se yo.`
    );
  }
  return kirim(
    pengirim,
    `📋 *MENU UTAMA LAYANAN DESA*
1. Surat Menyurat
2. DTKS / DTSN
3. Posyandu
4. Pelayanan & Pengaduan

Silakan ketik nomor pilihan menu.`
  );
}

async function kirimMenuDTKSKeWarga(noWarga) {
  await kirim(
    noWarga,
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
  ingatan[noWarga] = 'dtks_menu';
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
    for (const x of isi) {
      const h = ambilIsi(x);
      if (h) return h;
    }
    return null;
  }
  if (typeof isi === 'object') {
    for (const k of Object.keys(isi)) {
      if (typeof isi[k] === 'string') return isi[k];
      if (typeof isi[k] === 'object') {
        const d = ambilIsi(isi[k]);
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
    if (tandaiPesanDiproses(msg.id)) return;

    const pengirim = msg.from;
    const namaWarga = ambilNamaWarga(pengirim);
    const labelPengirim = namaWarga ? `${namaWarga} (${pengirim})` : pengirim;

    console.log('PESAN MASUK dari ' + labelPengirim + ' : ' + (msg.text?.body || msg.type || 'non-teks'));
    lastChatWarga[pengirim] = Date.now();
    const isAdmin = pengirim === NO_BOS || pengirim === NO_KANTOR;

    // === 1. ADMIN KIRIM FOTO SAMBIL REPLY/GESER LAPORAN ===
    if (msg.type === 'image' && isAdmin && msg.context?.id && laporanMap[msg.context.id]) {
      const noWarga = laporanMap[msg.context.id].no;
      const jenisLaporan = laporanMap[msg.context.id].jenis;
      let caption = msg.image.caption || '';
      if (/^[0-9]{1,2}$/.test(caption.trim())) {
        caption =
          jenisLaporan === 'DAFTAR'
            ? `Hasil pengecekan DAFTAR DTKS Anda: ${caption.trim()}`
            : `Hasil pengecekan desil Anda: DESIL ${caption.trim()}`;
      } else if (!caption) {
        caption = 'Berikut hasil pengecekan dari operator. Silakan periksa gambar terlampir.';
      }
      if (!bisaKirimGratis(noWarga)) {
        pendingMap[pengirim] = { no: noWarga, desil: caption, jenis: jenisLaporan, isGambar: true, mediaId: msg.image.id };
        return kirim(pengirim, `Perhatian: sesi balasan gratis 24 jam untuk nomor ${noWarga} telah berakhir. Ketik: lanjut kirim / batal kirim`);
      }
      await kirimGambar(noWarga, msg.image.id, caption);
      await kirimMenuDTKSKeWarga(noWarga);
      delete laporanMap[msg.context.id];
      return kirim(pengirim, `✅ Gambar telah diteruskan ke nomor ${noWarga}.`);
    }

    if (msg.type === 'image' && isAdmin && !msg.context?.id && lastDesilWarga) {
      return kirim(pengirim, 'Silakan kirim gambar dengan membalas (reply) pesan laporan warga agar tidak salah sasaran.');
    }

    if (!msg.text) return;
    const pesan = msg.text.body.trim();
    const kecil = pesan.toLowerCase();
    const gunakanOcu = !isAdmin && pakaiBahasaOcu(pengirim, pesan);

    // === 2. PERINTAH ANTREAN ADMIN ===
    if (isAdmin && kecil === 'lanjut kirim' && pendingMap[pengirim]) {
      const p = pendingMap[pengirim];
      delete pendingMap[pengirim];
      if (p.isGambar) {
        await kirimGambar(p.no, p.mediaId, p.desil);
      } else {
        const teksHasil =
          p.jenis === 'DAFTAR'
            ? `Hasil pengecekan DAFTAR DTKS Anda: ${p.desil}`
            : `Hasil pengecekan desil Anda: DESIL ${p.desil}`;
        await kirim(p.no, teksHasil);
      }
      await kirimMenuDTKSKeWarga(p.no);
      return kirim(pengirim, `✅ Pesan telah diteruskan ke nomor ${p.no}.`);
    }
    if (isAdmin && kecil === 'batal kirim' && pendingMap[pengirim]) {
      delete pendingMap[pengirim];
      return kirim(pengirim, 'Pengiriman lanjutan telah dibatalkan.');
    }
    if (isAdmin && kecil.startsWith('kirim desil')) {
      const parts = pesan.replace(/kirim desil/i, '').trim().split(/\s+/);
      if (parts.length < 2) {
        return kirim(pengirim, 'Format tidak sesuai. Contoh: kirim desil 62812xxxx 2');
      }
      const noWarga = normalisasiNomorWA(parts[0]);
      const desil = parseInt(parts[1], 10);
      if (!noWarga || Number.isNaN(desil)) {
        return kirim(pengirim, 'Format tidak sesuai. Contoh: kirim desil 62812xxxx 2');
      }
      if (!bisaKirimGratis(noWarga)) {
        pendingMap[pengirim] = { no: noWarga, desil, jenis: 'DESIL' };
        return kirim(pengirim, `Perhatian: sesi balasan gratis 24 jam untuk nomor ${noWarga} telah berakhir. Ketik: lanjut kirim / batal kirim`);
      }
      await kirim(noWarga, `Hasil pengecekan desil Anda: DESIL ${desil}`);
      await kirimMenuDTKSKeWarga(noWarga);
      return kirim(pengirim, `✅ Hasil telah diteruskan ke nomor ${noWarga}: DESIL ${desil}`);
    }

    // === 2B. TAMBAH PENGETAHUAN LEWAT CHAT OLEH NO_BOS ===
    if (NO_BOS && pengirim === NO_BOS) {
      if (stateTambahPengetahuan[pengirim]) {
        if (['batal', 'cancel', '0'].includes(kecil)) {
          delete stateTambahPengetahuan[pengirim];
          return kirim(pengirim, 'Penambahan pengetahuan dibatalkan.');
        }
        const isiBaru = pesan.trim();
        if (!isiBaru) {
          return kirim(pengirim, 'Silakan ketik informasi pengetahuan baru yang ingin ditambahkan (atau ketik *batal*).');
        }
        try {
          const tgl = new Date().toISOString().slice(0, 10);
          fs.appendFileSync(PENGETAHUAN_PATH, `\n- [${tgl}] ${isiBaru}`, 'utf8');
          delete stateTambahPengetahuan[pengirim];
          return kirim(pengirim, `✅ Informasi baru berhasil ditambahkan ke pengetahuan.txt:\n${isiBaru}`);
        } catch (err) {
          console.log('Gagal tambah pengetahuan:', err.message);
          return kirim(pengirim, '❌ Gagal menyimpan ke pengetahuan.txt. Silakan periksa log server.');
        }
      }

      if (kecil === 'tambah pengetahuan' || kecil === 'tambah info') {
        stateTambahPengetahuan[pengirim] = true;
        return kirim(pengirim, '📝 Silakan ketik informasi atau pengetahuan baru yang ingin ditambahkan.\n(Ketik *batal* untuk membatalkan)');
      }

      const matchLangsung = pesan.match(/^(?:tambah\s+(?:pengetahuan|info))\s+([\s\S]+)/i);
      if (matchLangsung && matchLangsung[1].trim()) {
        const isiBaru = matchLangsung[1].trim();
        try {
          const tgl = new Date().toISOString().slice(0, 10);
          fs.appendFileSync(PENGETAHUAN_PATH, `\n- [${tgl}] ${isiBaru}`, 'utf8');
          return kirim(pengirim, `✅ Informasi baru berhasil ditambahkan ke pengetahuan.txt:\n${isiBaru}`);
        } catch (err) {
          console.log('Gagal tambah pengetahuan:', err.message);
          return kirim(pengirim, '❌ Gagal menyimpan ke pengetahuan.txt. Silakan periksa log server.');
        }
      }

      // === 2C. SIMPAN / KELOLA NAMA NOMOR WARGA (nama_nomor.json) ===
      if (stateSimpanNama[pengirim]) {
        if (['batal', 'cancel', '0'].includes(kecil)) {
          delete stateSimpanNama[pengirim];
          return kirim(pengirim, 'Penyimpanan nama warga dibatalkan.');
        }
        const m = pesan.trim().match(/^([+0-9\s\-]{8,20})\s+([\s\S]+)/);
        if (!m) {
          return kirim(pengirim, 'Format: <Nomor WA> <Nama Warga>\nContoh: 6281234567890 Pak Ahmad\n(Ketik *batal* untuk membatalkan)');
        }
        const noTarget = normalisasiNomorWA(m[1]);
        const namaBaru = m[2].trim();
        if (!noTarget || !namaBaru) {
          return kirim(pengirim, 'Nomor atau nama belum lengkap. Contoh: 6281234567890 Pak Ahmad');
        }
        try {
          const data = bacaNamaNomor();
          data[noTarget] = namaBaru;
          simpanNamaNomor(data);
          delete stateSimpanNama[pengirim];
          return kirim(pengirim, `✅ Nama berhasil disimpan ke nama_nomor.json.\nNomor: ${noTarget}\nNama: *${namaBaru}*`);
        } catch (err) {
          console.log('Gagal simpan nama warga:', err.message);
          return kirim(pengirim, '❌ Gagal menyimpan ke nama_nomor.json. Silakan periksa log server.');
        }
      }

      if (kecil === 'simpan nama' || kecil === 'beri nama') {
        stateSimpanNama[pengirim] = true;
        return kirim(pengirim, '👤 Silakan ketik nomor WhatsApp dan nama warga.\nContoh: 6281234567890 Pak Ahmad\n(Ketik *batal* untuk membatalkan)');
      }

      const matchSimpanLangsung = pesan.match(/^(?:simpan|beri|set)\s+nama\s+([+0-9\s\-]{8,20})\s+([\s\S]+)/i);
      if (matchSimpanLangsung) {
        const noTarget = normalisasiNomorWA(matchSimpanLangsung[1]);
        const namaBaru = matchSimpanLangsung[2].trim();
        if (!noTarget || !namaBaru) {
          return kirim(pengirim, 'Format tidak sesuai. Contoh: simpan nama 6281234567890 Pak Ahmad');
        }
        try {
          const data = bacaNamaNomor();
          data[noTarget] = namaBaru;
          simpanNamaNomor(data);
          return kirim(pengirim, `✅ Nama berhasil disimpan ke nama_nomor.json.\nNomor: ${noTarget}\nNama: *${namaBaru}*`);
        } catch (err) {
          console.log('Gagal simpan nama warga:', err.message);
          return kirim(pengirim, '❌ Gagal menyimpan ke nama_nomor.json. Silakan periksa log server.');
        }
      }

      if (kecil === 'daftar nama') {
        const data = bacaNamaNomor();
        const daftar = Object.entries(data);
        if (daftar.length === 0) {
          return kirim(pengirim, 'Belum ada nama nomor warga yang tersimpan di nama_nomor.json.');
        }
        const rincian = daftar.map(([no, nm], idx) => `${idx + 1}. ${no} -> *${nm}*`).join('\n');
        return kirim(pengirim, `📒 *DAFTAR NAMA WARGA TERSIMPAN*\n\n${rincian}`);
      }

      const matchHapusNama = pesan.match(/^hapus\s+nama\s+([+0-9\s\-]{8,20})/i);
      if (matchHapusNama) {
        const noTarget = normalisasiNomorWA(matchHapusNama[1]);
        try {
          const data = bacaNamaNomor();
          if (!data[noTarget]) {
            return kirim(pengirim, `Nomor ${noTarget} belum terdaftar di nama_nomor.json.`);
          }
          const namaLama = data[noTarget];
          delete data[noTarget];
          simpanNamaNomor(data);
          return kirim(pengirim, `🗑️ Nama *${namaLama}* (${noTarget}) telah dihapus dari nama_nomor.json.`);
        } catch (err) {
          console.log('Gagal hapus nama warga:', err.message);
          return kirim(pengirim, '❌ Gagal menghapus data dari nama_nomor.json. Silakan periksa log server.');
        }
      }
    }

    // === 2D. UPDATE STATUS KEBERADAAN PERANGKAT OLEH ADMIN ===
    if (isAdmin) {
      const matchStatus = pesan.match(/^status\s+(kades|sekdes|staf|perangkat|operator)\s+([^|]+?)(?:\s*\|\s*(.+))?$/i);
      if (matchStatus && DAUN.perangkat && typeof DAUN.perangkat.setStatusPerangkat === 'function') {
        const jabatanKey = matchStatus[1].trim();
        const statusBaru = matchStatus[2].trim();
        const ketBaru = (matchStatus[3] || '').trim();
        const updated = DAUN.perangkat.setStatusPerangkat(jabatanKey, statusBaru, ketBaru);
        return kirim(
          pengirim,
          `✅ Status *${updated.jabatan}* diperbarui menjadi: *${updated.status}*${updated.keterangan ? `\nKeterangan: ${updated.keterangan}` : ''}`
        );
      }
    }

    // === 3. TOMBOL KEMBALI DI DTKS ===
    if (
      ['dtks_desil', 'dtks_daftar', 'dtks_konfirmasi'].includes(ingatan[pengirim]) &&
      ['kembali', '0', 'menu', 'batal', 'cancel'].includes(kecil)
    ) {
      delete dtksJenis[pengirim];
      if (DAUN.dtks && DAUN.dtks.konfirmasiDTKS) {
        try {
          await DAUN.dtks.konfirmasiDTKS(pengirim, 'tidak', kirim, NO_BOS, NO_KANTOR);
        } catch (e) {}
      }
      ingatan[pengirim] = 'dtks_menu';
      return await DAUN.dtks.kirimMenuDTKS(pengirim, kirim);
    }

    // === 4. ADMIN REPLY/GESER LAPORAN TEKS / DESIL ===
    if (isAdmin && msg.context?.id && laporan
