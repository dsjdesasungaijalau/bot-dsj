// ================= index.js - VERSI SEMPURNA BOS =================
const express = require('express');
const app = express();
app.use(express.json());

// ===== GANTI CONFIG JADI ENV - SEKALI GANTI BOS, GAK USAH UBAH KODE LAGI =====
const VERIFY_TOKEN = process.env.VERIFY_TOKEN;
const NO_BOS = process.env.082283740582;
const NO_KANTOR = process.env.NO_KANTOR;
const daftarFoto = [
  "Foto KK",
  "Foto Rumah Depan",
  "Foto Ruang Tamu",
  "Foto Kamar Mandi Dari Luar",
  "Foto Kamar Mandi Dari Dalam Memperlihatkan Sebagian WC"
];
const { kirim, kirimGambar } = require('./kirim');
const otak = require('./otak');
const { tanyaAI, artikan, isNasional } = require('./ai');
const { mulaiPengajuanDesilDTSN } = require('./dtks');
const { handleSurat } = require('./surat-menyurat');

// ===== FUNGSI PINTAR BOS - KATA KEBALIK + TYPO + URUTAN KATA BOS =====
function kebalik(str) { return str.split("").reverse().join(""); }
function kataKebalik(str) { return str.split(" ").reverse().join(" "); }
// Hilangin huruf dobel bos - paggii jadi pagi, sorre jadi sore
function normalHuruf(str) { return str.replace(/(.)\1+/g, "$1"); }
function isMirip(a, b) {
  // Cek typo ringan bos - beda 1 huruf masih dianggap sama bos
  a = normalHuruf(a); b = normalHuruf(b);
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let beda = 0; let i = 0; let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] !== b[j]) { beda++; if (beda > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } }
    else { i++; j++; }
  }
  return true;
}
function isSalamPintar(pesanBersih) {
  let daftar = ["halo","hai","hi","hello","hey","pagi","siang","sore","malam","ass","askum","aslm","assalam","salam","mikum","samlekom","slm","bro","sis","bang","min","p","test","tes","selamat pagi","selamat siang","selamat sore","selamat malam","assalamualaikum","assalamu alaikum"];
  if (daftar.includes(pesanBersih)) return true;
  // Kata kebalik huruf bos - igap = pagi, eros = sore, mukim = mikum
  if (daftar.includes(kebalik(pesanBersih))) return true;
  // Kata kebalik urutan bos - pagi selamat = selamat pagi
  if (daftar.includes(kataKebalik(pesanBersih))) return true;
  // Typo bos - pgi, pagii, paggii, sorre, mlam = masih salam bos
  let bersih = normalHuruf(pesanBersih);
  for (let d of daftar) { if (isMirip(bersih, d)) return true; if (isMirip(kebalik(bersih), d)) return true; }
  // Awalan salam bos - assalamualaikum wr wb, mikum min, ass min
  if (pesanBersih.startsWith("assalam") || pesanBersih.startsWith("salam") || pesanBersih.startsWith("mikum") || pesanBersih.startsWith("askum") || pesanBersih.startsWith("ass ") || pesanBersih.startsWith("samlekom") || pesanBersih.startsWith("met pagi") || pesanBersih.startsWith("met siang") || pesanBersih.startsWith("met sore") || pesanBersih.startsWith("met malam")) return true;
  return false;
}
function isBatalCekDesil(pesanKecil) {
  let c = pesanKecil.replace(/[^a-z0-9 ]/g, " ").trim();
  if (isSalamPintar(c)) return true;
  if (["bro","sis","bang","min","cok","wkwk","anjay","halo","hai"].includes(c)) return true;
  return false;
}
function sapaanJam() {
  let jam = new Date().getHours();
  if (jam >= 4 && jam < 11) return "Selamat pagi";
  if (jam >= 11 && jam < 15) return "Selamat siang";
  if (jam >= 15 && jam < 18) return "Selamat sore";
  return "Selamat malam";
}

app.get('/', (req, res) => res.send("BOT DESA JALAN BOS!"));
app.get('/webhook', (req, res) => {
  if (req.query['hub.mode'] === 'subscribe' && req.query['hub.verify_token'] === VERIFY_TOKEN) return res.status(200).send(req.query['hub.challenge']);
  return res.sendStatus(403);
});

