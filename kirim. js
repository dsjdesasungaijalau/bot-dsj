require('dotenv').config();
const axios = require('axios');

const TOKEN = process.env.WHATSAPP_TOKEN;
const PHONE_ID = process.env.WHATSAPP_PHONE_ID;

async function kirim(tujuan, pesan) {
  try {
    await axios.post(`https://graph.facebook.com/v19.0/${PHONE_ID}/messages`, {
      messaging_product: "whatsapp",
      to: tujuan,
      type: "text",
      text: { body: pesan }
    }, { headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" } });
  } catch (e) { console.log("GAGAL KIRIM:", e.response?.data || e.message); }
}

async function kirimGambar(tujuan, mediaId, caption) {
  try {
    await axios.post(`https://graph.facebook.com/v19.0/${PHONE_ID}/messages`, {
      messaging_product: "whatsapp",
      to: tujuan,
      type: "image",
      image: { id: mediaId, caption: caption || "" }
    }, { headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" } });
  } catch (e) { console.log("GAGAL KIRIM GAMBAR:", e.response?.data || e.message); }
}

module.exports = { kirim, kirimGambar };
