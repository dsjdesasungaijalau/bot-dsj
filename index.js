// ================= BOT DESA - FULL CODE FIX BOS =================
// Desa Sungai Jalau - Kampar Utara - Kampar - Riau

const express = require('express');
const axios = require('axios');
const app = express();
app.use(express.json());

// ===== SETTING BOS =====
const VERIFY_TOKEN = "desa_sungai_jalau_123";
const WHATSAPP_TOKEN = process.env.WHATSAPP_TOKEN;
const PHONE_NUMBER_ID = process.env.PHONE_NUMBER_ID;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

console.log("=== CEK ENV BOS ===");
console.log("WHATSAPP_TOKEN ada?", !!WHATSAPP_TOKEN, "panjang:", WHATSAPP_TOKEN ? WHATSAPP_TOKEN.length : 0);
console.log("PHONE_NUMBER_ID:", PHONE_NUMBER_ID || "KOSONG BOS!");
console.log("GEMINI_API_KEY ada?", !!GEMINI_API_KEY);

const NO_BOS = "6282283740582";
const NO_KANTOR = "6285181929306";

let ADMIN_TAMBAHAN = [];
let MEMORI_BARU = [];
let menungguOtak = {};
let menungguMauAjukan = {};
let menungguPilihBantuan = {};
let menungguKonfirmasiUpdate = {};
let menungguUpdateDesil = {};
let menungguPindahDomisili = {};
let menungguCekDesil = {};
let lastChatWarga = {};
let pendingKirimDesil = null;
let modeManual = {};
let hitungGagal = {};
let bosAktifChat = null;
let listManualOrder = [];
let lastPesanManual = {};

function tambahKeAntrian(no) {
  if (!listManualOrder.includes(no)) listManualOrder.push(no);
}
function hapusDariAntrian(no) {
  listManualOrder = listManualOrder.filter(n => n !== no);
  if (bosAktifChat === no) bosAktifChat = null;
  delete lastPesanManual[no];
}
function listManualText() {
  if (listManualOrder.length === 0) return "Belum ada yang antri chat manual bos, kosong bos.";
  let teks = `Yang lagi antri chat manual bos:\n\n`;
  listManualOrder.forEach((no, i) => {
    let tandanya = (bosAktifChat === no) ? " ✅ LAGI LU PILIH" : "";
    teks += `${i + 1}. ${no}${tandanya}\nPesan terakhir: ${lastPesanManual[no] || "-"}\n\n`;
  });
  teks += `Cara pilih bos:\nKetik: pilih 1 / pilih 2 / pilih 3\nAbis itu lu tinggal chat biasa aja bos, otomatis kekirim ke warga itu bos.`;
  return teks;
}
function isBos(no) { return no === NO_BOS || no === NO_KANTOR || ADMIN_TAMBAHAN.includes(no); }
function isBisaNambahOtak(no) { return no === NO_BOS || no === NO_KANTOR || ADMIN_TAMBAHAN.includes(no); }
function bisaKirimGratis(no) {
  if (!lastChatWarga[no]) return false;
  return (Date.now() - lastChatWarga[no]) < 24 * 60 * 60 * 1000;
}

// ===== KIRIM PESAN - UDAH DIBENERIN LOG NYA BOS =====
async function kirim(no, teks) {
  if (!WHATSAPP_TOKEN || !PHONE_NUMBER_ID) {
    console.log("❌ GAGAL KIRIM BOS, ENV KOSONG! TOKEN:", !!WHATSAPP_TOKEN, "PHONE_ID:", PHONE_NUMBER_ID);
    return false;
  }
  try {
    const r = await axios.post(`https://graph.facebook.com/v21.0/${PHONE_NUMBER_ID}/messages`, {
      messaging_product: "whatsapp", to: no, type: "text", text: { body: teks }
    }, { headers: { Authorization: `Bearer ${WHATSAPP_TOKEN}` } });
    console.log("✅ BERHASIL KIRIM KE", no, "ID:", r.data.messages?.[0]?.id);
    return true;
  } catch (e) {
    console.log("❌ Gagal kirim ke", no, ":", JSON.stringify(e.response?.data || e.message));
    return false;
  }
}
async function kirimGambar(no, mediaId, caption) {
  if (!WHATSAPP_TOKEN || !PHONE_NUMBER_ID) return;
  try {
    await axios.post(`https://graph.facebook.com/v21.0/${PHONE_NUMBER_ID}/messages`, {
      messaging_product: "whatsapp", to: no, type: "image", image: { id: mediaId, caption: caption || "" }
    }, { headers: { Authorization: `Bearer ${WHATSAPP_TOKEN}` } });
  } catch (e) { console.log("Gagal kirim gambar:", e.response?.data || e.message); }
}
function mulaiPengajuanDesilDTSN(pengirim, jenis) {
  menungguUpdateDesil[pengirim] = { step: "kk", kk: "", nama: "", foto: [], jenis: jenis };
  return kirim(pengirim, `Siap! Untuk ${jenis}, silahkan ambil dan isi kuesioner dulu di Kantor Desa.\n\nSetelah isi kuesioner, kirim ke sini:\n1. No KK\n2. Nama Kepala Keluarga\n3. 6 foto wajib (akan dituntun satu-satu)\n\nKirim No KK Anda.`);
}
const daftarFoto = ["1. Foto KK","2. Foto KTP Kepala Keluarga","3. Foto Rumah Tampak Depan","4. Foto Ruang Tamu / Dalam Rumah","5. Foto Dapur","6. Foto Kamar Mandi"];