app.post('/webhook', async (req, res) => {
  res.sendStatus(200);
  try {
    const value = req.body.entry?.[0]?.changes?.[0]?.value;
    if (!value?.messages) return;
    const msg = value.messages[0];
    if (!msg) return;
    const pengirim = msg.from;
    otak.lastChatWarga[pengirim] = Date.now();
    let modeBos = otak.isBos(pengirim);
    let pesanAwal = msg.text?.body?.trim() || "";
    let pesanKecilAwal = pesanAwal.toLowerCase();
    let bosAktifChat = otak.getBosAktif ? otak.getBosAktif() : otak.bosAktifChat;
    let namaPengirim = otak.getNama ? otak.getNama(pengirim) : pengirim;

    // ===== BOS MODE MANUAL BOS =====
    if (pengirim === NO_BOS) {
      if (["list manual","list","antrian"].includes(pesanKecilAwal)) return kirim(pengirim, otak.listManualText());
      if (pesanKecilAwal.startsWith("pilih ")) {
        let arg = pesanAwal.replace(/pilih /i, "").trim().replace(/[^0-9]/g, "");
        let noTujuan = "";
        if (arg.length <= 2) { let idx = parseInt(arg)-1; if (isNaN(idx) || !otak.listManualOrder[idx]) return kirim(pengirim, "Gak ada nomor urut "+arg+" bos."); noTujuan = otak.listManualOrder[idx]; }
        else { noTujuan = arg; if (noTujuan.startsWith("0")) noTujuan = "62"+noTujuan.slice(1); if (!otak.modeManual[noTujuan]) { otak.modeManual[noTujuan]=true; otak.tambahKeAntrian(noTujuan); } }
        if (otak.setBosAktif) otak.setBosAktif(noTujuan); else otak.bosAktifChat = noTujuan;
        let namaTujuan = otak.getNama ? otak.getNama(noTujuan) : noTujuan;
        return kirim(pengirim, `✅ Siap Bos! Sekarang lu lagi chat sama ${namaTujuan} (${noTujuan}) bos.\nLu tinggal ketik biasa aja bos.\nMau lepas? Ketik: lepas\nMau selesai? Ketik: selesai`);
      }
      if (pesanKecilAwal === "lepas") { if (otak.setBosAktif) otak.setBosAktif(null); else otak.bosAktifChat = null; return kirim(pengirim, "Siap Bos! Udah dilepas."); }
      if (pesanKecilAwal === "selesai" || pesanKecilAwal.startsWith("selesai ")) {
        let noTujuan = pesanKecilAwal === "selesai" ? bosAktifChat : pesanAwal.replace(/selesai /i,"").replace(/[^0-9]/g,"");
        if (noTujuan && noTujuan.startsWith("0")) noTujuan = "62"+noTujuan.slice(1);
        if (!noTujuan) return kirim(pengirim, "Lu belum pilih siapa-siapa bos. Ketik: list manual");
        delete otak.modeManual[noTujuan]; delete otak.hitungGagal[noTujuan]; otak.hapusDariAntrian(noTujuan);
        await kirim(noTujuan, "Terima kasih sudah chat dengan Bos. Sekarang Anda kembali dilayani Bot Desa ya. Ketik halo untuk mulai lagi.");
        return kirim(pengirim, `Siap Bos! Nomor ${noTujuan} udah selesai & balik ke Bot lagi.`);
      }
      if (pesanKecilAwal.startsWith("balas ")) {
        let sisa = pesanAwal.replace(/balas /i,"").trim(); let noTujuan = sisa.split(/\s+/)[0]?.replace(/[^0-9]/g,""); if (noTujuan.startsWith("0")) noTujuan="62"+noTujuan.slice(1); let isi = sisa.split(/\s+/).slice(1).join(" ");
        if (!noTujuan || !isi) return kirim(pengirim, "Format Bos: balas 62812xxx isi pesannya");
        await kirim(noTujuan, isi); return kirim(pengirim, `✅ Udah dikirim ke ${noTujuan} Bos.`);
      }
      if (bosAktifChat && msg.text) { await kirim(bosAktifChat, pesanAwal); return; }
    }

    // ===== WARGA MODE MANUAL BOS =====
    if (otak.modeManual[pengirim] && pengirim !== NO_BOS && pengirim !== NO_KANTOR) {
      if (["selesai","udah selesai","balik ke bot"].includes(pesanKecilAwal)) { delete otak.modeManual[pengirim]; otak.hapusDariAntrian(pengirim); await kirim(pengirim, "Siap, Anda kembali dilayani Bot Desa. Ketik halo untuk mulai lagi."); await kirim(NO_BOS, `Notifikasi: ${namaPengirim} (${pengirim}) sudah selesai chat manual.`); return; }
      if (msg.type === "image") { otak.lastPesanManual[pengirim]="[Kirim Foto]"; otak.tambahKeAntrian(pengirim); await kirim(NO_BOS, `📩 CHAT MANUAL - Dari: ${namaPengirim} (${pengirim})\nWarga kirim foto.`); await kirimGambar(NO_BOS, msg.image?.id, `Foto dari ${namaPengirim}`); return; }
      if (msg.text) { otak.lastPesanManual[pengirim]=pesanAwal; otak.tambahKeAntrian(pengirim); let n=otak.listManualOrder.indexOf(pengirim)+1; await kirim(NO_BOS, `📩 CHAT MANUAL - Dari: ${namaPengirim} (${pengirim}) (No ${n})\nPesan: ${pesanAwal}\nKetik: pilih ${n} buat jawab`); return; }
      return;
    }

    // ===== FOTO PINDAH + FOTO DESIL BOS =====
    if (msg.type === "image" && otak.menungguPindahDomisili[pengirim]) {
      let mediaId = msg.image?.id; delete otak.menungguPindahDomisili[pengirim];
      await kirim(NO_KANTOR, `🔔 PINDAH DOMISILI\nDari: ${namaPengirim} (${pengirim})\nFoto KK sudah dikirim.`); await kirimGambar(NO_KANTOR, mediaId, `Foto KK - ${namaPengirim}`);
      await kirim(NO_BOS, `Notifikasi: ${namaPengirim} mau pindah domisili.`); await kirim(pengirim, "Terima kasih! Foto KK sudah diteruskan ke Kantor Desa. Jangan lupa antar fotokopi KK nya ya."); return;
    }
    if (msg.type === "image" && otak.menungguUpdateDesil[pengirim] && otak.menungguUpdateDesil[pengirim].step === "foto") {
      let d = otak.menungguUpdateDesil[pengirim]; d.foto.push(msg.image?.id); let sudah = d.foto.length;
      if (sudah < 6) { await kirim(pengirim, `✅ Foto ke-${sudah} diterima.\nLanjut:\n${daftarFoto[sudah]}`); return; }
      await kirim(NO_KANTOR, `🔔 PENGAJUAN ${d.jenis}\nDari: ${namaPengirim} (${pengirim})\nNo KK: ${d.kk}\nNama: ${d.nama}`); for (let i=0;i<d.foto.length;i++) await kirimGambar(NO_KANTOR, d.foto[i], `${daftarFoto[i]} - ${d.nama}`);
      await kirim(NO_BOS, `Notifikasi: Pengajuan ${d.jenis} dari ${namaPengirim} sudah diteruskan.`); delete otak.menungguUpdateDesil[pengirim]; await kirim(pengirim, `Terima kasih! Semua data ${d.jenis} sudah lengkap dan diteruskan ke Kantor Desa.`); return;
    }
    if (!msg.text) return;
    let pesan = msg.text.body.trim(); let pesanKecil = pesan.toLowerCase();
    let pendingKirimDesil = otak.getPending ? otak.getPending() : otak.pendingKirimDesil;

    // ===== LANJUT / BATAL KIRIM DESIL BOS =====
    if (pengirim === NO_BOS && pesanKecil === "lanjut kirim" && pendingKirimDesil) {
      let p = pendingKirimDesil; if (otak.setPending) otak.setPending(null); else otak.pendingKirimDesil = null; delete otak.menungguCekDesil[p.noWarga];
      if (p.desil >=1 && p.desil <=4) { if (p.keterangan) { await kirim(p.noWarga, `Desil Anda: ${p.desil}. Keterangan: ${p.keterangan}.`); return kirim(pengirim, "Siap Bos! Udah dilanjutin."); } otak.menungguMauAjukan[p.noWarga]=p.desil; await kirim(p.noWarga, `Desil Anda: ${p.desil}`); return kirim(pengirim, "Siap Bos! Udah dilanjutin."); }
      else { otak.menungguKonfirmasiUpdate[p.noWarga]=p.desil; await kirim(p.noWarga, `Desil Anda: ${p.desil}. Maaf, Desil 5-10 tidak bisa ajukan bantuan.\nMau ajukan pembaharuan desil? Jawab YA / TIDAK`); return kirim(pengirim, "Siap Bos! Udah dilanjutin."); }
    }
    if (pengirim === NO_BOS && pesanKecil === "batal kirim" && pendingKirimDesil) { if (otak.setPending) otak.setPending(null); else otak.pendingKirimDesil = null; return kirim(pengirim, "Siap Bos! Dibatalin."); }

    // ===== TAMBAH NAMA BOS =====
    if (pesanKecil.startsWith("tambah nama")) {
      if (pengirim !== NO_BOS) return kirim(pengirim, "Maaf, hanya Bos.");
      let sisa = pesan.replace(/tambah nama/i,"").trim();
      let noBaru = sisa.split(/\s+/)[0]?.replace(/[^0-9]/g,"");
      if (noBaru && noBaru.startsWith("0")) noBaru = "62"+noBaru.slice(1);
      let namaBaru = sisa.split(/\s+/).slice(1).join(" ");
      if (!noBaru || !namaBaru) return kirim(pengirim, "Format Bos: tambah nama 0812xxx Budi Santoso");
      otak.NAMA_WARGA[noBaru] = namaBaru;
      return kirim(pengirim, `Siap Bos! Nomor ${noBaru} udah gue simpen namanya ${namaBaru} bos.`);
    }
    if (pesanKecil === "lihat nama") {
      if (pengirim !== NO_BOS) return kirim(pengirim, "Maaf, hanya Bos.");
      let list = Object.keys(otak.NAMA_WARGA).map(no => `${no} = ${otak.NAMA_WARGA[no]}`).join("\n") || "Belum ada nama bos.";
      return kirim(pengirim, `Daftar Nama Warga Bos:\n${list}`);
    }
    if (pesanKecil.startsWith("hapus nama")) {
      if (pengirim !== NO_BOS) return kirim(pengirim, "Maaf, hanya Bos.");
      let noHapus = pesan.replace(/hapus nama/i,"").replace(/[^0-9]/g,"");
      if (noHapus.startsWith("0")) noHapus = "62"+noHapus.slice(1);
      delete otak.NAMA_WARGA[noHapus];
      return kirim(pengirim, `Siap Bos! Nama untuk ${noHapus} udah dihapus bos.`);
    }

    // ===== ADMIN BOS =====
    if (pesanKecil.startsWith("tambah admin")) {
      if (pengirim !== NO_BOS) return kirim(pengirim, "Maaf, hanya Bos utama.");
      let noBaru = pesan.replace(/tambah admin/i,"").replace(/[^0-9]/g,""); if (noBaru.startsWith("0")) noBaru="62"+noBaru.slice(1); if (!noBaru) return kirim(pengirim, "Format: tambah admin 0812xxx");
      if (!otak.ADMIN_TAMBAHAN.includes(noBaru)) otak.ADMIN_TAMBAHAN.push(noBaru); await kirim(noBaru, "Halo! Anda sekarang jadi Admin Bot Desa Sungai Jalau."); return kirim(pengirim, `Siap Bos! ${noBaru} udah bisa nambah otak.`);
    }
    if (pesanKecil.startsWith("hapus admin")) {
      if (pengirim !== NO_BOS) return kirim(pengirim, "Maaf, hanya Bos utama.");
      let noHapus = pesan.replace(/hapus admin/i,"").replace(/[^0-9]/g,""); if (noHapus.startsWith("0")) noHapus="62"+noHapus.slice(1); otak.ADMIN_TAMBAHAN = otak.ADMIN_TAMBAHAN.filter(n=>n!==noHapus); await kirim(noHapus, "Akses Admin Anda sudah dinonaktifkan."); return kirim(pengirim, `Siap Bos! ${noHapus} udah dihapus.`);
    }
    if (pesanKecil === "lihat admin") { if (pengirim !== NO_BOS) return kirim(pengirim, "Maaf, hanya Bos."); return kirim(pengirim, `Daftar admin:\n1. Bos: ${NO_BOS}\n2. Kantor: ${NO_KANTOR}\n3. Tambahan: ${otak.ADMIN_TAMBAHAN.join(", ") || "belum ada"}`); }

    // ===== KIRIM DESIL BOS =====
    if (pengirim === NO_BOS && pesanKecil.startsWith("kirim desil")) {
      let parts = pesan.replace(/kirim desil/i,"").trim().split(/\s+/); let noWarga = parts[0]?.replace(/[^0-9]/g,""); if (noWarga.startsWith("0")) noWarga="62"+noWarga.slice(1); let desil = parseInt(parts[1]); let keterangan = parts.slice(2).join(" ");
      if (!noWarga || isNaN(desil)) return kirim(pengirim, "Format Bos: kirim desil 0812xxx 3");
      if (desil <1 || desil >10) return kirim(pengirim, "Desil harus 1-10 Bos.");
      if (!otak.bisaKirimGratis(noWarga)) { if (otak.setPending) otak.setPending({ noWarga, desil, keterangan }); else otak.pendingKirimDesil = { noWarga, desil, keterangan }; return kirim(pengirim, `⚠️ STOP BOS! SATPAM BLUNDER BOS!\nNomor ${noWarga} udah LEWAT 24 JAM gak chat bos!\nKetik: lanjut kirim = tetep kirim\nKetik: batal kirim = gak jadi`); }
      delete otak.menungguCekDesil[noWarga];
      if (desil >=1 && desil <=4) { if (keterangan) { await kirim(noWarga, `Desil Anda: ${desil}. Keterangan: ${keterangan}.`); return kirim(pengirim, "Siap Bos! Desil sudah dikirim."); } otak.menungguMauAjukan[noWarga]=desil; await kirim(noWarga, `Desil Anda: ${desil}`); return kirim(pengirim, "Siap Bos! Desil sudah dikirim."); }
      else { otak.menungguKonfirmasiUpdate[noWarga]=desil; await kirim(noWarga, `Desil Anda: ${desil}. Maaf, Desil 5-10 tidak bisa ajukan bantuan.\nMau ajukan pembaharuan desil? Jawab YA / TIDAK`); return kirim(pengirim, "Siap Bos! Desil sudah dikirim."); }
    }
    if (pesanKecil.includes("pindah domisili") || pesanKecil.includes("mau pindah") || pesanKecil === "pindah") { otak.menungguPindahDomisili[pengirim]=true; await kirim(pengirim, "Siap! Untuk pindah domisili, tolong kirim foto KK di sini, dan fotokopi KK nya di antar ke Kantor Desa ya."); return; }
    if (pesanKecil.includes("daftar dtsn") || pesanKecil.includes("mau dtsn") || pesanKecil === "dtsn") { if (!otak.menungguMauAjukan[pengirim] && !otak.menungguPilihBantuan[pengirim]) { await mulaiPengajuanDesilDTSN(pengirim, "DTSN"); return; } }
    if (otak.menungguUpdateDesil[pengirim]) {
      let d = otak.menungguUpdateDesil[pengirim];
      if (d.step === "kk") { let kk = pesan.replace(/\D/g,""); if (kk.length !== 16) { await kirim(pengirim, "No KK harus 16 angka."); return; } d.kk=kk; d.step="nama"; await kirim(pengirim, `No KK ${kk} diterima.\nSekarang kirim Nama Kepala Keluarga.`); return; }
      if (d.step === "nama") { d.nama=pesan; d.step="foto"; await kirim(pengirim, `Nama ${pesan} diterima.\nSekarang kirim 6 foto wajib satu-satu ya.\nPertama:\n${daftarFoto[0]}`); return; }
      if (d.step === "foto") { await kirim(pengirim, `Mohon kirim foto ya.\nSekarang kirim:\n${daftarFoto[d.foto.length]}`); return; }
    }
    if (otak.menungguKonfirmasiUpdate[pengirim]) {
      if (["ya","iya","mau","yes"].includes(pesanKecil)) { delete otak.menungguKonfirmasiUpdate[pengirim]; await mulaiPengajuanDesilDTSN(pengirim, "PERUBAHAN DESIL"); return; }
      if (["tidak","tidak mau","gak","no"].includes(pesanKecil)) { delete otak.menungguKonfirmasiUpdate[pengirim]; await kirim(pengirim, "Baik, terima kasih."); return; }
      await kirim(pengirim, "Mohon jawab YA atau TIDAK saja."); return;
    }
    if (otak.menungguMauAjukan[pengirim]) {
      if (pesanKecil.includes("mau ajukan") || pesanKecil.includes("ajukan") || pesanKecil.includes("daftar bantuan")) { let desil=otak.menungguMauAjukan[pengirim]; delete otak.menungguMauAjukan[pengirim]; otak.menungguPilihBantuan[pengirim]=desil; await kirim(pengirim, "Siap! Mau ajukan yang mana?\nKetik: PKH / BPNT / PBI-JK"); return; } else { delete otak.menungguMauAjukan[pengirim]; }
    }
    if (otak.menungguPilihBantuan[pengirim]) {
      let pilihan = pesanKecil.toUpperCase().replace("PBI JK","PBI-JK");
      if (["PKH","BPNT","PBI-JK","PBI"].includes(pilihan)) { let desil=otak.menungguPilihBantuan[pengirim]; let nama = pilihan==="PBI"?"PBI-JK":pilihan; delete otak.menungguPilihBantuan[pengirim]; await kirim(NO_BOS, `🔔 PENGAJUAN BANTUAN BARU BOS!\nDari: ${namaPengirim} (${pengirim})\nDesil: ${desil}\nMengajukan: ${nama}`); await kirim(pengirim, `Pengajuan ${nama} Anda (Desil ${desil}) sudah diteruskan ke Bos.\nTolong kirim foto KK di sini, dan fotokopi KK nya di antar ke Kantor Desa ya.`); return; } else { await kirim(pengirim, "Pilih salah satu: ketik PKH / BPNT / PBI-JK"); return; }
    }
    if (pesanKecil.includes("pembaharuan desil") || pesanKecil.includes("perubahan desil") || pesanKecil.includes("update desil")) { await mulaiPengajuanDesilDTSN(pengirim, "PERUBAHAN DESIL"); return; }
    if ((pesanKecil.includes("desil") && (pesanKecil.includes("cek") || pesanKecil.includes("berapa"))) || pesanKecil.includes("cek desil") || pesanKecil.includes("desil cek")) { if (!pesanKecil.includes("kirim")) { otak.menungguCekDesil[pengirim]={step:"kk",kk:"",nama:""}; await kirim(pengirim, "Untuk cek desil, kirim No KK Anda.\nContoh: 140101xxxxxx"); return; } }
    if (otak.menungguCekDesil[pengirim] && otak.menungguCekDesil[pengirim].step === "kk") {
      if (isBatalCekDesil(pesanKecil)) { delete otak.menungguCekDesil[pengirim]; }
      else {
        let kk=pesan.replace(/[^0-9]/g,"");
        if (kk.length < 10) { delete otak.menungguCekDesil[pengirim]; }
        else { otak.menungguCekDesil[pengirim].kk=kk; otak.menungguCekDesil[pengirim].step="nama"; await kirim(pengirim, `No KK ${kk} tercatat.\nKirim Nama Kepala Keluarga.`); return; }
      }
    }
    if (otak.menungguCekDesil[pengirim] && otak.menungguCekDesil[pengirim].step === "nama") { otak.menungguCekDesil[pengirim].nama=pesan; let d=otak.menungguCekDesil[pengirim]; await kirim(NO_BOS, `🔔 ADA YANG MAU CEK DESIL BOS!\nNomor WA: ${pengirim} (${namaPengirim})\nNo KK: ${d.kk}\nNama: ${d.nama}\nBalas: kirim desil ${pengirim} [1-10]`); delete otak.menungguCekDesil[pengirim]; await kirim(pengirim, "Data Anda sudah diteruskan ke Bos. Tunggu Bos cek desilnya."); return; }
    if (pesanKecil === "tambah otak") { if (!otak.isBisaNambahOtak(pengirim)) return kirim(pengirim, "Maaf, Anda belum punya izin."); otak.menungguOtak[pengirim]=true; return kirim(pengirim, modeBos ? "Siap Bos! Silahkan kirim ilmunya." : "Siap! Silahkan kirim ilmunya."); }
    if (otak.menungguOtak[pengirim]) { otak.MEMORI_BARU.push(pesan); delete otak.menungguOtak[pengirim]; return kirim(pengirim, modeBos ? "Siap Bos! Otak baru udah kesimpen." : "Siap! Otak baru sudah tersimpan."); }
    if (pesanKecil.includes("mau chat bos") || pesanKecil.includes("hubungi bos") || pesanKecil.includes("ngomong sama bos") || pesanKecil === "operator" || pesanKecil === "admin" || pesanKecil === "ya mau chat bos") {
      otak.modeManual[pengirim]=true; otak.tambahKeAntrian(pengirim); otak.lastPesanManual[pengirim]=pesan; delete otak.hitungGagal[pengirim]; let n=otak.listManualOrder.indexOf(pengirim)+1;
      await kirim(NO_BOS, `🔔 WARGA MINTA CHAT MANUAL BOS!\nDari: ${namaPengirim} (${pengirim}) (No ${n})\nPesan: ${pesan}\nJawab: pilih ${n}`); await kirim(pengirim, "Siap, Anda sudah disambungkan langsung ke Bos. Silahkan chat saja ya, mohon jangan telepon. Jika sudah selesai, ketik: selesai"); return;
    }
    if (await handleSurat(pengirim, pesanKecil)) { delete otak.hitungGagal[pengirim]; return; }

    // ===== SALAM SEMPURNA BOS - SEMUA BENTUK KEDITEL BOS =====
    let arti = "";
    try { arti = artikan ? artikan(pesan) : ""; } catch(e) { arti = ""; }
    let pesanBersih = pesanKecil.replace(/['’`]/g, "").replace(/[^a-z0-9 ]/g, " ").trim();
    if (arti === "salam" || isSalamPintar(pesanBersih)) {
      if (otak.menungguCekDesil[pengirim]) delete otak.menungguCekDesil[pengirim];
      if (otak.menungguUpdateDesil[pengirim]) delete otak.menungguUpdateDesil[pengirim];
      delete otak.hitungGagal[pengirim];
      if (modeBos) return kirim(pengirim, "Halo Bos! Siap Bos, mau apa Bos? Ketik: list manual buat liat antrian.");
      let sapaan = sapaanJam();
      if (pesanBersih.startsWith("ass") || pesanBersih.startsWith("mikum") || pesanBersih.startsWith("askum") || pesanBersih.startsWith("salam") || pesanBersih.startsWith("samlekom") || pesanBersih === "slm" || kebalik(pesanBersih).startsWith("mikum") || kebalik(pesanBersih).startsWith("ass")) {
        return kirim(pengirim, `Waalaikumsalam! ${sapaan}! Selamat datang di Bot Desa Sungai Jalau. Mau tanya surat, jadwal posyandu, atau cek desil? Silahkan ketik saja.`);
      }
      return kirim(pengirim, `${sapaan}! Selamat datang di Bot Desa Sungai Jalau. Mau tanya surat, jadwal posyandu, atau cek desil? Silahkan ketik saja.`);
    }
    if (isNasional && isNasional(pesanKecil)) { delete otak.hitungGagal[pengirim]; let j = await tanyaAI(pesan, pengirim); return kirim(pengirim, j); }
    if (otak.isMenjorokDesa && otak.isMenjorokDesa(pesanKecil)) {
      for (let m of otak.MEMORI_BARU) { if (pesanKecil.includes(m.toLowerCase().split(" ")[0])) { delete otak.hitungGagal[pengirim]; return kirim(pengirim, m); } }
      if (modeBos) return kirim(pengirim, "Siap bos, untuk data pribadi, kirim NIK / No KK lu bos, atau langsung ke Kantor Desa bos.");
      return kirim(pengirim, "Untuk urusan data pribadi, silahkan kirim NIK / No KK Anda, atau langsung ke Kantor Desa Sungai Jalau.");
    }
    // ===== SEMUA KATA LAIN LANGSUNG KE AI BOS - BRO / SIS / KATA KEBALIK / TYPO SEMUA KE AI BOS =====
    try {
      delete otak.hitungGagal[pengirim];
      let j = await tanyaAI(pesan, pengirim);
      return kirim(pengirim, j);
    } catch(e) {
      otak.hitungGagal[pengirim] = (otak.hitungGagal[pengirim] || 0) + 1;
      if (otak.hitungGagal[pengirim] >= 3) { delete otak.hitungGagal[pengirim]; return kirim(pengirim, "Maaf, saya belum paham. Mau saya sambungkan langsung ke Bos? Ketik: YA MAU CHAT BOS"); }
      return kirim(pengirim, "Maaf, saya belum paham. Coba tanya soal surat, jadwal posyandu, cek desil, atau tanya pengertian seperti: DTSN itu apa?");
    }
  } catch (e) { console.log("❌ ERROR POST BOS:", e); }
});
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log("Bot jalan di port " + PORT + " BOS!"));
