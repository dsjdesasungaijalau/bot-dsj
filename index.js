// ================= FILE 7 - index.js MODULAR BOS - UDAH ADA TAMBAH NAMA BOS =================
const express = require('express');
const app = express();
app.use(express.json());

const { VERIFY_TOKEN, NO_BOS, NO_KANTOR, daftarFoto } = require('./config');
const { kirim, kirimGambar } = require('./kirim');
const otak = require('./otak');
const { tanyaAI, artikan, isNasional } = require('./ai');
const { mulaiPengajuanDesilDTSN } = require('./dtks');
const { handleSurat } = require('./surat-menyurat');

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

    if (pengirim === NO_B
