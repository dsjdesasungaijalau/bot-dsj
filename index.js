// index.js - Bot Desa Sungai Jalau - FINAL FIX - WA API + ENV Render
// Logika dari file asli lu dipertahanin: gantiKata + formatPerangkat + 3 Tambah Otak
const express = require('express');
const axios = require('axios');
const fs = require('fs');
const app = express();
app.use(express.json());

// --- ENV RENDER LU - UDAH PAS ---
const NO_BOS = process.env.NO_BOS || "6282283740582";
const NO_KANTOR = process.env.NO_KANTOR || "6285181920363";
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const VERIFY_TOKEN = process.env.VERIFY_TOKEN || "bintangkece10";
const WA_TOKEN = process.env.WHATSAPP_TOKEN;
const PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_ID;

// --- BACA FILE ---
function bacaJSON(file, def) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return def; } }
function bacaKamus() {
  const map = {};
  try {
    const txt = fs.readFileSync('kamusocu.txt', 'utf8');
    txt.split(/\r?\n/).forEach((line) => {
      line = line.trim();
      if (!line || line.startsWith('#')) return;
      const parts = line.split('=');
      if (parts.length >= 2) {
        const k = parts[0].trim().toLowerCase();
        const v = parts[1].split('|')[0].trim().toLowerCase();
        if (k && v) map[k] = v;
      }
    });
  } catch {}
  return map;
}
let sinonim = bacaJSON('sinonimkata.json', {});
let perangkat = bacaJSON('perangkat.json', {});
let namaNomor = bacaJSON('nama_nomor.json', {});
let kamus = bacaKamus();
function reloadAll() {
  sinonim = bacaJSON('sinonimkata.json', {});
  perangkat = bacaJSON('perangkat.json', {});
  namaNomor = bacaJSON('nama_nomor.json', {});
  kamus = bacaKamus();
}
function normalNomor(no) {
  no = String(no || '').replace(/[^0-9]/g, '');
  if (no.startsWith('0')) no = '62' + no.slice(1);
  return no;
}
function simpanJSON(file, data) { fs.writeFileSync(file, JSON.stringify(data, null, 2)); }
function escapeRegex(str) { return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function gantiKata(teks, kamusMap) {
  let hasil = teks;
  const keys = Object.keys(kamusMap).sort((a, b) => b.length - a.length);
  for (const k of keys) {
    const target = String(kamusMap[k] || '').toLowerCase();
    if (!k || !target) continue;
    if (k.includes(' ')) { hasil = hasil.split(k).join(target); }
    else {
      const regex = new RegExp(`(?<![a-z0-9_])${escapeRegex(k)}(?![a-z0-9_])`, 'gi');
      hasil = hasil.replace(regex, target);
    }
  }
  return hasil;
}
function formatPerangkat(data) {
  if (Array.isArray(data)) {
    return data.map((item, idx) => {
      if (typeof item === 'string') return `${idx + 1}. ${item}`;
      const nama = item.nama || item.name || '-';
      const jabatan = item.jabatan || item.role || '';
      const no = item.no || item.hp || item.wa || '';
      return `${idx + 1}. *${nama}*${jabatan ? ` - ${jabatan}` : ''}${no ? ` (${no})` : ''}`;
    }).join('\n');
  }
  if (data && typeof data === 'object') {
    const entries = Object.entries(data);
    if (entries.length > 0) {
      return entries.map(([jabatan, info]) => {
        if (typeof info === 'string') return `- *${jabatan}*: ${info}`;
        if (info && typeof info === 'object') {
          const nama = info.nama || '-';
          const no = info.no || info.hp || info.wa || '';
          return `- *${jabatan}*: ${nama}${no ? ` (${no})` : ''}`;
        }
        return `- *${jabatan}*: -`;
      }).join('\n');
    }
  }
  return 'Data perangkat belum tersedia.';
}
const modeTambah = {};

async function kirimWA(ke, teks) {
  try {
    await axios.post(`https://graph.facebook.com/v21.0/${PHONE_NUMBER_ID}/messages`, {
      messaging_product: "whatsapp", to: ke, text: { body: teks }
    }, { headers: { Authorization: `Bearer ${WA_TOKEN}`, 'Content-Type': 'application/json' } });
  } catch (e) { console.log('Gagal kirim:', e.response?.data || e.message); }
}

async function tanyaGemini(pesan, nama) {
  if (!GEMINI_API_KEY) return null;
  try {
    const res = await axios.post(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`, {
      contents: [{ parts: [{ text: `Kamu adalah Bot Desa Sungai Jalau, bahasa Ocu Kampar, sopan, singkat. Nama lawan bicara: ${nama}. Pesan: ${pesan}` }] }]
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
    if (!textRaw) return;
    const kirim = (t) => kirimWA(msg.from, t);
    const namaPenyapa = namaNomor[pengirim] || namaNomor['0' + pengirim.slice(2)] || 'Bapak/Ibu';
    const sapaan = `Halo ${namaPenyapa}`;

    // === 3. TAMBAH NAMA ===
    if (isBos && text.startsWith('tambah nama ')) {
      const sisa = textRaw.slice('tambah nama '.length).trim();
      const parts = sisa.split(/\s+/);
      const nomorTarget = normalNomor(parts[0] || '');
      const namaTarget = sisa.slice((parts[0] || '').length).trim();
      if (!nomorTarget || nomorTarget.length < 10 || !namaTarget) { await kirim('Format salah Bos.\nContoh: tambah nama 6281234567890 Kades Terbaik'); return; }
      namaNomor[nomorTarget] = namaTarget;
      simpanJSON('nama_nomor.json', namaNomor);
      await kirim(`✅ Berhasil Bos, nomornya udah gw simpen:\nNomor: ${nomorTarget}\nNama: ${namaTarget}\n\nMulai sekarang kalo nomor itu WA, bot-nya langsung panggil ${namaTarget}.`);
      return;
    }
    // === 1 & 2. TAMBAH PANGGILAN / BAHASA OCU ===
    if (isBos && text === 'tambah panggilan') { modeTambah[pengirim] = 'panggilan'; await kirim('🧠 TAMBAH OTAK - TAMBAH PANGGILAN\n\nMau nambah panggilan apa Bos?\nKetik dengan format: Kata = Panggilan\nContoh: Badri = Cu Bad\n\nKetik 0 untuk batal.'); return; }
    if (isBos && text === 'tambah bahasa ocu') { modeTambah[pengirim] = 'bahasa ocu'; await kirim('🧠 TAMBAH OTAK - TAMBAH BAHASA OCU\n\nMau nambah kata Ocu apa Bos?\nKetik dengan format: Kata Ocu = Arti Indonesia\nContoh: ancak = cantik\n\nKetik 0 untuk batal.'); return; }
    if (isBos && modeTambah[pengirim]) {
      if (text === '0' || text === 'batal') { delete modeTambah[pengirim]; await kirim('Oke Bos, dibatalin.'); return; }
      if (!textRaw.includes('=')) { await kirim('Format salah Bos, harus pake =\nContoh: ancak = cantik\n\nKetik 0 untuk batal.'); return; }
      const idxEq = textRaw.indexOf('=');
      const k = textRaw.slice(0, idxEq).trim();
      const v = textRaw.slice(idxEq + 1).trim();
      if (!k || !v) { await kirim('Kata / artinya gak boleh kosong Bos.'); return; }
      if (modeTambah[pengirim] === 'panggilan') {
        sinonim[k.toLowerCase()] = v; simpanJSON('sinonimkata.json', sinonim);
        await kirim(`✅ Otak panggilan baru ditambah Bos:\n${k} = ${v}\n\nMau nambah lagi? Ketik lagi Kata = Panggilan, atau ketik 0 untuk selesai.`);
      } else {
        let isi = ''; try { isi = fs.readFileSync('kamusocu.txt', 'utf8'); } catch {}
        if (isi && !isi.endsWith('\n')) isi += '\n';
        isi += `${k.toLowerCase()} = ${v.toLowerCase()}\n`;
        fs.writeFileSync('kamusocu.txt', isi);
        await kirim(`✅ Otak bahasa Ocu baru ditambah Bos:\n${k} = ${v}\n\nMau nambah lagi? Ketik lagi Kata = Arti, atau ketik 0 untuk selesai.`);
      }
      return;
    }
    if (!isBos && (text === 'tambah panggilan' || text === 'tambah bahasa ocu' || text.startsWith('tambah nama '))) { await kirim('Maaf, fitur tambah otak cuma bisa dipake Admin Bos.'); return; }

    // === TERJEMAH OCU & SINONIM ===
    let textIndo = gantiKata(text, kamus);
    textIndo = gantiKata(textIndo, sinonim);

    // === MENU ===
    if (textIndo.includes('halo') || textIndo.includes('hai') || textIndo.includes('menu')) {
      await kirim(`${sapaan}, ada yang bisa awak bantu?\n\nKetik:\n- Menu untuk liat layanan\n- Mane Kades / Mane Kadus untuk cari perangkat`);
      return;
    }
    if (textIndo.includes('mana') && (textIndo.includes('kades') || textIndo.includes('kadus') || textIndo.includes('kepala'))) {
      await kirim(`${sapaan}, ini daftar perangkat Desa Sungai Jalau:\n\n${formatPerangkat(perangkat)}`);
      return;
    }
    // === GEMINI BUAT JAWAB YANG LAIN ===
    let jawab = await tanyaGemini(textIndo, namaPenyapa);
    if (!jawab) jawab = `${sapaan}, maaf awak belum ngerti.\nCubo ketik Menu untuk liat layanan.`;
    await kirim(jawab);
  } catch (e) { console.log('Error:', e.message); }
});

app.get('/', (req, res) => res.send('Bot Desa Sungai Jalau Jalan Bos!'));
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`✅ BOT JALAN DI PORT ${PORT}`));