// surat.js - REVISI BEDAH
// Rumus:
// 1. skn/stk/skt/skm -> SKTM (kata paling deket, bukan ke Menu Surat)
// 2. domisili doang -> AI (kata KBBI, bukan perintah)
// 3. surat domisili -> Menu Surat
// 4. pindah domisili -> JANGAN ke Surat, lempar ke DTKS
// 5. Bahan surat nanti diterusin ke no_kantor (belum final, isi menu mau dibenerin lagi)

function levenshtein(a, b) {
  const m = a.length, n = b.length;
  const d = Array.from({length: m+1}, (_, i) => [i]);
  for (let j=0;j<=n;j++) d[0][j]=j;
  for (let i=1;i<=m;i++) for (let j=1;j<=n;j++) {
    d[i][j] = Math.min(
      d[i-1][j]+1,
      d[i][j-1]+1,
      d[i-1][j-1] + (a[i-1]===b[j-1]?0:1)
    );
  }
  return d[m][n];
}

function handleSurat(text) {
  const raw = text.toLowerCase().trim();
  const clean = raw.replace(/[^a-z ]/g, '').trim();

  // === 1. PINDAH DOMISILI = DTKS, BUKAN SURAT ===
  // Cek PALING ATAS, sebelum cek domisili lain
  if (clean.includes('pindah domisili') || clean.includes('pindah domisil')) {
    return { type: 'REDIRECT_DTKS', menu: 'DTKS_PINDAH_DOMISILI' };
  }

  // === 2. DOMISILI DOANG = AI (KATA KBBI) ===
  if (clean === 'domisili' || clean === 'domisil' || clean === 'domicili') {
    return { type: 'AI', reason: 'KATA_KBBI_DOMISILI' };
  }

  // === 3. SURAT DOMISILI = SURAT ===
  if (clean.includes('surat domisili') || clean.includes('surat domisil') || clean.includes('buat surat domisili') || clean.includes('buek surat domisili')) {
    return { type: 'SURAT', menu: 'SURAT_DOMISILI', step: 'ASK_NAMA_NIK_ALAMAT' };
  }

  // === 4. KATA PALING DEKET -> SKTM ===
  // skn, stk, skt, skm, sktm -> SKTM, bukan ke Menu Surat
  const words = clean.split(' ').filter(Boolean);
  for (let w of words) {
    if (['sktm','skn','stk','skt','skm','skmt','skmtm'].includes(w)) {
      return { type: 'SURAT', menu: 'SKTM', step: 'ASK_NAMA_NIK_ALAMAT' };
    }
    const toSktm = levenshtein(w, 'sktm');
    const toSurat = levenshtein(w, 'surat');
   