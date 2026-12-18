import React from 'react';
import { Clock, Plus, Settings2, Zap } from 'lucide-react';
import type { DompetkuState, QuickTemplate, ViewId } from '../types';
import {
  BL,
  catOf,
  fmtCur,
  mk,
  pad,
  rp,
  toIdr,
  today,
  walletBalance,
  walletCurrency,
} from '../utils/format';

interface HomeViewProps {
  state: DompetkuState;
  onQuickTemplate: (tpl: QuickTemplate) => void;
  onAddTemplate: () => void;
  onNavigate: (view: ViewId) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  state,
  onQuickTemplate,
  onAddTemplate,
  onNavigate,
}) => {
  const curMonth = mk(today());
  const dayNum = Number(today().slice(8));

  const sumIdr = (type: 'in' | 'out', monthKey: string) =>
    state.tx
      .filter((t) => t.type === type && mk(t.date) === monthKey)
      .reduce((acc, t) => acc + toIdr(t.amt, walletCurrency(t.w || 'w1', state.wallets), state.kurs), 0);

  const monthIn = sumIdr('in', curMonth);
  const monthOut = sumIdr('out', curMonth);
  const monthNet = monthIn - monthOut;

  const totalNetWorthIdr = state.wallets.reduce((acc, w) => {
    const b = walletBalance(w.id, state.tx);
    return acc + toIdr(b, w.cur || 'IDR', state.kurs);
  }, 0);

  const totalDebtOut = state.debts
    .filter((d) => d.dir === 'out')
    .reduce((a, d) => a + Math.max(0, d.amt - d.paid), 0);
  const totalDebtIn = state.debts
    .filter((d) => d.dir === 'in')
    .reduce((a, d) => a + Math.max(0, d.amt - d.paid), 0);

  const dueBills = state.bills.filter((b) => b.last !== curMonth && b.day - dayNum <= 3);

  const months6: string[] = [];
  for (let n = 5; n >= 0; n--) {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - n);
    months6.push(`${d.getFullYear()}-${pad(d.getMonth() + 1)}`);
  }
  const monthValues = months6.map((m) => sumIdr('out', m));
  const maxVal = Math.max(...monthValues, 1);

  const spentByCat: Record<string, number> = {};
  state.tx
    .filter((t) => t.type === 'out' && mk(t.date) === curMonth)
    .forEach((t) => {
      spentByCat[t.cat] =
        (spentByCat[t.cat] || 0) +
        toIdr(t.amt, walletCurrency(t.w || 'w1', state.wallets), state.kurs);
    });

  const budgetedCats = state.cats.filter((c) => (state.bud[c.id] || 0) > 0);
  const hasForeignWallet = state.wallets.some((w) => (w.cur || 'IDR') !== 'IDR');

  return (
    <div className="space-y-3">
      {/* Top Hero + Income/Expense Grid */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div
          id="home-balance"
          className="md:col-span-7 dm-card dm-hero p-5 flex flex-col justify-between"
        >
          <div>
            <div className="text-xs font-medium opacity-85">
              Selisih {BL[Number(curMonth.slice(5)) - 1]}
            </div>
            <div className="text-3xl sm:text-4xl font-extrabold mono amt mt-1">
              {rp(monthNet)}
            </div>
          </div>
          <div className="mt-3 pt-3 border-t border-white/20 flex flex-wrap items-center justify-between gap-2 text-xs opacity-90">
            <span>
              {monthIn > 0
                ? `Terpakai ${Math.round((monthOut / monthIn) * 100)}% dari pemasukan`
                : 'Belum ada pemasukan bulan ini'}
            </span>
            <span className="font-semibold amt">
              Total aset dompet: {rp(totalNetWorthIdr)}
            </span>
          </div>
        </div>

        <div className="md:col-span-5 grid grid-cols-2 md:grid-cols-1 gap-3">
          <div className="dm-card p-4 flex flex-col justify-center">
            <div className="text-xs font-medium" style={{ color: 'var(--mu)' }}>
              Pemasukan Bulan Ini
            </div>
            <div className="text-lg sm:text-xl font-bold mono amt mt-1" style={{ color: 'var(--in)' }}>
              {rp(monthIn)}
            </div>
          </div>
          <div className="dm-card p-4 flex flex-col justify-center">
            <div className="text-xs font-medium" style={{ color: 'var(--mu)' }}>
              Pengeluaran Bulan Ini
            </div>
            <div className="text-lg sm:text-xl font-bold mono amt mt-1" style={{ color: 'var(--out)' }}>
              {rp(monthOut)}
            </div>
          </div>
        </div>
      </div>

      {/* Tagihan Segera */}
      {dueBills.length > 0 && (
        <button
          type="button"
          onClick={() => onNavigate('bill')}
          className="w-full text-left dm-card p-3.5 flex items-center gap-3"
        >
          <Clock className="w-5 h-5 shrink-0" style={{ color: 'var(--warn)' }} />
          <div className="text-sm flex-1">
            <strong>Tagihan segera:</strong>{' '}
            {dueBills.map((b) => `${b.name} (tgl ${b.day})`).join(', ')}
          </div>
          <span className="text-xs font-semibold shrink-0" style={{ color: 'var(--ac)' }}>
            Lihat →
          </span>
        </button>
      )}

      {/* Template Catat Cepat */}
      <div id="home-quick" className="dm-card p-4">
        <div className="flex items-center justify-between mb-2.5">
          <h3 className="text-sm font-bold m-0 flex items-center gap-1.5">
            <Zap className="w-4 h-4" style={{ color: 'var(--ac)' }} />
            Catat Cepat
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('widget')}
              className="text-xs font-semibold px-2 py-1 rounded-lg"
              style={{ color: 'var(--ac)', background: 'var(--ac-soft)' }}
            >
              Widget
            </button>
            <button
              type="button"
              onClick={onAddTemplate}
              className="text-xs font-semibold flex items-center gap-1"
              style={{ color: 'var(--mu)' }}
            >
              <Plus className="w-3.5 h-3.5" /> Tambah
            </button>
          </div>
        </div>

        {state.templates.length === 0 ? (
          <div className="text-xs py-2" style={{ color: 'var(--mu)' }}>
            Belum ada template. Buat template untuk mencatat transaksi rutin dalam 1 ketukan.
          </div>
        ) : (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {state.templates.map((tpl) => {
              const cur = walletCurrency(tpl.w, state.wallets);
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => onQuickTemplate(tpl)}
                  className="shrink-0 min-h-[44px] px-3 py-2 rounded-xl border text-left flex items-center gap-2 transition-transform active:scale-95"
                  style={{ background: 'var(--ip)', borderColor: 'var(--bd)' }}
                >
                  <span className="text-lg">{tpl.icon}</span>
                  <div>
                    <div className="text-xs font-bold leading-tight whitespace-nowrap">
                      {tpl.name}
                    </div>
                    <div
                      className="text-[11px] mono amt"
                      style={{ color: tpl.type === 'in' ? 'var(--in)' : 'var(--out)' }}
                    >
                      {tpl.type === 'in' ? '+' : '-'}
                      {fmtCur(tpl.amt, cur)}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Dompet + Utang Piutang */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div id="home-wallets" className="dm-card p-4">
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="text-base font-bold m-0">Dompet</h3>
            <button
              type="button"
              onClick={() => onNavigate('cat')}
              className="text-xs font-semibold flex items-center gap-1"
              style={{ color: 'var(--ac)' }}
            >
              <Settings2 className="w-3.5 h-3.5" /> Atur
            </button>
          </div>
          {state.wallets.length === 0 ? (
            <div className="text-sm text-center py-4" style={{ color: 'var(--mu)' }}>
              Belum ada dompet
            </div>
          ) : (
            <div className="space-y-2">
              {state.wallets.map((w) => {
                const cur = w.cur || 'IDR';
                const bal = walletBalance(w.id, state.tx);
                const idrEq = cur !== 'IDR' ? toIdr(bal, cur, state.kurs) : null;
                return (
                  <div key={w.id} className="flex items-center justify-between py-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-lg">{w.icon}</span>
                      <span className="font-medium truncate">{w.name}</span>
                      {cur !== 'IDR' && (
                        <span className="text-xs" style={{ color: 'var(--mu)' }}>
                          · {cur}
                        </span>
                      )}
                    </div>
                    <div className="text-right shrink-0 ml-2">
                      <div className="font-bold mono amt">{fmtCur(bal, cur)}</div>
                      {idrEq !== null && (
                        <div className="text-[11px] amt" style={{ color: 'var(--mu)' }}>
                          ≈ {rp(idrEq)}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {hasForeignWallet && !state.kurs && (
            <div className="text-[11px] mt-2" style={{ color: 'var(--mu)' }}>
              Estimasi kurs offline. Perbarui kurs di Menu &gt; Kurs &amp; Emas.
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 content-start">
          <button
            type="button"
            onClick={() => onNavigate('debt')}
            className="dm-card p-4 text-left"
          >
            <div className="text-xs font-medium" style={{ color: 'var(--mu)' }}>
              Utang Saya
            </div>
            <div className="text-lg font-bold mono amt mt-1" style={{ color: 'var(--out)' }}>
              {rp(totalDebtOut)}
            </div>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('debt')}
            className="dm-card p-4 text-left"
          >
            <div className="text-xs font-medium" style={{ color: 'var(--mu)' }}>
              Piutang Saya
            </div>
            <div className="text-lg font-bold mono amt mt-1" style={{ color: 'var(--in)' }}>
              {rp(totalDebtIn)}
            </div>
          </button>

          {/* Ringkasan Cepat Fitur Baru */}
          <button
            type="button"
            onClick={() => onNavigate('report')}
            className="dm-card p-3.5 text-left"
          >
            <div className="text-xs font-semibold">Laporan Tahunan</div>
            <div className="text-[11px] mt-0.5" style={{ color: 'var(--mu)' }}>
              Grafik &amp; Ekspor PDF
            </div>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('ef')}
            className="dm-card p-3.5 text-left"
          >
            <div className="text-xs font-semibold">Dana Darurat</div>
            <div className="text-[11px] mt-0.5" style={{ color: 'var(--mu)' }}>
              Target {state.ef.targetMonths} bulan
            </div>
          </button>
        </div>
      </div>

      {/* Anggaran + Grafik 6 Bulan */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="dm-card p-4">
          <h3 className="text-base font-bold m-0 mb-3">Anggaran Bulan Ini</h3>
          {budgetedCats.length === 0 ? (
            <div className="text-sm text-center py-5" style={{ color: 'var(--mu)' }}>
              Isi anggaran di Menu &gt; Kategori &amp; Dompet
            </div>
          ) : (
            <div className="space-y-3">
              {budgetedCats.map((c) => {
                const limit = state.bud[c.id];
                const spent = spentByCat[c.id] || 0;
                const pct = (spent / limit) * 100;
                const barColor =
                  pct >= 100 ? 'var(--out)' : pct >= 80 ? 'var(--warn)' : 'var(--in)';
                return (
                  <div key={c.id}>
                    <div className="flex items-center justify-between text-sm mb-1">
                      <span>
                        {c.icon} {c.name}
                      </span>
                      <span className="text-xs mono amt" style={{ color: 'var(--mu)' }}>
                        {rp(spent)} / {rp(limit)}
                      </span>
                    </div>
                    <div
                      className="h-2 rounded-full overflow-hidden"
                      style={{ background: 'var(--ip)' }}
                    >
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${Math.min(pct, 100)}%`, background: barColor }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="dm-card p-4">
          <h3 className="text-base font-bold m-0 mb-2">Pengeluaran 6 Bulan</h3>
          <svg viewBox="0 0 300 130" className="w-full h-auto">
            {monthValues.map((val, n) => {
              const h = (val / maxVal) * 78;
              const x = 12 + n * 48;
              const mIdx = Number(months6[n].slice(5)) - 1;
              const label = BL[mIdx]?.slice(0, 3) || '';
              return (
                <g key={months6[n]}>
                  <rect
                    x={x}
                    y={100 - h}
                    width={32}
                    height={Math.max(h, 2)}
                    rx={8}
                    fill={n === 5 ? 'var(--ac)' : 'var(--out)'}
                    opacity={n === 5 ? 1 : 0.55}
                  />
                  <text
                    x={x + 16}
                    y={118}
                    fontSize={10}
                    textAnchor="middle"
                    fill="var(--mu)"
                  >
                    {label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Transaksi Terbaru */}
      <div className="dm-card p-4">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-base font-bold m-0">Transaksi Terbaru</h3>
          <button
            type="button"
            onClick={() => onNavigate('hist')}
            className="text-xs font-semibold"
            style={{ color: 'var(--ac)' }}
          >
            Semua Riwayat →
          </button>
        </div>
        {state.tx.length === 0 ? (
          <div className="text-sm text-center py-4" style={{ color: 'var(--mu)' }}>
            Ketuk tombol + untuk mencatat transaksi pertama
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--bd)' }}>
            {state.tx
              .slice()
              .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
              .slice(0, 5)
              .map((t) => {
                const c = catOf(t, state.cats);
                const cur = walletCurrency(t.w || 'w1', state.wallets);
                return (
                  <div
                    key={t.id}
                    className="py-2.5 flex items-center gap-3"
                    style={{ borderColor: 'var(--bd)' }}
                  >
                    <span className="text-xl">{c.icon}</span>
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-sm truncate">{t.note || c.name}</div>
                      <div className="text-xs" style={{ color: 'var(--mu)' }}>
                        {c.name} · {t.date}
                        {t.receipt ? ' · Struk' : ''}
                      </div>
                    </div>
                    <div
                      className="font-bold text-sm mono amt shrink-0"
                      style={{
                        color:
                          t.type === 'in'
                            ? 'var(--in)'
                            : t.type === 'out'
                              ? 'var(--out)'
                              : 'var(--tx)',
                      }}
                    >
                      {t.type === 'in' ? '+' : t.type === 'out' ? '-' : ''}
                      {fmtCur(t.amt, cur)}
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
