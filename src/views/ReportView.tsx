import React, { useMemo, useState } from 'react';
import { FileDown } from 'lucide-react';
import type { DompetkuState } from '../types';
import { BL, catOf, rp, toIdr, walletCurrency } from '../utils/format';
import { exportAnnualPdf } from '../utils/pdfExport';
import { playSound } from '../utils/sound';

interface ReportViewProps {
  state: DompetkuState;
  onNotify: (msg: string) => void;
}

export const ReportView: React.FC<ReportViewProps> = ({ state, onNotify }) => {
  const currentYear = new Date().getFullYear();
  const availableYears = useMemo(() => {
    const yrs = new Set<number>([currentYear]);
    state.tx.forEach((t) => {
      const y = Number(t.date.slice(0, 4));
      if (y > 2000) yrs.add(y);
    });
    return Array.from(yrs).sort((a, b) => b - a);
  }, [state.tx, currentYear]);

  const [year, setYear] = useState(currentYear);
  const [exporting, setExporting] = useState(false);

  const report = useMemo(() => {
    const yStr = String(year);
    const idrOf = (t: (typeof state.tx)[number]) =>
      toIdr(t.amt, walletCurrency(t.w || 'w1', state.wallets), state.kurs);

    const monthly = Array.from({ length: 12 }, (_, idx) => {
      const key = `${yStr}-${String(idx + 1).padStart(2, '0')}`;
      const mIn = state.tx
        .filter((t) => t.type === 'in' && t.date.startsWith(key))
        .reduce((a, t) => a + idrOf(t), 0);
      const mOut = state.tx
        .filter((t) => t.type === 'out' && t.date.startsWith(key))
        .reduce((a, t) => a + idrOf(t), 0);
      return { month: BL[idx].slice(0, 3), fullMonth: BL[idx], in: mIn, out: mOut };
    });

    const totalIn = monthly.reduce((a, m) => a + m.in, 0);
    const totalOut = monthly.reduce((a, m) => a + m.out, 0);
    const net = totalIn - totalOut;
    const savingsRate = totalIn > 0 ? Math.round((net / totalIn) * 100) : 0;

    const catMap: Record<string, number> = {};
    state.tx
      .filter((t) => t.type === 'out' && t.date.startsWith(yStr))
      .forEach((t) => {
        catMap[t.cat] = (catMap[t.cat] || 0) + idrOf(t);
      });

    const categories = Object.entries(catMap)
      .map(([catId, amount]) => ({
        catId,
        ...catOf({ type: 'out', cat: catId }, state.cats),
        amount,
      }))
      .sort((a, b) => b.amount - a.amount);

    const maxMonth = Math.max(...monthly.flatMap((m) => [m.in, m.out]), 1);

    return { monthly, totalIn, totalOut, net, savingsRate, categories, maxMonth };
  }, [state.tx, state.wallets, state.cats, state.kurs, year]);

  const handleExportPdf = async () => {
    setExporting(true);
    try {
      const mode = await exportAnnualPdf(state, year);
      playSound('cash');
      onNotify(
        mode === 'capacitor' || mode === 'webshare'
          ? `Laporan PDF ${year} siap dibagikan`
          : `Laporan PDF ${year} berhasil diunduh`
      );
    } catch {
      playSound('error');
      onNotify('Gagal membuat file PDF');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="dm-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h3 className="text-base font-bold m-0">Laporan Tahunan</h3>
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="dm-input w-24 text-sm font-bold py-1.5 min-h-[38px]"
          >
            {availableYears.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={handleExportPdf}
          disabled={exporting}
          className="dm-btn-primary text-xs min-h-[40px]"
        >
          <FileDown className="w-4 h-4" />
          {exporting ? 'Menyiapkan PDF...' : 'Ekspor PDF'}
        </button>
      </div>

      {/* Ringkasan KPI */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="dm-card p-3.5">
          <div className="text-xs" style={{ color: 'var(--mu)' }}>
            Total Pemasukan
          </div>
          <div className="text-sm sm:text-base font-bold mono amt mt-1" style={{ color: 'var(--in)' }}>
            {rp(report.totalIn)}
          </div>
        </div>
        <div className="dm-card p-3.5">
          <div className="text-xs" style={{ color: 'var(--mu)' }}>
            Total Pengeluaran
          </div>
          <div className="text-sm sm:text-base font-bold mono amt mt-1" style={{ color: 'var(--out)' }}>
            {rp(report.totalOut)}
          </div>
        </div>
        <div className="dm-card p-3.5">
          <div className="text-xs" style={{ color: 'var(--mu)' }}>
            Surplus / Defisit
          </div>
          <div
            className="text-sm sm:text-base font-bold mono amt mt-1"
            style={{ color: report.net >= 0 ? 'var(--in)' : 'var(--out)' }}
          >
            {rp(report.net)}
          </div>
        </div>
        <div className="dm-card p-3.5">
          <div className="text-xs" style={{ color: 'var(--mu)' }}>
            Rasio Tabungan
          </div>
          <div className="text-sm sm:text-base font-bold mono amt mt-1">{report.savingsRate}%</div>
        </div>
      </div>

      {/* Grafik 12 Bulan */}
      <div className="dm-card p-4">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-bold m-0">Arus Kas 12 Bulan ({year})</h3>
          <div className="text-[11px] flex items-center gap-3" style={{ color: 'var(--mu)' }}>
            <span style={{ color: 'var(--in)' }}>■ Masuk</span>
            <span style={{ color: 'var(--out)' }}>■ Keluar</span>
          </div>
        </div>
        <svg viewBox="0 0 360 140" className="w-full h-auto">
          {report.monthly.map((m, i) => {
            const xBase = 8 + i * 29;
            const hIn = (m.in / report.maxMonth) * 90;
            const hOut = (m.out / report.maxMonth) * 90;
            return (
              <g key={m.month}>
                <rect
                  x={xBase}
                  y={108 - hIn}
                  width={10}
                  height={Math.max(hIn, 1.5)}
                  rx={3}
                  fill="var(--in)"
                />
                <rect
                  x={xBase + 12}
                  y={108 - hOut}
                  width={10}
                  height={Math.max(hOut, 1.5)}
                  rx={3}
                  fill="var(--out)"
                />
                <text
                  x={xBase + 11}
                  y={125}
                  fontSize={8.5}
                  textAnchor="middle"
                  fill="var(--mu)"
                >
                  {m.month}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Rincian Kategori */}
      <div className="dm-card p-4 space-y-2.5">
        <h3 className="text-sm font-bold m-0">Pengeluaran per Kategori ({year})</h3>
        {report.categories.length === 0 ? (
          <div className="text-sm text-center py-4" style={{ color: 'var(--mu)' }}>
            Belum ada pengeluaran pada tahun {year}
          </div>
        ) : (
          <div className="space-y-2.5">
            {report.categories.map((c) => {
              const pct = report.totalOut > 0 ? (c.amount / report.totalOut) * 100 : 0;
              return (
                <div key={c.catId}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium">
                      {c.icon} {c.name}
                    </span>
                    <span className="mono amt" style={{ color: 'var(--mu)' }}>
                      {rp(c.amount)} · {pct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--ip)' }}>
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${Math.min(pct, 100)}%`, background: 'var(--ac)' }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
