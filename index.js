const express = require('express');
const axios = require('axios');
const app = express();
app.use(express.json());

const VERIFY_TOKEN = "desa_sungai_jalau_123";
const WHATSAPP_TOKEN = process.env.WHATSAPP_TOKEN;
const PHONE_NUMBER_ID = process.env.PHONE_NUMBER_ID;

const NO_BOS = "6282283740582";
const NO_KANTOR = "6285181929306";

// DAFTAR ADMIN TAMBAHAN - CUMA BOS YANG BISA NGATUR
let ADMIN_TAMBAHAN = [];

// MODE BELAJAR
let MODE_BOS = "AKTIF";
let MEMORI_BARU = [];
let menungguOtak = {};
let menungguSurat = {};

// DATA SURAT & KATA
let SURAT_BIASA = ["surat keterangan usaha", "surat keterangan domisili", "surat keterangan tidak mampu"];
let KATA_KHUSUS = ["posyandu", "jadwal", "surat"];

function isBisaNambahOtak(no) {
  return no === NO_BOS || no === NO_KANTOR || ADMIN_TAMBAHAN.includes(no);
}

async function kirim(no, teks) {
  try {
    await axios.post(`https://graph.facebook.com/v21.0/${PHONE_NUMBER_ID}/messages`, {
      messaging_product: "whatsapp",
      to: no,
      type: "text",
      text: { body: teks }
    }, { headers: { Authorization: `Bearer ${WHATSAPP_TOKEN}` } });
  } catch (e) { console.log("Gagal kirim:", e.response?.data || e.message); }
}

// WEBHOOK VERIFIKASI META
app.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  if (mode === 'subscribe' && token === VERIFY_TOKEN) {
    console.log("WEBHOOK TERVERIFIKASI");
    res.status(200).send(challenge);
  } else {
    res.sendStatus(403);
  }
});

// TERIMA PESAN
app.post('/webhook', async (req, res) => {
  res.sendStatus(200);
  try {
    const entry = req.body.entry?.[0];
    const changes = entry?.changes?.[0];
    const value = changes?.value;
    const msg = value?.messages?.[0];
    if (!msg || !msg.text) return;

    const pengirim = msg.from;
    let pesan = msg.text.body.trim();
    let pesanKecil = pesan.toLowerCase();

    // === 1. CUMA BOS YANG BISA TAMBAH / HAPUS ADMIN ===
    if (pesanKecil.startsWith("tambah admin")) {
      if (pengirim !== NO_BOS) return kirim(pengirim, "Maaf Bos, cuma Bos utama yang bisa nambah admin.");
      let noBaru = pesan.replace(/tambah admin/i, "").replace(/[^0-9]/g, "");
      if (noBaru.startsWith("0")) noBaru = "62" + noBaru.slice(1);
      if (!noBaru) return kirim(pengirim, "Formatnya: tambah admin 0812xxxxxx");
      if (!ADMIN_TAMBAHAN.includes(noBaru)) ADMIN_TAMBAHAN.push(noBaru);
      // KIRIM NOTIF KE NOMOR BARU
      await kirim(noBaru, "Halo! Selamat, kamu sekarang jadi Admin Bot Desa Sungai Jalau. ✅\n\nKamu bisa nambah otak bot dengan ketik: tambah otak\n\nTerima kasih sudah bantu Desa! 🙏");
      return kirim(pengirim, `Siap Bos! Nomor ${noBaru} udah bisa nambah otak sekarang dan udah gue kirimin pesan.`);
    }

    if (pesanKecil.startsWith("hapus admin")) {
      if (pengirim !== NO_BOS) return kirim(pengirim, "Maaf Bos, cuma Bos utama yang bisa hapus admin.");
      let noHapus = pesan.replace(/hapus admin/i, "").replace(/[^0-9]/g, "");
      if (noHapus.startsWith("0")) noHapus = "62" + noHapus.slice(1);
      ADMIN_TAMBAHAN = ADMIN_TAMBAHAN.filter(n => n !== noHapus);
      // KIRIM NOTIF NONAKTIF KE NOMOR YANG DIHAPUS
      await kirim(noHapus, "Halo! Terima kasih sudah bantu jadi Admin Bot Desa Sungai Jalau. 🙏\n\nAkses nambah otak kamu sudah dinonaktifkan oleh Bos. Terima kasih!");
      return kirim(pengirim, `Siap Bos! Nomor ${noHapus} udah gak bisa nambah otak lagi dan udah gue kirimin pesan.`);
    }

    if (pesanKecil === "lihat admin") {
      if (pengirim !== NO_BOS) return kirim(pengirim, "Maaf, cuma Bos yang bisa liat.");
      return kirim(pengirim, `Daftar yang bisa nambah otak:\n1. Bos: ${NO_BOS}\n2. Kantor: ${NO_KANTOR}\n3. Tambahan: ${ADMIN_TAMBAHAN.join(", ") || "belum ada"}`);
    }

    // === 2. MODE TAMBAH OTAK ===
    if (pesanKecil === "tambah otak") {
      if (!isBisaNambahOtak(pengirim)) return kirim(pengirim, "Maaf, kamu belum punya izin nambah otak. Hubungi Bos ya.");
      menungguOtak[pengirim] = true;
      return kirim(pengirim, "Siap Bos! Silahkan kirim ilmunya. Contoh: Kalo ada yang nanya jadwal posyandu, jawabnya hari Selasa jam 9 di Balai Desa");
    }

    if (menungguOtak[pengirim]) {
      if (!isBisaNambahOtak(pengirim)) { delete menungguOtak[pengirim]; return; }
      MEMORI_BARU.push(pesan);
      delete menungguOtak[pengirim];
      return kirim(pengirim, "Siap Bos! Otak baru udah kesimpen. Coba tanya lagi nanti, bot udah pinter.");
    }

    // === 3. JAWAB PAKE OTAK YANG UDAH DIAJARIN ===
    for (let otak of MEMORI_BARU) {
      let kata = otak.toLowerCase();
      if (pesanKecil.includes("posyandu") && kata.includes("posyandu")) return kirim(pengirim, otak);
      if (pesanKecil.includes("jadwal") && kata.includes("jadwal")) return kirim(pengirim, otak);
    }

    // === 4. JAWABAN DEFAULT ===
    if (pesanKecil.includes("surat")) {
      return kirim(pengirim, "Untuk surat, silahkan datang ke Kantor Desa Sungai Jalau bawa KTP & KK ya. Atau ketik jenis suratnya, misal: surat keterangan usaha");
    }
    if (pesanKecil.includes("posyandu") || pesanKecil.includes("jadwal")) {
      return kirim(pengirim, "Jadwal Posyandu: Selasa jam 9 di Balai Desa Sungai Jalau. Kalo mau info lengkap, chat Kantor Desa ya.");
    }
    if (pesanKecil === "halo" || pesanKecil === "hai" || pesanKecil === "assalamualaikum") {
      return kirim(pengirim, "Halo! Selamat datang di Bot Desa Sungai Jalau. Mau tanya surat, jadwal posyandu, atau info desa? Silahkan ketik aja.");
    }

    return kirim(pengirim, "Maaf, saya belum paham. Coba tanya soal surat atau jadwal posyandu ya. Atau hubungi Kantor Desa di 0851-8192-9306.");

  } catch (e) { console.log(e); }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log("Bot jalan di port " + PORT));
