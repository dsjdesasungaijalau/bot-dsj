// index.js - Bot Desa Sungai Jalau - FINAL
// Fitur: Kamus Ocu + Sinonim + Perangkat + Nama Nomor + 3 Tambah Otak (NO_BOS only)

const fs = require('fs');

const NO_BOS = "6281234567890"; // <-- GANTI NOMOR LU DISINI BOS, PAKE 62, TANPA + / SPASI

// --- BACA FILE ---
function bacaJSON(file, def) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return def; }
}
function bacaKamus() {
  let map = {};
  try {
    let txt = fs.readFileSync('kamusocu.txt', 'utf8');
    txt.split('\n').forEach(line => {
      line = line.trim();
      if (!line || line.startsWith('#')) return;
      let parts = line.split('=');
      if (parts.length >= 2) {
        let k = parts[0].trim().toLowerCase();
        let v = parts[1].split('|')[0].trim().toLowerCase();
        if (k && v) map[k] = v;
      }
    });
  } catch {}
  return map;
}

let sinonim = bacaJSON('sinonimkata.json', {});
let perangkat = bacaJSON('perangkat.json', {});
let namaNomor = bacaJSON('nama_nomor.json', {});
let kamus = bacaKamus();

// Reload tiap pesan biar file baru langsung kebaca
function reloadAll() {
  sinonim = bacaJSON('sinonimkata.json', {});
  perangkat = bacaJSON('perangkat.json', {});
  namaNomor = bacaJSON('nama_nomor.json', {});
  kamus = bacaKamus();
}

