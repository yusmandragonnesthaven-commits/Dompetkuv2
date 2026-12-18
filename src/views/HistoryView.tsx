import React, { useMemo, useState } from 'react';
import { Camera, FileSpreadsheet, Repeat, Search, Trash2 } from 'lucide-react';
import type { DompetkuState, Tx, ViewId } from '../types';
import { BL, catOf, fmtCur, walletCurrency } from '../utils/format';

interface HistoryViewProps {
  state: DompetkuState;
  onSelectTx: (tx: Tx) => void;
  onDeleteTx: (id: string) => void;
  onNavigate: (view: ViewId) => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  state,
  onSelectTx,
  onDeleteTx,
  onNavigate,
}) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'in' | 'out' | 'tf' | 'receipt'>('all');

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.tx
      .filter((t) => {
        if (filter === 'receipt' && !t.receipt) return false;
        if (filter !== 'all' && filter !== 'receipt' && t.type !== filter) return false;
        if (!q) return true;
        const cName = catOf(t, state.cats).name;
        const wName = state.wallets.find((w) => w.id === (t.w || 'w1'))?.name || '';
        return `${t.note || ''} ${cName} ${wName} ${t.amt} ${t.date}`.toLowerCase().includes(q);
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
      .slice(0, 200);
  }, [state.tx, state.cats, state.wallets, query, filter]);

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--mu)' }}
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari catatan, kategori, dompet, nominal..."
            className="dm-input pl-10"
          />
        </div>
        <button
          type="button"
          onClick={() => onNavigate('csv')}
          className="dm-btn-ghost shrink-0 text-xs"
          title="Impor Mutasi Bank CSV"
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span className="hidden sm:inline">Impor CSV</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {(
          [
            ['all', 'Semua'],
            ['out', 'Pengeluaran'],
            ['in', 'Pemasukan'],
            ['tf', 'Transfer'],
            ['receipt', 'Berstruk'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
            style={
              filter === id
                ? { background: 'var(--ac)', color: 'var(--ac-tx)' }
                : { background: 'var(--ip)', color: 'var(--mu)' }
            }
          >
            {label}
          </button>
        ))}
      </div>

      <div className="dm-card px-4 py-2">
        {items.length === 0 ? (
          <div className="text-sm text-center py-8" style={{ color: 'var(--mu)' }}>
            Belum ada catatan transaksi yang cocok
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--bd)' }}>
            {items.map((t) => {
              const cat = catOf(t, state.cats);
              const cur = walletCurrency(t.w || 'w1', state.wallets);
              const wName = state.wallets.find((w) => w.id === (t.w || 'w1'))?.name || '';
              const mName = BL[Number(t.date.slice(5, 7)) - 1]?.slice(0, 3) || '';
              return (
                <div
                  key={t.id}
                  className="py-3 flex items-center gap-3 cursor-pointer"
                  style={{ borderColor: 'var(--bd)' }}
                  onClick={() => onSelectTx(t)}
                >
                  <span className="text-2xl shrink-0">{cat.icon}</span>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-sm truncate flex items-center gap-1.5">
                      <span className="truncate">{t.note || cat.name}</span>
                      {t.receipt && (
                        <Camera
                          className="w-3.5 h-3.5 shrink-0"
                          style={{ color: 'var(--ac)' }}
                          aria-label="Ada foto struk"
                        />
                      )}
                      {t.recId && (
                        <Repeat
                          className="w-3.5 h-3.5 shrink-0"
                          style={{ color: 'var(--mu)' }}
                          aria-label="Transaksi berulang"
                        />
                      )}
                    </div>
                    <div className="text-xs truncate" style={{ color: 'var(--mu)' }}>
                      {cat.name} · {wName} · {t.date.slice(8)} {mName} {t.date.slice(0, 4)}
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
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteTx(t.id);
                    }}
                    className="min-w-[38px] min-h-[38px] rounded-lg flex items-center justify-center shrink-0"
                    style={{ color: 'var(--mu)' }}
                    aria-label="Hapus transaksi"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
