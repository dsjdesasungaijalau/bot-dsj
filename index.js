const express = require('express');
const axios = require('axios');
const app = express();
app.use(express.json());

const VERIFY_TOKEN = process.env.VERIFY_TOKEN || "desa_sungai_jalau_123";
const WHATSAPP_TOKEN = process.env.WHATSAPP_TOKEN;
const PHONE_NUMBER_ID = process.env.PHONE_NUMBER_ID;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

const NO_BOS = "6282283740582";
const NO_KANTOR = "6285181929306";

let ADMIN_TAMBAHAN = [];
let MEMORI_BARU = [];
let menungguOtak = {};
let menungguCekDesil = {};
let menungguPilihBantuan = {};
let menungguUpdateDesil = {};
let lastChatWarga = {};
let pendingKirimDesil = null;

function isBisaNambahOtak(no) {
  return no === NO_BOS || no === NO_KANTOR || ADMIN_TAMBAHAN.includes(no);
}
function bisaKirimGratis(no) {
  if (!lastChatWarga[no]) return false;
  return Date.now() - lastChatWarga[no] < 24 * 60 * 60 * 1000;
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

async function tanyaAI(pertanyaan) {
  if (!GEMINI_API_KEY) return "Maaf bos, AI-nya belum disetting Bos. Coba tanya soal surat / desil aja bos.";
  try {
    const res = await axios.post(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`, {
      contents: [{ parts: [{ text: `Kamu adalah admin Bot Desa Sungai Jalau, Binjai, Sumatera Utara. Jawab pake bahasa Indonesia santai, pake kata bos di akhir kalimat, singkat, jelas, maksimal 5 kalimat. Jangan ngarang soal data desa, NIK, bantuan per orang, atau jadwal khusus desa. Kalau ditanya pengertian nasional seperti DTSN, KIP, BPJS, jelaskan dengan lengkap tapi gampang dipahami warga. Pertanyaan warga: ${pertanyaan}` }] }]
    });
    return res.data.candidates?.[0]?.content?.parts?.[0]?.text || "Maaf bos, AI-nya lagi bengong bos, coba tanya lagi bos.";
  } catch (e) {
    console.log("Gagal AI:", e.response?.data || e.message);
    return "Maaf bos, AI-nya lagi capek bos, coba tanya soal surat / desil aja dulu bos.";
  }
}

function isMenjorokDesa(pesanKecil) {
  // FIX BOS: jangan cuma "saya"/"aku", harus ada kata data desa beneran
  let kataDesa = ["nik", "kk saya", "sungai jalau", "desa kita", "kades", "kantor desa", "bantuan saya", "saya dapat", "saya masuk", "nama saya", "kapan cair", "cek desil", "desil saya"];
  return kataDesa.some(k => pesanKecil.includes(k));
}
function isNasional(pesanKecil) {
  let kataNasional = ["apa itu", "apa artinya", "jelaskan", "pengertian", "kenapa", "bagaimana", "apa bedanya", "dtsn", "kip", "kis", "bpjs", "dtks", "bansos", "pkh", "bpnt", "pbi"];
  return kataNasional.some(k => pesanKecil.includes(k));
}

// FIX BOS: biar root gak Not Found, Render tau bot hidup
app.get('/', (req, res) => res.status(200).send('Bot Desa Sungai Jalau jalan bos!'));

app.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  if (mode === 'subscribe' && token === VERIFY_TOKEN) return res.status(200).send(challenge);
  return res.sendStatus(403);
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
    console.log("PESAN MASUK BOS:", pengirim, msg.type, msg.text?.body || "(gambar)");
    lastChatWarga[pengirim] = Date.now();

    if (msg.type === "image" && menungguUpdateDesil[pengirim] && menungguUpdateDesil[pengirim].step === "foto") {
      let mediaId = msg.image?.id;
      menungguUpdateDesil[pengirim].foto.push(mediaId);
      let jml = menungguUpdateDesil[pengirim].foto.length;
      if (jml < 4) return kirim(pengirim, `Foto ${jml} diterima. Kirim lagi, minimal 4 foto rumah. Kalo udah, ketik: selesai`);
      if (jml >= 4 && jml < 6) return kirim(pengirim, `Foto ${jml} diterima. Bisa tambah lagi sampe 6 foto, atau ketik: selesai untuk kirim ke Kantor.`);
      if (jml >= 6) {
        let d = menungguUpdateDesil[pengirim];
        await kirim(NO_KANTOR, `🔔 PENGAJUAN PERUBAHAN DESIL (5-10)\n\nDari: ${pengirim}\nNo KK: ${d.kk}\nNama Kepala Keluarga: ${d.nama}\nFoto rumah: ${d.foto.length} foto, dikirim di bawah ini.`);
        for (let fid of d.foto) await kirimGambar(NO_KANTOR, fid, `Foto rumah - ${d.nama} - KK ${d.kk}`);
        await kirim(NO_BOS, `Notifikasi: No ${pengirim} mengajukan perubahan desil.`);
        delete menungguUpdateDesil[pengirim];
        return kirim(pengirim, "Data + foto kamu sudah dikirim ke Kantor Desa. Terima kasih!");
      }
      return;
    }

    if (!msg.text) return;
    let pesan = msg.text.body.trim();
    let pesanKecil = pesan.toLowerCase();

    // FIX BOS: sapaan ditangkep paling atas, biar "hi" gak nyasar ke fallback
    if (["hi", "hai", "halo", "hello", "assalamualaikum", "assalamu'alaikum", "selamat pagi", "selamat siang", "selamat malam", "pagi", "siang", "malam"].includes(pesanKecil) || ["hi", "hai", "halo", "hello"].some(k => pesanKecil === k || pesanKecil.startsWith(k + " "))) {
      return kirim(pengirim, "Halo! Selamat datang di Bot Desa Sungai Jalau. Mau tanya surat, jadwal posyandu, atau cek desil? Silahkan ketik aja.");
    }

    if (pengirim === NO_BOS && pesanKecil === "lanjut kirim" && pendingKirimDesil) {
      let p = pendingKirimDesil;
      pendingKirimDesil = null;
      delete menungguCekDesil[p.noWarga];
      if (p.desil >= 1 && p.desil <= 4) {
        menungguPilihBantuan[p.noWarga] = p.desil;
        await kirim(p.noWarga, `Hasil cek desil kamu: DESIL ${p.desil} ✅\n\nDesil kamu 1-4, ada peluang dapat bantuan. Kamu mau ajukan yang mana?\n\nKetik salah satu:\n1. PKH\n2. BPNT\n3. PBI-JK`);
        return kirim(pengirim, `Siap Bos! Udah gue LANJUTIN kirim Desil ${p.desil} ke ${p.noWarga} (walaupun udah lewat 24 jam, pake resiko bos).`);
      } else {
        menungguUpdateDesil[p.noWarga] = { step: "kk", kk: "", nama: "", foto: [] };
        await kirim(p.noWarga, `Hasil cek desil kamu: DESIL ${p.desil}\n\nUntuk desil 5-10, isi kuesioner di Kantor Desa.\n\nSetelah itu, kirim ke sini:\n1. No KK\n2. Nama Kepala Keluarga\n3. Foto rumah 4-6 foto\n\nKirim No KK kamu.`);
        return kirim(pengirim, `Siap Bos! Udah gue LANJUTIN kirim Desil ${p.desil} ke ${p.noWarga}.`);
      }
    }
    if (pengirim === NO_BOS && pesanKecil === "batal kirim" && pendingKirimDesil) {
      pendingKirimDesil = null;
      return kirim(pengirim, "Siap Bos! Dibatalin, gak jadi dikirim. Aman bos, gak kena bayar / blunder.");
    }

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

    if (pengirim === NO_BOS && pesanKecil.startsWith("kirim desil")) {
      let parts = pesan.replace(/kirim desil/i, "").trim().split(/\s+/);
      let noWarga = parts[0]?.replace(/[^0-9]/g, "");
      if (noWarga?.startsWith("0")) noWarga = "62" + noWarga.slice(1);
      let desil = parseInt(parts[1]);
      if (!noWarga || !desil) return kirim(pengirim, "Format Bos: kirim desil 0812xxx 3");
      if (desil < 1 || desil > 10) return kirim(pengirim, "Desil harus 1-10 Bos.");
      if (!bisaKirimGratis(noWarga)) {
        pendingKirimDesil = { noWarga, desil };
        return kirim(pengirim, `⚠️ STOP BOS! SATPAM BLUNDER BOS!\n\nNomor ${noWarga} udah LEWAT 24 JAM gak chat / belum pernah chat bos!\n\nKalo dipaksa kirim sekarang, bisa GAGAL / KENA BAYAR + harus pake TEMPLATE bos!\n\nMau lanjut gak Bos?\nKetik: lanjut kirim = tetep kirim\nKetik: batal kirim = gak jadi kirim`);
      }
      delete menungguCekDesil[noWarga];
      if (desil >= 1 && desil <= 4) {
        menungguPilihBantuan[noWarga] = desil;
        await kirim(noWarga, `Hasil cek desil kamu: DESIL ${desil} ✅\n\nDesil kamu 1-4, ada peluang dapat bantuan. Kamu mau ajukan yang mana?\n\nKetik salah satu:\n1. PKH\n2. BPNT\n3. PBI-JK`);
        return kirim(pengirim, `Siap Bos! Desil ${desil} sudah dikirim ke ${noWarga} + dikasih pilihan bantuan. (Masih < 24 jam, aman gratis bos)`);
      } else {
        menungguUpdateDesil[noWarga] = { step: "kk", kk: "", nama: "", foto: [] };
        await kirim(noWarga, `Hasil cek desil kamu: DESIL ${desil}\n\nUntuk desil 5-10, isi kuesioner di Kantor Desa.\n\nSetelah itu, kirim ke sini:\n1. No KK\n2. Nama Kepala Keluarga\n3. Foto rumah 4-6 foto\n\nKirim No KK kamu.`);
        return kirim(pengirim, `Siap Bos! Desil ${desil} sudah dikirim ke ${noWarga} + disuruh isi kuesioner.`);
      }
    }

    if (menungguPilihBantuan[pengirim]) {
      let pilihan = pesanKecil.toUpperCase();
      if (["PKH", "BPNT", "PBI-JK", "PBI JK", "PBI"].includes(pilihan)) {
        let desil = menungguPilihBantuan[pengirim];
        let namaBantuan = pilihan === "PBI" ? "PBI-JK" : pilihan;
        await kirim(NO_BOS, `🔔 PENGAJUAN BANTUAN BARU BOS!\n\nDari: ${pengirim}\nDesil: ${desil}\nMengajukan: ${namaBantuan}\n\nTolong dicek ya Bos!`);
        delete menungguPilihBantuan[pengirim];
        return kirim(pengirim, `Pengajuan ${namaBantuan} kamu (Desil ${desil}) sudah diteruskan ke Bos. Tunggu info selanjutnya.`);
      } else {
        return kirim(pengirim, "Pilih salah satu: ketik PKH / BPNT / PBI-JK");
      }
    }

    if (menungguUpdateDesil[pengirim]) {
      let d = menungguUpdateDesil[pengirim];
      if (d.step === "kk") {
        d.kk = pesan.replace(/[^0-9]/g, "");
        if (d.kk.length < 10) return kirim(pengirim, "No KK nya kurang bos, kirim 16 digit bos. Contoh: 140101xxxxxx");
        d.step = "nama";
        return kirim(pengirim, `No KK ${d.kk} tercatat.\n\nKirim Nama Kepala Keluarga.`);
      }
      if (d.step === "nama") {
        d.nama = pesan;
        d.step = "foto";
        return kirim(pengirim, `Nama: ${pesan} tercatat.\n\nKirim foto rumah, 4-6 foto. Kirim satu-satu. Kalo udah, ketik: selesai`);
      }
      if (d.step === "foto" && pesanKecil === "selesai") {
        if (d.foto.length < 4) return kirim(pengirim, `Baru ${d.foto.length} foto. Minimal 4 foto, kirim lagi.`);
        await kirim(NO_KANTOR, `🔔 PENGAJUAN PERUBAHAN DESIL (5-10)\n\nDari: ${pengirim}\nNo KK: ${d.kk}\nNama Kepala Keluarga: ${d.nama}\nFoto rumah: ${d.foto.length} foto, dikirim di bawah ini.`);
        for (let fid of d.foto) await kirimGambar(NO_KANTOR, fid, `Foto rumah - ${d.nama} - KK ${d.kk}`);
        await kirim(NO_BOS, `Notifikasi: No ${pengirim} mengajukan perubahan desil.`);
        delete menungguUpdateDesil[pengirim];
        return kirim(pengirim, "Data + foto kamu sudah dikirim ke Kantor Desa. Terima kasih!");
      }
      if (d.step === "foto") return kirim(pengirim, "Kirim foto rumah (4-6 foto). Kalo udah, ketik: selesai");
    }

    if (pesanKecil.includes("desil") && (pesanKecil.includes("cek") || pesanKecil.includes("berapa"))) {
      if (!pesanKecil.includes("kirim")) {
        menungguCekDesil[pengirim] = { step: "kk", kk: "", nama: "" };
        return kirim(pengirim, "Untuk cek desil, kirim No KK kamu.\n\nContoh: 140101xxxxxx");
      }
    }

    if (menungguCekDesil[pengirim] && menungguCekDesil[pengirim].step === "kk") {
      // FIX BOS: kalo user ngetik "cek desil" lagi, jangan diem, kasih tau lagi
      if (pesanKecil.includes("cek") && pesanKecil.includes("desil")) return kirim(pengirim, "Siap bos, kirim No KK kamu bos. Contoh: 140101xxxxxx");
      let kk = pesan.replace(/[^0-9]/g, "");
      if (kk.length < 10) return kirim(pengirim, "No KK nya kurang bos, kirim 16 digit bos.");
      menungguCekDesil[pengirim].kk = kk;
      menungguCekDesil[pengirim].step = "nama";
      return kirim(pengirim, `No KK ${kk} tercatat.\n\nKirim Nama Kepala Keluarga.`);
    }

    if (menungguCekDesil[pengirim] && menungguCekDesil[pengirim].step === "nama") {
      menungguCekDesil[pengirim].nama = pesan;
      let d = menungguCekDesil[pengirim];
      await kirim(NO_BOS, `🔔 ADA YANG MAU CEK DESIL BOS!\n\nNomor WA: ${pengirim}\nNo KK: ${d.kk}\nNama Kepala Keluarga: ${d.nama}\n\nTolong dicek ya Bos!\nBalas dengan: kirim desil ${pengirim} [angka 1-10]`);
      delete menungguCekDesil[pengirim];
      return kirim(pengirim, "Data kamu sudah diteruskan ke Bos. Tunggu Bos cek desilnya.");
    }

    if (pesanKecil === "tambah otak") {
      if (!isBisaNambahOtak(pengirim)) return kirim(pengirim, "Maaf, kamu belum punya izin nambah otak. Hubungi Bos.");
      menungguOtak[pengirim] = true;
      return kirim(pengirim, "Siap Bos! Silahkan kirim ilmunya.");
    }
    if (menungguOtak[pengirim]) {
      MEMORI_BARU.push(pesan);
      delete menungguOtak[pengirim];
      return kirim(pengirim, "Siap Bos! Otak baru udah kesimpen.");
    }

    if (pesanKecil.includes("surat")) return kirim(pengirim, "Untuk surat, datang ke Kantor Desa Sungai Jalau bawa KTP & KK.");
    if (pesanKecil.includes("posyandu") || pesanKecil.includes("jadwal")) return kirim(pengirim, "Jadwal Posyandu: Selasa jam 9 di Balai Desa Sungai Jalau.");

    // FIX BOS: cek NASIONAL dulu, baru DESA. Biar "saya mau tanya apa itu DTSN" masuk AI, bukan diblok
    if (isNasional(pesanKecil)) {
      let jawabanAI = await tanyaAI(pesan);
      return kirim(pengirim, jawabanAI);
    }
    if (isMenjorokDesa(pesanKecil)) {
      for (let m of MEMORI_BARU) {
        if (pesanKecil.includes(m.toLowerCase().split(" ")[0])) return kirim(pengirim, m);
      }
      return kirim(pengirim, "Siap bos, untuk urusan data pribadi / desa lu bos, kirim NIK / No KK lu bos, atau langsung ke Kantor Desa Sungai Jalau bos, biar dicek Bos langsung bos. Jangan tanya ke AI bos, AI gak tau data desa kita bos!");
    }

    return kirim(pengirim, "Maaf, saya belum paham. Coba tanya soal surat, jadwal posyandu, cek desil, atau tanya pengertian kayak: DTSN itu apa bos?");

  } catch (e) { console.log(e); }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log("Bot jalan di port " + PORT));
