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
const STATUS_PERANGKAT_PATH = path.join(__dirname, 'status_perangkat.json');
const SINONIM_KATA_PATH = path.join(__dirname, 'sinonimkata.json');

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

function bacaStatusPerangkat() {
  try {
    if (!fs.existsSync(STATUS_PERANGKAT_PATH)) return {};
    const isi = fs.readFileSync(STATUS_PERANGKAT_PATH, 'utf8').trim();
    if (!isi) return {};
    return JSON.parse(isi);
  } catch (e) {
    console.log('Gagal membaca status_perangkat.json:', e.message);
    return {};
  }
}

function bacaSinonimKata() {
  try {
    if (!fs.existsSync(SINONIM_KATA_PATH)) return {};
    const isi = fs.readFileSync(SINONIM_KATA_PATH, 'utf8').trim();
    if (!isi) return {};
    return JSON.parse(isi);
  } catch (e) {
    console.log('Gagal membaca sinonimkata.json:', e.message);
    return {};
  }
}

function cocokAturanSinonim(teksLower, aturan) {
  const daftarSinonim = Array.isArray(aturan?.sinonim) ? aturan.sinonim : [];
  const cocok = daftarSinonim.some((kata) => {
    const escaped = String(kata).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b${escaped}\\b`, 'i').test(teksLower);
  });
  if (!cocok) return false;

  const hindari = Array.isArray(aturan?.hindariJikaAda) ? aturan.hindariJikaAda : [];
  const kenaHindari = hindari.some((ex) => {
    const escaped = String(ex).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b${escaped}\\b`, 'i').test(teksLower);
  });

  return !kenaHindari;
}

