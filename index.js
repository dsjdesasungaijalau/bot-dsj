// index.js - DIGITAL SUNGAI JALAU - TERBARU
const express = require('express');
const axios = require('axios');
const app = express();
app.use(express.json());

// NAMA SESUAI RENDER LU - JANGAN DIGANTI LAGI
const TOKEN = process.env.WHATSAPP_TOKEN || process.env.TOKEN;
const VERIFY = process.env.VERIFY_TOKEN;
const PHONE_ID = process.env.WHATSAPP_PHONE_ID || process.env.PHONE_NUMBER_ID;
const NO_BOS = process.env.NO_BOS || process.env.WHATSAPP_NO_BOS || '';
const NO_KANTOR = process.env.NO_KANTOR || process.env.WHATSAPP_NO_KANTOR || '';

console.log('TOKEN kebaca?', TOKEN ? 'ADA, awal: ' + TOKEN.substring(0, 5) : 'KOSONG!');
console.log('PHONE_ID kebaca?', PHONE_ID ? 'ADA: ' + PHONE_ID : 'KOSONG!');

let menuMod = {};
let suratMod = {};
let dtksMod = {};
let posyanduMod = {};
let pelayananMod = {};
try { menuMod = require('./menu.js'); } catch(e) {}
try { suratMod = require('./surat.js'); } catch(e) {}
try { dtksMod = require('./dtks.js'); } catch(e) {}
try { posyanduMod = require('./posyandu.js'); } catch(e) {}
try { pelayananMod = require('./pelayanan.js'); } catch(e) {}

const state = {};

async function kirimPesan(ke, teks) {
  try {
    await axios.post(`https://graph.facebook.com/v21.0/${PHONE_ID}/messages`, {
      messaging_product: 'whatsapp',
      to: ke,
      type: 'text',
      text: { body: teks }
    }, { headers: { Authorization: `Bearer ${TOKEN}` } });
    console.log('BERHASIL KIRIM KE', ke);
  } catch(e) { 
    console.log('Gagal kirim:', e.response?.data?.error?.message || e.message);
  }
}

async function kirimMenuUtama(ke) {
  if (menuMod.kirimMenuUtama) return menuMod.kirimMenuUtama(ke, kirimPesan);
  await kirimPesan(ke, `Halo kak, selamat datang di DIGITAL SUNGAI JALAU 🙏

Pilih menu ya kak:
1. Surat
2. DTKS
3. Posyandu
4. Pelayanan

Ketik angka nya aja kak`);
}

app.get('/webhook', (req, res) => {
  if (req.query['hub.mode'] === 'subscribe' && req.query['hub.verify_token'] === VERIFY) {
    return res.status(200).send(req.query['hub.challenge']);
  }
  res.sendStatus(403);
});

app.post('/webhook', async (req, res) => {
  res.sendStatus(200);
  try {
    const msg = req.body.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
    if (!msg || msg.type !== 'text') return;
    const dari = msg.from;
    const teks = msg.text.body.trim();
    const teksLower = teks.toLowerCase();

    if (['halo','hai','hi','assalamualaikum','menu','kembali'].includes(teksLower) || teks === '0') {
      state[dari] = { menu: 'utama' };
      await kirimMenuUtama(dari);
      return;
    }

    const s = state[dari] || { menu: 'utama' };

    if (s.menu === 'utama') {
      if (teks === '1') {
        state[dari] = { menu: 'surat' };
        if (suratMod.kirimMenuSurat) await suratMod.kirimMenuSurat(dari, kirimPesan);
        else await kirimPesan(dari, 'Menu Surat belum dibuat');
        return;
      }
      if (teks === '2') {
        state[dari] = { menu: 'dtks' };
        if (dtksMod.kirimMenuDTKS) await dtksMod.kirimMenuDTKS(dari, kirimPesan);
        else await kirimPesan(dari, 'Menu DTKS belum dibuat');
        return;
      }
      if (teks === '3') {
        state[dari] = { menu: 'posyandu' };
        if (posyanduMod.kirimMenuPosyandu) await posyanduMod.kirimMenuPosyandu(dari, kirimPesan);
        else await kirimPesan(dari, 'Menu Posyandu belum dibuat');
        return;
      }
      if (teks === '4') {
        state[dari] = { menu: 'pelayanan' };
        if (pelayananMod.kirimMenuPelayanan) await pelayananMod.kirimMenuPelayanan(dari, kirimPesan);
        else await kirimPesan(dari, 'Menu Pelayanan belum dibuat');
        return;
      }
      await kirimMenuUtama(dari);
      return;
    }

    if (s.menu === 'surat') {
      if (suratMod.handleSurat) {
        await suratMod.handleSurat(dari, teks, state, kirimPesan, NO_BOS, NO_KANTOR, kirimMenuUtama);
        return;
      }
      await kirimPesan(dari, 'Menu Surat belum dibuat, ketik 0');
      return;
    }

    if (s.menu === 'dtks') {
      if (teks === '1') {
        state[dari] = { menu: 'dtks_desil' };
        await dtksMod.tanyaDesil(dari, kirimPesan);
        return;
      }
      if (teks === '2') {
        state[dari] = { menu: 'dtks_daftar' };
        await dtksMod.tanyaDaftarDTKS(dari, kirimPesan);
        return;
      }
      await dtksMod.kirimMenuDTKS(dari, kirimPesan);
      return;
    }

    // FIX ERROR NIK: 2 - Kalo NIK nya pendek, jangan diteruskan
    if (s.menu === 'dtks_desil') {
      if (teks.length < 10) {
        await kirimPesan(dari, `NIK nya kurang lengkap kak, ketik NIK 16 digit ya kak 🙏
Contoh: 1234567890123456

Atau ketik 0 untuk kembali.`);
        return;
      }
      await dtksMod.prosesDTKS(dari, teks, 'CEK DESIL', kirimPesan, NO_BOS, NO_KANTOR);
      state[dari] = { menu: 'utama' };
      return;
    }
    if (s.menu === 'dtks_daftar') {
      if (teks.length < 10) {
        await kirimPesan(dari, `NIK nya kurang lengkap kak, ketik NIK 16 digit ya kak 🙏
Contoh: 1234567890123456

Atau ketik 0 untuk kembali.`);
        return;
      }
      await dtksMod.prosesDTKS(dari, teks, 'CEK DAFTAR DTKS', kirimPesan, NO_BOS, NO_KANTOR);
      state[dari] = { menu: 'utama' };
      return;
    }

    if (s.menu === 'posyandu' || s.menu === 'posyandu_daftar' || s.menu === 'posyandu_tanya') {
      if (posyanduMod.handlePosyandu) {
        await posyanduMod.handlePosyandu(dari, teks, state, kirimPesan, NO_BOS, NO_KANTOR, kirimMenuUtama);
        return;
      }
      await kirimPesan(dari, 'Menu Posyandu belum dibuat, ketik 0');
      return;
    }

    if (s.menu === 'pelayanan' || s.menu.startsWith('pelayanan_')) {
      if (pelayananMod.handlePelayanan) {
        await pelayananMod.handlePelayanan(dari, teks, state, kirimPesan, NO_BOS, NO_KANTOR, kirimMenuUtama);
        return;
      }
      await kirimPesan(dari, 'Menu Pelayanan belum dibuat, ketik 0');
      return;
    }

    await kirimMenuUtama(dari);
    state[dari] = { menu: 'utama' };

  } catch(e) { console.log('Error webhook:', e.message); }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Bot jalan di port ' + PORT));