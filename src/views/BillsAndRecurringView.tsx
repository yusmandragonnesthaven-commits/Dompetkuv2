import React, { useState } from 'react';
import { Bell, CheckCircle2, Pause, Play, Plus, RefreshCw, Repeat, Trash2 } from 'lucide-react';
import type { Bill, DompetkuState, RecFreq, RecurringTx, TxType, ViewId } from '../types';
import { INC_CATS, catOf, fmtCur, mk, rp, today, uid, walletCurrency } from '../utils/format';
import { playSound } from '../utils/sound';

interface BillsViewProps {
  state: DompetkuState;
  onPayBill: (id: string) => void;
  onAddBill: (bill: Bill) => void;
  onDeleteBill: (id: string) => void;
  onNavigate: (view: ViewId) => void;
}

export const BillsView: React.FC<BillsViewProps> = ({
  state,
  onPayBill,
  onAddBill,
  onDeleteBill,
  onNavigate,
}) => {
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [amt, setAmt] = useState('');
  const [day, setDay] = useState('1');
  const [cat, setCat] = useState(state.cats[0]?.id || 'c4');
  const [w, setW] = useState(state.wallets[0]?.id || 'w1');
  const [err, setErr] = useState('');

  const curMonth = mk(today());

  const submitBill = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmt = Number(amt);
    if (!name.trim() || !(numAmt > 0)) {
      playSound('error');
      setErr('Isi nama dan nominal tagihan');
      return;
    }
    const clampedDay = Math.min(Math.max(Number(day) || 1, 1), 28);
    onAddBill({
      id: uid('b'),
      name: name.trim(),
      amt: numAmt,
      day: clampedDay,
      cat,
      w,
      last: '',
    });
    playSound('cash');
    setName('');
    setAmt('');
    setDay('1');
    setErr('');
    setShowAdd(false);
  };

  return (
    <div className="space-y-3">
      <div className="dm-card p-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--mu)' }}>
          <Bell className="w-4 h-4 shrink-0" style={{ color: 'var(--ac)' }} />
          <span>
            Notifikasi H-3 &amp; H-1 tagihan:{' '}
            <strong>{state.notif.enabled ? 'Aktif' : 'Nonaktif'}</strong>
          </span>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('set')}
          className="text-xs font-semibold shrink-0"
          style={{ color: 'var(--ac)' }}
        >
          Atur
        </button>
      </div>

      <div id="bill-list" className="dm-card p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base font-bold m-0">Tagihan Rutin</h3>
          <button
            type="button"
            onClick={() => onNavigate('rec')}
            className="text-xs font-semibold flex items-center gap-1"
            style={{ color: 'var(--ac)' }}
          >
            <Repeat className="w-3.5 h-3.5" /> Transaksi Berulang
          </button>
        </div>

        {state.bills.length === 0 ? (
          <div className="text-sm text-center py-6" style={{ color: 'var(--mu)' }}>
            Belum ada tagihan rutin
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--bd)' }}>
            {state.bills.map((b) => {
              const paid = b.last === curMonth;
              const cur = walletCurrency(b.w, state.wallets);
              return (
                <div
                  key={b.id}
                  className="py-3 flex items-center gap-3"
                  style={{ borderColor: 'var(--bd)' }}
                >
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold truncate">{b.name}</div>
                    <div className="text-xs amt" style={{ color: 'var(--mu)' }}>
                      {fmtCur(b.amt, cur)} · tiap tgl {b.day}
                    </div>
                  </div>
                  {paid ? (
                    <span
                      className="text-xs font-bold inline-flex items-center gap-1 shrink-0"
                      style={{ color: 'var(--in)' }}
                    >
                      <CheckCircle2 className="w-4 h-4" /> Lunas
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onPayBill(b.id)}
                      className="dm-btn-primary text-xs px-3.5 min-h-[38px]"
                    >
                      Bayar
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteBill(b.id)}
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center"
                    style={{ color: 'var(--mu)' }}
                    aria-label="Hapus tagihan"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {!showAdd ? (
        <button type="button" onClick={() => setShowAdd(true)} className="dm-btn-primary w-full">
          <Plus className="w-4 h-4" /> Tambah Tagihan Rutin
        </button>
      ) : (
        <form onSubmit={submitBill} className="dm-card p-4 space-y-3">
          <h3 className="text-base font-bold m-0">Tambah Tagihan Rutin</h3>
          <div>
            <label className="block text-xs mb-1" style={{ color: 'var(--mu)' }}>
              Nama (listrik, internet, cicilan)
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="dm-input"
              placeholder="Listrik PLN"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs mb-1" style={{ color: 'var(--mu)' }}>
                Nominal
              </label>
              <input
                type="number"
                inputMode="decimal"
                value={amt}
                onChange={(e) => setAmt(e.target.value)}
                className="dm-input mono"
                placeholder="350000"
              />
            </div>
            <div>
              <label className="block text-xs mb-1" style={{ color: 'var(--mu)' }}>
                Tanggal tiap bulan (1-28)
              </label>
              <input
                type="number"
                min={1}
                max={28}
                value={day}
                onChange={(e) => setDay(e.target.value)}
                className="dm-input mono"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs mb-1" style={{ color: 'var(--mu)' }}>
                Kategori
              </label>
              <select value={cat} onChange={(e) => setCat(e.target.value)} className="dm-input">
                {state.cats.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.icon} {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs mb-1" style={{ color: 'var(--mu)' }}>
                Dompet
              </label>
              <select value={w} onChange={(e) => setW(e.target.value)} className="dm-input">
                {state.wallets.map((wal) => (
                  <option key={wal.id} value={wal.id}>
                    {wal.icon} {wal.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {err && (
            <div className="text-xs" style={{ color: 'var(--out)' }}>
              {err}
            </div>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="dm-btn-ghost flex-1"
            >
              Batal
            </button>
            <button type="submit" className="dm-btn-primary flex-1">
              Simpan
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

interface RecurringViewProps {
  state: DompetkuState;
  onAddRecurring: (rule: RecurringTx) => void;
  onToggleRecurring: (id: string) => void;
  onDeleteRecurring: (id: string) => void;
  onProcessNow: () => void;
}

const FREQ_LABEL: Record<RecFreq, string> = {
  daily: 'Harian',
  weekly: 'Mingguan',
  monthly: 'Bulanan',
  yearly: 'Tahunan',
};

export const RecurringView: React.FC<RecurringViewProps> = ({
  state,
  onAddRecurring,
  onToggleRecurring,
  onDeleteRecurring,
  onProcessNow,
}) => {
  const [showAdd, setShowAdd] = useState(false);
  const [type, setType] = useState<TxType>('out');
  const [amt, setAmt] = useState('');
  const [cat, setCat] = useState(state.cats[0]?.id || 'c1');
  const [w, setW] = useState(state.wallets[0]?.id || 'w1');
  const [w2, setW2] = useState(state.wallets[1]?.id || state.wallets[0]?.id || 'w1');
  const [freq, setFreq] = useState<RecFreq>('monthly');
  const [nextDate, setNextDate] = useState(today());
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');

  const submitRule = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmt = Number(amt);
    if (!(numAmt > 0)) {
      playSound('error');
      setErr('Isi nominal lebih dari 0');
      return;
    }
    if (type === 'tf' && w === w2) {
      playSound('error');
      setErr('Pilih dua dompet berbeda');
      return;
    }
    onAddRecurring({
      id: uid('rec'),
      type,
      cat: type === 'tf' ? '' : cat,
      amt: numAmt,
      note: note.trim() || 'Transaksi berulang',
      w,
      ...(type === 'tf' ? { w2 } : {}),
      freq,
      nextDate: nextDate || today(),
      active: true,
    });
    playSound('cash');
    setAmt('');
    setNote('');
    setErr('');
    setShowAdd(false);
  };

  const catList = type === 'in' ? INC_CATS : state.cats;

  return (
    <div className="space-y-3">
      <div className="dm-card p-4">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="text-base font-bold m-0">Transaksi Berulang</h3>
            <p className="text-xs m-0 mt-0.5" style={{ color: 'var(--mu)' }}>
              Otomatis mencatat gaji, kos, cicilan, atau tabungan rutin
            </p>
          </div>
          <button type="button" onClick={onProcessNow} className="dm-btn-ghost text-xs">
            <RefreshCw className="w-3.5 h-3.5" /> Proses
          </button>
        </div>

        {state.recurring.length === 0 ? (
          <div className="text-sm text-center py-6" style={{ color: 'var(--mu)' }}>
            Belum ada jadwal transaksi berulang
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--bd)' }}>
            {state.recurring.map((r) => {
              const c = catOf({ type: r.type, cat: r.cat }, state.cats);
              const cur = walletCurrency(r.w, state.wallets);
              return (
                <div
                  key={r.id}
                  className="py-3 flex items-center gap-3"
                  style={{ borderColor: 'var(--bd)', opacity: r.active ? 1 : 0.6 }}
                >
                  <span className="text-xl">{c.icon}</span>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-sm truncate">{r.note || c.name}</div>
                    <div className="text-xs amt" style={{ color: 'var(--mu)' }}>
                      {FREQ_LABEL[r.freq]} · Berikutnya {r.nextDate} ·{' '}
                      <strong style={{ color: r.type === 'in' ? 'var(--in)' : 'var(--out)' }}>
                        {fmtCur(r.amt, cur)}
                      </strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleRecurring(r.id)}
                    className="dm-btn-ghost px-2.5 min-h-[36px] text-xs"
                    title={r.active ? 'Jeda' : 'Aktifkan'}
                  >
                    {r.active ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteRecurring(r.id)}
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center"
                    style={{ color: 'var(--mu)' }}
                    aria-label="Hapus jadwal"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {!showAdd ? (
        <button type="button" onClick={() => setShowAdd(true)} className="dm-btn-primary w-full">
          <Plus className="w-4 h-4" /> Tambah Jadwal Berulang
        </button>
      ) : (
        <form onSubmit={submitRule} className="dm-card p-4 space-y-3">
          <h3 className="text-base font-bold m-0">Jadwal Berulang Baru</h3>
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl" style={{ background: 'var(--ip)' }}>
            {(
              [
                ['out', 'Keluar'],
                ['in', 'Masuk'],
                ['tf', 'Transfer'],
              ] as const
            ).map(([id, lbl]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setType(id);
                  setCat(id === 'in' ? INC_CATS[0].id : state.cats[0]?.id || 'c1');
                }}
                className="min-h-[38px] rounded-lg text-xs font-semibold"
                style={
                  type === id
                    ? { background: 'var(--cd)', color: 'var(--ac)' }
                    : { color: 'var(--mu)' }
                }
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs mb-1" style={{ color: 'var(--mu)' }}>
                Nominal
              </label>
              <input
                type="number"
                inputMode="decimal"
                value={amt}
                onChange={(e) => setAmt(e.target.value)}
                className="dm-input mono"
              />
            </div>
            <div>
              <label className="block text-xs mb-1" style={{ color: 'var(--mu)' }}>
                Frekuensi
              </label>
              <select
                value={freq}
                onChange={(e) => setFreq(e.target.value as RecFreq)}
                className="dm-input"
              >
                <option value="daily">Harian</option>
                <option value="weekly">Mingguan</option>
                <option value="monthly">Bulanan</option>
                <option value="yearly">Tahunan</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {type !== 'tf' && (
              <div>
                <label className="block text-xs mb-1" style={{ color: 'var(--mu)' }}>
                  Kategori
                </label>
                <select value={cat} onChange={(e) => setCat(e.target.value)} className="dm-input">
                  {catList.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.icon} {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="block text-xs mb-1" style={{ color: 'var(--mu)' }}>
                Dompet
              </label>
              <select value={w} onChange={(e) => setW(e.target.value)} className="dm-input">
                {state.wallets.map((wal) => (
                  <option key={wal.id} value={wal.id}>
                    {wal.icon} {wal.name}
                  </option>
                ))}
              </select>
            </div>
            {type === 'tf' && (
              <div>
                <label className="block text-xs mb-1" style={{ color: 'var(--mu)' }}>
                  Ke Dompet
                </label>
                <select value={w2} onChange={(e) => setW2(e.target.value)} className="dm-input">
                  {state.wallets.map((wal) => (
                    <option key={wal.id} value={wal.id}>
                      {wal.icon} {wal.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs mb-1" style={{ color: 'var(--mu)' }}>
                Tanggal Mulai / Berikutnya
              </label>
              <input
                type="date"
                value={nextDate}
                onChange={(e) => setNextDate(e.target.value)}
                className="dm-input"
              />
            </div>
            <div>
              <label className="block text-xs mb-1" style={{ color: 'var(--mu)' }}>
                Catatan
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Gaji, Kos, Langganan..."
                className="dm-input"
              />
            </div>
          </div>

          {err && (
            <div className="text-xs" style={{ color: 'var(--out)' }}>
              {err}
            </div>
          )}

          <div className="flex gap-2">
            <button type="button" onClick={() => setShowAdd(false)} className="dm-btn-ghost flex-1">
              Batal
            </button>
            <button type="submit" className="dm-btn-primary flex-1">
              Simpan Jadwal
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
