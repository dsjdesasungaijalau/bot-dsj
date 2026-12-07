// index.js - DIGITAL SUNGAI JALAU - FINAL
// OTAK UTAMA BOT - NYAMBUNG KE WA API + GEMINI
const express = require('express');
const app = express();
app.use(express.json());

const TOKEN = process.env.WA_TOKEN;
const PHONE_ID = process.env.WHATSAPP_PHONE_ID;
const VERIFY_TOKEN = process.env.VERIFY_TOKEN || "bot-dsj-123";
const GEMINI_KEY = process.env.GEMINI_KEY;

const { kirimMenu, kirimMenuSurat, kirimMenuDTKS, kirimMenuPosyandu, kirimMenuPelayanan } = require('./menu.js');
const { prosesSurat } = require('./surat.js');
const { prosesDTKS } = require('./dtks.js');
const { prosesPosyandu } = require('./posyandu.js');
const { prosesPelayanan } = require('./pelayanan.js');

let dataWarga = {};

// KIRIM PESAN KE WA API
async function kirimPesan(nomor, teks) {
  await fetch(`https://graph.facebook.com/v21.0/${PHONE_ID}/messages`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: nomor,
      type: 'text',
      text: { body: teks }
    })
  });
}

// AI GEMINI - KALO WARGA NGOMONG DI LUAR MENU
async function tanyaGemini(pesanWarga) {
  try {
    let res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: `Kamu admin Desa Sungai Jalau, Rumbia, Riau. Jawab singkat, ramah, bahasa Indonesia santai. Warga bilang: ${pesanWarga}. Kalau mau surat/DTKS/posyandu/pelayanan, arahkan ketik "halo" untuk menu.` }] }]
      })
    });
    let data = await res.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || "Maaf kak, coba ketik halo ya 🙏";
  } catch (e) { return "Maaf lagi gangguan sebentar 🙏 Coba ketik halo"; }
}

// VERIFIKASI WEBHOOK META
app.get('/webhook', (req, res) => {
  if (req.query['hub.mode'] === 'subscribe' && req.query['hub.verify_token'] === VERIFY_TOKEN) {
    res.status(200).send(req.query['hub.challenge']);
  } else res.sendStatus(403);
});

// TERIMA CHAT - SAMA PERSIS KAYAK INDEX.JS LAMA
app.post('/webhook', async (req, res) => {
  let pesan = req.body.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
  if (pesan) {
    let nomor = pesan.from;
    let teks = (pesan.text?.body || "").toLowerCase().trim();

    // MENU UTAMA
    if (teks === "halo" || teks === "menu" || teks === "hai" || teks === "assalamualaikum") {
      dataWarga[nomor] = { posisi: "menu" };
      await kirimMenu(nomor, kirimPesan);
      return res.sendStatus(200);
    }

    // PILIH MENU 1-4
    if (dataWarga[nomor]?.posisi === "menu") {
      if (teks === "1") { dataWarga[nomor].posisi = "surat"; await kirimMenuSurat(nomor, kirimPesan); return res.sendStatus(200); }
      if (teks === "2") { dataWarga[nomor].posisi = "dtks"; await kirimMenuDTKS(nomor, kirimPesan); return res.sendStatus(200); }
      if (teks === "3") { dataWarga[nomor].posisi = "posyandu"; await kirimMenuPosyandu(nomor, kirimPesan); return res.sendStatus(200); }
      if (teks === "4") { dataWarga[nomor].posisi = "pelayanan"; await kirimMenuPelayanan(nomor, kirimPesan); return res.sendStatus(200); }
    }

    // BALIK KE MENU
    if (teks === "0") {
      dataWarga[nomor].posisi = "menu";
      await kirimMenu(nomor, kirimPesan);
      return res.sendStatus(200);
    }

    // LEMPAR KE FILE MASING-MASING - SAMA KAYAK LAMA
    if (dataWarga[nomor]?.posisi === "surat") { await prosesSurat(teks, nomor, kirimPesan, dataWarga); return res.sendStatus(200); }
    if (dataWarga[nomor]?.posisi === "dtks") { await prosesDTKS(teks, nomor, kirimPesan, dataWarga); return res.sendStatus(200); }
    if (dataWarga[nomor]?.posisi === "posyandu") { await prosesPosyandu(teks, nomor, kirimPesan, dataWarga); return res.sendStatus(200); }
    if (dataWarga[nomor]?.posisi === "pelayanan") { await prosesPelayanan(teks, nomor, kirimPesan, dataWarga); return res.sendStatus(200); }

    // KALO BUKAN MENU, KASIH KE GEMINI
    let jawabanAI = await tanyaGemini(teks);
    await kirimPesan(nomor, jawabanAI + "\n\nKetik *halo* untuk liat menu ya kak 🙏");
  }
  res.sendStatus(200);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`DSJ JALAN DI PORT ${PORT}`));