const express = require('express');
const axios = require('axios');
const app = express();
app.use(express.json());

const VERIFY_TOKEN = process.env.VERIFY_TOKEN || "desa_sungai_jalau_123";
const TOKEN = process.env.WHATSAPP_TOKEN;
const PHONE_ID = process.env.PHONE_NUMBER_ID;

app.get('/', (req, res) => {
  res.send('Bot Desa Sungai Jalau Aktif!');
});

// Verifikasi Webhook Meta
app.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  if (mode === 'subscribe' && token === VERIFY_TOKEN) {
    console.log("WEBHOOK TERVERIFIKASI!");
    res.status(200).send(challenge);
  } else {
    res.sendStatus(403);
  }
});

// Terima Pesan
app.post('/webhook', async (req, res) => {
  try {
    const entry = req.body.entry?.[0];
    const changes = entry?.changes?.[0];
    const message = changes?.value?.messages?.[0];

    if (message) {
      const from = message.from;
      const text = (message.text?.body || "").toLowerCase();

      let reply = "Halo! Selamat datang di Kantor Desa Sungai Jalau.\nKetik MENU untuk lihat layanan.";

      if (text.includes("menu") || text.includes("halo") || text.includes("hai")) {
        reply = "MENU KANTOR DESA SUNGAI JALAU:\n\n1. Ketik JADWAL - Jam pelayanan\n2. Ketik SURAT - Syarat bikin surat\n3. Ketik PENGADUAN - Lapor masalah\n4. Ketik ALAMAT - Lokasi kantor";
      } else if (text.includes("jadwal")) {
        reply = "JADWAL PELAYANAN:\nSenin - Jumat: 08.00 - 15.00 WIB\nSabtu - Minggu: Tutup\nIstirahat: 12.00 - 13.00";
      } else if (text.includes("surat")) {
        reply = "SYARAT SURAT:\n- Surat Domisili: KTP + KK\n- Surat Keterangan Usaha: KTP + Foto Usaha\n- Surat Tidak Mampu: KTP + KK + Foto Rumah\nBawa berkas asli ke kantor ya.";
      } else if (text.includes("pengaduan")) {
        reply = "Silahkan ketik pengaduan lu dengan format:\nPENGADUAN#Nama#Isi Laporan\nContoh: PENGADUAN#Budi#Jalan rusak di RT 02";
      } else if (text.includes("pengaduan#")) {
        reply = "Pengaduan lu sudah kami terima dan akan diteruskan ke perangkat desa. Terima kasih!";
        console.log("PENGADUAN BARU:", message.text.body);
      } else if (text.includes("alamat")) {
        reply = "Kantor Desa Sungai Jalau, Kec. Kampar Utara, Kab. Kampar, Riau.";
      }

      await axios.post(`https://graph.facebook.com/v21.0/${PHONE_ID}/messages`, {
        messaging_product: "whatsapp",
        to: from,
        text: { body: reply }
      }, { headers: { Authorization: `Bearer ${TOKEN}` } });
    }
    res.sendStatus(200);
  } catch (e) {
    console.log("Error:", e.message);
    res.sendStatus(200);
  }
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log("Bot jalan di port " + PORT));
