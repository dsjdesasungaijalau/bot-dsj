const express = require("express");
const app = express();
app.use(express.json());

const { kirim } = require("./kirim");
const { artikan, tanyaAI } = require("./ai");
const { antrian, dataWarga, geserMap, otakTambahan, cariOtak } = require("./otak");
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
    await kirim(pengirim, "Jangan kirim foto, cukup ketik saja.");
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

  // TAMBAH OTAK LEWAT WA - KHUSUS LU BOS
  if (pengirim === NO_BOS && p.startsWith("tambah otak:")) {
    let isi = pesan.split(":").slice(1).join(":").trim();
    let pisah = isi.split("=");
    if (pisah.length >= 2) {
      let kunci = pisah[0].toLowerCase().trim();
      let jawab = pisah.slice(1).join("=").trim();
      otakTambahan[kunci] = jawab;
      await kirim(NO_BOS, `Otak ditambah Bos:\n${kunci} = ${jawab}`);
    }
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
      delete antrian[pengirim]; delete dataWarga[pengirim];
      return res.sendStatus(200);
    }
  }

  // SALAM
  if (artikan(p) === "salam") {
    await kirim(pengirim, `Waalaikumsalam Warahmatullahi Wabarakatuh\n\nSelamat datang di ${NAMA_KANTOR}\n\nAda yang bisa saya bantu?\nKetik: CEK DESIL\nKetik: SURAT`);
    return res.sendStatus(200);
  }

  if (await handleDtks(pengirim, pesan, p)) return res.sendStatus(200);
  if (await handleSurat(pengirim, pesan, p)) return res.sendStatus(200);

  // CEK OTAK TAMBAHAN DULU BOS
  let ingat = cariOtak(p);
  if (ingat) { await kirim(pengirim, ingat); return res.sendStatus(200); }

  // INI KUNCINYA BOS - KALO GAK KENAL, LEMPAR KE AI, JANGAN KE MENU LAGI BOS!
  let jawabanAI = await tanyaAI(pesan);
  await kirim(pengirim, jawabanAI);
  return res.sendStatus(200);
});

app.listen(3000, () => console.log("BOT JALAN"));