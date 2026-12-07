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
    console.log("Gagal narik: " + file);
  }
}
// AUTO NARIK - TUTUP
// Menu lu yang lama (menu.js, surat.js, dll) langsung ke-narik sendiri di sini
// Lu utak-atik file lain bebas, index.js gak perlu di-update lagi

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

// OTAK - AI (cuma jalan kalo gak ketemu di daun)
async function jawabAI(pesan) {
  try {
    const r = await axios.post(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`, {
      contents: [{ parts: [{ text: `Kamu pegawai Digital Sungai Jalau yang sabar. Jawab warga ini sopan, singkat max 3 kalimat, jangan ngarang desil/surat. Pesan: "${pesan}"` }] }]
    });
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

    // SATPAM: Bos lanjut / batal kirim desil
    if (pengirim === NO_BOS && kecil === "lanjut kirim" && pending) {
      let p = pending; pending = null;
      return kirim(p.no, `Hasil cek desil kamu: DESIL ${p.desil} (dilanjutin Bos)`);
    }
    if (pengirim === NO_BOS && kecil === "batal kirim" && pending) {
      pending = null; return kirim(pengirim, "Siap Bos, dibatalin.");
    }
    if (pengirim === NO_BOS && kecil.startsWith("kirim desil")) {
      let parts = pesan.replace(/kirim desil/i, "").trim().split(/\s+/);
      let noWarga = parts[0].replace(/[^0-9]/g, "");
      if (noWarga.startsWith("0")) noWarga = "62" + noWarga.slice(1);
      let desil = parseInt(parts[1]);
      if (!bisaKirimGratis(noWarga)) {
        pending = { no: noWarga, desil };
        return kirim(pengirim, `⚠️ STOP BOS! ${noWarga} udah lewat 24 jam. Ketik: lanjut kirim / batal kirim`);
      }
    }

    // OTAK: cari daun yang namanya ada di pesan warga
    // Menunya tetap yang lama, gak diubah, cuma ditarik otomatis
    for (let nama of Object.keys(DAUN)) {
      if (kecil.includes(nama)) {
        let isi = DAUN[nama];
        if (typeof isi === 'string') return kirim(pengirim, isi);
        if (isi.jawab) return kirim(pengirim, isi.jawab);
        if (typeof isi === 'function') return kirim(pengirim, await isi(pesan, pengirim, { kirim, NO_BOS, NO_KANTOR }));
        if (isi.menu) return kirim(pengirim, isi.menu);
        // Kalo isi daunnya object isinya banyak kunci, cari yang cocok
        for (let k of Object.keys(isi)) {
          if (typeof isi[k] === 'string' && kecil.includes(k)) return kirim(pengirim, isi[k]);
        }
      }
    }

    // Kalo ketik halo / hai / hello, tarik menu.js yang lama
    if (["halo", "hai", "hello", "assalamualaikum", "menu", "mulai"].includes(kecil)) {
      if (DAUN.menu) {
        if (typeof DAUN.menu === 'string') return kirim(pengirim, DAUN.menu);
        if (DAUN.menu.jawab) return kirim(pengirim, DAUN.menu.jawab);
        if (DAUN.menu.menu) return kirim(pengirim, DAUN.menu.menu);
      }
    }

    // Kalo gak ketemu di daun manapun, baru ke AI
    return kirim(pengirim, await jawabAI(pesan));

  } catch (e) { console.log(e); }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log("Bot jalan di port " + PORT));