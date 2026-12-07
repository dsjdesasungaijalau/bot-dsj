// index.js - DIGITAL SUNGAI JALAU - FULL TIMPA AJA
const express = require('express');
const app = express();
app.use(express.json());

const TOKEN = process.env.WHATSAPP_TOKEN;
const PHONE_ID = process.env.WHATSAPP_PHONE_ID;
const VERIFY_TOKEN = process.env.VERIFY_TOKEN || "bot-dsj-123";
const GEMINI_KEY = process.env.GEMINI_KEY;
const NO_BOS = process.env.NO_BOS;
const NO_KANTOR = process.env.NO_KANTOR;

// AMBIL DARI menu.js - VERSI KOTAK
const { kirimMenu, kirimMenuSurat, kirimMenuDTKS, kirimMenuPosyandu, kirimMenuPelayanan } = require('./menu.js');

let dataWarga = {};

async function kirimPesan(nomor, teks) {
  try {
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
  try {
    let pesan = req.body.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
    if (!pesan) return res.sendStatus(200);
    let nomor = pesan.from;
    let teks = (pesan.text?.body || "").trim();
    let teksKecil = teks.toLowerCase();

    // MENU UTAMA
    if (["halo","hai","menu","assalamualaikum","hello","hi"].includes(teksKecil)) {
      dataWarga[nomor] = { posisi: "menu" };
      await kirimMenu(nomor, kirimPesan);
      return res.sendStatus(200);
    }
    if (teks === "0") {
      dataWarga[nomor] = { posisi: "menu" };
      await kirimMenu(nomor, kirimPesan);
      return res.sendStatus(200);
    }

    let posisi = dataWarga[nomor]?.posisi || "menu";

    // DARI MENU UTAMA
    if (posisi === "menu") {
      if (teks === "1") { dataWarga[nomor].posisi = "menu_surat"; await kirimMenuSurat(nomor, kirimPesan); return res.sendStatus(200); }
      if (teks === "2") { dataWarga[nomor].posisi = "menu_dtks"; await kirimMenuDTKS(nomor, kirimPesan); return res.sendStatus(200); }
      if (teks === "3") { dataWarga[nomor].posisi = "menu_posyandu"; await kirimMenuPosyandu(nomor, kirimPesan); return res.sendStatus(200); }
      if (teks === "4") { dataWarga[nomor].posisi = "menu_pelayanan"; await kirimMenuPelayanan(nomor, kirimPesan); return res.sendStatus(200); }
    }

    // MENU SURAT
    if (posisi === "menu_surat") {
      if (teks === "1") { dataWarga[nomor].posisi = "isi_sktm"; await kirimPesan(nomor, "SKTM: Ketik Nama + NIK + Keperluan kak.\nContoh: Budi 1234567890123456 untuk sekolah"); return res.sendStatus(200); }
      if (teks === "2") { dataWarga[nomor].posisi = "isi_domisili"; await kirimPesan(nomor, "Domisili: Ketik Nama + NIK + Alamat lengkap kak."); return res.sendStatus(200); }
      if (teks === "3") { dataWarga[nomor].posisi = "isi_usaha"; await kirimPesan(nomor, "Surat Usaha: Ketik Nama + NIK + Nama Usaha + Alamat Usaha kak."); return res.sendStatus(200); }
      if (teks === "4") { dataWarga[nomor].posisi = "isi_keterangan"; await kirimPesan(nomor, "Surat Keterangan: Ketik Nama + NIK + Keterangan apa yang mau dibuat kak."); return res.sendStatus(200); }
    }

    // MENU DTKS
    if (posisi === "menu_dtks") {
      if (teks === "1") { dataWarga[nomor].posisi = "isi_desil"; await kirimPesan(nomor, "Cek Desil: Ketik NIK + Nama lengkap kak.\nContoh: 1234567890123456 Budi"); return res.sendStatus(200); }
      if (teks === "2") { dataWarga[nomor].posisi = "isi_dtks"; await kirimPesan(nomor, "Cek Daftar DTKS: Ketik NIK + Nama lengkap kak."); return res.sendStatus(200); }
    }

    // MENU POSYANDU
    if (posisi === "menu_posyandu") {
      if (teks === "1") { await kirimPesan(nomor, "📅 JADWAL POSYANDU\nDesa Sungai Jalau\nSetiap Selasa Minggu ke-2\nJam 08.00 - 11.00 di Posyandu Melati\n\nKetik 0 untuk kembali"); return res.sendStatus(200); }
      if (teks === "2") { dataWarga[nomor].posisi = "isi_gizi"; await kirimPesan(nomor, "Cek Gizi Anak: Ketik Nama anak + Umur + Berat + Tinggi.\nContoh: Aisyah 2 tahun 10kg 85cm"); return res.sendStatus(200); }
    }

    // MENU PELAYANAN
    if (posisi === "menu_pelayanan") {
      if (teks === "1") { await kirimPesan(nomor, "🏛️ JADWAL PELAYANAN\nSenin - Jumat: 08.00 - 14.00\nSabtu: 08.00 - 11.00\nMinggu: Libur\n\nKetik 0 untuk kembali"); return res.sendStatus(200); }
      if (teks === "2") { await kirimPesan(nomor, "Hubungi Perangkat Desa:\nKetik keperluan kakak, nanti diteruskan ke kantor.\n\nKetik 0 untuk kembali"); dataWarga[nomor].posisi = "isi_pelayanan"; return res.sendStatus(200); }
    }

    // KALO LAGI ISI DATA - TERUSKAN KE BOS / KANTOR
    if (posisi.startsWith("isi_")) {
      if (NO_BOS) await kirimPesan(NO_BOS, `LAPORAN ${posisi.toUpperCase()} dari ${nomor}: ${teks}`);
      if (NO_KANTOR) await kirimPesan(NO_KANTOR, `LAPORAN ${posisi.toUpperCase()} dari ${nomor}: ${teks}`);
      await kirimPesan(nomor, `Siap kak, permintaan kakak udah diteruskan ke kantor. Ditunggu ya 🙏\n\nKetik 0 untuk menu lagi.`);
      dataWarga[nomor].posisi = "menu";
      return res.sendStatus(200);
    }

    // KALO BUKAN ANGKA, TANYA GEMINI
    let jawaban = await tanyaGemini(teks);
    await kirimPesan(nomor, jawaban + "\n\nKetik *halo* untuk menu ya kak 🙏");
  } catch(e) { console.log('ERROR WEBHOOK:', e.message); }
  return res.sendStatus(200);
});

app.get('/', (req, res) => res.send('Bot jalan'));
const PORT = process.env.PORT || 10000;
app.listen(PORT, () => console.log(`DSJ JALAN DI PORT ${PORT}`));