const express = require('express');
const axios = require('axios');
const app = express();
app.use(express.json());

const VERIFY_TOKEN = "desa_sungai_jalau_123";
const WHATSAPP_TOKEN = process.env.WHATSAPP_TOKEN;
const PHONE_NUMBER_ID = process.env.PHONE_NUMBER_ID;

const NO_BOS = "6282283740582";
const NO_KANTOR = "6285181929306";

let ADMIN_TAMBAHAN = [];
let MEMORI_BARU = [];
let menungguOtak = {};

// STATE
let menungguCekDesil = {}; // no warga -> {step, kk, nama}
let menungguPilihBantuan = {};
let menungguUpdateDesil = {};

function isBisaNambahOtak(no) {
  return no === NO_BOS || no === NO_KANTOR || ADMIN_TAMBAHAN.includes(no);
}

async function kirim(no, teks) {
  try {
    await axios.post(`https://graph.facebook.com/v21.0/${PHONE_NUMBER_ID}/messages`, {
      messaging_product: "whatsapp", to: no, type: "text", text: { body: teks }
    }, { headers: { Authorization: `Bearer ${WHATSAPP_TOKEN}` } });
  } catch (e) { console.log("Gagal kirim:", e.response?.data || e.message); }
}

async function kirimGambar(no, mediaId, caption) {
  try {
    await axios.post(`https://graph.facebook.com/v21.0/${PHONE_NUMBER_ID}/messages`, {
      messaging_product: "whatsapp", to: no, type: "image", image: { id: mediaId, caption: caption }
    }, { headers: { Authorization: `Bearer ${WHATSAPP_TOKEN}` } });
  } catch (e) { console.log("Gagal kirim gambar:", e.response?.data || e.message); }
}

app.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  if (mode === 'subscribe' && token === VERIFY_TOKEN) res.status(200).send(challenge);
  else res.sendStatus(403);
});

