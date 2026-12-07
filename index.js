// index.js - DIGITAL SUNGAI JALAU - BARU - GAMPANG DIEDIT
const express = require('express');
const app = express();
app.use(express.json());

const TOKEN = process.env.WA_TOKEN;
const PHONE_ID = process.env.WHATSAPP_PHONE_ID;
const VERIFY_TOKEN = process.env.VERIFY_TOKEN || "bot-dsj-123";
const GEMINI_KEY = process.env.GEMINI_KEY;
const NO_BOS = process.env.NO_BOS;
const NO_KANTOR = process.env.NO_KANTOR;

// ============ EDIT DISINI KALO MAU GANTI PESAN ============
const PESAN_MENU = `Selamat datang di Digital Desa Sungai Jalau! 🙏

Ketik angka nya aja:
1. Surat
2. DTKS
3. Posyandu
4. Pelayanan

Ketik 0 untuk balik ke menu`;

const PESAN_SURAT = `Mau buat surat apa kak? Contoh:
- Surat Domisili
- Surat Keterangan Usaha
- Surat Pengantar KTP

Ketik aja nama suratnya, nanti diteruskan ke kantor.`;
const PESAN_DTKS = `Untuk DTKS, ketik NIK + Nama lengkap kak. Contoh:\n1234567890123456 Budi`;
const PESAN_POSYANDU = `Posyandu: Ketik nama anak + umur + keluhan. Contoh:\nAisyah 2 tahun demam`;
const PESAN_PELAYANAN = `Pelayanan: Ceritakan keperluan kakak, contoh:\nMau urus KK baru`;
// ============ SAMPE SINI AJA EDIT NYA ============

let dataWarga = {};

async function kirimPesan(nomor, teks) {
  try {
    console.log('KIRIM KE:', nomor);
    let res = await fetch(`https://graph.facebook.com/v21.0/${PHONE_ID}/messages`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', to: nomor, type: 'text', text: { body: teks } })
    });
    let hasil = await res.json();
    console.log('HASIL:', JSON.stringify(hasil).slice(0,300));
  } catch(e) { console.log('GAGAL KIRIM:', e.message); }
}

async function tanyaGemini(pesan) {
  try {
    let res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_KEY}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: `Kamu admin Desa Sungai Jalau, Rumbia, Riau. Jawab singkat ramah bahasa Indonesia santai. Warga: ${pesan}. Arahkan ketik halo untuk menu.` }] }] })
    });
    let data = await res.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || "Coba ketik halo ya kak 🙏";
  } catch(e) { return "Maaf lagi gangguan, ketik halo ya kak 🙏"; }
}

app.get('/webhook', (req, res) => {
  if (req.query['hub.mode'] === 'subscribe' && req.query['hub.verify_token'] === VERIFY_TOKEN) {
    return res.status(200).send(req.query['hub.challenge']);
  }
  return res.sendStatus(403);
});

app.post('/webhook', async (req, res) => {
  console.log('ADA CHAT MASUK!');
  try {
    let pesan = req.body.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
    if (!pesan) return res.sendStatus(200);
    let nomor = pesan.from;
    let teks = (pesan.text?.body || "").toLowerCase().trim();
    console.log('DARI:', nomor, 'ISI:', teks);

    if (["halo","hai","menu","assalamualaikum","hello","hi"].includes(teks)) {
      dataWarga[nomor] = { posisi: "menu" };
      await kirimPesan(nomor, PESAN_MENU);
      return res.sendStatus(200);
    }
    if (teks === "0") {
      dataWarga[nomor] = { posisi: "menu" };
      await kirimPesan(nomor, PESAN_MENU);
      return res.sendStatus(200);
    }
    if (dataWarga[nomor]?.posisi === "menu") {
      if (teks === "1") { dataWarga[nomor].posisi = "surat"; await kirimPesan(nomor, PESAN_SURAT); return res.sendStatus(200); }
      if (teks === "2") { dataWarga[nomor].posisi = "dtks"; await kirimPesan(nomor, PESAN_DTKS); return res.sendStatus(200); }
      if (teks === "3") { dataWarga[nomor].posisi = "posyandu"; await kirimPesan(nomor, PESAN_POSYANDU); return res.sendStatus(200); }
      if (teks === "4") { dataWarga[nomor].posisi = "pelayanan"; await kirimPesan(nomor, PESAN_PELAYANAN); return res.sendStatus(200); }
    }
    // Kalo udah pilih menu, teruskan ke Bos & Kantor + bales
    if (["surat","dtks","posyandu","pelayanan"].includes(dataWarga[nomor]?.posisi)) {
      let posisi = dataWarga[nomor].posisi;
      if (NO_BOS) await kirimPesan(NO_BOS, `LAPORAN ${posisi.toUpperCase()} dari ${nomor}: ${teks}`);
      if (NO_KANTOR) await kirimPesan(NO_KANTOR, `LAPORAN ${posisi.toUpperCase()} dari ${nomor}: ${teks}`);
      await kirimPesan(nomor, `Siap kak, permintaan ${posisi} kakak udah diteruskan ke kantor. Ditunggu ya 🙏\n\nKetik 0 untuk menu lagi.`);
      dataWarga[nomor].posisi = "menu";
      return res.sendStatus(200);
    }

    let jawaban = await tanyaGemini(teks);
    await kirimPesan(nomor, jawaban + "\n\nKetik *halo* untuk menu ya kak 🙏");
  } catch(e) { console.log('ERROR WEBHOOK:', e.message); }
  return res.sendStatus(200);
});

app.get('/', (req, res) => res.send('Bot jalan'));
const PORT = process.env.PORT || 10000;
app.listen(PORT, () => console.log(`DSJ JALAN DI PORT ${PORT}`));