// ===== AI GEMINI =====
async function tanyaAI(pertanyaan, pengirim) {
  let modeBos = isBos(pengirim);
  if (!GEMINI_API_KEY) return modeBos ? "Maaf bos, AI-nya belum disetting Bos." : "Maaf, AI-nya belum disetting. Silahkan tanya soal surat / desil saja.";
  try {
    let instruksi = modeBos
      ? `Kamu adalah admin Bot Desa Sungai Jalau, Kecamatan Kampar Utara, Kabupaten Kampar, Provinsi Riau. Jawab pake bahasa Indonesia santai, pake kata bos di akhir kalimat, singkat, jelas, maksimal 5 kalimat. Jangan ngarang soal data desa, NIK, bantuan per orang, atau jadwal khusus desa. Kalau ditanya pengertian nasional seperti DTSN, KIP, BPJS, jelaskan dengan lengkap tapi gampang dipahami warga. Pertanyaan: ${pertanyaan}`
      : `Kamu adalah admin Bot Desa Sungai Jalau, Kecamatan Kampar Utara, Kabupaten Kampar, Provinsi Riau. Jawab dengan bahasa Indonesia yang sopan, jelas, dan mudah dipahami warga desa. Jangan gunakan kata 'bos'. Jangan mengarang soal data desa, NIK, bantuan per orang, atau jadwal khusus desa. Kalau ditanya pengertian nasional seperti DTSN, KIP, BPJS, jelaskan dengan lengkap tapi gampang dipahami. Maksimal 5 kalimat. Pertanyaan warga: ${pertanyaan}`;
    const res = await axios.post(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`, { contents: [{ parts: [{ text: instruksi }] }] });
    return res.data.candidates?.[0]?.content?.parts?.[0]?.text || "Maaf, AI-nya sedang bermasalah.";
  } catch (e) {
    return isBos(pengirim) ? "Maaf bos, AI-nya lagi capek bos, coba tanya soal surat / desil aja dulu bos." : "Maaf, AI-nya sedang bermasalah, silahkan tanya soal surat / desil saja dulu.";
  }
}
function isMenjorokDesa(pesanKecil) {
  let kataDesa = ["saya","aku","nik","kk saya","sungai jalau","desa kita","kades","kantor desa","bantuan saya","saya dapat","saya masuk","nama saya","kapan cair","cek desil"];
  return kataDesa.some(k => pesanKecil.includes(k));
}
function isNasional(pesanKecil) {
  let kataNasional = ["apa itu","apa artinya","jelaskan","pengertian","kenapa","bagaimana","apa bedanya","dtsn","kip","kis","bpjs","dtks","bansos","pkh","bpnt","pbi"];
  return kataNasional.some(k => pesanKecil.includes(k));
}

// ===== HEALTH CHECK BOS - BIAR RENDER GAK TIDUR BOS =====
app.get('/', (req, res) => res.send("BOT DESA JALAN BOS!"));
app.get('/webhook', (req, res) => {
  console.log("GET VERIFIKASI MASUK BOS:", req.query);
  if (req.query['hub.mode'] === 'subscribe' && req.query['hub.verify_token'] === VERIFY_TOKEN) return res.status(200).send(req.query['hub.challenge']);
  return res.sendStatus(403);
});

app.post('/webhook', async (req, res) => {
  res.sendStatus(200);
  console.log("=== POST MASUK BOS ===", JSON.stringify(req.body));
  try {
    const entry = req.body.entry?.[0];
    const value = entry?.changes?.[0]?.value;
    // FIX BOS: Kalau cuma status terkirim / dibaca, skip, bukan pesan bos!
    if (!value?.messages) { console.log("SKIP BOS, BUKAN PESAN, CUMA STATUS:", JSON.stringify(value?.statuses || value)); return; }
    const msg = value?.messages?.[0];
    if (!msg) { console.log("SKIP BOS, MSG KOSONG"); return; }
    const pengirim = msg.from;
    console.log("DARI:", pengirim, "TYPE:", msg.type, "ISI:", msg.text?.body || "[FOTO/AUDIO]");
    lastChatWarga[pengirim] = Date.now();
    let modeBos = isBos(pengirim);
    let pesanAwal = msg.text?.body?.trim() || "";
    let pesanKecilAwal = pesanAwal.toLowerCase();

    if (pengirim === NO_BOS) {
      if (pesanKecilAwal === "list manual" || pesanKecilAwal === "list" || pesanKecilAwal === "antrian") return kirim(pengirim, listManualText());
      if (pesanKecilAwal.startsWith("pilih ")) {
        let arg = pesanAwal.replace(/pilih /i, "").trim().replace(/[^0-9]/g, "");
        let noTujuan = "";
        if (arg.length <= 2) {
          let idx = parseInt(arg) - 1;
          if (isNaN(idx) || !listManualOrder[idx]) return kirim(pengirim, `Gak ada nomor urut ${arg} bos. Coba ketik: list manual`);
          noTujuan = listManualOrder[idx];
        } else {
          noTujuan = arg;
          if (noTujuan.startsWith("0")) noTujuan = "62" + noTujuan.slice(1);
          if (!modeManual[noTujuan]) { modeManual[noTujuan] = true; tambahKeAntrian(noTujuan); }
        }
        bosAktifChat = noTujuan;
        return kirim(pengirim, `✅ Siap Bos! Sekarang lu lagi chat sama ${noTujuan} bos.\n\nLu tinggal ketik biasa aja bos, otomatis kekirim ke dia bos.\n\nMau pindah? Ketik: pilih 1 / pilih 2\nMau lepas? Ketik: lepas\nMau selesai sama dia? Ketik: selesai`);
      }
      if (pesanKecilAwal === "lepas") { bosAktifChat = null; return kirim(pengirim, "Siap Bos! Udah dilepas, lu balik ke mode biasa lagi. Ketik: list manual buat liat antrian."); }
      if (pesanKecilAwal === "selesai" || pesanKecilAwal.startsWith("selesai ")) {
        let noTujuan = "";
        if (pesanKecilAwal === "selesai") {
          if (!bosAktifChat) return kirim(pengirim, "Lu belum pilih siapa-siapa bos. Ketik: list manual dulu, terus pilih 1");
          noTujuan = bosAktifChat;
        } else {
          noTujuan = pesanAwal.replace(/selesai /i, "").replace(/[^0-9]/g, "");
          if (noTujuan.startsWith("0")) noTujuan = "62" + noTujuan.slice(1);
        }
        delete modeManual[noTujuan]; delete hitungGagal[noTujuan]; hapusDariAntrian(noTujuan);
        await kirim(noTujuan, "Terima kasih sudah chat dengan Bos. Mohon jangan telepon ya, silahkan chat saja jika ada perlu. Sekarang Anda kembali dilayani Bot Desa ya. Ketik halo untuk mulai lagi.");
        return kirim(pengirim, `Siap Bos! Nomor ${noTujuan} udah selesai & balik ke Bot lagi.`);
      }
      if (pesanKecilAwal.startsWith("balas ")) {
        let sisa = pesanAwal.replace(/balas /i, "").trim();
        let noTujuan = sisa.split(/\s+/)[0]?.replace(/[^0-9]/g, "");
        if (noTujuan.startsWith("0")) noTujuan = "62" + noTujuan.slice(1);
        let isiPesan = sisa.split(/\s+/).slice(1).join(" ");
        if (!noTujuan || !isiPesan) { await kirim(pengirim, "Format Bos: balas 62812xxx isi pesannya"); return; }
        await kirim(noTujuan, isiPesan);
        await kirim(pengirim, `✅ Udah dikirim ke ${noTujuan} Bos.`);
        return;
      }
      if (bosAktifChat && msg.text) {
        await kirim(bosAktifChat, pesanAwal);
        return;
      }
    }

    if (modeManual[pengirim] && pengirim !== NO_BOS && pengirim !== NO_KANTOR) {
      if (pesanKecilAwal === "selesai" || pesanKecilAwal === "udah selesai" || pesanKecilAwal === "balik ke bot") {
        delete modeManual[pengirim]; hapusDariAntrian(pengirim);
        await kirim(pengirim, "Siap, Anda kembali dilayani Bot Desa. Ketik halo untuk mulai lagi.");
        await kirim(NO_BOS, `Notifikasi: No ${pengirim} sudah selesai chat manual, balik ke Bot.`);
        return;
      }
      if (msg.type === "image") {
        lastPesanManual[pengirim] = "[Kirim Foto]"; tambahKeAntrian(pengirim);
        await kirim(NO_BOS, `📩 CHAT MANUAL - Dari: ${pengirim}\n\nWarga kirim foto, liat di bawah ini bos.\n\nLiat antrian: list manual\nPilih: pilih ${listManualOrder.indexOf(pengirim) + 1} (atau pilih ${pengirim})`);
        await kirimGambar(NO_BOS, msg.image?.id, `Foto dari ${pengirim} - Mode Manual`);
        return;
      }
      if (msg.text) {
        lastPesanManual[pengirim] = pesanAwal; tambahKeAntrian(pengirim);
        let nomorUrut = listManualOrder.indexOf(pengirim) + 1;
        let tandaAktif = (bosAktifChat === pengirim) ? " ✅ LAGI LU PILIH - Tinggal ketik biasa aja bos" : `Ketik: pilih ${nomorUrut} buat jawab dia bos`;
        await kirim(NO_BOS, `📩 CHAT MANUAL - Dari: ${pengirim} (No ${nomorUrut})\n\nPesan: ${pesanAwal}\n\n${tandaAktif}\nLiat semua: list manual`);
        return;
      }
      return;
    }

    if (msg.type === "image" && menungguPindahDomisili[pengirim]) {
      let mediaId = msg.image?.id; delete menungguPindahDomisili[pengirim];
      await kirim(NO_KANTOR, `🔔 PINDAH DOMISILI\n\nDari: ${pengirim}\nKeterangan: Foto KK sudah dikirim, fotokopi KK akan diantar ke Kantor Desa.\n\nFoto KK di bawah ini.`);
      await kirimGambar(NO_KANTOR, mediaId, `Foto KK Pindah Domisili - ${pengirim}`);
      await kirim(NO_BOS, `Notifikasi: No ${pengirim} mau pindah domisili, foto KK sudah diteruskan ke Kantor.`);
      await kirim(pengirim, `Terima kasih! Foto KK sudah diteruskan ke Kantor Desa. Jangan lupa antar fotokopi KK nya ke Kantor Desa ya.`);
      return;
    }
    if (msg.type === "image" && menungguUpdateDesil[pengirim] && menungguUpdateDesil[pengirim].step === "foto") {
      let mediaId = msg.image?.id; let d = menungguUpdateDesil[pengirim]; d.foto.push(mediaId); let sudah = d.foto.length;
      if (sudah < 6) { await kirim(pengirim, `✅ Foto ke-${sudah} diterima.\n\nLanjut kirim foto berikutnya:\n${daftarFoto[sudah]}`); return; }
      await kirim(NO_KANTOR, `🔔 PENGAJUAN ${d.jenis}\n\nDari: ${pengirim}\nNo KK: ${d.kk}\nNama Kepala Keluarga: ${d.nama}\nKeterangan: Sudah isi kuesioner di Kantor Desa + kirim 6 foto wajib.\n\nFoto dikirim di bawah ini.`);
      for (let i = 0; i < d.foto.length; i++) await kirimGambar(NO_KANTOR, d.foto[i], `${daftarFoto[i]} - ${d.nama} - KK ${d.kk}`);
      await kirim(NO_BOS, `Notifikasi: Pengajuan ${d.jenis} dari ${pengirim} (${d.nama}) sudah diteruskan ke Kantor.`);
      delete menungguUpdateDesil[pengirim];
      await kirim(pengirim, `Terima kasih! Semua data ${d.jenis} sudah lengkap dan diteruskan ke Kantor Desa. Silahkan tunggu info selanjutnya dari Kantor Desa ya.`);
      return;
    }
    if (!msg.text) return;
    let pesan = msg.text.body.trim();
    let pesanKecil = pesan.toLowerCase();

    if (pengirim === NO_BOS && pesanKecil === "lanjut kirim" && pendingKirimDesil) {
      let p = pendingKirimDesil; pendingKirimDesil = null; delete menungguCekDesil[p.noWarga];
      if (p.desil >= 1 && p.desil <= 4) {
        if (p.keterangan) { await kirim(p.noWarga, `Desil Anda: ${p.desil}. Keterangan: ${p.keterangan}.`); return kirim(pengirim, `Siap Bos! Udah gue LANJUTIN kirim Desil ${p.desil} ke ${p.noWarga} + keterangan.`); }
        menungguMauAjukan[p.noWarga] = p.desil; await kirim(p.noWarga, `Desil Anda: ${p.desil}`); return kirim(pengirim, `Siap Bos! Udah gue LANJUTIN kirim Desil ${p.desil} ke ${p.noWarga}.`);
      } else {
        menungguKonfirmasiUpdate[p.noWarga] = p.desil; await kirim(p.noWarga, `Desil Anda: ${p.desil}. Maaf, Desil Anda 5-10, tidak bisa mengajukan bantuan saat ini.\n\nMau ajukan pembaharuan desil? Jawab YA / TIDAK`); return kirim(pengirim, `Siap Bos! Udah gue LANJUTIN kirim Desil ${p.desil} ke ${p.noWarga}.`);
      }
    }
    if (pengirim === NO_BOS && pesanKecil === "batal kirim" && pendingKirimDesil) { pendingKirimDesil = null; return kirim(pengirim, "Siap Bos! Dibatalin, gak jadi dikirim. Aman bos, gak kena bayar / blunder."); }
    if (pesanKecil.startsWith("tambah admin")) {
      if (pengirim !== NO_BOS) return kirim(pengirim, "Maaf, hanya Bos utama yang bisa menambah admin.");
      let noBaru = pesan.replace(/tambah admin/i, "").replace(/[^0-9]/g, "");
      if (noBaru.startsWith("0")) noBaru = "62" + noBaru.slice(1);
      if (!noBaru) return kirim(pengirim, "Formatnya: tambah admin 0812xxxxxx");
      if (!ADMIN_TAMBAHAN.includes(noBaru)) ADMIN_TAMBAHAN.push(noBaru);
      await kirim(noBaru, "Halo! Selamat, Anda sekarang jadi Admin Bot Desa Sungai Jalau. ✅");
      return kirim(pengirim, `Siap Bos! Nomor ${noBaru} udah bisa nambah otak sekarang.`);
    }
    if (pesanKecil.startsWith("hapus admin")) {
      if (pengirim !== NO_BOS) return kirim(pengirim, "Maaf, hanya Bos utama yang bisa menghapus admin.");
      let noHapus = pesan.replace(/hapus admin/i, "").replace(/[^0-9]/g, "");
      if (noHapus.startsWith("0")) noHapus = "62" + noHapus.slice(1);
      ADMIN_TAMBAHAN = ADMIN_TAMBAHAN.filter(n => n !== noHapus);
      await kirim(noHapus, "Halo! Terima kasih sudah membantu jadi Admin Bot Desa Sungai Jalau. 🙏 Akses menambah otak Anda sudah dinonaktifkan oleh Bos.");
      return kirim(pengirim, `Siap Bos! Nomor ${noHapus} udah gak bisa nambah otak lagi.`);
    }
    if (pesanKecil === "lihat admin") {
      if (pengirim !== NO_BOS) return kirim(pengirim, "Maaf, hanya Bos yang bisa melihat.");
      return kirim(pengirim, `Daftar yang bisa nambah otak:\n1. Bos: ${NO_BOS}\n2. Kantor: ${NO_KANTOR}\n3. Tambahan: ${ADMIN_TAMBAHAN.join(", ") || "belum ada"}`);
    }
    if (pengirim === NO_BOS && pesanKecil.startsWith("kirim desil")) {
      let parts = pesan.replace(/kirim desil/i, "").trim().split(/\s+/);
      let noWarga = parts[0]?.replace(/[^0-9]/g, "");
      if (noWarga.startsWith("0")) noWarga = "62" + noWarga.slice(1);
      let desil = parseInt(parts[1]); let keterangan = parts.slice(2).join(" ");
      if (!noWarga || isNaN(desil)) return kirim(pengirim, "Format Bos: kirim desil 0812xxx 3 atau kirim desil 0812xxx 2 PKH dapat");
      if (desil < 1 || desil > 10) return kirim(pengirim, "Desil harus 1-10 Bos.");
      if (!bisaKirimGratis(noWarga)) { pendingKirimDesil = { noWarga, desil, keterangan }; return kirim(pengirim, `⚠️ STOP BOS! SATPAM BLUNDER BOS!\n\nNomor ${noWarga} udah LEWAT 24 JAM gak chat / belum pernah chat bos!\n\nKalo dipaksa kirim sekarang, bisa GAGAL / KENA BAYAR + harus pake TEMPLATE bos!\n\nMau lanjut gak Bos?\nKetik: lanjut kirim = tetep kirim\nKetik: batal kirim = gak jadi kirim`); }
      delete menungguCekDesil[noWarga];
      if (desil >= 1 && desil <= 4) {
        if (keterangan) { await kirim(noWarga, `Desil Anda: ${desil}. Keterangan: ${keterangan}.`); return kirim(pengirim, `Siap Bos! Desil ${desil} sudah dikirim ke ${noWarga} + Keterangan: ${keterangan}`); }
        menungguMauAjukan[noWarga] = desil; await kirim(noWarga, `Desil Anda: ${desil}`); return kirim(pengirim, `Siap Bos! Desil ${desil} sudah dikirim ke ${noWarga}. (Masih < 24 jam, aman gratis bos)`);
      } else {
        menungguKonfirmasiUpdate[noWarga] = desil; await kirim(noWarga, `Desil Anda: ${desil}. Maaf, Desil Anda 5-10, tidak bisa mengajukan bantuan saat ini.\n\nMau ajukan pembaharuan desil? Jawab YA / TIDAK`); return kirim(pengirim, `Siap Bos! Desil ${desil} sudah dikirim ke ${noWarga} + ditawari pembaharuan.`);
      }
    }
    if (pesanKecil.includes("pindah domisili") || pesanKecil.includes("mau pindah") || pesanKecil === "pindah") {
      menungguPindahDomisili[pengirim] = true; await kirim(pengirim, `Siap! Untuk pindah domisili, tolong kirim foto KK di sini, dan fotokopi KK nya di antar ke Kantor Desa ya. Terima kasih.`); return;
    }
    if (pesanKecil.includes("daftar dtsn") || pesanKecil.includes("mau dtsn") || pesanKecil === "dtsn") {
      if (!menungguMauAjukan[pengirim] && !menungguPilihBantuan[pengirim]) { await mulaiPengajuanDesilDTSN(pengirim, "DTSN"); return; }
    }
    if (menungguUpdateDesil[pengirim]) {
      let d = menungguUpdateDesil[pengirim];
      if (d.step === "kk") {
        let kkBersih = pesan.replace(/\D/g, "");
        if (kkBersih.length !== 16) { await kirim(pengirim, "No KK harus 16 angka. Coba kirim lagi No KK Anda."); return; }
        d.kk = kkBersih; d.step = "nama"; await kirim(pengirim, `No KK ${kkBersih} diterima.\n\nSekarang kirim Nama Kepala Keluarga sesuai KK.`); return;
      }
      if (d.step === "nama") { d.nama = pesan; d.step = "foto"; await kirim(pengirim, `Nama ${pesan} diterima.\n\nSekarang kirim 6 foto wajib satu-satu ya.\n\nPertama kirim:\n${daftarFoto[0]}`); return; }
      if (d.step === "foto") { await kirim(pengirim, `Mohon kirim foto ya, bukan teks.\n\nSekarang kirim:\n${daftarFoto[d.foto.length]}`); return; }
    }
    if (menungguKonfirmasiUpdate[pengirim]) {
      if (["ya","iya","mau","yes"].includes(pesanKecil)) { delete menungguKonfirmasiUpdate[pengirim]; await mulaiPengajuanDesilDTSN(pengirim, "PERUBAHAN DESIL"); return; }
      if (["tidak","tidak mau","gak","no"].includes(pesanKecil)) { delete menungguKonfirmasiUpdate[pengirim]; await kirim(pengirim, `Baik, terima kasih. Jika nanti mau ajukan pembaharuan desil, silahkan chat "mau pembaharuan desil" ya.`); return; }
      await kirim(pengirim, "Mohon jawab YA atau TIDAK saja. Mau ajukan pembaharuan desil?"); return;
    }
    if (menungguMauAjukan[pengirim]) {
      if (pesanKecil.includes("mau ajukan") || pesanKecil.includes("ajukan") || pesanKecil.includes("mau daftar bantuan") || pesanKecil.includes("daftar bantuan")) {
        let desil = menungguMauAjukan[pengirim]; delete menungguMauAjukan[pengirim]; menungguPilihBantuan[pengirim] = desil; await kirim(pengirim, `Siap! Mau ajukan yang mana?\n\nKetik salah satu:\n- PKH\n- BPNT\n- PBI-JK`); return;
      } else { delete menungguMauAjukan[pengirim]; }
    }
    if (menungguPilihBantuan[pengirim]) {
      let pilihan = pesanKecil.toUpperCase().replace("PBI JK", "PBI-JK");
      if (["PKH","BPNT","PBI-JK","PBI"].includes(pilihan)) {
        let desil = menungguPilihBantuan[pengirim]; let namaBantuan = pilihan === "PBI" ? "PBI-JK" : pilihan; delete menungguPilihBantuan[pengirim];
        await kirim(NO_BOS, `🔔 PENGAJUAN BANTUAN BARU BOS!\n\nDari: ${pengirim}\nDesil: ${desil}\nMengajukan: ${namaBantuan}\n\nTolong dicek ya Bos!`);
        await kirim(pengirim, `Pengajuan ${namaBantuan} Anda (Desil ${desil}) sudah diteruskan ke Bos.\n\nTolong kirim foto KK di sini, dan fotokopi KK nya di antar ke Kantor Desa ya. Terima kasih.`); return;
      } else { await kirim(pengirim, "Pilih salah satu: ketik PKH / BPNT / PBI-JK"); return; }
    }
    if (pesanKecil.includes("pembaharuan desil") || pesanKecil.includes("perubahan desil") || pesanKecil.includes("update desil")) { await mulaiPengajuanDesilDTSN(pengirim, "PERUBAHAN DESIL"); return; }
    if (pesanKecil.includes("desil") && (pesanKecil.includes("cek") || pesanKecil.includes("berapa"))) {
      if (!pesanKecil.includes("kirim")) { menungguCekDesil[pengirim] = { step: "kk", kk: "", nama: "" }; await kirim(pengirim, "Untuk cek desil, kirim No KK Anda.\n\nContoh: 140101xxxxxx"); return; }
    }
    if (menungguCekDesil[pengirim] && menungguCekDesil[pengirim].step === "kk") {
      if (pesanKecil.includes("cek") && pesanKecil.includes("desil")) return;
      let kk = pesan.replace(/[^0-9]/g, ""); menungguCekDesil[pengirim].kk = kk; menungguCekDesil[pengirim].step = "nama"; await kirim(pengirim, `No KK ${kk} tercatat.\n\nKirim Nama Kepala Keluarga.`); return;
    }
    if (menungguCekDesil[pengirim] && menungguCekDesil[pengirim].step === "nama") {
      menungguCekDesil[pengirim].nama = pesan; let d = menungguCekDesil[pengirim];
      await kirim(NO_BOS, `🔔 ADA YANG MAU CEK DESIL BOS!\n\nNomor WA: ${pengirim}\nNo KK: ${d.kk}\nNama Kepala Keluarga: ${d.nama}\n\nTolong dicek ya Bos!\nBalas dengan: kirim desil ${pengirim} [angka 1-10]`);
      delete menungguCekDesil[pengirim]; await kirim(pengirim, "Data Anda sudah diteruskan ke Bos. Tunggu Bos cek desilnya."); return;
    }
    if (pesanKecil === "tambah otak") {
      if (!isBisaNambahOtak(pengirim)) return kirim(pengirim, "Maaf, Anda belum punya izin menambah otak. Hubungi Bos.");
      menungguOtak[pengirim] = true; return kirim(pengirim, modeBos ? "Siap Bos! Silahkan kirim ilmunya." : "Siap! Silahkan kirim ilmunya.");
    }
    if (menungguOtak[pengirim]) { MEMORI_BARU.push(pesan); delete menungguOtak[pengirim]; return kirim(pengirim, modeBos ? "Siap Bos! Otak baru udah kesimpen." : "Siap! Otak baru sudah tersimpan."); }
    if (pesanKecil.includes("mau chat bos") || pesanKecil.includes("hubungi bos") || pesanKecil.includes("ngomong sama bos") || pesanKecil.includes("bicara sama bos") || pesanKecil === "operator" || pesanKecil === "admin" || pesanKecil === "mau sama bos" || pesanKecil === "ya mau chat bos") {
      modeManual[pengirim] = true; tambahKeAntrian(pengirim); lastPesanManual[pengirim] = pesan; delete hitungGagal[pengirim];
      let nomorUrut = listManualOrder.indexOf(pengirim) + 1;
      await kirim(NO_BOS, `🔔 WARGA MINTA CHAT MANUAL BOS!\n\nDari: ${pengirim} (No ${nomorUrut})\nPesan terakhir: ${pesan}\n\nWarga udah dialihin ke Bos, Bot diam total sekarang.\nJawab dia: pilih ${nomorUrut}\nLiat semua: list manual`);
      await kirim(pengirim, `Siap, Anda sudah disambungkan langsung ke Bos. Silahkan chat saja ya, mohon jangan telepon. Bos akan membalas langsung. Jika sudah selesai, ketik: selesai`); return;
    }
    if (pesanKecil.includes("surat")) { delete hitungGagal[pengirim]; return kirim(pengirim, "Untuk surat, datang ke Kantor Desa Sungai Jalau bawa KTP & KK."); }
    if (pesanKecil.includes("posyandu") || pesanKecil.includes("jadwal")) { delete hitungGagal[pengirim]; return kirim(pengirim, "Jadwal Posyandu: Selasa jam 9 di Balai Desa Sungai Jalau."); }
    // FIX BOS: Hi, Hello, P, Test sekarang dikenal bos!
    if (["halo","hai","hi","hello","hey","p","test","tes","assalamualaikum","selamat pagi","selamat siang","selamat malam"].includes(pesanKecil)) {
      delete hitungGagal[pengirim];
      if (modeBos) return kirim(pengirim, "Halo Bos! Siap Bos, mau apa Bos? Ketik: list manual buat liat antrian, atau tanya apa aja Bos.");
      return kirim(pengirim, "Halo! Selamat datang di Bot Desa Sungai Jalau. Mau tanya surat, jadwal posyandu, atau cek desil? Silahkan ketik saja.");
    }
    if (isMenjorokDesa(pesanKecil)) {
      for (let m of MEMORI_BARU) { if (pesanKecil.includes(m.toLowerCase().split(" ")[0])) { delete hitungGagal[pengirim]; return kirim(pengirim, m); } }
      if (modeBos) return kirim(pengirim, "Siap bos, untuk urusan data pribadi / desa lu bos, kirim NIK / No KK lu bos, atau langsung ke Kantor Desa Sungai Jalau bos, biar dicek Bos langsung bos. Jangan tanya ke AI bos, AI gak tau data desa kita bos!");
      return kirim(pengirim, "Untuk urusan data pribadi / desa, silahkan kirim NIK / No KK Anda, atau langsung ke Kantor Desa Sungai Jalau, biar dicek langsung. AI tidak mengetahui data desa kita.");
    }
    if (isNasional(pesanKecil)) { delete hitungGagal[pengirim]; let jawabanAI = await tanyaAI(pesan, pengirim); return kirim(pengirim, jawabanAI); }
    hitungGagal[pengirim] = (hitungGagal[pengirim] || 0) + 1;
    if (hitungGagal[pengirim] >= 3) { delete hitungGagal[pengirim]; return kirim(pengirim, "Maaf, saya belum paham. Sepertinya pertanyaan Anda perlu dijawab langsung oleh Bos.\n\nMau saya sambungkan langsung ke Bos? Ketik: YA MAU CHAT BOS"); }
    return kirim(pengirim, "Maaf, saya belum paham. Coba tanya soal surat, jadwal posyandu, cek desil, atau tanya pengertian seperti: DTSN itu apa?");
  } catch (e) { console.log("❌ ERROR POST BOS:", e); }
});
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log("Bot jalan di port " + PORT + " BOS!"));
