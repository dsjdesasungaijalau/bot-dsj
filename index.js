// index.js - Bot Desa Sungai Jalau - FINAL - Manggil Semua File
const express = require('express');
const axios = require('axios');
const fs = require('fs');
const app = express();
app.use(express.json());

// --- ENV RENDER LU ---
const NO_BOS = process.env.NO_BOS || "6282283740582";
const NO_KANTOR = process.env.NO_KANTOR || "";
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const VERIFY_TOKEN = process.env.VERIFY_TOKEN || "bintangkece10";
const WA_TOKEN = process.env.WHATSAPP_TOKEN || "";
const PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_ID || "";

// --- PANGGIL SEMUA FILE .JS - AMAN, PAKE TRY-CATCH ---
function loadModul(nama) {
  try { return require(`./${nama}`); } catch (e) { console.log(`Modul ${nama} gak kepanggil / format beda:`, e.message); return null; }
}
const modMenu = loadModul('menu.js');
const modPelayanan = loadModul('pelayanan.js');
const modSurat = loadModul('surat.js');
const modDtks = loadModul('dtks.js');
const modPosyandu = loadModul('posyandu.js');
const modAi = loadModul('ai.js');
const modFallback = loadModul('llmfallback.js');

// --- BACA SEMUA FILE DATA ---
function bacaJSON(file, def) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return def; } }
function bacaTxt(file) { try { return fs.readFileSync(file, 'utf8'); } catch { return ""; } }
function bacaKamus() {
  let map = {};
  try {
    let txt = bacaTxt('kamusocu.txt');
    txt.split('\n').forEach(line => {
      line = line.trim();
      if (!line || line.startsWith('#')) return;
      let parts = line.split('=');
      if (parts.length >= 2) map[parts[0].trim().toLowerCase()] = parts[1].split('|')[0].trim().toLowerCase();
    });
  } catch {}
  return map;
}
let sinonim = bacaJSON('sinonimkata.json', {});
let namaNomor = bacaJSON('nama_nomor.json', {});
let perangkat = bacaJSON('perangkat.json', {});
let profilDesa = bacaJSON('profildesa.json', {});
let kamus = bacaKamus();
let pengetahuan = bacaTxt('pengetahuan.txt');
function reloadAll() {
  sinonim = bacaJSON('sinonimkata.json', {});
  namaNomor = bacaJSON('nama_nomor.json', {});
  perangkat = bacaJSON('perangkat.json', {});
  profilDesa = bacaJSON('profildesa.json', {});
  kamus = bacaKamus();
  pengetahuan = bacaTxt('pengetahuan.txt');
}
function normalNomor(no) {
  no = String(no).replace(/[^0-9]/g, '');
  if (no.startsWith('0')) no = '62' + no.slice(1);
  return no;
}
function simpanJSON(file, data) { fs.writeFileSync(file, JSON.stringify(data, null, 2)); }
let modeTambah = {};

// --- COBA PANGGIL MODUL, KALO GAK BISA, BALIKIN NULL BIAR GAK CRASH ---
async function cobaModul(mod, textIndo, textRaw, ctx) {
  if (!mod) return null;
  try {
    // Bentuk 1: module.exports = async function(text, ctx)
    if (typeof mod === 'function') {
      let r = await mod(textIndo, ctx);
      if (typeof r === 'string' && r.trim()) return r;
      if (r && r.text) return r.text;
    }
    // Bentuk 2: module.exports = { handle, handleMessage, getMenu, ... }
    for (let key of ['handle', 'handleMessage', 'getMenu', 'getResponse', 'jawab', 'run', 'execute']) {
      if (typeof mod[key] === 'function') {
        let r = await mod[key](textIndo, ctx);
        if (typeof r === 'string' && r.trim()) return r;
        if (r && r.text) return r.text;
      }
    }
    // Bentuk 3: module.exports = { menu: "teks", ... } -> string langsung
    if (typeof mod === 'string' && mod.trim()) return mod;
    if (mod.menu && typeof mod.menu === 'string') return mod.menu;
    if (mod.text && typeof mod.text === 'string') return mod.text;
  } catch (e) { console.log('Modul error:', e.message); }
  return null;
}

