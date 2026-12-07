const express = require('express');
const axios = require('axios');
const fs = require('fs');
const app = express();
app.use(express.json());

const VERIFY_TOKEN = "desa_sungai_jalau_123";
const WHATSAPP_TOKEN = process.env.WHATSAPP_TOKEN;
const PHONE_NUMBER_ID = process.env.PHONE_NUMBER_ID;
const NO_BOS = "6282283740582";
const NO_KANTOR = "6285181929306";

// ===== 1. AUTO NARIK - CUMA 7 BARIS =====
// BUKA
const DAUN = {};
for (let file of fs.readdirSync(__dirname).filter(f => f.endsWith('.js') && f !== 'index.js')) {
  DAUN[file.replace('.js','')] = require('./' + file);
}
// TUTUP

// ===== 2. SATPAM 24 JAM - CUMA CATAT JAM =====
let lastChatWarga = {};
let pending = null;
function bisaKirimGratis(no) {
  if (!lastChatWarga[no]) return false;
  return (Date.now() - lastChatWarga[no]) < 24*60*60*1000;
}

// ===== 3. OTAK - KIRIM + AI =====
async function kirim(no, teks) {
  await axios.post(`https://graph.facebook.com/v21.0/${PHONE_NUMBER_ID}/messages`, {
    messaging_product: "whatsapp", to: no, type: "text", text: { body: teks }
  }, { headers: { Authorization: `Bearer ${WHATSAPP_TOKEN}` } }).catch(e => console.log("Gagal kirim"));
}
async function jawabAI(pesan) {
  try {
    const r = await axios.post(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`, { contents: [{ parts: [{ text: `Kamu pegawai Digital Sungai Jalau yang sabar. Jawab warga ini sopan, singkat max 3 kalimat, jangan ngarang desil/surat. Pesan: "${pesan}"` }] }] });
    return r.data.candidates[0].content.parts[0].text;
  } catch (e) { return "Maaf ya, boleh ulangi pelan-pelan mau urus apa?"; }
}

app.get('/webhook', (req, res) => {
  if (req.query['hub.mode'] === 'subscribe' && req.query['hub.verify_token'] === VERIFY_TOKEN) res.status(200).send(req.query['hub.challenge']);
  else res.sendStatus(403);
});

app.post('/webhook', async (req, res) => {
  res.sendStatus(200);
  try {
    const msg = req.body.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
    if (!msg) return;
    const pengirim = msg.from;
    lastChatWarga[pengirim] = Date.now();
    if (!msg.text) return;
    let pesan = msg.text.body.trim();
    let kecil = pesan.toLowerCase();

    // SATPAM: kalo Bos mau kirim desil tapi udah lewat 24 jam, STOP dulu
    if (pengirim === NO_BOS && kecil === "lanjut kirim" && pending) { let p = pending; pending = null; return kirim(p.no, `Hasil cek desil kamu: DESIL ${p.desil} (dilanjutin Bos)`); }
    if (pengirim === NO_BOS && kecil === "batal kirim" && pending) { pending = null; return kirim(pengirim, "Siap Bos, dibatalin."); }
    if (pengirim === NO_BOS && kecil.startsWith("kirim desil")) {
      let parts = pesan.replace(/kirim desil/i, "").trim().split(/\s+/);
      let noWarga = parts[0].replace(/[^0-9]/g, ""); if (noWarga.startsWith("0")) noWarga = "62" + noWarga.slice(1);
      let desil = parseInt(parts[1]);
      if (!bisaKirimGratis(noWarga)) { pending = { no: noWarga, desil }; return kirim(pengirim, `⚠️ STOP BOS! ${noWarga} udah lewat 24 jam. Ketik: lanjut kirim / batal kirim`); }
    }

    // OTAK: cari daun yang namanya ada di pesan warga
    // Misal warga ketik "surat" -> auto narik DAUN.surat
    for (let nama of Object.keys(DAUN)) {
      if (kecil.includes(nama)) {
        let isi = DAUN[nama];
        if (typeof isi === 'string') return kirim(pengirim, isi);
        if (isi.jawab) return kirim(pengirim, isi.jawab);
        if (typeof isi === 'function') return kirim(pengirim, await isi(pesan, pengirim, { kirim, NO_BOS, NO_KANTOR }));
        if (isi.menu) return kirim(pengirim, isi.menu);
      }
    }
    if (["halo","hai","menu"].includes(kecil) && DAUN.menu) return kirim(pengirim, DAUN.menu.jawab || DAUN.menu);

    // Kalo gak ketemu daun, lempar ke AI
    return kirim(pengirim, await jawabAI(pesan));

  } catch (e) { console.log(e); }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log("Bot jalan di port " + PORT));