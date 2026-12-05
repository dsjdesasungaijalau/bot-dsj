// index.js - BOT DESA SUNGAI JALAU - FINAL BOS
// Ke Warga: Bapak / Ibu - NO BOS
// Ke Bos: Pake BOS
const express = require('express');
const axios = require('axios');
const app = express();
app.use(express.json());
const VERIFY_TOKEN = process.env.VERIFY_TOKEN || "desa_sungai_jalau_123";
const WHATSAPP_TOKEN = process.env.WHATSAPP_TOKEN;
const PHONE_ID = process.env.PHONE_NUMBER_ID;
let MODE_BOS = "AKTIF";
let MEMORI_BARU = [];
const NO_3 = "62812-WA-3-KANTOR";
const NO_BOS = "62812-NO-LU-BOS";
const SURAT_BIASA = ["sktm", "sku", "domisili", "kematian", "pindah", "usaha", "pengantar"];
const KATA_KHUSUS = ["ribut", "ngamuk", "tanah", "dana", "bantuan", "ketemu", "penting", "desil"];
function jawabKeWarga(nama, pesan) { return `Selamat siang Bapak / Ibu ${nama}, ${pesan}`; }
function jawabKeBos(pesan) { return `Siap Bos, ${pesan} Bos!`; }
async function kirimWA(no, pesan) {
  if (!WHATSAPP_TOKEN || !PHONE_ID) { console.log("BELUM SET TOKEN BOS:", pesan); return; }
  await axios.post(`https://graph.facebook.com/v18.0/${PHONE_ID}/messages`, { messaging_product: "whatsapp", to: no, text: { body: pesan } }, { headers: { Authorization: `Bearer ${WHATSAPP_TOKEN}` } });
}
app.get('/', (req, res) => { res.send('Bot Desa Sungai Jalau Aktif Bos!'); });
app.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  if (mode === 'subscribe' && token === VERIFY_TOKEN) { res.status(200).send(challenge); } else { res.sendStatus(403); }
});
app.post('/webhook', async (req, res) => {
  try {
    const entry = req.body.entry?.[0];
    const changes = entry?.changes?.[0];
    const msg = changes?.value?.messages?.[0];
    if (!msg) return res.sendStatus(200);
    const dari = msg.from;
    const pesan = msg.text?.body || "";
    const teks = pesan.toLowerCase();
    const nama = changes.value.contacts?.[0]?.profile?.name || "Bapak / Ibu";
    if (dari === NO_BOS) {
      if (teks.includes("simpan ya") || teks.includes("simpan perangkat")) {
        MEMORI_BARU.push(pesan);
        await kirimWA(dari, jawabKeBos("udah gue simpen, nanti kalo warga nanya gue jawab pake ini"));
      } else if (teks.includes("sibuk")) { MODE_BOS = "SIBUK"; await kirimWA(dari, jawabKeBos("MODE SIBUK AKTIF, semua gue lempar ke WA 3")); }
      else if (teks.includes("aktif")) { MODE_BOS = "AKTIF"; await kirimWA(dari, jawabKeBos("MODE AKTIF lagi, yang desil balik ke lu")); }
      return res.sendStatus(200);
    }
    if (MODE_BOS === "SIBUK") {
      await kirimWA(NO_3, `Ada surat dari Bapak / Ibu ${nama}: ${pesan}. Tolong isi NOMOR SURATnya terus PRINT.`);
      await kirimWA(dari, jawabKeWarga(nama, "permohonan Bapak / Ibu sudah kami teruskan ke petugas, mohon ditunggu."));
    } else if (KATA_KHUSUS.some(k => teks.includes(k))) {
      await kirimWA(NO_BOS, `BOS, INI KHUSUS / DESIL BOS! Dari Bapak / Ibu ${nama}: ${pesan}`);
      await kirimWA(dari, jawabKeWarga(nama, "laporan Bapak / Ibu sudah kami teruskan ke Kepala Desa, mohon ditunggu."));
    } else if (SURAT_BIASA.some(s => teks.includes(s))) {
      await kirimWA(NO_3, `Ada surat baru dari Bapak / Ibu ${nama}: ${pesan}. Tolong isi NOMOR SURATnya terus PRINT.`);
      await kirimWA(dari, jawabKeWarga(nama, "permohonan surat Bapak / Ibu sudah kami teruskan ke petugas."));
    } else {
      await kirimWA(dari, jawabKeWarga(nama, "silakan ketik NIK Bapak / Ibu untuk cek Desil, atau ketik jenis surat yang mau dibuat."));
    }
    res.sendStatus(200);
  } catch (e) { console.log(e); res.sendStatus(200); }
});
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Bot jalan di ${PORT} Bos`));
