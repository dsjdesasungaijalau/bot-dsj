const express = require("express");
const app = express();
app.use(express.json());

const { kirim } = require("./kirim");
const { artikan } = require("./ai");
const { antrian, dataWarga, geserMap } = require("./otak");
const { handleDtks } = require("./dtks");
const { handleSurat } = require("./surat-menyurat");
const { NO_BOS, VERIFY_TOKEN, NAMA_KANTOR } = require("./config");

app.get("/webhook", (req, res) => {
  if (req.query["hub.verify_token"] === VERIFY_TOKEN) return res.send(req.query["hub.challenge"]);
  res.sendStatus(403);
});

app.post("/webhook", async (req, res) => {
  const msg = req.body.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
  if (!msg) return res.sendStatus(200);
  let pengirim = msg.from;

  if (msg.type !== "text") {
    await kirim(pengirim, "Jangan kirim foto, cukup ketik saja. Jika NIK, ketik angkanya saja.");
    return res.sendStatus(200);
  }

  let pesan = msg.text.body || "";
  let p = pesan.toLowerCase().trim();

  // GESER
  if (pengirim === NO_BOS && msg.context && geserMap[msg.context.id]) {
    let nomorWarga = geserMap[msg.context.id];
    await kirim(nomorWarga, `Pesan dari Admin ${NAMA_KANTOR}:\n${pesan}`);
    await kirim(NO_BOS, `Sudah terkirim ke ${nomorWarga}`);
    return res.sendStatus(200);
  }

  // YA / TIDAK
  if (antrian[pengirim] === "tunggu_ya_tidak") {
    let maksud = artikan(p);
    if (maksud === "ya") {
      await kirim(pengirim, "Baik, sudah dikunci. Silahkan tunggu info dari admin.");
      await kirim(NO_BOS, `Pengajuan baru dari ${pengirim}:\n${JSON.stringify(dataWarga[pengirim])}`, pengirim);
      delete antrian[pengirim];
      return res.sendStatus(200);
    }
    if (maksud === "tidak") {
      await kirim(pengirim, "Baik, dibatalkan. Silahkan ketik lagi dari awal.");
      delete antrian[pengirim];
      delete dataWarga[pengirim];
      return res.sendStatus(200);
    }
  }

  // SALAM DARI WARGA
  if (artikan(p) === "salam") {
    await kirim(pengirim, `Waalaikumsalam Warahmatullahi Wabarakatuh\n\nSelamat datang di ${NAMA_KANTOR}\n\nAda yang bisa saya bantu?\nKetik: CEK DESIL\nKetik: SURAT`);
    return res.sendStatus(200);
  }

  if (await handleDtks(pengirim, pesan, p)) return res.sendStatus(200);
  if (await handleSurat(pengirim, pesan, p)) return res.sendStatus(200);

  // KALO NYELONONG / GAK JELAS
  await kirim(pengirim, `Assalamu'alaikum\n\nSelamat datang di ${NAMA_KANTOR}\n\nAda yang bisa saya bantu?\nSilahkan ketik:\nCEK DESIL\natau\nSURAT`);
  res.sendStatus(200);
});

app.listen(3000, () => console.log("BOT JALAN"));