function cariStatusPerangkat(teks) {
  const data = bacaStatusPerangkat();
  const sinonimData = bacaSinonimKata();
  const s = String(teks || '').toLowerCase();
  if (!s) return null;

  const petaKataKunci = [
    { key: 'kades', kata: ['kades', 'kepala desa', 'nirwan'] },
    { key: 'sekdes', kata: ['sekdes', 'sekretaris desa', 'suryadi'] },
    { key: 'kasi_pelayanan', kata: ['kasi pelayanan', 'pelayanan', 'anreanura'] },
    { key: 'kasi_pemerintahan', kata: ['kasi pemerintahan', 'pemerintahan', 'patmawati'] },
    { key: 'operator', kata: ['operator', 'dtks', 'dtsn', 'desil', 'adri'] },
    { key: 'kadus_ujung_padang', kata: ['ujung padang', 'kamaruddin'] },
    { key: 'kadus_1', kata: ['kadus 1', 'kadus i', 'dusun 1', 'dusun i', 'balai jering 1', 'adar'] },
    { key: 'kadus_2', kata: ['kadus 2', 'kadus ii', 'dusun 2', 'dusun ii', 'balai jering 2', 'irwansyah'] },
    { key: 'kadus_3', kata: ['kadus 3', 'kadus iii', 'dusun 3', 'dusun iii', 'balai jering 3', 'sri ayu'] },
    { key: 'kadus_4', kata: ['kadus 4', 'kadus iv', 'dusun 4', 'dusun iv', 'balai jering 4', 'badri'] },
    { key: 'kadus_santul', kata: ['santul', 'hendri'] },
    { key: 'kaur_umum', kata: ['kaur umum', 'umum', 'mutia'] },
    { key: 'bendahara', kata: ['bendahara', 'bukben', 'arista'] },
    { key: 'staf', kata: ['staf', 'kikon', 'riskon'] }
  ];

  for (const item of petaKataKunci) {
    const aturanSinonim = sinonimData[item.key];
    const cocokSinonim = aturanSinonim ? cocokAturanSinonim(s, aturanSinonim) : false;
    const cocokBawaan = item.kata.some((k) => s.includes(k));

    if (data[item.key] && (cocokSinonim || cocokBawaan)) {
      const p = data[item.key];
      const barisArti = aturanSinonim?.arti ? `Keterangan Jabatan: ${aturanSinonim.arti}\n` : '';
      return (
        `👤 *${p.jabatan}*\n` +
        barisArti +
        `Nama: *${p.nama}*\n` +
        `Status: *${p.status}*\n` +
        `Keterangan: ${p.keterangan}\n` +
        `_Diperbarui: ${p.diperbarui}_`
      );
    }
  }

  return null;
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
    const entry = req.body?.entry?.[0];
    const change = entry?.changes?.[0];
    const value = change?.value;
    const msg = value?.messages?.[0];
    if (!msg) return;

    if (tandaiPesanDiproses(msg.id)) return;

    const pengirim = normalisasiNomorWA(msg.from);
    lastChatWarga[pengirim] = Date.now();

    const teksMasuk =
      msg.type === 'text'
        ? (msg.text?.body || '').trim()
        : msg.type === 'image'
          ? (msg.image?.caption || '').trim()
          : '';

    const gunakanOcu = pakaiBahasaOcu(pengirim, teksMasuk);

    if (msg.type === 'text' && teksMasuk) {
      const infoPerangkat = cariStatusPerangkat(teksMasuk);
      if (infoPerangkat) {
        await kirim(pengirim, infoPerangkat);
        return;
      }

      if (/^(menu|halo|hai|assalamualaikum|p|0)$/i.test(teksMasuk)) {
        await kirimMenuUtama(pengirim, gunakanOcu);
        return;
      }

      if (ingatan[pengirim] === 'menu' && DAUN.menu) {
        if (teksMasuk === '1' && typeof DAUN.menu.kirimMenuSurat === 'function') {
          ingatan[pengirim] = 'menu_surat';
          await DAUN.menu.kirimMenuSurat(pengirim, kirim, { gunakanOcu });
          return;
        }
        if (teksMasuk === '2' && typeof DAUN.menu.kirimMenuDTKS === 'function') {
          ingatan[pengirim] = 'menu_dtks';
          await DAUN.menu.kirimMenuDTKS(pengirim, kirim, { gunakanOcu });
          return;
        }
        if (teksMasuk === '3' && typeof DAUN.menu.kirimMenuPosyandu === 'function') {
          ingatan[pengirim] = 'menu_posyandu';
          await DAUN.menu.kirimMenuPosyandu(pengirim, kirim, { gunakanOcu });
          return;
        }
        if (teksMasuk === '4' && typeof DAUN.menu.kirimMenuPelayanan === 'function') {
          ingatan[pengirim] = 'menu_pelayanan';
          await DAUN.menu.kirimMenuPelayanan(pengirim, kirim, { gunakanOcu });
          return;
        }
      }

      if (DAUN.ai && typeof DAUN.ai.prosesPesan === 'function') {
        const hasil = await DAUN.ai.prosesPesan({
          pengirim,
          teks: teksMasuk,
          msg,
          gunakanOcu,
          ingatan: ingatan[pengirim],
          namaWarga: ambilNamaWarga(pengirim),
          pengetahuanPath: PENGETAHUAN_PATH,
          kamusOcuPath: KAMUS_OCU_PATH,
          statusPerangkatPath: STATUS_PERANGKAT_PATH,
          sinonimKataPath: SINONIM_KATA_PATH
        });
        const balasan = ambilIsi(hasil);
        if (balasan) {
          await kirim(pengirim, balasan);
          return;
        }
      }

      await kirimMenuUtama(pengirim, gunakanOcu);
    } else if (msg.type === 'image') {
      const mediaId = msg.image?.id;
      if (DAUN.ai && typeof DAUN.ai.prosesGambar === 'function') {
        const hasilGambar = await DAUN.ai.prosesGambar({
          pengirim,
          mediaId,
          caption: teksMasuk,
          msg,
          gunakanOcu,
          ingatan: ingatan[pengirim]
        });
        const balasanGambar = ambilIsi(hasilGambar);
        if (balasanGambar) {
          await kirim(pengirim, balasanGambar);
          return;
        }
      }
      await kirim(
        pengirim,
        gunakanOcu
          ? 'Foto lah diterima. Cubo ketik *menu* atau jelaskan keperluannyo yo.'
          : 'Foto sudah diterima. Silakan ketik *menu* atau jelaskan keperluan Anda.'
      );
    }
  } catch (e) {
    console.log('Error pada /webhook:', e.message);
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log('Server bot layanan desa berjalan di port ' + PORT);
});
