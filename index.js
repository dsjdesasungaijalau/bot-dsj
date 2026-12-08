const express = require('express');
const axios = require('axios');
const fs = require('fs');
const app = express();
app.use(express.json());

const VERIFY_TOKEN = process.env.VERIFY_TOKEN;
const WHATSAPP_TOKEN = process.env.WHATSAPP_TOKEN;
const PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_ID;
const NO_BOS = process.env.NO_BOS;
const NO_KANTOR = process.env.NO_KANTOR;

// NARIK FILE - KALO 1 FILE RUSAK, YANG LAIN TETAP JALAN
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
let pending = null;
function bisaKirimGratis(no) {
  if (!lastChatWarga[no]) return false;
  return (Date.now() - lastChatWarga[no]) < 24 * 60 * 60 * 1000;
}

async function kirim(no, teks) {
  console.log("Mau kirim ke " + no + " : " + teks.substring(0, 50));
  try {
    let hasil = await axios.post(`https://graph.facebook.com/v21.0/${PHONE_NUMBER_ID}/messages`, {
      messaging_product: "whatsapp", to: no, type: "text", text: { body: teks }
    }, { headers: { Authorization: `Bearer ${WHATSAPP_TOKEN}` } });
    console.log("Berhasil kirim ke " + no);
  } catch (e) { console.log("Gagal kirim:", e.response?.data || e.message); }
}

function ambilIsi(isi) {
  if (!isi) return null;
  if (typeof isi === 'string') return isi;
  if (isi.jawab) return isi.jawab;
  if (isi.menu) return isi.menu;
  if (isi.teks) return isi.teks;
  if (isi.text) return isi.text;
  if (Array.isArray(isi)) {
    for (let x of isi) { let h = ambilIsi(x); if (h) return h; }
    return null;
  }
  if (typeof isi === 'object') {
    for (let k of Object.keys(isi)) {
      if (typeof isi[k] === 'string') return isi[k];
      if (typeof isi[k] === 'object') { let d = ambilIsi(isi[k]); if (d) return d; }
    }
  }
  return null;
}

app.get('/webhook', (req, res) => {
  if (req.query['hub.mode'] === 'subscribe' && req.query['hub.verify_token'] === VERIFY_TOKEN) res.status(200).send(req.query['hub.challenge']);
  else res.sendStatus(403);
});

app.post('/webhook', async (req, res) => {
  res.sendStatus(200);
  try {
    const msg = req.body.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
    if (!msg) {
      console.log("Webhook masuk tapi bukan pesan");
      return;
    }
    const pengirim = msg.from;
    console.log("PESAN MASUK dari " + pengirim + " : " + (msg.text?.body || "bukan teks"));
    lastChatWarga[pengirim] = Date.now();
    if (!msg.text) return;
    let pesan = msg.text.body.trim();
    let kecil = pesan.toLowerCase();

    if (pengirim === NO_BOS && kecil === "lanjut kirim" && pending) {
      let p = pending; pending = null;
      return kirim(p.no, `Hasil cek desil kamu: DESIL ${p.desil}`);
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
        return kirim(pengirim, `STOP BOS! ${noWarga} udah lewat 24 jam. Ketik: lanjut kirim / batal kirim`);
      }
    }

    // MENU - NARIK DARI menu.js
    if (["halo","hai","hello","hallo","assalamualaikum","menu","mulai"].includes(kecil)) {
      if (DAUN.menu) {
        if (typeof DAUN.menu === 'function') return kirim(pengirim, await DAUN.menu(pesan, pengirim, { kirim, NO_BOS, NO_KANTOR }));
        let t = ambilIsi(DAUN.menu);
        if (t) return kirim(pengirim, t);
      }
      // KALO menu.js GAGAL KETARIK, KIRIM INI BIAR GAK DIEM
      return kirim(pengirim, "Halo! Bot hidup. Menu lagi error, tapi bot jalan. Cek menu.js ya Bos.");
    }

    // FILE LAIN - dtks, pelayanan, posyandu, surat
    for (let nama of Object.keys(DAUN)) {
      if (nama === 'menu') continue;
      if (kecil.includes(nama)) {
        let isi = DAUN[nama];
        if (typeof isi === 'function') return kirim(pengirim, await isi(pesan, pengirim, { kirim, NO_BOS, NO_KANTOR }));
        let t = ambilIsi(isi);
        if (t) return kirim(pengirim, t);
      }
    }

    // KALO GAK KETEMU FILE APAPUN, JANGAN DIEM, BALES INI BIAR KETAUAN BOT HIDUP
    return kirim(pengirim, "Maaf, saya tidak menemukan menu itu. Ketik Menu untuk lihat daftar.");

  } catch (e) { console.log("ERROR WEBHOOK: " + e.message); }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log("Bot jalan di port " + PORT));