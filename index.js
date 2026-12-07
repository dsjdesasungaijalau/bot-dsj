const express = require('express');
const axios = require('axios');
const fs = require('fs');
const app = express();
app.use(express.json());

// ENV - SAMA PERSIS KAYAK DI RENDER LU
const VERIFY_TOKEN = process.env.VERIFY_TOKEN;
const WHATSAPP_TOKEN = process.env.WHATSAPP_TOKEN;
const PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_ID;
const NO_BOS = process.env.NO_BOS;
const NO_KANTOR = process.env.NO_KANTOR;

// AUTO NARIK - BUKA
const DAUN = {};
for (let file of fs.readdirSync(__dirname).filter(f => f.endsWith('.js') && f !== 'index.js')) {
  try {
    DAUN[file.replace('.js', '')] = require('./' + file);
    console.log("Auto narik: " + file);
  } catch (e) {
    console.log("Gagal narik: " + file + " - " + e.message);
  }
}
// AUTO NARIK - TUTUP

// SATPAM 24 JAM
let lastChatWarga = {};
let pending = null;
function bisaKirimGratis(no) {
  if (!lastChatWarga[no]) return false;
  return (Date.now() - lastChatWarga[no]) < 24 * 60 * 60 * 1000;
}

// OTAK - KIRIM
async function kirim(no, teks) {
  try {
    await axios.post(`https://graph.facebook.com/v21.0/${PHONE_NUMBER_ID}/messages`, {
      messaging_product: "whatsapp", to: no, type: "text", text: { body: teks }
    }, { headers: { Authorization: `Bearer ${WHATSAPP_TOKEN}` } });
  } catch (e) { console.log("Gagal kirim:", e.response?.data || e.message); }
}

// OTAK - AI
async function jawabAI(pesan) {
  try {
    const r = await axios.post(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`, {
      contents: [{ parts: [{ text: `Kamu pegawai Digital Sungai Jalau yang sabar. Jawab warga ini sopan, singkat max 3 kalimat, jangan ngarang desil/surat. Pesan: "${pesan}"` }] }]
    });
    return r.data.candidates[0].content.parts[0].text;
  } catch (e) {
    console.log("AI error:", e.message);
    return "Maaf ya, boleh ulangi pelan-pelan mau urus apa?";
  }
}

// OTAK - AMBIL ISI DAUN, SEMUA FORMAT KE-BACA
function ambilIsi(isi) {
  if (!isi) return null;
  if (typeof isi === 'string') return isi;
  if (isi.jawab) return isi.jawab;
  if (isi.menu) return isi.menu;
  if (isi.teks) return isi.teks;
  if (isi.text) return isi.text;
  if (Array.isArray(isi)) {
    for (let item of isi) {
      let hasil = ambilIsi(item);
      if (hasil) return hasil;
    }
    return null;
  }
  if (typeof isi === 'object') {
    for (let k of Object.keys(isi)) {
      if (typeof isi[k] === 'string') return isi[k];
      if (typeof isi[k] === 'object') {
        let dalam = ambilIsi(isi[k]);
        if (dalam) return dalam;
      }
    }
  }
  return null;
}

app.get('/webhook', (req, res) => {
  if (req.query['hub.mode'] === 'subscribe' && req.query['hub.verify_token'] === VERIFY_TOKEN) res.status(200).send(req.query['hub.challenge']);
  else res.sendStatus(403);
});

app.post('/webhook', async (req,