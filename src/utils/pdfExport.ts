import { jsPDF } from 'jspdf';
import type { Category, DompetkuState } from '../types';
import { BL, catOf, rp, toIdr, walletCurrency } from './format';
import { shareFileOrDownload } from './capacitorBridge';

export async function exportAnnualPdf(state: DompetkuState, year: number): Promise<'capacitor' | 'webshare' | 'download'> {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const yearStr = String(year);

  const yearTxs = state.tx
    .filter((t) => t.date.startsWith(yearStr) && t.type !== 'tf')
    .sort((a, b) => a.date.localeCompare(b.date));

  const idrAmt = (t: (typeof yearTxs)[number]) =>
    toIdr(t.amt, walletCurrency(t.w || 'w1', state.wallets), state.kurs);

  const totalIn = yearTxs
    .filter((t) => t.type === 'in')
    .reduce((a, t) => a + idrAmt(t), 0);
  const totalOut = yearTxs
    .filter((t) => t.type === 'out')
    .reduce((a, t) => a + idrAmt(t), 0);
  const net = totalIn - totalOut;
  const savingsRate = totalIn > 0 ? Math.round((net / totalIn) * 100) : 0;

  let y = 18;
  const lineGap = 6.5;

  const ensurePage = (needed = 16) => {
    if (y + needed > 280) {
      doc.addPage();
      y = 18;
    }
  };

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(`Dompetku - Laporan Keuangan Tahun ${year}`, 16, y);
  y += 7;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(100, 100, 115);
  doc.text(`Dicetak pada ${new Date().toLocaleDateString('id-ID')} | Semua nilai dikonversi ke Rupiah (IDR)`, 16, y);
  doc.setTextColor(20, 20, 35);
  y += 10;

  // Ringkasan Tahunan
  doc.setDrawColor(210, 210, 225);
  doc.setFillColor(246, 246, 252);
  doc.roundedRect(16, y, 178, 28, 3, 3, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Ringkasan Tahunan', 22, y + 7);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Total Pemasukan: ${rp(totalIn)}`, 22, y + 14);
  doc.text(`Total Pengeluaran: ${rp(totalOut)}`, 22, y + 20);
  doc.text(`Surplus / Defisit: ${rp(net)}`, 110, y + 14);
  doc.text(`Rasio Tabungan: ${savingsRate}%`, 110, y + 20);
  y += 36;

  // Rincian Bulanan
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Rekap Bulanan (Januari - Desember)', 16, y);
  y += 6;

  doc.setFontSize(9.5);
  doc.setFillColor(235, 235, 245);
  doc.rect(16, y - 4, 178, 7, 'F');
  doc.text('Bulan', 18, y);
  doc.text('Pemasukan', 70, y);
  doc.text('Pengeluaran', 115, y);
  doc.text('Selisih', 160, y);
  y += 6;

  doc.setFont('helvetica', 'normal');
  for (let m = 1; m <= 12; m++) {
    ensurePage(8);
    const key = `${yearStr}-${String(m).padStart(2, '0')}`;
    const mIn = yearTxs
      .filter((t) => t.type === 'in' && t.date.startsWith(key))
      .reduce((a, t) => a + idrAmt(t), 0);
    const mOut = yearTxs
      .filter((t) => t.type === 'out' && t.date.startsWith(key))
      .reduce((a, t) => a + idrAmt(t), 0);
    doc.text(BL[m - 1], 18, y);
    doc.text(rp(mIn), 70, y);
    doc.text(rp(mOut), 115, y);
    doc.text(rp(mIn - mOut), 160, y);
    y += 5.5;
  }

  y += 6;
  ensurePage(30);

  // Pengeluaran per Kategori
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Pengeluaran per Kategori', 16, y);
  y += 7;

  const catTotals: Record<string, number> = {};
  yearTxs
    .filter((t) => t.type === 'out')
    .forEach((t) => {
      catTotals[t.cat] = (catTotals[t.cat] || 0) + idrAmt(t);
    });

  const sortedCats = Object.entries(catTotals)
    .map(([catId, amount]) => {
      const c: Category | { name: string; icon: string } = catOf(
        { type: 'out', cat: catId },
        state.cats
      );
      return { name: c.name, amount };
    })
    .sort((a, b) => b.amount - a.amount);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  if (sortedCats.length === 0) {
    doc.text('Belum ada pengeluaran tercatat pada tahun ini.', 16, y);
    y += lineGap;
  } else {
    sortedCats.forEach((item) => {
      ensurePage(8);
      const pct = totalOut > 0 ? Math.round((item.amount / totalOut) * 100) : 0;
      doc.text(`• ${item.name}`, 18, y);
      doc.text(`${rp(item.amount)} (${pct}%)`, 130, y);
      y += 6;
    });
  }

  // Zakat & Emas ringkasan jika ada
  const zakatTotal = state.zakat
    .filter((z) => z.date.startsWith(yearStr))
    .reduce((a, z) => a + z.amt, 0);
  if (zakatTotal > 0 || state.goldLots.length > 0) {
    y += 4;
    ensurePage(18);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Catatan Aset & Zakat', 16, y);
    y += 6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    if (zakatTotal > 0) {
      doc.text(`Total Zakat & Sedekah ${year}: ${rp(zakatTotal)}`, 18, y);
      y += 6;
    }
    if (state.goldLots.length > 0) {
      const totalGram = state.goldLots.reduce((a, g) => a + g.grams, 0);
      doc.text(
        `Kepemilikan Emas: ${totalGram.toFixed(2)} gram (${state.goldLots.length} transaksi beli)`,
        18,
        y
      );
      y += 6;
    }
  }

  const dataUri = doc.output('datauristring');
  const base64 = dataUri.split(',')[1] || '';
  return shareFileOrDownload(
    `Dompetku-Laporan-${year}.pdf`,
    base64,
    'application/pdf',
    `Laporan Keuangan Dompetku ${year}`,
    true
  );
}
