const express = require('express');
const app = express();
app.use(express.json());
const VERIFY_TOKEN = process.env.VERIFY_TOKEN;
const NO_BOS = process.env.NO_BOS;
const NO_KANTOR = process.env.NO_KANTOR;
const daftarFoto = ["Foto KK","Foto Rumah Depan","Foto Ruang Tamu","Foto Kamar Mandi Dari Luar","Foto Kamar Mandi Dari Dalam Memperlihatkan Sebagian WC"];
const { kirim, kirimGambar } = require('./kirim');
const otak = require('./otak');
const { tanyaAI, artikan, isNasional } = require('./ai');
const { mulaiPengajuanDesilDTSN } = require('./dtks');
const { handleSurat } = require('./surat-menyurat');

function sapaanJam() {
  let jam = new Date().getHours();
  if (jam >= 4 && jam < 11) return "Selamat pagi";
  if (jam >= 11 && jam < 15) return "Selamat siang";
  if (jam >= 15 && jam < 18) return "Selamat sore";
  return "Selamat malam";
}
function isSalam(p) {
  return ["halo","hai","hi","hello","pagi","siang","sore","malam","assalamualaikum","salam","mikum","test","tes","p"].includes(p) || p.startsWith("assalam") || p.startsWith("salam") || p.startsWith("mikum");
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
    let bosAktifChat = otak.getBosAktif();
    let namaPengirim = otak.getNama(pengirim);

    // BOS MODE MANUAL
    if (pengirim === NO_BOS) {
      if (["list manual","list","antrian"].includes(pesanKecilAwal)) return kirim(pengirim, otak.listManualText());
      if (pesanKecilAwal.startsWith("pilih ")) {
        let arg = pesanAwal.replace(/pilih /i, "").trim().replace(/[^0-9]/g, "");
        let noTujuan = "";
        if (arg.length <= 2) { let idx = parseInt(arg)-1; if (isNaN(idx) || !otak.listManualOrder[idx]) return kirim(pengirim, "Gak ada nomor urut "+arg+" bos."); noTujuan = otak.listManualOrder[idx]; }
        else { noTujuan = arg; if (noTujuan.startsWith("0")) noTujuan = "62"+noTujuan.slice(1); if (!otak.modeManual[noTujuan]) { otak.modeManual[noTujuan]=true; otak.tambahKeAntrian(noTujuan); } }
        otak.setBosAktif(noTujuan);
        return kirim(pengirim, `✅ Siap Bos! Sekarang lu lagi chat sama ${otak.getNama(noTujuan)} (${noTujuan}) bos.\nKetik: lepas / selesai`);
      }
      if (pesanKecilAwal === "lepas") { otak.setBosAktif(null); return kirim(pengirim, "Siap Bos! Udah dilepas."); }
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

    // WARGA MODE MANUAL
    if (otak.modeManual[pengirim] && pengirim !== NO_BOS && pengirim !== NO_KANTOR) {
      if (["selesai","udah selesai","balik ke bot"].includes(pesanKecilAwal)) { delete otak.modeManual[pengirim]; otak.hapusDariAntrian(pengirim); await kirim(pengirim, "Siap, Anda kembali dilayani Bot Desa. Ketik halo untuk mulai lagi."); await kirim(NO_BOS, `Notifikasi: ${namaPengirim} (${pengirim}) sudah selesai chat manual.`); return; }
      if (msg.type === "image") { otak.lastPesanManual[pengirim]="[Kirim Foto]"; otak.tambahKeAntrian(pengirim); await kirim(NO_BOS, `📩 CHAT MANUAL - Dari: ${namaPengirim} (${pengirim})\nWarga kirim foto.`); await kirimGambar(NO_BOS, msg.image?.id, `Foto dari ${namaPengirim}`); return; }
      if (msg.text) { otak.lastPesanManual[pengirim]=pesanAwal; otak.tambahKeAntrian(pengirim); let n=otak.listManualOrder.indexOf(pengirim)+1; await kirim(NO_BOS, `📩 CHAT MANUAL - Dari: ${namaPengirim} (${pengirim}) (No ${n})\nPesan: ${pesanAwal}\nKetik: pilih ${n} buat jawab`); return; }
      return;
    }

    if (!msg.text) return;
    let pesan = msg.text.body.trim(); let pesanKecil = pesan.toLowerCase();
    let pendingKirimDesil = otak.getPending();

    if (pengirim === NO_BOS && pesanKecil === "lanjut kirim" && pendingKirimDesil) {
      let p = pendingKirimDesil; otak.setPending(null); delete otak.menungguCekDesil[p.noWarga];
      if (p.desil >=1 && p.desil <=4) { otak.menungguMauAjukan[p.noWarga]=p.desil; await kirim(p.noWarga, `Desil Anda: ${p.desil}`); return kirim(pengirim, "Siap Bos! Udah dilanjutin."); }
      else { otak.menungguKonfirmasiUpdate[p.noWarga]=p.desil; await kirim(p.noWarga, `Desil Anda: ${p.desil}. Maaf, Desil 5-10 tidak bisa ajukan bantuan.\nMau ajukan pembaharuan desil? Jawab YA / TIDAK`); return kirim(pengirim, "Siap Bos! Udah dilanjutin."); }
    }
    if (pengirim === NO_BOS && pesanKecil === "batal kirim" && pendingKirimDesil) { otak.setPending(null); return kirim(pengirim, "Siap Bos! Dibatalin."); }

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
    if (pesanKecil.startsWith("tambah admin")) {
      if (pengirim !== NO_BOS) return kirim(pengirim, "Maaf, hanya Bos utama.");
      let noBaru = pesan.replace(/tambah admin/i,"").replace(/[^0-9]/g,""); if (noBaru.startsWith("0")) noBaru="62"+noBaru.slice(1);
      if (!otak.ADMIN_TAMBAHAN.includes(noBaru)) otak.ADMIN_TAMBAHAN.push(noBaru);
      return kirim(pengirim, `Siap Bos! ${noBaru} udah jadi admin.`);
    }
    if (pesanKecil === "lihat admin") { if (pengirim !== NO_BOS) return kirim(pengirim, "Maaf, hanya Bos."); return kirim(pengirim, `Daftar admin:\n1. Bos: ${NO_BOS}\n2. Kantor: ${NO_KANTOR}\n3. Tambahan: ${otak.ADMIN_TAMBAHAN.join(", ") || "belum ada"}`); }

    if (pengirim === NO_BOS && pesanKecil.startsWith("kirim desil")) {
      let parts = pesan.replace(/kirim desil/i,"").trim().split(/\s+/); let noWarga = parts[0]?.replace(/[^0-9]/g,""); if (noWarga.startsWith("0")) noWarga="62"+noWarga.slice(1); let desil = parseInt(parts[1]); let keterangan = parts.slice(2).join(" ");
      if (!noWarga || isNaN(desil)) return kirim(pengirim, "Format Bos: kirim desil 0812xxx 3");
      if (desil <1 || desil >10) return kirim(pengirim, "Desil harus 1-10 Bos.");
      if (!otak.bisaKirimGratis(noWarga)) { otak.setPending({ noWarga, desil, keterangan }); return kirim(pengirim, `⚠️ STOP BOS! Nomor ${noWarga} udah LEWAT 24 JAM gak chat bos!\nKetik: lanjut kirim / batal kirim`); }
      delete otak.menungguCekDesil[noWarga];
      if (desil >=1 && desil <=4) { otak.menungguMauAjukan[noWarga]=desil; await kirim(noWarga, `Desil Anda: ${desil}`); return kirim(pengirim, "Siap Bos! Desil sudah dikirim."); }
      else { otak.menungguKonfirmasiUpdate[noWarga]=desil; await kirim(noWarga, `Desil Anda: ${desil}. Maaf, Desil 5-10 tidak bisa ajukan bantuan.\nMau ajukan pembaharuan desil? Jawab YA / TIDAK`); return kirim(pengirim, "Siap Bos! Desil sudah dikirim."); }
    }
    if (pesanKecil.includes("pindah domisili") || pesanKecil === "pindah") { otak.menungguPindahDomisili[pengirim]=true; await kirim(pengirim, "Siap! Untuk pindah domisili, tolong kirim foto KK di sini, dan fotokopi KK nya di antar ke Kantor Desa ya."); return; }
    if (pesanKecil.includes("daftar dtsn") || pesanKecil === "dtsn") { await mulaiPengajuanDesilDTSN(pengirim, "DTSN"); return; }
    if (otak.menungguUpdateDesil[pengirim]) {
      let d = otak.menungguUpdateDesil[pengirim];
      if (d.step === "kk") { let kk = pesan.replace(/\D/g,""); if (kk.length !== 16) { await kirim(pengirim, "No KK harus 16 angka."); return; } d.kk=kk; d.step="nama"; await kirim(pengirim, `No KK ${kk} diterima.\nSekarang kirim Nama Kepala Keluarga.`); return; }
      if (d.step === "nama") { d.nama=pesan; d.step="foto"; await kirim(pengirim, `Nama ${pesan} diterima.\nSekarang kirim 6 foto wajib satu-satu ya.\nPertama:\n${daftarFoto[0]}`); return; }
    }
    if (otak.menungguKonfirmasiUpdate[pengirim]) {
      if (["ya","iya","mau","yes"].includes(pesanKecil)) { delete otak.menungguKonfirmasiUpdate[pengirim]; await mulaiPengajuanDesilDTSN(pengirim, "PERUBAHAN DESIL"); return; }
      if (["tidak","gak","no"].includes(pesanKecil)) { delete otak.menungguKonfirmasiUpdate[pengirim]; await kirim(pengirim, "Baik, terima kasih."); return; }
      await kirim(pengirim, "Mohon jawab YA atau TIDAK saja."); return;
    }
    if (otak.menungguMauAjukan[pengirim]) {
      if (pesanKecil.includes("mau ajukan") || pesanKecil.includes("ajukan")) { let desil=otak.menungguMauAjukan[pengirim]; delete otak.menungguMauAjukan[pengirim]; otak.menungguPilihBantuan[pengirim]=desil; await kirim(pengirim, "Siap! Mau ajukan yang mana?\nKetik: PKH / BPNT / PBI-JK"); return; } else { delete otak.menungguMauAjukan[pengirim]; }
    }
    if (otak.menungguPilihBantuan[pengirim]) {
      let pilihan = pesanKecil.toUpperCase().replace("PBI JK","PBI-JK");
      if (["PKH","BPNT","PBI-JK","PBI"].includes(pilihan)) { let desil=otak.menungguPilihBantuan[pengirim]; let nama = pilihan==="PBI"?"PBI-JK":pilihan; delete otak.menungguPilihBantuan[pengirim]; await kirim(NO_BOS, `🔔 PENGAJUAN BANTUAN BARU BOS!\nDari: ${namaPengirim} (${pengirim})\nDesil: ${desil}\nMengajukan: ${nama}`); await kirim(pengirim, `Pengajuan ${nama} Anda (Desil ${desil}) sudah diteruskan ke Bos.`); return; } else { await kirim(pengirim, "Pilih salah satu: ketik PKH / BPNT / PBI-JK"); return; }
    }
    if (pesanKecil.includes("pembaharuan desil") || pesanKecil.includes("perubahan desil") || pesanKecil.includes("update desil")) { await mulaiPengajuanDesilDTSN(pengirim, "PERUBAHAN DESIL"); return; }
    if (pesanKecil.includes("cek desil")) { otak.menungguCekDesil[pengirim]={step:"kk",kk:"",nama:""}; await kirim(pengirim, "Untuk cek desil, kirim No KK Anda.\nContoh: 140101xxxxxx"); return; }
    if (otak.menungguCekDesil[pengirim] && otak.menungguCekDesil[pengirim].step === "kk") {
      let kk=pesan.replace(/[^0-9]/g,"");
      if (kk.length < 10) { delete otak.menungguCekDesil[pengirim]; }
      else { otak.menungguCekDesil[pengirim].kk=kk; otak.menungguCekDesil[pengirim].step="nama"; await kirim(pengirim, `No KK ${kk} tercatat.\nKirim Nama Kepala Keluarga.`); return; }
    }
    if (otak.menungguCekDesil[pengirim] && otak.menungguCekDesil[pengirim].step === "nama") { otak.menungguCekDesil[pengirim].nama=pesan; let d=otak.menungguCekDesil[pengirim]; await kirim(NO_BOS, `🔔 ADA YANG MAU CEK DESIL BOS!\nNomor WA: ${pengirim} (${namaPengirim})\nNo KK: ${d.kk}\nNama: ${d.nama}\nBalas: kirim desil ${pengirim} [1-10]`); delete otak.menungguCekDesil[pengirim]; await kirim(pengirim, "Data Anda sudah diteruskan ke Bos. Tunggu Bos cek desilnya."); return; }
    if (pesanKecil === "tambah otak") { if (!otak.isBisaNambahOtak(pengirim)) return kirim(pengirim, "Maaf, Anda belum punya izin."); otak.menungguOtak[pengirim]=true; return kirim(pengirim, "Siap Bos! Silahkan kirim ilmunya."); }
    if (otak.menungguOtak[pengirim]) { otak.MEMORI_BARU.push(pesan); delete otak.menungguOtak[pengirim]; return kirim(pengirim, "Siap Bos! Otak baru udah kesimpen."); }
    if (pesanKecil.includes("mau chat bos") || pesanKecil === "operator" || pesanKecil === "admin") {
      otak.modeManual[pengirim]=true; otak.tambahKeAntrian(pengirim); otak.lastPesanManual[pengirim]=pesan;
      await kirim(NO_BOS, `🔔 WARGA MINTA CHAT MANUAL BOS!\nDari: ${namaPengirim} (${pengirim})\nPesan: ${pesan}`); await kirim(pengirim, "Siap, Anda sudah disambungkan langsung ke Bos. Silahkan chat saja ya, mohon jangan telepon. Jika sudah selesai, ketik: selesai"); return;
    }
    if (await handleSurat(pengirim, pesan, pesanKecil)) { delete otak.hitungGagal[pengirim]; return; }

    let arti = "";
    try { arti = artikan ? artikan(pesan) : ""; } catch(e) { arti = ""; }
    if (arti === "salam" || isSalam(pesanKecil)) {
      delete otak.hitungGagal[pengirim];
      if (modeBos) return kirim(pengirim, "Halo Bos! Siap Bos, mau apa Bos? Ketik: list manual buat liat antrian.");
      return kirim(pengirim, `${sapaanJam()}! Selamat datang di Bot Desa Sungai Jalau. Mau tanya surat, jadwal posyandu, atau cek desil? Silahkan ketik saja.`);
    }
    if (isNasional && isNasional(pesanKecil)) { let j = await tanyaAI(pesan, pengirim); return kirim(pengirim, j); }

    try {
      let j = await tanyaAI(pesan, pengirim);
      return kirim(pengirim, j);
    } catch(e) {
      otak.hitungGagal[pengirim] = (otak.hitungGagal[pengirim] || 0) + 1;
      if (otak.hitungGagal[pengirim] >= 3) { delete otak.hitungGagal[pengirim]; return kirim(pengirim, "Maaf, saya belum paham. Mau saya sambungkan langsung ke Bos? Ketik: YA MAU CHAT BOS"); }
      return kirim(pengirim, "Maaf, saya belum paham. Coba tanya soal surat, jadwal posyandu, cek desil.");
    }
  } catch (e) { console.log("❌ ERROR POST BOS:", e); }
});
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log("Bot jalan di port " + PORT + " BOS!"));
