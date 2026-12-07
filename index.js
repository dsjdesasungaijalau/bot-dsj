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

// ===== AUTO NARIK - INI YANG LU MAU =====
// Dia baca folder ini, narik semua .js kecuali index.js
// File lain GAK DIGANGGU, cuma dibaca
const DAUN = {};
for (let file of fs.readdirSync(__dirname).filter(f => f.endsWith('.js') && f !== 'index.js')) {
  try {
    DAUN[file.replace('.js','')] = require('./' + file);
    console.log("Auto narik OK: " + file);
  } catch (e) {
    console.log("Auto narik GAGAL: " + file + " | " + e.message);
    // Kalo file itu error, DAUN nya kosong, tapi bot JANGAN MATI, lanjut aja
  }
}

// SATPAM 24 JAM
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
  } catch (e) { console.log("Gagal kirim:", e.response?.data || e.message); }
}

async function jawabAI(pesan) {
  try {
    const r = await axios.post(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`, {
      contents: [{ parts: [{ text: `Kamu pegawai Digital Sungai Jalau yang sabar. Jawab sopan, singkat max 3 kalimat, jangan ngarang desil/surat. Pesan: "${pesan}"` }] }]
    });
    return r.data.candidates[0].content.parts[0].text;
  } catch (e) {
    console.log("AI error:", e.message);
    return null; // Kalo AI error, balikin null, JANGAN balas "Maaf ya..."
  }
}

// FUNGSI AMBIL ISI DAUN - SEMUA FORMAT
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
    if (!msg) return;
    const pengirim = msg.from;
    lastChatWarga[pengirim] = Date.now();
    if (!msg.text) return;
    let pesan = msg.text.body.trim();
    let kecil = pesan.toLowerCase();

    // SATPAM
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

    // OTAK - LANGKAH 1: COBA DAUN AUTO DULU
    // Kalo warga ketik "menu" / "hello", coba DAUN.menu dulu
    if (["halo","hai","hello","hallo","assalamualaikum","menu","mulai"].includes(kecil)) {
      if (DAUN.menu) {
        if (typeof DAUN.menu === 'function') return kirim(pengirim, await DAUN.menu(pesan, pengirim, { kirim, NO_BOS, NO_KANTOR }));
        let t = ambilIsi(DAUN.menu);
        if (t) return kirim(pengirim, t);
      }
      // Kalo DAUN.menu gagal / kosong, JANGAN ke AI, pake MENU CADANGAN di bawah
    } else {
      for (let nama of Object.keys(DAUN)) {
        if (kecil.includes(nama)) {
          let isi = DAUN[nama];
          if (typeof isi === 'function') return kirim(pengirim, await isi(pesan, pengirim, { kirim, NO_BOS, NO_KANTOR }));
          let t = ambilIsi(isi);
          if (t) return kirim(pengirim, t);
        }
      }
    }

    // OTAK - LANGKAH 2: MENU CADANGAN (MENU LAMA JAM 21.00) - INI KUNCINYA
    // Kalo AUTO gagal, pake ini, jadi bot GAK PERNAH balas "Maaf ya..."
    if (pesanKecilIncludes(kecil, "surat")) return kirim(pengirim, "Untuk surat, datang ke Kantor Desa Sungai Jalau bawa KTP & KK.");
    if (kecil.includes("posyandu") || kecil.includes("jadwal")) return kirim(pengirim, "Jadwal Posyandu: Selasa jam 9 di Balai Desa Sungai Jalau.");
    if (kecil.includes("pelayanan") || kecil.includes("kantor")) return kirim(pengirim, "Pelayanan Kantor: Senin - Jumat jam 08.00 - 14.00. Mau urus apa? Ketik: surat / desil / posyandu");
    if (kecil.includes("dtks") || kecil.includes("desil")) return kirim(pengirim, "Untuk cek desil, kirim No KK kamu. Contoh: 140101xxxxxx");
    if (["halo","hai","hello","hallo","assalamualaikum","menu","mulai"].includes(kecil)) return kirim(pengirim, "Halo! Selamat datang di Digital Sungai Jalau. Mau tanya surat, jadwal posyandu, atau cek desil? Silahkan ketik aja.");

    // OTAK - LANGKAH 3: BARU KE AI, KALO DAUN + CADANGAN GAK KETEMU
    let jawabanAI = await jawabAI(pesan);
    if (jawabanAI) return kirim(pengirim, jawabanAI);
    // Kalo AI juga error, balas menu cadangan, JANGAN "Maaf ya..."
    return kirim(pengirim, "Halo! Selamat datang di Digital Sungai Jalau. Mau tanya surat, jadwal posyandu, atau cek desil? Silahkan ketik aja.");

  } catch (e) { console.log(e); }
});

function pesanKecilIncludes(kecil, kata) { return kecil.includes(kata); }

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log("Bot jalan di port " + PORT));