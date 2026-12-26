const KUNCI_SIMPAN = "data_pengeluaran_nota_v1";
let dataPengeluaran = JSON.parse(localStorage.getItem(KUNCI_SIMPAN)) || [];

// Elemen DOM
const inputFoto = document.getElementById("input-foto");
const wadahPreview = document.getElementById("wadah-preview");
const previewFoto = document.getElementById("preview-foto");
const statusOcr = document.getElementById("status-ocr");

const formPengeluaran = document.getElementById("form-pengeluaran");
const inputTanggal = document.getElementById("tanggal");
const inputKeterangan = document.getElementById("keterangan");
const inputBarang = document.getElementById("nominal-barang");
const inputPajak = document.getElementById("nominal-pajak");

const tabelData = document.getElementById("tabel-data");
const elTotalBarang = document.getElementById("total-barang");
const elTotalPajak = document.getElementById("total-pajak");
const elGrandTotal = document.getElementById("grand-total");

const btnPdf = document.getElementById("btn-pdf");
const btnExcel = document.getElementById("btn-excel");
const btnHapusSemua = document.getElementById("btn-hapus-semua");

// Set default tanggal ke hari ini
inputTanggal.valueAsDate = new Date();

function formatRupiah(angka) {
  return "Rp " + Number(angka || 0).toLocaleString("id-ID");
}

function simpanKeLocalStorage() {
  localStorage.setItem(KUNCI_SIMPAN, JSON.stringify(dataPengeluaran));
}

// Ambil angka terakhir dari sebuah baris teks nota
function ambilAngkaDariBaris(teks) {
  const cocok = teks.match(/[\d.,]+/g);
  if (!cocok) return 0;
  const mentah = cocok[cocok.length - 1].replace(/[^\d]/g, "");
  return parseInt(mentah, 10) || 0;
}

// Baca foto nota pakai Tesseract.js (OCR)
inputFoto.addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;

  previewFoto.src = URL.createObjectURL(file);
  wadahPreview.classList.remove("sembunyi");
  statusOcr.textContent = "Membaca teks dari nota, tunggu sebentar...";

  try {
    const hasil = await Tesseract.recognize(file, "ind+eng");
    const teks = hasil.data.text;
    ekstrakDataNota(teks);
    statusOcr.textContent = "Selesai dibaca! Silakan cek & koreksi nominal di bawah sebelum klik Simpan.";
  } catch (err) {
    console.error(err);
    statusOcr.textContent = "Gagal membaca nota otomatis. Silakan isi manual di bawah.";
  }
});

// Cari baris yang mengandung subtotal/total barang dan pajak/PPN/tax
function ekstrakDataNota(teks) {
  const barisList = teks.split("\n").map((b) => b.trim()).filter(Boolean);

  let ketemuBarang = 0;
  let ketemuPajak = 0;
  let totalAkhir = 0;

  barisList.forEach((baris) => {
    const lower = baris.toLowerCase();

    if (lower.includes("pajak") || lower.includes("ppn") || lower.includes("tax") || lower.includes("pb1")) {
      const angka = ambilAngkaDariBaris(baris);
      if (angka > 0) ketemuPajak = angka;
    } else if (lower.includes("subtotal") || lower.includes("sub total") || lower.includes("sub-total")) {
      const angka = ambilAngkaDariBaris(baris);
      if (angka > 0) ketemuBarang = angka;
    } else if (lower.includes("total") && !lower.includes("item")) {
      const angka = ambilAngkaDariBaris(baris);
      if (angka > 0) totalAkhir = angka;
    }
  });

  // Jika subtotal tidak tertulis tapi total akhir & pajak ketemu
  if (ketemuBarang === 0 && totalAkhir > 0) {
    ketemuBarang = totalAkhir > ketemuPajak ? totalAkhir - ketemuPajak : totalAkhir;
  }

  if (ketemuBarang > 0) inputBarang.value = ketemuBarang;
  if (ketemuPajak > 0) inputPajak.value = ketemuPajak;
  if (!inputKeterangan.value && barisList.length > 0) {
    inputKeterangan.value = barisList[0].slice(0, 40);
  }
}

