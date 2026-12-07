const NO_BOS = process.env.NO_BOS || "6282283740582";
const NO_KANTOR = process.env.NO_KANTOR || "6285181929306";

let bosAktifChat = null;
let pendingKirimDesil = null;
let NAMA_WARGA = {};
let ADMIN_TAMBAHAN = [];
let MEMORI_BARU = [];
let modeManual = {};
let hitungGagal = {};
let lastChatWarga = {};
let lastPesanManual = {};
let listManualOrder = [];
let menungguOtak = {};
let menungguPindahDomisili = {};
let menungguUpdateDesil = {};
let menungguCekDesil = {};
let menungguMauAjukan = {};
let menungguPilihBantuan = {};
let menungguKonfirmasiUpdate = {};

// MEMORI BARU BOS - BIAR INGAT KATA SEBELUMNYA
let RIWAYAT_CHAT = {};
let TOPIK_TERAKHIR = {};

function isBos(no) { return no === NO_BOS || ADMIN_TAMBAHAN.includes(no); }
function isBisaNambahOtak(no) { return isBos(no); }
function getNama(no) { return NAMA_WARGA[no] || no; }
function getBosAktif() { return bosAktifChat; }
function setBosAktif(v) { bosAktifChat = v; }
function getPending() { return pendingKirimDesil; }
function setPending(v) { pendingKirimDesil = v; }
function bisaKirimGratis(no) {
  if (!lastChatWarga[no]) return false;
  return (Date.now() - lastChatWarga[no]) < 24*60*60*1000;
}
function tambahKeAntrian(no) { if (!listManualOrder.includes(no)) listManualOrder.push(no); }
function hapusDariAntrian(no) { listManualOrder = listManualOrder.filter(n => n !== no); }
function listManualText() {
  if (listManualOrder.length === 0) return "Antrian kosong Bos.";
  return "Antrian Manual Bos:\n" + listManualOrder.map((no,i) => `${i+1}. ${getNama(no)} (${no}) - ${lastPesanManual[no] || "-"}`).join("\n");
}
function isMenjorokDesa(p) {
  return p.includes("nik") || p.includes("kk") || p.includes("ktp") || p.includes("desil") || p.includes("surat");
}
function tambahRiwayat(no, pesan) {
  if (!RIWAYAT_CHAT[no]) RIWAYAT_CHAT[no] = [];
  RIWAYAT_CHAT[no].push(pesan);
  if (RIWAYAT_CHAT[no].length > 6) RIWAYAT_CHAT[no].shift();
}
function getRiwayat(no) { return RIWAYAT_CHAT[no] || []; }
function setTopik(no, topik) { TOPIK_TERAKHIR[no] = topik; }
function getTopik(no) { return TOPIK_TERAKHIR[no] || ""; }
function clearTopik(no) { delete TOPIK_TERAKHIR[no]; }

module.exports = {
  NO_BOS, NO_KANTOR, bosAktifChat, pendingKirimDesil, NAMA_WARGA, ADMIN_TAMBAHAN,
  MEMORI_BARU, modeManual, hitungGagal, lastChatWarga, lastPesanManual,
  listManualOrder, menungguOtak, menungguPindahDomisili, menungguUpdateDesil,
  menungguCekDesil, menungguMauAjukan, menungguPilihBantuan, menungguKonfirmasiUpdate,
  RIWAYAT_CHAT, TOPIK_TERAKHIR,
  isBos, isBisaNambahOtak, getNama, getBosAktif, setBosAktif, getPending, setPending,
  bisaKirimGratis, tambahKeAntrian, hapusDariAntrian, listManualText, isMenjorokDesa,
  tambahRiwayat, getRiwayat, setTopik, getTopik, clearTopik
};