function normalNomor(no) {
  no = String(no).replace(/[^0-9]/g, '');
  if (no.startsWith('0')) no = '62' + no.slice(1);
  if (no.startsWith('+62')) no = no.slice(1);
  return no;
}
function simpanJSON(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

// State buat mode tambah otak
let modeTambah = {}; // { nomorPengirim: 'panggilan' | 'bahasa ocu' }

// --- FUNGSI UTAMA ---
async function handleMessage(sock, msg) {
  reloadAll();
  const from = msg.key.remoteJid;
  const pengirim = normalNomor(from.split('@')[0]);
  const isBos = pengirim === normalNomor(NO_BOS);
  const textRaw = (msg.message?.conversation || msg.message?.extendedTextMessage?.text || '').trim();
  const text = textRaw.toLowerCase();

  const kirim = async (teks) => {
    await sock.sendMessage(from, { text: teks });
  };

  // Nama penyapa
  const namaPenyapa = namaNomor[pengirim] || namaNomor['0' + pengirim.slice(2)] || "Bapak/Ibu";
  const sapaan = namaNomor[pengirim] ? `Halo ${namaPenyapa}` : `Halo ${namaPenyapa}`;

  // === 3. TAMBAH NAMA - LANGSUNG 1 BARIS ===
  // Format: tambah nama 628xxx Kades Terbaik
  if (isBos && text.startsWith('tambah nama ')) {
    let sisa = textRaw.slice('tambah nama '.length).trim();
    let parts = sisa.split(/\s+/);
    let nomorTarget = normalNomor(parts[0] || '');
    let namaTarget = sisa.slice(parts[0].length).trim();
    if (!nomorTarget || nomorTarget.length < 10 || !namaTarget) {
      await kirim(`Format salah Bos.\nContoh: tambah nama 6281234567890 Kades Terbaik`);
      return;
    }
    namaNomor[nomorTarget] = namaTarget;
    simpanJSON('nama_nomor.json', namaNomor);
    await kirim(`✅ Berhasil Bos, nomornya udah gw simpen:\nNomor: ${nomorTarget}\nNama: ${namaTarget}\n\nMulai sekarang kalo nomor itu WA, bot-nya langsung panggil ${namaTarget}.`);
    return;
  }

  // === 1 & 2. MODE TAMBAH PANGGILAN / BAHASA OCU ===
  if (isBos && text === 'tambah panggilan') {
    modeTambah[pengirim] = 'panggilan';
    await kirim(`🧠 TAMBAH OTAK - TAMBAH PANGGILAN\n\nMau nambah panggilan apa Bos?\nKetik dengan format: Kata = Panggilan\nContoh: Badri = Cu Bad\n\nKetik 0 untuk batal.`);
    return;
  }
  if (isBos && text === 'tambah bahasa ocu') {
    modeTambah[pengirim] = 'bahasa ocu';
    await kirim(`🧠 TAMBAH OTAK - TAMBAH BAHASA OCU\n\nMau nambah kata Ocu apa Bos?\nKetik dengan format: Kata Ocu = Arti Indonesia\nContoh: ancak = cantik\n\nKetik 0 untuk batal.`);
    return;
  }

  // Lagi dalam mode tambah
  if (isBos && modeTambah[pengirim]) {
    if (text === '0' || text === 'batal') {
      delete modeTambah[pengirim];
      await kirim(`Oke Bos, dibatalin.`);
      return;
    }
    if (!textRaw.includes('=')) {
      await kirim(`Format salah Bos, harus pake =\nContoh: ancak = cantik\n\nKetik 0 untuk batal.`);
      return;
    }
    let [k, v] = textRaw.split('=');
    k = k.trim(); v = v.trim();
    if (!k || !v) {
      await kirim(`Kata / artinya gak boleh kosong Bos.`);
      return;
    }
    if (modeTambah[pengirim] === 'panggilan') {
      sinonim[k.toLowerCase()] = v;
      simpanJSON('sinonimkata.json', sinonim);
      await kirim(`✅ Otak panggilan baru ditambah Bos:\n${k} = ${v}\n\nMau nambah lagi? Ketik lagi Kata = Panggilan, atau ketik 0 untuk selesai.`);
    } else {
      // bahasa ocu - tambah ke kamusocu.txt
      let isi = '';
      try { isi = fs.readFileSync('kamusocu.txt', 'utf8'); } catch {}
      if (!isi.endsWith('\n')) isi += '\n';
      isi += `${k.toLowerCase()} = ${v.toLowerCase()}\n`;
      fs.writeFileSync('kamusocu.txt', isi);
      await kirim(`✅ Otak bahasa Ocu baru ditambah Bos:\n${k} = ${v}\n\nMau nambah lagi? Ketik lagi Kata = Arti, atau ketik 0 untuk selesai.`);
    }
    return;
  }

  // Tolak warga yang coba tambah otak
  if (!isBos && (text === 'tambah panggilan' || text === 'tambah bahasa ocu' || text.startsWith('tambah nama '))) {
    await kirim(`Maaf, fitur tambah otak cuma bisa dipake Admin Bos.`);
    return;
  }

  // === TERJEMAH OCU -> INDONESIA (buat ngerti warga) ===
  let textIndo = text;
  // Urutkan kata panjang dulu biar "macam mano" gak kepotong "mano"
  let keys = Object.keys(kamus).sort((a, b) => b.length - a.length);
  for (let k of keys) {
    textIndo = textIndo.split(k).join(kamus[k]);
  }
  // Sinonim panggilan
  let keysSin = Object.keys(sinonim).sort((a, b) => b.length - a.length);
  for (let k of keysSin) {
    textIndo = textIndo.split(k.toLowerCase()).join(String(sinonim[k]).toLowerCase());
  }

  // === CONTOH MENU SEDERHANA - SESUAIKAN DENGAN BOT LU ===
  if (textIndo.includes('halo') || textIndo.includes('hai') || textIndo.includes('menu')) {
    await kirim(`${sapaan}, ada yang bisa awak bantu?\n\nKetik:\n- Menu untuk liat layanan\n- Mane Kades / Mane Kadus untuk cari perangkat`);
    return;
  }

  // Mane Kades / Kadus
  if (textIndo.includes('mana') && (textIndo.includes('kades') || textIndo.includes('kadus') || textIndo.includes('kepala'))) ) {
    await kirim(`${sapaan}, ini daftar perangkat Desa Sungai Jalau:\n\n${JSON.stringify(perangkat, null, 2)}`);
    return;
  }

  // Default
  await kirim(`${sapaan}, maaf awak belum ngerti.\nCubo ketik Menu untuk liat layanan.`);
}

module.exports = { handleMessage };