// index.js - DIGITAL SUNGAI JALAU - FULL TANPA AI
const express = require('express');
const axios = require('axios');
const app = express();
app.use(express.json());

const TOKEN = process.env.TOKEN;
const VERIFY = process.env.VERIFY_TOKEN;
const NO_BOS = process.env.NO_BOS;
const NO_KANTOR = process.env.NO_KANTOR;
const PHONE_ID = process.env.PHONE_NUMBER_ID;

// CEK TOKEN PAS BOT NYALA
console.log('=== CEK ENV ===');
console.log('TOKEN ada?', TOKEN ? 'ADA, panjang: ' + TOKEN.length : 'KOSONG!');
console.log('PHONE_ID:', PHONE_ID || 'KOSONG!');
console.log('VERIFY:', VERIFY ? 'ADA' : 'KOSONG!');
console.log('===============');

let menuMod = {};
let suratMod = {};
let dtksMod = {};
let posyanduMod = {};
let pelayananMod = {};
try { menuMod = require('./menu.js'); } catch(e) { console.log('menu.js belum ada'); }
try { suratMod = require('./surat.js'); } catch(e) { console.log('surat.js belum ada'); }
try { dtksMod = require('./dtks.js'); } catch(e) { console.log('dtks.js belum ada'); }
try { posyanduMod = require('./posyandu.js'); } catch(e) { console.log('posyandu.js belum ada'); }
try { pelayananMod = require('./pelayanan.js'); } catch(e) { console.log('pelayanan.js belum ada'); }

const state = {};

async function kirimPesan(ke, teks) {
  try {
    await axios.post(`https://graph.facebook.com/v21.0/${PHONE_ID}/messages`, {
      messaging_product: 'whatsapp',
      to: ke,
      type: 'text',
      text: { body: teks }
    }, { headers: { Authorization: `Bearer ${TOKEN}` } });
  } catch(e) { 
    console.log('Gagal kirim:', e.response?.data?.error?.message || e.message);
    console.log('Kode error:', e.response?.data?.error?.code);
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

    if (['halo','hai','hi','assalamualaikum','menu','0','kembali'].includes(teksLower) || teks === '0') {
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

    if (s.menu === 'dtks_desil') {
      await dtksMod.prosesDTKS(dari, teks, 'CEK DESIL', kirimPesan, NO_BOS, NO_KANTOR);
      state[dari] = { menu: 'utama' };
      return;
    }
    if (s.menu === 'dtks_daftar') {
      await dtksMod.prosesDTKS(dari, teks, 'CEK DAFTAR DTKS', kirimPesan, NO_BOS, NO_KANTOR);
      state[dari] = { menu: 'utama' };
      return;
    }

    if (s.menu === 'posyandu' && posyanduMod.handlePosyandu) {
      await posyanduMod.handlePosyandu(dari, teks, state, kirimPesan, NO_BOS, NO_KANTOR, kirimMenuUtama);
      return;
    }
    if (s.menu === 'pelayanan' && pelayananMod.handlePelayanan) {
      await pelayananMod.handlePelayanan(dari, teks, state, kirimPesan, NO_BOS, NO_KANTOR, kirimMenuUtama);
      return;
    }

    await kirimMenuUtama(dari);
    state[dari] = { menu: 'utama' };

  } catch(e) { console.log('Error webhook:', e.message); }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Bot jalan di port ' + PORT));