app.post('/webhook', async (req, res) => {
  res.sendStatus(200);
  try {
    const entry = req.body.entry?.[0];
    const changes = entry?.changes?.[0];
    const value = changes?.value;
    const msg = value?.messages?.[0];
    if (!msg) return;
    const pengirim = msg.from;

    // === FOTO UNTUK DESIL 5-10 ===
    if (msg.type === "image" && menungguUpdateDesil[pengirim] && menungguUpdateDesil[pengirim].step === "foto") {
      let mediaId = msg.image?.id;
      menungguUpdateDesil[pengirim].foto.push(mediaId);
      let jml = menungguUpdateDesil[pengirim].foto.length;
      if (jml < 4) return kirim(pengirim, `Foto ${jml} diterima. Kirim lagi ya, minimal 4 foto rumah. Kalo udah, ketik: selesai`);
      if (jml >= 4 && jml < 6) return kirim(pengirim, `Foto ${jml} diterima. Bisa tambah lagi sampe 6 foto, atau ketik: selesai untuk kirim ke Kantor.`);
      if (jml >= 6) {
        let d = menungguUpdateDesil[pengirim];
        await kirim(NO_KANTOR, `🔔 PENGAJUAN PERUBAHAN DESIL (5-10)\n\nDari: ${pengirim}\nNo KK: ${d.kk}\nNama Kepala Keluarga: ${d.nama}\nFoto rumah: ${d.foto.length} foto, dikirim di bawah ini.`);
        for (let fid of d.foto) await kirimGambar(NO_KANTOR, fid, `Foto rumah - ${d.nama} - KK ${d.kk}`);
        await kirim(NO_BOS, `Notifikasi: No ${pengirim} mengajukan perubahan desil.`);
        delete menungguUpdateDesil[pengirim];
        return kirim(pengirim, "Siap! 6 foto + data kamu sudah dikirim ke Kantor Desa. Terima kasih! 🙏");
      }
      return;
    }

    if (!msg.text) return;
    let pesan = msg.text.body.trim();
    let pesanKecil = pesan.toLowerCase();

    // === ADMIN ===
    if (pesanKecil.startsWith("tambah admin")) {
      if (pengirim !== NO_BOS) return kirim(pengirim, "Maaf Bos, cuma Bos utama yang bisa nambah admin.");
      let noBaru = pesan.replace(/tambah admin/i, "").replace(/[^0-9]/g, "");
      if (noBaru.startsWith("0")) noBaru = "62" + noBaru.slice(1);
      if (!noBaru) return kirim(pengirim, "Formatnya: tambah admin 0812xxxxxx");
      if (!ADMIN_TAMBAHAN.includes(noBaru)) ADMIN_TAMBAHAN.push(noBaru);
      await kirim(noBaru, "Halo! Selamat, kamu sekarang jadi Admin Bot Desa Sungai Jalau. ✅\n\nKamu bisa nambah otak bot dengan ketik: tambah otak");
      return kirim(pengirim, `Siap Bos! Nomor ${noBaru} udah bisa nambah otak sekarang dan udah gue kirimin pesan.`);
    }
    if (pesanKecil.startsWith("hapus admin")) {
      if (pengirim !== NO_BOS) return kirim(pengirim, "Maaf Bos, cuma Bos utama yang bisa hapus admin.");
      let noHapus = pesan.replace(/hapus admin/i, "").replace(/[^0-9]/g, "");
      if (noHapus.startsWith("0")) noHapus = "62" + noHapus.slice(1);
      ADMIN_TAMBAHAN = ADMIN_TAMBAHAN.filter(n => n !== noHapus);
      await kirim(noHapus, "Halo! Terima kasih sudah bantu jadi Admin Bot Desa Sungai Jalau. 🙏\n\nAkses nambah otak kamu sudah dinonaktifkan oleh Bos. Terima kasih!");
      return kirim(pengirim, `Siap Bos! Nomor ${noHapus} udah gak bisa nambah otak lagi dan udah gue kirimin pesan.`);
    }
    if (pesanKecil === "lihat admin") {
      if (pengirim !== NO_BOS) return kirim(pengirim, "Maaf, cuma Bos yang bisa liat.");
      return kirim(pengirim, `Daftar yang bisa nambah otak:\n1. Bos: ${NO_BOS}\n2. Kantor: ${NO_KANTOR}\n3. Tambahan: ${ADMIN_TAMBAHAN.join(", ") || "belum ada"}`);
    }

    // === BOS KIRIM HASIL DESIL KE WARGA ===
    if (pengirim === NO_BOS && pesanKecil.startsWith("kirim desil")) {
      let parts = pesan.replace(/kirim desil/i, "").trim().split(/\s+/);
      let noWarga = parts[0]?.replace(/[^0-9]/g, "");
      if (noWarga.startsWith("0")) noWarga = "62" + noWarga.slice(1);
      let desil = parseInt(parts[1]);
      if (!noWarga || !desil) return kirim(pengirim, "Format Bos: kirim desil 0812xxx 3");
      delete menungguCekDesil[noWarga];

      if (desil >= 1 && desil <= 4) {
        menungguPilihBantuan[noWarga] = desil;
        await kirim(noWarga, `Hasil cek desil kamu: DESIL ${desil} ✅\n\nDesil kamu 1-4, ada peluang dapat bantuan. Kamu mau ajukan yang mana?\n\nKetik salah satu:\n1. PKH\n2. BPNT\n3. PBI-JK`);
        return kirim(pengirim, `Siap Bos! Desil ${desil} sudah dikirim ke ${noWarga} + dikasih pilihan bantuan.`);
      } else if (desil >= 5 && desil <= 10) {
        menungguUpdateDesil[noWarga] = { step: "kk", kk: "", nama: "", foto: [] };
        await kirim(noWarga, `Hasil cek desil kamu: DESIL ${desil}\n\nUntuk desil 5-10, silahkan isi kuesioner dulu di Kantor Desa ya.\n\nSetelah itu, kirim ke sini:\n1. No KK\n2. Nama Kepala Keluarga\n3. Foto rumah 4-6 foto\n\nKita mulai ya, kirim No KK kamu dulu.`);
        return kirim(pengirim, `Siap Bos! Desil ${desil} sudah dikirim ke ${noWarga} + disuruh isi kuesioner.`);
      } else {
        return kirim(pengirim, "Desil harus 1-10 Bos.");
      }
    }

    // === WARGA PILIH BANTUAN -> KE BOS ===
    if (menungguPilihBantuan[pengirim]) {
      let pilihan = pesanKecil.toUpperCase();
      if (["PKH", "BPNT", "PBI-JK", "PBI JK", "PBI"].includes(pilihan)) {
        let desil = menungguPilihBantuan[pengirim];
        let namaBantuan = pilihan === "PBI" ? "PBI-JK" : pilihan;
        await kirim(NO_BOS, `🔔 PENGAJUAN BANTUAN BARU BOS!\n\nDari: ${pengirim}\nDesil: ${desil}\nMengajukan: ${namaBantuan}\n\nTolong dicek ya Bos!`);
        delete menungguPilihBantuan[pengirim];
        return kirim(pengirim, `Siap! Pengajuan ${namaBantuan} kamu (Desil ${desil}) sudah diteruskan ke Bos. Tunggu info selanjutnya ya. 🙏`);
      } else {
        return kirim(pengirim, "Pilih salah satu ya: ketik PKH / BPNT / PBI-JK");
      }
    }

    // === WARGA ISI DATA UNTUK DESIL 5-10 (PERUBAHAN) ===
    if (menungguUpdateDesil[pengirim]) {
      let d = menungguUpdateDesil[pengirim];
      if (d.step === "kk") {
        d.kk = pesan.replace(/[^0-9]/g, "");
        d.step = "nama";
        return kirim(pengirim, `No KK ${d.kk} dicatat.\n\nSekarang kirim Nama Kepala Keluarga ya.`);
      }
      if (d.step === "nama") {
        d.nama = pesan;
        d.step = "foto";
        return kirim(pengirim, `Nama: ${pesan} dicatat.\n\nSekarang kirim foto rumahnya ya, 4-6 foto. Kirim satu-satu. Kalo udah, ketik: selesai`);
      }
      if (d.step === "foto" && pesanKecil === "selesai") {
        if (d.foto.length < 4) return kirim(pengirim, `Baru ${d.foto.length} foto. Minimal 4 foto ya, kirim lagi.`);
        await kirim(NO_KANTOR, `🔔 PENGAJUAN PERUBAHAN DESIL (5-10)\n\nDari: ${pengirim}\nNo KK: ${d.kk}\nNama Kepala Keluarga: ${d.nama}\nFoto rumah: ${d.foto.length} foto, dikirim di bawah ini.`);
        for (let fid of d.foto) await kirimGambar(NO_KANTOR, fid, `Foto rumah - ${d.nama} - KK ${d.kk}`);
        await kirim(NO_BOS, `Notifikasi: No ${pengirim} mengajukan perubahan desil.`);
        delete menungguUpdateDesil[pengirim];
        return kirim(pengirim, "Siap! Data + foto kamu sudah dikirim ke Kantor Desa. Terima kasih! 🙏");
      }
      if (d.step === "foto") return kirim(pengirim, "Kirim foto rumahnya dulu ya (4-6 foto). Kalo udah, ketik: selesai");
    }

    // === WARGA MINTA CEK DESIL - MINTA KK DULU ===
    if (pesanKecil.includes("desil") && (pesanKecil.includes("cek") || pesanKecil.includes("berapa"))) {
      if (!pesanKecil.includes("kirim")) {
        menungguCekDesil[pengirim] = { step: "kk", kk: "", nama: "" };
        return kirim(pengirim, "Siap! Untuk cek desil, kirim dulu No KK kamu ya.\n\nContoh: 140101xxxxxx");
      }
    }

    // WARGA LAGI PROSES CEK DESIL - ISI KK
    if (menungguCekDesil[pengirim] && menungguCekDesil[pengirim].step === "kk") {
      let kk = pesan.replace(/[^0-9]/g, "");
      if (pesanKecil.includes("cek") && pesanKecil.includes("desil")) return;
      menungguCekDesil[pengirim].kk = kk;
      menungguCekDesil[pengirim].step = "nama";
      return kirim(pengirim, `No KK ${kk} dicatat.\n\nSekarang kirim Nama Kepala Keluarga ya.`);
    }

    // WARGA LAGI PROSES CEK DESIL - ISI NAMA -> BARU KIRIM KE BOS
    if (menungguCekDesil[pengirim] && menungguCekDesil[pengirim].step === "nama") {
      menungguCekDesil[pengirim].nama = pesan;
      let d = menungguCekDesil[pengirim];
      await kirim(NO_BOS, `🔔 ADA YANG MAU CEK DESIL BOS!\n\nNomor WA: ${pengirim}\nNo KK: ${d.kk}\nNama Kepala Keluarga: ${d.nama}\n\nTolong dicek ya Bos!\nBalas dengan: kirim desil ${pengirim} [angka 1-10]`);
      delete menungguCekDesil[pengirim];
      return kirim(pengirim, "Siap! Data kamu sudah diteruskan ke Bos. Tunggu Bos cek desilnya ya. 🙏");
    }

    // === TAMBAH OTAK ===
    if (pesanKecil === "tambah otak") {
      if (!isBisaNambahOtak(pengirim)) return kirim(pengirim, "Maaf, kamu belum punya izin nambah otak. Hubungi Bos ya.");
      menungguOtak[pengirim] = true;
      return kirim(pengirim, "Siap Bos! Silahkan kirim ilmunya.");
    }
    if (menungguOtak[pengirim]) {
      MEMORI_BARU.push(pesan);
      delete menungguOtak[pengirim];
      return kirim(pengirim, "Siap Bos! Otak baru udah kesimpen.");
    }

    // === DEFAULT ===
    if (pesanKecil.includes("surat")) return kirim(pengirim, "Untuk surat, silahkan datang ke Kantor Desa Sungai Jalau bawa KTP & KK ya.");
    if (pesanKecil.includes("posyandu") || pesanKecil.includes("jadwal")) return kirim(pengirim, "Jadwal Posyandu: Selasa jam 9 di Balai Desa Sungai Jalau.");
    if (["halo","hai","assalamualaikum"].includes(pesanKecil)) return kirim(pengirim, "Halo! Selamat datang di Bot Desa Sungai Jalau. Mau tanya surat, jadwal posyandu, atau cek desil? Silahkan ketik aja.");
    return kirim(pengirim, "Maaf, saya belum paham. Coba tanya soal surat, jadwal posyandu, atau cek desil ya.");

  } catch (e) { console.log(e); }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log("Bot jalan di port " + PORT));
