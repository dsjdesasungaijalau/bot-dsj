// index.js - Bot Desa Sungai Jalau - FINAL
// Fitur: Kamus Ocu + Sinonim + Perangkat + Nama Nomor + 3 Tambah Otak (NO_BOS only)

const fs = require('fs');

const NO_BOS = "6282283740582"; // <-- GANTI NOMOR LU DISINI BOS, PAKE 62, TANPA + / SPASI

// --- BACA FILE ---
function bacaJSON(file, def) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return def;
  }
}

function bacaKamus() {
  const map = {};
  try {
    const txt = fs.readFileSync('kamusocu.txt', 'utf8');
    txt.split(/\r?\n/).forEach((line) => {
      line = line.trim();
      if (!line || line.startsWith('#')) return;
      const parts = line.split('=');
      if (parts.length >= 2) {
        const k = parts[0].trim().toLowerCase();
        const v = parts[1].split('|')[0].trim().toLowerCase();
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
  no = String(no || '').replace(/[^0-9]/g, '');
  if (no.startsWith('0')) no = '62' + no.slice(1);
  return no;
}

function simpanJSON(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function gantiKata(teks, kamusMap) {
  let hasil = teks;
  const keys = Object.keys(kamusMap).sort((a, b) => b.length - a.length);

  for (const k of keys) {
    const target = String(kamusMap[k] || '').toLowerCase();
    if (!k || !target) continue;

    if (k.includes(' ')) {
      hasil = hasil.split(k).join(target);
    } else {
      const regex = new RegExp(`(?<![a-z0-9_])${escapeRegex(k)}(?![a-z0-9_])`, 'gi');
      hasil = hasil.replace(regex, target);
    }
  }
  return hasil;
}

function formatPerangkat(data) {
  if (Array.isArray(data)) {
    return data
      .map((item, idx) => {
        if (typeof item === 'string') return `${idx + 1}. ${item}`;
        const nama = item.nama || item.name || '-';
        const jabatan = item.jabatan || item.role || '';
        const no = item.no || item.hp || item.wa || '';
        return `${idx + 1}. *${nama}*${jabatan ? ` - ${jabatan}` : ''}${no ? ` (${no})` : ''}`;
      })
      .join('\n');
  }

  if (data && typeof data === 'object') {
    const entries = Object.entries(data);
    if (entries.length > 0) {
      return entries
        .map(([jabatan, info]) => {
          if (typeof info === 'string') return `- *${jabatan}*: ${info}`;
          if (info && typeof info === 'object') {
            const nama = info.nama || '-';
            const no = info.no || info.hp || info.wa || '';
            return `- *${jabatan}*: ${nama}${no ? ` (${no})` : ''}`;
          }
          return `- *${jabatan}*: -`;
        })
        .join('\n');
    }
  }

  return 'Data perangkat belum tersedia.';
}

// State buat mode tambah otak
const modeTambah = {}; // { nomorPengirim: 'panggilan' | 'bahasa ocu' }

// --- FUNGSI UTAMA ---
async function handleMessage(sock, msg) {
  if (!msg || !msg.key || msg.key.fromMe) return;

  reloadAll();

  const from = msg.key.remoteJid;
  const rawSender = msg.key.participant || from || '';
  const pengirim = normalNomor(rawSender.split('@')[0]);
  const isBos = pengirim === normalNomor(NO_BOS);

  const textRaw = (
    msg.message?.conversation ||
    msg.message?.extendedTextMessage?.text ||
    ''
  ).trim();
  const text = textRaw.toLowerCase();

  if (!textRaw) return;

  const kirim = async (teks) => {
    await sock.sendMessage(from, { text: teks });
  };

  // Nama penyapa
  const namaPenyapa = namaNomor[pengirim] || namaNomor['0' + pengirim.slice(2)] || 'Bapak/Ibu';
  const sapaan = `Halo ${namaPenyapa}`;

  // === 3. TAMBAH NAMA - LANGSUNG 1 BARIS ===
  // Format: tambah nama 628xxx Kades Terbaik
  if (isBos && text.startsWith('tambah nama ')) {
    const sisa = textRaw.slice('tambah nama '.length).trim();
    const parts = sisa.split(/\s+/);
    const nomorTarget = normalNomor(parts[0] || '');
    const namaTarget = sisa.slice((parts[0] || '').length).trim();

    if (!nomorTarget || nomorTarget.length < 10 || !namaTarget) {
      await kirim('Format salah Bos.\nContoh: tambah nama 6281234567890 Kades Terbaik');
      return;
    }

    namaNomor[nomorTarget] = namaTarget;
    simpanJSON('nama_nomor.json', namaNomor);
    await kirim(
      `✅ Berhasil Bos, nomornya udah gw simpen:\nNomor: ${nomorTarget}\nNama: ${namaTarget}\n\nMulai sekarang kalo nomor itu WA, bot-nya langsung panggil ${namaTarget}.`
    );
    return;
  }

  // === 1 & 2. MODE TAMBAH PANGGILAN / BAHASA OCU ===
  if (isBos && text === 'tambah panggilan') {
    modeTambah[pengirim] = 'panggilan';
    await kirim(
      '🧠 TAMBAH OTAK - TAMBAH PANGGILAN\n\nMau nambah panggilan apa Bos?\nKetik dengan format: Kata = Panggilan\nContoh: Badri = Cu Bad\n\nKetik 0 untuk batal.'
    );
    return;
  }

  if (isBos && text === 'tambah bahasa ocu') {
    modeTambah[pengirim] = 'bahasa ocu';
    await kirim(
      '🧠 TAMBAH OTAK - TAMBAH BAHASA OCU\n\nMau nambah kata Ocu apa Bos?\nKetik dengan format: Kata Ocu = Arti Indonesia\nContoh: ancak = cantik\n\nKetik 0 untuk batal.'
    );
    return;
  }

  // Lagi dalam mode tambah
  if (isBos && modeTambah[pengirim]) {
    if (text === '0' || text === 'batal') {
      delete modeTambah[pengirim];
      await kirim('Oke Bos, dibatalin.');
      return;
    }

    if (!textRaw.includes('=')) {
      await kirim('Format salah Bos, harus pake =\nContoh: ancak = cantik\n\nKetik 0 untuk batal.');
      return;
    }

    const idxEq = textRaw.indexOf('=');
    const k = textRaw.slice(0, idxEq).trim();
    const v = textRaw.slice(idxEq + 1).trim();

    if (!k || !v) {
      await kirim('Kata / artinya gak boleh kosong Bos.');
      return;
    }

    if (modeTambah[pengirim] === 'panggilan') {
      sinonim[k.toLowerCase()] = v;
      simpanJSON('sinonimkata.json', sinonim);
      await kirim(
        `✅ Otak panggilan baru ditambah Bos:\n${k} = ${v}\n\nMau nambah lagi? Ketik lagi Kata = Panggilan, atau ketik 0 untuk selesai.`
      );
    } else {
      let isi = '';
      try {
        isi = fs.readFileSync('kamusocu.txt', 'utf8');
      } catch {}
      if (isi && !isi.endsWith('\n')) isi += '\n';
      isi += `${k.toLowerCase()} = ${v.toLowerCase()}\n`;
      fs.writeFileSync('kamusocu.txt', isi);
      await kirim(
        `✅ Otak bahasa Ocu baru ditambah Bos:\n${k} = ${v}\n\nMau nambah lagi? Ketik lagi Kata = Arti, atau ketik 0 untuk selesai.`
      );
    }
    return;
  }

  // Tolak warga yang coba tambah otak
  if (
    !isBos &&
    (text === 'tambah panggilan' || text === 'tambah bahasa ocu' || text.startsWith('tambah nama '))
  ) {
    await kirim('Maaf, fitur tambah otak cuma bisa dipake Admin Bos.');
    return;
  }

  // === TERJEMAH OCU & SINONIM -> INDONESIA ===
  let textIndo = gantiKata(text, kamus);
  textIndo = gantiKata(textIndo, sinonim);

  // === MENU SEDERHANA ===
  if (textIndo.includes('halo') || textIndo.includes('hai') || textIndo.includes('menu')) {
    await kirim(
      `${sapaan}, ada yang bisa awak bantu?\n\nKetik:\n- Menu untuk liat layanan\n- Mane Kades / Mane Kadus untuk cari perangkat`
    );
    return;
  }

  // Mane Kades / Kadus
  if (
    textIndo.includes('mana') &&
    (textIndo.includes('kades') || textIndo.includes('kadus') || textIndo.includes('kepala'))
  ) {
    await kirim(`${sapaan}, ini daftar perangkat Desa Sungai Jalau:\n\n${formatPerangkat(perangkat)}`);
    return;
  }

  // Default
  await kirim(`${sapaan}, maaf awak belum ngerti.\nCubo ketik Menu untuk liat layanan.`);
}

module.exports = { handleMessage };