async function kirimWA(ke, teks) {
  try {
    await axios.post(`https://graph.facebook.com/v21.0/${PHONE_NUMBER_ID}/messages`, {
      messaging_product: "whatsapp", to: ke, text: { body: teks }
    }, { headers: { Authorization: `Bearer ${WA_TOKEN}`, 'Content-Type': 'application/json' } });
  } catch (e) { console.log('Gagal kirim:', e.response?.data || e.message); }
}

async function tanyaGemini(pesan, nama) {
  try {
    const res = await axios.post(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`, {
      contents: [{ parts: [{ text: `Kamu adalah Bot Desa Sungai Jalau, bahasa Ocu Kampar, sopan, singkat. Profil Desa: ${JSON.stringify(profilDesa).slice(0,1000)}. Pengetahuan: ${pengetahuan.slice(0,2000)}. Nama lawan bicara: ${nama}. Pesan: ${pesan}` }] }]
    });
    return res.data.candidates?.[0]?.content?.parts?.[0]?.text || null;
  } catch (e) { console.log('Gemini error:', e.message); return null; }
}

app.get('/webhook', (req, res) => {
  if (req.query['hub.mode'] === 'subscribe' && req.query['hub.verify_token'] === VERIFY_TOKEN) res.status(200).send(req.query['hub.challenge']);
  else res.sendStatus(403);
});

app.post('/webhook', async (req, res) => {
  res.sendStatus(200);
  try {
    const msg = req.body.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
    if (!msg || msg.type !== 'text') return;
    reloadAll();
    const pengirim = normalNomor(msg.from);
    const isBos = pengirim === normalNomor(NO_BOS);
    const textRaw = msg.text.body.trim();
    const text = textRaw.toLowerCase();
    const namaPenyapa = namaNomor[pengirim] || "Bapak/Ibu";
    const sapaan = namaNomor[pengirim] ? `Halo ${namaPenyapa}` : `Halo Bapak/Ibu`;
    const kirim = (t) => kirimWA(msg.from, t);
    const ctx = { from: msg.from, pengirim, nama: namaPenyapa, sapaan, perangkat, profilDesa, pengetahuan, kirim };

    // === 3 TAMBAH OTAK - CUMA NO_BOS - TETEP JALAN ===
    if (isBos && text.startsWith('tambah nama ')) {
      let sisa = textRaw.slice('tambah nama '.length).trim();
      let parts = sisa.split(/\s+/);
      let nomorTarget = normalNomor(parts[0] || '');
      let namaTarget = sisa.slice(parts[0].length).trim();
      if (!nomorTarget || nomorTarget.length < 10 || !namaTarget) { await kirim(`Format salah Bos.\nContoh: tambah nama 6281234567890 Kades Terbaik`); return; }
      namaNomor[nomorTarget] = namaTarget;
      simpanJSON('nama_nomor.json', namaNomor);
      await kirim(`✅ Berhasil Bos:\nNomor: ${nomorTarget}\nNama: ${namaTarget}`);
      return;
    }
    if (isBos && text === 'tambah panggilan') { modeTambah[pengirim] = 'panggilan'; await kirim(`🧠 TAMBAH PANGGILAN\nKetik: Kata = Panggilan\nContoh: Badri = Cu Bad\nKetik 0 untuk batal.`); return; }
    if (isBos && text === 'tambah bahasa ocu') { modeTambah[pengirim] = 'bahasa ocu'; await kirim(`🧠 TAMBAH BAHASA OCU\nKetik: Kata Ocu = Arti\nContoh: ancak = cantik\nKetik 0 untuk batal.`); return; }
    if (isBos && modeTambah[pengirim]) {
      if (text === '0' || text === 'batal') { delete modeTambah[pengirim]; await kirim(`Oke Bos, dibatalin.`); return; }
      if (!textRaw.includes('=')) { await kirim(`Format salah Bos, harus pake =\nContoh: ancak = cantik`); return; }
      let [k, v] = textRaw.split('='); k = k.trim(); v = v.trim();
      if (modeTambah[pengirim] === 'panggilan') {
        sinonim[k.toLowerCase()] = v; simpanJSON('sinonimkata.json', sinonim);
        await kirim(`✅ Ditambah Bos:\n${k} = ${v}`);
      } else {
        let isi = ''; try { isi = fs.readFileSync('kamusocu.txt', 'utf8'); } catch {}
        if (isi && !isi.endsWith('\n')) isi += '\n';
        isi += `${k.toLowerCase()} = ${v.toLowerCase()}\n`;
        fs.writeFileSync('kamusocu.txt', isi);
        await kirim(`✅ Ditambah Bos:\n${k} = ${v}`);
      }
      return;
    }
    if (!isBos && (text === 'tambah panggilan' || text === 'tambah bahasa ocu' || text.startsWith('tambah nama '))) { await kirim(`Maaf, fitur ini cuma untuk Admin.`); return; }

    // Terjemah Ocu + Sinonim
    let textIndo = text;
    Object.keys(kamus).sort((a,b)=>b.length-a.length).forEach(k => { textIndo = textIndo.split(k).join(kamus[k]); });
    Object.keys(sinonim).sort((a,b)=>b.length-a.length).forEach(k => { textIndo = textIndo.split(k.toLowerCase()).join(String(sinonim[k]).toLowerCase()); });

    // === ROUTER - MANGGIL SEMUA FILE ===
    let jawab = null;

    // 1. menu.js - kalo ketik menu / halo / hai
    if (textIndo.includes('menu') || textIndo.includes('halo') || textIndo.includes('hai')) {
      jawab = await cobaModul(modMenu, textIndo, textRaw, ctx);
      if (!jawab) jawab = `${sapaan}, ada yang bisa awak bantu?\n\nKetik:\n1. Menu\n2. Surat\n3. Pelayanan\n4. DTKS\n5. Posyandu\n6. Profil Desa\n7. Perangkat`;
    }
    // 2. surat.js
    else if (textIndo.includes('surat') || textIndo.includes('surat keterangan') || textIndo.includes('sku') || textIndo.includes('skck') || textIndo.includes('domisili')) {
      jawab = await cobaModul(modSurat, textIndo, textRaw, ctx);
    }
    // 3. pelayanan.js
    else if (textIndo.includes('pelayanan') || textIndo.includes('layanan') || textIndo.includes('administrasi')) {
      jawab = await cobaModul(modPelayanan, textIndo, textRaw, ctx);
    }
    // 4. dtks.js
    else if (textIndo.includes('dtks') || textIndo.includes('bansos') || textIndo.includes('bantuan') || textIndo.includes('pkh') || textIndo.includes('bpnt')) {
      jawab = await cobaModul(modDtks, textIndo, textRaw, ctx);
    }
    // 5. posyandu.js
    else if (textIndo.includes('posyandu') || textIndo.includes('imunisasi') || textIndo.includes('balita') || textIndo.includes('ibu hamil') || textIndo.includes('kesehatan')) {
      jawab = await cobaModul(modPosyandu, textIndo, textRaw, ctx);
    }
    // 6. perangkat.json + profildesa.json - kalo nanya perangkat / profil
    else if (textIndo.includes('perangkat') || textIndo.includes('kades') || textIndo.includes('kadus') || textIndo.includes('kepala')) {
      jawab = `${sapaan}, ini daftar perangkat Desa Sungai Jalau:\n\n${JSON.stringify(perangkat, null, 2)}`;
    }
    else if (textIndo.includes('profil') || textIndo.includes('desa') || textIndo.includes('sungai jalau')) {
      jawab = `${sapaan}, ini Profil Desa Sungai Jalau:\n\n${JSON.stringify(profilDesa, null, 2)}`;
    }

    // 7. ai.js - kalo ada, coba dulu sebelum Gemini
    if (!jawab && modAi) {
      jawab = await cobaModul(modAi, textIndo, textRaw, ctx);
    }
    // 8. Gemini + pengetahuan.txt
    if (!jawab) {
      jawab = await tanyaGemini(textIndo, namaPenyapa);
    }
    // 9. llmfallback.js - kalo Gemini gagal
    if (!jawab && modFallback) {
      jawab = await cobaModul(modFallback, textIndo, textRaw, ctx);
    }
    if (!jawab) jawab = `${sapaan}, maaf awak belum ngerti. Cubo ketik Menu.`;
    await kirim(jawab);
  } catch (e) { console.log('Error:', e.message); }
});

app.get('/', (req, res) => res.send('Bot Desa Sungai Jalau Jalan Bos!'));
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`✅ BOT JALAN DI PORT ${PORT}`));