// Tambah data pengeluaran
formPengeluaran.addEventListener("submit", (e) => {
  e.preventDefault();

  const itemBaru = {
    id: Date.now(),
    tanggal: inputTanggal.value,
    keterangan: inputKeterangan.value.trim(),
    barang: parseInt(inputBarang.value, 10) || 0,
    pajak: parseInt(inputPajak.value, 10) || 0
  };

  dataPengeluaran.push(itemBaru);
  dataPengeluaran.sort((a, b) => a.tanggal.localeCompare(b.tanggal));

  simpanKeLocalStorage();
  renderTabel();

  inputKeterangan.value = "";
  inputBarang.value = 0;
  inputPajak.value = 0;
  inputFoto.value = "";
  wadahPreview.classList.add("sembunyi");
  statusOcr.textContent = "Data tersimpan! Upload nota lain jika ada.";
});

function hapusItem(id) {
  dataPengeluaran = dataPengeluaran.filter((item) => item.id !== id);
  simpanKeLocalStorage();
  renderTabel();
}

btnHapusSemua.addEventListener("click", () => {
  if (dataPengeluaran.length === 0) return;
  if (confirm("Yakin mau hapus semua data pengeluaran?")) {
    dataPengeluaran = [];
    simpanKeLocalStorage();
    renderTabel();
  }
});

function renderTabel() {
  tabelData.innerHTML = "";

  let totalBarang = 0;
  let totalPajak = 0;

  dataPengeluaran.forEach((item) => {
    totalBarang += item.barang;
    totalPajak += item.pajak;
    const subtotal = item.barang + item.pajak;

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${item.tanggal}</td>
      <td>${item.keterangan}</td>
      <td>${formatRupiah(item.barang)}</td>
      <td>${formatRupiah(item.pajak)}</td>
      <td><strong>${formatRupiah(subtotal)}</strong></td>
      <td><button class="tombol tombol-hapus" onclick="hapusItem(${item.id})">Hapus</button></td>
    `;
    tabelData.appendChild(tr);
  });

  elTotalBarang.textContent = formatRupiah(totalBarang);
  elTotalPajak.textContent = formatRupiah(totalPajak);
  elGrandTotal.textContent = formatRupiah(totalBarang + totalPajak);
}

// Export ke Excel (.xlsx)
btnExcel.addEventListener("click", () => {
  if (dataPengeluaran.length === 0) {
    alert("Belum ada data untuk di-export.");
    return;
  }

  const barisExcel = dataPengeluaran.map((item) => ({
    Tanggal: item.tanggal,
    Keterangan: item.keterangan,
    "Pengeluaran Barang (Rp)": item.barang,
    "Pengeluaran Pajak (Rp)": item.pajak,
    "Total (Rp)": item.barang + item.pajak
  }));

  const worksheet = XLSX.utils.json_to_sheet(barisExcel);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Pengeluaran");
  XLSX.writeFile(workbook, "laporan-pengeluaran.xlsx");
});

// Export ke PDF
btnPdf.addEventListener("click", () => {
  if (dataPengeluaran.length === 0) {
    alert("Belum ada data untuk di-export.");
    return;
  }

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();

  doc.setFontSize(14);
  doc.text("Laporan Pengeluaran Keuangan", 14, 18);

  const body = dataPengeluaran.map((item) => [
    item.tanggal,
    item.keterangan,
    formatRupiah(item.barang),
    formatRupiah(item.pajak),
    formatRupiah(item.barang + item.pajak)
  ]);

  const totalBarang = dataPengeluaran.reduce((s, i) => s + i.barang, 0);
  const totalPajak = dataPengeluaran.reduce((s, i) => s + i.pajak, 0);

  doc.autoTable({
    startY: 26,
    head: [["Tanggal", "Keterangan", "Barang", "Pajak", "Total"]],
    body: body,
    foot: [["", "TOTAL", formatRupiah(totalBarang), formatRupiah(totalPajak), formatRupiah(totalBarang + totalPajak)]]
  });

  doc.save("laporan-pengeluaran.pdf");
});

// Render awal
renderTabel();
