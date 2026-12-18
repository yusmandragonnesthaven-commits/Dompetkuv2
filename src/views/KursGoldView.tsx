import React, { useState } from 'react';
import { Plus, RefreshCw, Trash2, TrendingDown, TrendingUp } from 'lucide-react';
import type { DompetkuState, GoldLot } from '../types';
import { CUR_LIST, rp, today, uid } from '../utils/format';
import { playSound } from '../utils/sound';

interface KursGoldViewProps {
  state: DompetkuState;
  loadingKurs: boolean;
  onRefreshKurs: () => void;
  onSetAntam: (val: number) => void;
  onAddGoldLot: (lot: GoldLot) => void;
  onDeleteGoldLot: (id: string) => void;
}

export const KursGoldView: React.FC<KursGoldViewProps> = ({
  state,
  loadingKurs,
  onRefreshKurs,
  onSetAntam,
  onAddGoldLot,
  onDeleteGoldLot,
}) => {
  const [date, setDate] = useState(today());
  const [grams, setGrams] = useState('');
  const [pricePerGram, setPricePerGram] = useState(state.antam ? String(state.antam) : '');
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');

  const d = state.kurs;
  const foreignCurs = CUR_LIST.filter((c) => c !== 'IDR');

  const totalGrams = state.goldLots.reduce((a, g) => a + g.grams, 0);
  const totalCost = state.goldLots.reduce((a, g) => a + g.grams * g.pricePerGram, 0);
  const avgBuyPrice = totalGrams > 0 ? totalCost / totalGrams : 0;
  const currentPrice = state.antam || 0;
  const currentValue = totalGrams * currentPrice;
  const profit = currentPrice > 0 ? currentValue - totalCost : 0;
  const profitPct = totalCost > 0 && currentPrice > 0 ? (profit / totalCost) * 100 : 0;

  const submitLot = (e: React.FormEvent) => {
    e.preventDefault();
    const g = Number(grams);
    const p = Number(pricePerGram);
    if (!(g > 0) || !(p > 0)) {
      playSound('error');
      setErr('Isi berat (gram) dan harga beli per gram');
      return;
    }
    onAddGoldLot({
      id: uid('gl'),
      date: date || today(),
      grams: g,
      pricePerGram: p,
      note: note.trim(),
    });
    playSound('cash');
    setGrams('');
    setNote('');
    setErr('');
  };

  return (
    <div className="space-y-3">
      {/* Portofolio Emas */}
      <div className="dm-card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold m-0">🪙 Portofolio Emas</h3>
          <span className="text-xs font-semibold mono amt" style={{ color: 'var(--mu)' }}>
            Total: {totalGrams.toFixed(2)} gr
          </span>
        </div>

        <div>
          <label className="block text-xs mb-1" style={{ color: 'var(--mu)' }}>
            Harga jual/buyback Antam saat ini per gram (Rp)
          </label>
          <input
            type="number"
            inputMode="decimal"
            value={state.antam || ''}
            onChange={(e) => onSetAntam(Number(e.target.value) || 0)}
            placeholder="Contoh: 1520000"
            className="dm-input mono"
          />
        </div>

        {totalGrams > 0 && (
          <div className="grid grid-cols-2 gap-2.5">
            <div className="p-3 rounded-xl" style={{ background: 'var(--ip)' }}>
              <div className="text-[11px]" style={{ color: 'var(--mu)' }}>
                Modal Beli (rata-rata {rp(avgBuyPrice)}/gr)
              </div>
              <div className="text-sm font-bold mono amt mt-0.5">{rp(totalCost)}</div>
            </div>
            <div className="p-3 rounded-xl" style={{ background: 'var(--ip)' }}>
              <div className="text-[11px]" style={{ color: 'var(--mu)' }}>
                Nilai Sekarang
              </div>
              <div className="text-sm font-bold mono amt mt-0.5">
                {currentPrice > 0 ? rp(currentValue) : 'Isi harga Antam'}
              </div>
            </div>
            {currentPrice > 0 && (
              <div
                className="col-span-2 p-3 rounded-xl flex items-center justify-between"
                style={{ background: 'var(--ip)' }}
              >
                <div className="flex items-center gap-2 text-xs font-semibold">
                  {profit >= 0 ? (
                    <TrendingUp className="w-4 h-4" style={{ color: 'var(--in)' }} />
                  ) : (
                    <TrendingDown className="w-4 h-4" style={{ color: 'var(--out)' }} />
                  )}
                  <span>{profit >= 0 ? 'Untung' : 'Rugi'} Portofolio</span>
                </div>
                <div
                  className="text-sm font-extrabold mono amt"
                  style={{ color: profit >= 0 ? 'var(--in)' : 'var(--out)' }}
                >
                  {profit >= 0 ? '+' : ''}
                  {rp(profit)} ({profitPct >= 0 ? '+' : ''}
                  {profitPct.toFixed(1)}%)
                </div>
              </div>
            )}
          </div>
        )}

        <div className="text-xs" style={{ color: 'var(--mu)' }}>
          Nisab zakat emas 85 gram:{' '}
          <strong>
            {totalGrams >= 85
              ? 'Sudah tercapai'
              : `Belum tercapai (kurang ${(85 - totalGrams).toFixed(2)} gr)`}
          </strong>
        </div>

        {/* Daftar pembelian emas */}
        {state.goldLots.length > 0 && (
          <div className="divide-y pt-2 border-t" style={{ borderColor: 'var(--bd)' }}>
            {state.goldLots
              .slice()
              .sort((a, b) => b.date.localeCompare(a.date))
              .map((lot) => {
                const cost = lot.grams * lot.pricePerGram;
                const valNow = currentPrice > 0 ? lot.grams * currentPrice : 0;
                const diff = currentPrice > 0 ? valNow - cost : 0;
                const pct = cost > 0 && currentPrice > 0 ? (diff / cost) * 100 : 0;
                return (
                  <div
                    key={lot.id}
                    className="py-2.5 flex items-center gap-3"
                    style={{ borderColor: 'var(--bd)' }}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold">
                        {lot.grams} gr · {rp(lot.pricePerGram)}/gr
                      </div>
                      <div className="text-xs amt" style={{ color: 'var(--mu)' }}>
                        {lot.date}
                        {lot.note ? ` · ${lot.note}` : ''} · Modal {rp(cost)}
                      </div>
                    </div>
                    {currentPrice > 0 && (
                      <div
                        className="text-xs font-bold mono amt text-right shrink-0"
                        style={{ color: diff >= 0 ? 'var(--in)' : 'var(--out)' }}
                      >
                        <div>
                          {diff >= 0 ? '+' : ''}
                          {rp(diff)}
                        </div>
                        <div>
                          {pct >= 0 ? '+' : ''}
                          {pct.toFixed(1)}%
                        </div>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteGoldLot(lot.id)}
                      className="p-1.5"
                      style={{ color: 'var(--mu)' }}
                      aria-label="Hapus catatan emas"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
          </div>
        )}

        {/* Tambah pembelian emas */}
        <form
          onSubmit={submitLot}
          className="space-y-2 pt-3 border-t"
          style={{ borderColor: 'var(--bd)' }}
        >
          <div className="text-xs font-bold">Catat Pembelian Emas Baru</div>
          <div className="grid grid-cols-3 gap-2">
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="dm-input text-xs"
            />
            <input
              type="number"
              step="any"
              inputMode="decimal"
              value={grams}
              onChange={(e) => setGrams(e.target.value)}
              placeholder="Gram (cth: 1)"
              className="dm-input mono text-xs"
            />
            <input
              type="number"
              inputMode="decimal"
              value={pricePerGram}
              onChange={(e) => setPricePerGram(e.target.value)}
              placeholder="Harga/gr (Rp)"
              className="dm-input mono text-xs"
            />
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Catatan (Antam 1g, Pegadaian, dll)"
              className="dm-input flex-1 text-xs"
            />
            <button type="submit" className="dm-btn-primary text-xs px-4">
              <Plus className="w-3.5 h-3.5" /> Beli
            </button>
          </div>
          {err && (
            <div className="text-xs" style={{ color: 'var(--out)' }}>
              {err}
            </div>
          )}
        </form>
      </div>

      {/* Kurs ke Rupiah */}
      <div className="dm-card p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold m-0">💱 Kurs ke Rupiah</h3>
          <button
            type="button"
            onClick={onRefreshKurs}
            disabled={loadingKurs}
            className="dm-btn-ghost text-xs min-h-[36px]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingKurs ? 'animate-spin' : ''}`} />
            {loadingKurs ? 'Memuat...' : 'Perbarui'}
          </button>
        </div>

        {d && d.r && d.r.IDR ? (
          <div className="space-y-1.5">
            {foreignCurs.map((cur) =>
              d.r[cur] ? (
                <div key={cur} className="flex items-center justify-between text-sm py-0.5">
                  <span>1 {cur}</span>
                  <strong className="mono amt">{rp(d.r.IDR / d.r[cur])}</strong>
                </div>
              ) : null
            )}
            {d.r.XAU && (
              <div
                className="pt-2 mt-2 border-t flex items-center justify-between text-sm"
                style={{ borderColor: 'var(--bd)' }}
              >
                <span>Emas dunia / gram (spot)</span>
                <strong className="mono amt">{rp(d.r.IDR / d.r.XAU / 31.1035)}</strong>
              </div>
            )}
            <div className="text-xs pt-1" style={{ color: 'var(--mu)' }}>
              Diperbarui {new Date(d.at).toLocaleString('id-ID')}
            </div>
          </div>
        ) : (
          <div className="text-sm text-center py-4" style={{ color: 'var(--mu)' }}>
            Belum ada data kurs online. Tekan Perbarui saat terhubung ke internet.
          </div>
        )}
      </div>
    </div>
  );
};
