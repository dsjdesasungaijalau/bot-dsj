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
const STATUS_PERANGKAT_PATH = fs.existsSync(path.join(__dirname, 'status_perangkat.json'))
  ? path.join(__dirname, 'status_perangkat.json')
  : path.join(__dirname, 'perangkat.json');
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

function resetStatePengguna(pengirim) {
  ingatan[pengirim] = null;
  delete statePelayanan[pengirim];
  delete statePosyandu[pengirim];
  delete stateSurat[pengirim];
  delete dtksJenis[pengirim];
}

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
    console.log('Gagal membaca perangkat:', e.message);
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

function normalisasiTeksPerangkatOcu(teks) {
  let s = String(teks || '').toLowerCase();
  s = s.replace(/\bkasus\b/g, 'kadus');
  s = s
    .replace(/\bbalai\s+joyong\b/g, 'balai jering')
    .replace(/\bujuong\s+padang\b|\bup\b/g, 'ujung padang')
    .replace(/\bsontue\b/g, 'santul')
    .replace(/\bbakuong\b/g, 'dusun 4')
    .replace(/\bciek\b/g, '1')
    .replace(/\bduo\b/g, '2')
    .replace(/\btigo\b/g, '3')
    .replace(/\bompek\b/g, '4');
  return s;
}

function cocokAturanSinonim(teksLower, aturan) {
  const daftarSinonim = Array.isArray(aturan?.sinonim) ? aturan.sinonim : [];
  const cocok = daftarSinonim.some((kata) => {
    const escaped = String(kata).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?:^|\\b)${escaped}(?:\\b|$)`, 'i').test(teksLower);
  });
  if (!cocok) return false;

  const hindari = Array.isArray(aturan?.hindariJikaAda) ? aturan.hindariJikaAda : [];
  const kenaHindari = hindari.some((ex) => {
    const escaped = String(ex).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?:^|\\b)${escaped}(?:\\b|$)`, 'i').test(teksLower);
  });

  return !kenaHindari;
}

function cariStatusPerangkat(teks) {
  const data = bacaStatusPerangkat();
  const sinonimData = bacaSinonimKata();
  const s = normalisasiTeksPerangkatOcu(teks);
  if (!s) return null;

  const petaKataKunci = [
    { key: 'kades', kata: ['kades', 'kepala desa', 'nirwan'] },
    { key: 'sekdes', kata: ['sekdes', 'sekretaris desa', 'suryadi'] },
    { key: 'kasi_pelayanan', kata: ['kasi pelayanan', 'pelayanan', 'anreanura'] },
    { key: 'kasi_pemerintahan', kata: ['kasi pemerintahan', 'pemerintahan', 'patmawati'] },
    { key: 'operator', kata: ['operator', 'dtks', 'dtsn', 'desil', 'adri'] },
    { key: 'kadus_ujung_padang', kata: ['ujung padang', 'kamaruddin'] },
    { key: 'kadus_1', kata: ['kadus 1', 'kadus i', 'kadus satu', 'dusun 1', 'dusun i', 'dusun satu', 'balai jering 1', 'asdar ahmadi', 'adar'] },
    { key: 'kadus_2', kata: ['kadus 2', 'kadus ii', 'kadus dua', 'dusun 2', 'dusun ii', 'dusun dua', 'balai jering 2', 'irwansyah'] },
    { key: 'kadus_3', kata: ['kadus 3', 'kadus iii', 'kadus tiga', 'dusun 3', 'dusun iii', 'dusun tiga', 'balai jering 3', 'sri ayu amelia', 'sri ayu'] },
    { key: 'kadus_4', kata: ['kadus 4', 'kadus iv', 'kadus empat', 'dusun 4', 'dusun iv', 'dusun empat', 'balai jering 4', 'badri'] },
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
  ambilKataDariKamusOcu();
  modeBahasa[pengirim] = 'ocu';
  return true;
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
        laporanMap[msgId] = { no
