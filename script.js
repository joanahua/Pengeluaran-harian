// Tambahake helper iki ing ndhuwur ekstrakDataNota
function bersihkanTeksOcr(teks) {
  return teks
    .replace(/[|]/g, " ")
    .replace(/\b(ri|iain)\b/gi, "")
    .trim();
}

function ekstrakDataNota(teks) {
  const barisList = teks
    .split("\n")
    .map((b) => bersihkanTeksOcr(b))
    .filter(Boolean);

  let ketemuBarang = 0;
  let ketemuPajak = 0;
  let totalAkhir = 0;
  let namaToko = "";

  // Coba golek jeneng toko (biasane TOKO ... utawa baris ndhuwur sing dudu alamat/telp)
  for (const baris of barisList.slice(0, 5)) {
    const low = baris.toLowerCase();
    if (low.includes("toko") || low.includes("minimarket") || low.includes("mart")) {
      namaToko = baris.slice(0, 40);
      break;
    }
  }

  for (const baris of barisList) {
    const lower = baris.toLowerCase();
    const angka = ambilAngkaDariBaris(baris);

    if (/(pajak|ppn|tax|pb1)/.test(lower) && angka > 0) {
      ketemuPajak = angka;
    } else if (/(sub\s*-?\s*total)/.test(lower) && angka > 0) {
      ketemuBarang = angka;
    } else if (/(tunai|cash|bayar|grand\s*total|\btotal\b)/.test(lower) && !/item|qty/.test(lower) && angka > 0) {
      totalAkhir = Math.max(totalAkhir, angka);
    }
  }

  // Fallback: yen totalAkhir ora ketemu, jupuk angka paling gedhe ing baris pungkasan
  if (totalAkhir === 0) {
    const angkaEkor = barisList
      .slice(-6)
      .map(ambilAngkaDariBaris)
      .filter((n) => n >= 1000);
    if (angkaEkor.length > 0) {
      totalAkhir = Math.max(...angkaEkor);
    }
  }

  if (ketemuBarang === 0 && totalAkhir > 0) {
    ketemuBarang = totalAkhir > ketemuPajak ? totalAkhir - ketemuPajak : totalAkhir;
  }

  if (ketemuBarang > 0) inputBarang.value = ketemuBarang;
  if (ketemuPajak > 0) inputPajak.value = ketemuPajak;
  if (namaToko) {
    inputKeterangan.value = namaToko;
  } else if (!inputKeterangan.value && barisList.length > 0) {
    inputKeterangan.value = barisList[0].slice(0, 40);
  }
}
