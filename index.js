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

// NARIK AUTO - GAK ADA ISI menu.js DI SINI, CUMA NARIK FILE NYA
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
  try {
    await axios.post(`https://graph.facebook.com/v21.0/${PHONE_NUMBER_ID}/messages`, {
      messaging_product: "whatsapp", to: no, type: "text", text: { body: teks }
    }, { headers: { Authorization: `Bearer ${WHATSAPP_TOKEN}` } });
    console.log("Berhasil kirim ke " + no);
  } catch (e) { console.log("Gagal kirim:", e.response?.data || e.message); }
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
    if (!msg) return;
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

    // NARIK AUTO menu.js LU - FORMAT kirimMenu
    if (["halo","hai","hello","hallo","assalamualaikum","menu","mulai","0"].includes(kecil)) {
      if (DAUN.menu && DAUN.menu.kirimMenu) {
        return await DAUN.menu.kirimMenu(pengirim, kirim);
      }
      if (DAUN.menu && typeof DAUN.menu === 'function') {
        return kirim(pengirim, await DAUN.menu(pesan, pengirim, { kirim, NO_BOS, NO_KANTOR }));
      }
      let t = ambilIsi(DAUN.menu);
      if (t) return kirim(pengirim, t);
      return kirim(pengirim, "Halo! Bot hidup. Menu lagi error.");
    }

    // ANGKA 1-4 - NARIK AUTO DARI menu.js LU JUGA
    if (DAUN.menu) {
      if (kecil === "1" && DAUN.menu.kirimMenuSurat) return await DAUN.menu.kirimMenuSurat(pengirim, kirim);
      if (kecil === "2" && DAUN.menu.kirimMenuDTKS) return await DAUN.menu.kirimMenuDTKS(pengirim, kirim);
      if (kecil === "3" && DAUN.menu.kirimMenuPosyandu) return await DAUN.menu.kirimMenuPosyandu(pengirim, kirim);
      if (kecil === "4" && DAUN.menu.kirimMenuPelayanan) return await DAUN.menu.kirimMenuPelayanan(pengirim, kirim);
    }

    // NARIK AUTO FILE LAIN - dtks, pelayanan, posyandu, surat
    for (let nama of Object.keys(DAUN)) {
      if (nama === 'menu') continue;
      if (kecil.includes(nama)) {
        let isi = DAUN[nama];
        if (typeof isi === 'object') {
          for (let fn of Object.keys(isi)) {
            if (typeof isi[fn] === 'function') {
              try { return await isi[fn](pengirim, kirim); } catch (e) {}
            }
          }
        }
        if (typeof isi === 'function') return kirim(pengirim, await isi(pesan, pengirim, { kirim, NO_BOS, NO_KANTOR }));
        let t = ambilIsi(isi);
        if (t) return kirim(pengirim, t);
      }
    }

    return kirim(pengirim, "Maaf, saya tidak menemukan menu itu. Ketik Menu untuk lihat daftar.");

  } catch (e) { console.log("ERROR WEBHOOK: " + e.message); }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log("Bot jalan di port " + PORT));