// ================= index.js - VERSI SEMPURNA BOS =================
const express = require('express');
const app = express();
app.use(express.json());

const { VERIFY_TOKEN, NO_BOS, NO_KANTOR, daftarFoto } = require('./config');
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
      if (msg.type === "image") { otak.lastPesanManual[pengirim]="[Kirim Foto]"; otak.tambahKeAntrian(pengirim); await kirim(NO_BOS, `📩 CHAT MANUAL - Dari: ${namaPengirim