// index.js - Bot Desa Sungai Jalau - FINAL - Manggil Semua File - ASIK, GAK KAKU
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

// --- PANGGIL SEMUA FILE .JS ---
function loadModul(nama) {
  try { return require(`./${nama}`); } catch (e) { console.log(`Modul ${nama} gak kepanggil:`, e.message); return null; }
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

function formatRapi(data) {
  if (Array.isArray(data)) return data.map((it, i) => {
    if (typeof it === 'string') return `${i+1}. ${it}`;
    return `${i+1}. ${it.nama || it.name || '-'}${it.jabatan ? ` - ${it.jabatan}` : ''}${it.no ? ` (${it.no})` : ''}`;
  }).join('\n');
  if (data && typeof data === 'object') {
    return Object.entries(data).map(([k, v]) => {
      if (typeof v === 'string') return `- ${k}: ${v}`;
      if (v && typeof v === 'object') return `- ${k}: ${v.nama || '-'}${v.no ? ` (${v.no})` : ''}`;
      return `- ${k}: ${v}`;
    }).join('\n');
  }
  return String(data);
}

async function cobaModul(mod, textIndo, textRaw, ctx) {
  if (!mod) return null;
  try {
    if (typeof mod === 'function') {
      let r = await mod(textIndo, ctx);
      if (typeof r === 'string' && r.trim()) return r;
      if (r && r.text) return r.text;
    }
    for (let key of ['handle', 'handleMessage', 'getMenu', 'getResponse', 'jawab', 'run', 'execute']) {
      if (typeof mod[key] === 'function') {
        let r = await mod[key](textIndo, ctx);
        if (typeof r === 'string' && r.trim()) return r;
        if (r && r.text) return r.text;
      }
    }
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

// --- PROMPT ASIK, GAK KAKU, GAK LEBAY ---
async function tanyaGemini(pesan, nama) {
  try {
    const res = await axios.post(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`, {
      contents: [{ parts: [{ text: `Kamu adalah teman ngobrol warga Desa Sungai Jalau yang asik, santai, sopan, tapi tidak kaku. Tugas kamu bantu warga soal layanan desa: surat, pelayanan, DTKS, Posyandu, profil desa, perangkat desa.

ATURAN:
1. Pakai Bahasa Indonesia campur sedikit bahasa Ocu Kampar yang natural, jangan berlebihan, jangan lebay katrok.
2. Kalau warga pakai bahasa Ocu / santai seperti "Mano ang" (dimana kamu), "Kocak", "Bikin sktm", kamu HARUS ngerti dan jawab nyambung. Jangan jawab "maaf belum memahami" atau "hubungi kantor desa" untuk obrolan santai.
3. Contoh yang asik:
   - Warga: "Mano ang" -> Kamu: "Halo, saya di sini. Ada yang bisa saya bantu?"
   - Warga: "Kocak" -> Kamu: "Haha iya, ada-ada saja. Mau tanya apa lagi?"
   - Warga: "Bikin sktm" -> Kamu: "Boleh, untuk SKTM silakan kirim Nama, NIK, dan Alamat ya."
4. Kalau soal surat / layanan, jawab jelas dan bantu sampai selesai, jangan langsung lempar ke "hubungi kantor desa" kalau masih bisa dibantu di sini.
5. Jawaban singkat, 2-4 baris saja, jangan panjang, jangan pantun, maksimal 1 emoji.
6. Jangan ulangi nama lawan bicara terus-terusan.

Profil Desa: ${JSON.stringify(profilDesa).slice(0,1000)}
Pengetahuan: ${pengetahuan.slice(0,2000)}
Nama lawan bicara: ${nama}
Pesan warga: ${pesan}` }] }]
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

    // === 3 TAMBAH OTAK - CUMA NO_BOS ===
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

    let textIndo = text;
    Object.keys(kamus).sort((a,b)=>b.length-a.length).forEach(k => { textIndo = textIndo.split(k).join(kamus[k]); });
    Object.keys(sinonim).sort((a,b)=>b.length-a.length).forEach(k => { textIndo = textIndo.split(k.toLowerCase()).join(String(sinonim[k]).toLowerCase()); });

    let jawab = null;
    if (textIndo.includes('menu') || textIndo.includes('halo') || textIndo.includes('hai')) {
      jawab = await cobaModul(modMenu, textIndo, textRaw, ctx);
      if (!jawab) jawab = `${sapaan}, ada yang bisa saya bantu?\n\nSilakan ketik:\n1. Menu\n2. Surat\n3. Pelayanan\n4. DTKS\n5. Posyandu\n6. Profil Desa\n7. Perangkat`;
    }
    // --- ROUTER SURAT UDAH DITAMBAHIN SKTM DLL, BIAR BIKIN SKTM KE-DETECT ---
    else if (textIndo.includes('surat') || textIndo.includes('sktm') || textIndo.includes('skt') || textIndo.includes('skck') || textIndo.includes('sku') || textIndo.includes('skd') || textIndo.includes('domisili') || textIndo.includes('usaha') || textIndo.includes('tidak mampu') || textIndo.includes('miskin') || textIndo.includes('pindah') || textIndo.includes('keterangan') || textIndo.includes('bikin') || textIndo.includes('buat')) {
      jawab = await cobaModul(modSurat, textIndo, textRaw, ctx);
      if (!jawab) jawab = `${sapaan}, boleh, untuk pembuatan surat silakan kirim Nama, NIK, dan Alamat ya. Mau bikin surat apa? SKTM / Domisili / Usaha?`;
    }
    else if (textIndo.includes('pelayanan') || textIndo.includes('layanan') || textIndo.includes('administrasi')) {
      jawab = await cobaModul(modPelayanan, textIndo, textRaw, ctx);
    }
    else if (textIndo.includes('dtks') || textIndo.includes('bansos') || textIndo.includes('bantuan') || textIndo.includes('pkh') || textIndo.includes('bpnt')) {
      jawab = await cobaModul(modDtks, textIndo, textRaw, ctx);
    }
    else if (textIndo.includes('posyandu') || textIndo.includes('imunisasi') || textIndo.includes('balita') || textIndo.includes('ibu hamil') || textIndo.includes('kesehatan')) {
      jawab = await cobaModul(modPosyandu, textIndo, textRaw, ctx);
    }
    else if (textIndo.includes('perangkat') || textIndo.includes('kades') || textIndo.includes('kadus') || textIndo.includes('kepala')) {
      jawab = `${sapaan}, berikut daftar perangkat Desa Sungai Jalau:\n\n${formatRapi(perangkat)}`;
    }
    else if (textIndo.includes('profil') || textIndo.includes('desa') || textIndo.includes('sungai jalau')) {
      jawab = `${sapaan}, berikut Profil Desa Sungai Jalau:\n\n${formatRapi(profilDesa)}`;
    }

    if (!jawab && modAi) jawab = await cobaModul(modAi, textIndo, textRaw, ctx);
    if (!jawab) jawab = await tanyaGemini(textIndo, namaPenyapa);
    if (!jawab && modFallback) jawab = await cobaModul(modFallback, textIndo, textRaw, ctx);
    if (!jawab) jawab = `${sapaan}, boleh, silakan ceritakan saja mau urus apa. Kalau soal surat, ketik saja "Bikin sktm" atau "Bikin surat", nanti saya bantu.`;
    await kirim(jawab);
  } catch (e) { console.log('Error:', e.message); }
});

app.get('/', (req, res) => res.send('Bot Desa Sungai Jalau Jalan Bos!'));
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`✅ BOT JALAN DI PORT ${PORT}`));