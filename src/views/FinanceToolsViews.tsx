import React, { useState } from 'react';
import { CheckCircle2, Plus, Trash2, Users } from 'lucide-react';
import type {
  Category,
  CurrencyCode,
  Debt,
  DompetkuState,
  Goal,
  QuickTemplate,
  Wallet,
} from '../types';
import { CUR_LIST, CUR_META, INC_CATS, fmtCur, rp, today, uid } from '../utils/format';
import { playSound } from '../utils/sound';

/* ============================================================
   UTANG, PIUTANG & PATUNGAN
   ============================================================ */
interface DebtViewProps {
  state: DompetkuState;
  onAddDebt: (d: Debt) => void;
  onPayDebt: (id: string, amount: number) => void;
  onDeleteDebt: (id: string) => void;
  onSplitBill: (
    total: number,
    friends: string[],
    note: string,
    cat: string,
    w: string
  ) => void;
}

export const DebtView: React.FC<DebtViewProps> = ({
  state,
  onAddDebt,
  onPayDebt,
  onDeleteDebt,
  onSplitBill,
}) => {
  const [mode, setMode] = useState<'none' | 'debt' | 'split' | 'cicil'>('none');
  const [cicilId, setCicilId] = useState('');
  const [cicilAmt, setCicilAmt] = useState('');

  // Add debt form
  const [dir, setDir] = useState<'in' | 'out'>('in');
  const [who, setWho] = useState('');
  const [amt, setAmt] = useState('');
  const [due, setDue] = useState('');
  const [note, setNote] = useState('');

  // Split bill form
  const [spTotal, setSpTotal] = useState('');
  const [spFriends, setSpFriends] = useState('');
  const [spNote, setSpNote] = useState('Makan bareng');
  const [spCat, setSpCat] = useState(state.cats[0]?.id || 'c1');
  const [spW, setSpW] = useState(state.wallets[0]?.id || 'w1');
  const [err, setErr] = useState('');

  const submitDebt = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmt = Number(amt);
    if (!who.trim() || !(numAmt > 0)) {
      playSound('error');
      setErr('Isi nama orang dan nominal');
      return;
    }
    onAddDebt({
      id: uid('d'),
      dir,
      who: who.trim(),
      amt: numAmt,
      paid: 0,
      due,
      note: note.trim(),
    });
    playSound('cash');
    setWho('');
    setAmt('');
    setDue('');
    setNote('');
    setErr('');
    setMode('none');
  };

  const submitSplit = (e: React.FormEvent) => {
    e.preventDefault();
    const total = Number(spTotal);
    const friends = spFriends
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!(total > 0) || friends.length === 0) {
      playSound('error');
      setErr('Isi total tagihan dan minimal satu nama teman');
      return;
    }
    onSplitBill(total, friends, spNote.trim() || 'Patungan', spCat, spW);
    playSound('cash');
    setSpTotal('');
    setSpFriends('');
    setErr('');
    setMode('none');
  };

  const submitCicil = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(cicilAmt);
    if (!(val > 0)) {
      playSound('error');
      setErr('Isi jumlah pembayaran');
      return;
    }
    onPayDebt(cicilId, val);
    playSound('cash');
    setMode('none');
    setErr('');
  };

  return (
    <div className="space-y-3">
      <div className="dm-card p-4">
        <h3 className="text-base font-bold m-0 mb-3">Utang &amp; Piutang</h3>
        {state.debts.length === 0 ? (
          <div className="text-sm text-center py-6" style={{ color: 'var(--mu)' }}>
            Belum ada catatan utang atau piutang
          </div>
        ) : (
          <div className="space-y-4">
            {state.debts.map((d) => {
              const pct = Math.min((d.paid / d.amt) * 100, 100);
              const lunas = d.paid >= d.amt;
              return (
                <div
                  key={d.id}
                  className="pb-3 border-b last:border-0 last:pb-0"
                  style={{ borderColor: 'var(--bd)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-sm">
                      {d.dir === 'in' ? `⬅️ ${d.who} berutang` : `➡️ Utang ke ${d.who}`}
                    </strong>
                    <button
                      type="button"
                      onClick={() => onDeleteDebt(d.id)}
                      className="p-1.5"
                      style={{ color: 'var(--mu)' }}
                      aria-label="Hapus catatan"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="text-xs amt mt-0.5" style={{ color: 'var(--mu)' }}>
                    {rp(d.paid)} dari {rp(d.amt)}
                    {d.due ? ` · tempo ${d.due}` : ''}
                    {d.note ? ` · ${d.note}` : ''}
                  </div>
                  <div className="h-2 rounded-full overflow-hidden my-2" style={{ background: 'var(--ip)' }}>
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${pct}%`, background: 'var(--in)' }}
                    />
                  </div>
                  {lunas ? (
                    <div className="text-xs font-bold inline-flex items-center gap-1" style={{ color: 'var(--in)' }}>
                      <CheckCircle2 className="w-4 h-4" /> Lunas
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setCicilId(d.id);
                        setCicilAmt(String(d.amt - d.paid));
                        setErr('');
                        setMode('cicil');
                      }}
                      className="dm-btn-ghost text-xs min-h-[36px]"
                    >
                      Catat Cicilan / Lunas
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => {
            setErr('');
            setMode('debt');
          }}
          className="dm-btn-primary"
        >
          <Plus className="w-4 h-4" /> Utang / Piutang
        </button>
        <button
          type="button"
          onClick={() => {
            setErr('');
            setMode('split');
          }}
          className="dm-btn-ghost"
        >
          <Users className="w-4 h-4" /> Patungan
        </button>
      </div>

      {mode === 'debt' && (
        <form onSubmit={submitDebt} className="dm-card p-4 space-y-3">
          <h3 className="text-base font-bold m-0">Tambah Utang / Piutang</h3>
          <select
            value={dir}
            onChange={(e) => setDir(e.target.value as 'in' | 'out')}
            className="dm-input"
          >
            <option value="in">Orang lain berutang ke saya (Piutang)</option>
            <option value="out">Saya berutang (Utang)</option>
          </select>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              value={who}
              onChange={(e) => setWho(e.target.value)}
              placeholder="Nama orang"
              className="dm-input"
            />
            <input
              type="number"
              inputMode="decimal"
              value={amt}
              onChange={(e) => setAmt(e.target.value)}
              placeholder="Nominal (Rp)"
              className="dm-input mono"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="date"
              value={due}
              onChange={(e) => setDue(e.target.value)}
              className="dm-input"
              title="Jatuh tempo"
            />
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Catatan"
              className="dm-input"
            />
          </div>
          {err && (
            <div className="text-xs" style={{ color: 'var(--out)' }}>
              {err}
            </div>
          )}
          <div className="flex gap-2">
            <button type="button" onClick={() => setMode('none')} className="dm-btn-ghost flex-1">
              Batal
            </button>
            <button type="submit" className="dm-btn-primary flex-1">
              Simpan
            </button>
          </div>
        </form>
      )}

      {mode === 'split' && (
        <form onSubmit={submitSplit} className="dm-card p-4 space-y-3">
          <h3 className="text-base font-bold m-0">Patungan / Split Bill</h3>
          <input
            type="number"
            inputMode="decimal"
            value={spTotal}
            onChange={(e) => setSpTotal(e.target.value)}
            placeholder="Total tagihan yang saya bayar (Rp)"
            className="dm-input mono"
          />
          <input
            type="text"
            value={spFriends}
            onChange={(e) => setSpFriends(e.target.value)}
            placeholder="Nama teman, pisah koma (Budi, Ani)"
            className="dm-input"
          />
          <input
            type="text"
            value={spNote}
            onChange={(e) => setSpNote(e.target.value)}
            placeholder="Catatan patungan"
            className="dm-input"
          />
          <div className="grid grid-cols-2 gap-3">
            <select value={spCat} onChange={(e) => setSpCat(e.target.value)} className="dm-input">
              {state.cats.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.icon} {c.name}
                </option>
              ))}
            </select>
            <select value={spW} onChange={(e) => setSpW(e.target.value)} className="dm-input">
              {state.wallets.map((wal) => (
                <option key={wal.id} value={wal.id}>
                  {wal.icon} {wal.name}
                </option>
              ))}
            </select>
          </div>
          {err && (
            <div className="text-xs" style={{ color: 'var(--out)' }}>
              {err}
            </div>
          )}
          <div className="flex gap-2">
            <button type="button" onClick={() => setMode('none')} className="dm-btn-ghost flex-1">
              Batal
            </button>
            <button type="submit" className="dm-btn-primary flex-1">
              Bagi Rata
            </button>
          </div>
        </form>
      )}

      {mode === 'cicil' && (
        <form onSubmit={submitCicil} className="dm-card p-4 space-y-3">
          <h3 className="text-base font-bold m-0">Catat Pembayaran Cicilan</h3>
          <input
            type="number"
            inputMode="decimal"
            value={cicilAmt}
            onChange={(e) => setCicilAmt(e.target.value)}
            className="dm-input mono"
          />
          {err && (
            <div className="text-xs" style={{ color: 'var(--out)' }}>
              {err}
            </div>
          )}
          <div className="flex gap-2">
            <button type="button" onClick={() => setMode('none')} className="dm-btn-ghost flex-1">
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

/* ============================================================
   TARGET TABUNGAN
   ============================================================ */
interface GoalViewProps {
  state: DompetkuState;
  onAddGoal: (g: Goal) => void;
  onDepositGoal: (id: string, amt: number) => void;
  onDeleteGoal: (id: string) => void;
}

export const GoalView: React.FC<GoalViewProps> = ({
  state,
  onAddGoal,
  onDepositGoal,
  onDeleteGoal,
}) => {
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [setorId, setSetorId] = useState('');
  const [setorAmt, setSetorAmt] = useState('');
  const [err, setErr] = useState('');

  const submitGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const t = Number(target);
    if (!name.trim() || !(t > 0)) {
      playSound('error');
      setErr('Isi nama target dan nominal');
      return;
    }
    onAddGoal({ id: uid('g'), name: name.trim(), target: t, saved: 0 });
    playSound('cash');
    setName('');
    setTarget('');
    setErr('');
    setShowAdd(false);
  };

  const submitSetor = (e: React.FormEvent) => {
    e.preventDefault();
    const a = Number(setorAmt);
    if (!(a > 0)) {
      playSound('error');
      setErr('Isi jumlah setoran');
      return;
    }
    onDepositGoal(setorId, a);
    playSound('cash');
    setSetorId('');
    setSetorAmt('');
    setErr('');
  };

  return (
    <div className="space-y-3">
      <div className="dm-card p-4">
        <h3 className="text-base font-bold m-0 mb-3">Target Tabungan</h3>
        {state.goals.length === 0 ? (
          <div className="text-sm text-center py-6" style={{ color: 'var(--mu)' }}>
            Belum ada target tabungan
          </div>
        ) : (
          <div className="space-y-4">
            {state.goals.map((g) => {
              const pct = Math.min((g.saved / g.target) * 100, 100);
              return (
                <div
                  key={g.id}
                  className="pb-3 border-b last:border-0 last:pb-0"
                  style={{ borderColor: 'var(--bd)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-sm">🎯 {g.name}</strong>
                    <button
                      type="button"
                      onClick={() => onDeleteGoal(g.id)}
                      className="p-1.5"
                      style={{ color: 'var(--mu)' }}
                      aria-label="Hapus target"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="text-xs amt mt-0.5" style={{ color: 'var(--mu)' }}>
                    {rp(g.saved)} dari {rp(g.target)} ({Math.round(pct)}%)
                  </div>
                  <div className="h-2 rounded-full overflow-hidden my-2" style={{ background: 'var(--ip)' }}>
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${pct}%`, background: 'var(--in)' }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSetorId(g.id);
                      setSetorAmt('');
                      setErr('');
                    }}
                    className="dm-btn-ghost text-xs min-h-[36px]"
                  >
                    Setor
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {!showAdd ? (
        <button type="button" onClick={() => setShowAdd(true)} className="dm-btn-primary w-full">
          <Plus className="w-4 h-4" /> Target Baru
        </button>
      ) : (
        <form onSubmit={submitGoal} className="dm-card p-4 space-y-3">
          <h3 className="text-base font-bold m-0">Target Tabungan Baru</h3>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nama target (Laptop, Liburan, Haji)"
            className="dm-input"
          />
          <input
            type="number"
            inputMode="decimal"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            placeholder="Nominal target (Rp)"
            className="dm-input mono"
          />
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
              Simpan
            </button>
          </div>
        </form>
      )}

      {setorId && (
        <form onSubmit={submitSetor} className="dm-card p-4 space-y-3">
          <h3 className="text-base font-bold m-0">
            Setor ke {state.goals.find((g) => g.id === setorId)?.name}
          </h3>
          <input
            type="number"
            inputMode="decimal"
            value={setorAmt}
            onChange={(e) => setSetorAmt(e.target.value)}
            placeholder="Jumlah setoran (Rp)"
            className="dm-input mono"
            autoFocus
          />
          {err && (
            <div className="text-xs" style={{ color: 'var(--out)' }}>
              {err}
            </div>
          )}
          <div className="flex gap-2">
            <button type="button" onClick={() => setSetorId('')} className="dm-btn-ghost flex-1">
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

/* ============================================================
   KATEGORI, DOMPET MULTI-MATA UANG & TEMPLATE CATAT CEPAT
   ============================================================ */
interface CatWalletViewProps {
  state: DompetkuState;
  onUpdateBudget: (catId: string, val: number) => void;
  onAddCat: (c: Category) => void;
  onDeleteCat: (id: string) => void;
  onAddWallet: (w: Wallet) => void;
  onUpdateWalletCur: (id: string, cur: CurrencyCode) => void;
  onDeleteWallet: (id: string) => void;
  onAddTemplate: (t: QuickTemplate) => void;
  onDeleteTemplate: (id: string) => void;
}

export const CatWalletView: React.FC<CatWalletViewProps> = ({
  state,
  onUpdateBudget,
  onAddCat,
  onDeleteCat,
  onAddWallet,
  onUpdateWalletCur,
  onDeleteWallet,
  onAddTemplate,
  onDeleteTemplate,
}) => {
  const [catIcon, setCatIcon] = useState('📦');
  const [catName, setCatName] = useState('');
  const [walIcon, setWalIcon] = useState('💳');
  const [walName, setWalName] = useState('');
  const [walCur, setWalCur] = useState<CurrencyCode>('IDR');

  // Template form
  const [tplName, setTplName] = useState('');
  const [tplIcon, setTplIcon] = useState('⚡');
  const [tplAmt, setTplAmt] = useState('');
  const [tplType, setTplType] = useState<'out' | 'in'>('out');
  const [tplCat, setTplCat] = useState(state.cats[0]?.id || 'c1');
  const [tplW, setTplW] = useState(state.wallets[0]?.id || 'w1');

  return (
    <div className="space-y-3">
      {/* Kategori & Anggaran */}
      <div className="dm-card p-4 space-y-3">
        <h3 className="text-base font-bold m-0">Kategori Pengeluaran &amp; Anggaran</h3>
        <div className="space-y-2">
          {state.cats.map((c) => (
            <div key={c.id} className="flex items-center gap-2">
              <span className="w-28 truncate text-sm">
                {c.icon} {c.name}
              </span>
              <input
                type="number"
                inputMode="decimal"
                placeholder="Anggaran (Rp)"
                value={state.bud[c.id] || ''}
                onChange={(e) => onUpdateBudget(c.id, Number(e.target.value) || 0)}
                className="dm-input flex-1 mono text-sm"
              />
              <button
                type="button"
                onClick={() => onDeleteCat(c.id)}
                className="p-2"
                style={{ color: 'var(--mu)' }}
                aria-label="Hapus kategori"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!catName.trim()) return;
            onAddCat({ id: uid('c'), name: catName.trim(), icon: catIcon.trim() || '📦' });
            playSound('cash');
            setCatName('');
          }}
          className="flex gap-2 pt-2 border-t"
          style={{ borderColor: 'var(--bd)' }}
        >
          <input
            type="text"
            value={catIcon}
            onChange={(e) => setCatIcon(e.target.value)}
            className="dm-input w-14 text-center"
            maxLength={4}
            aria-label="Ikon kategori"
          />
          <input
            type="text"
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            placeholder="Kategori baru..."
            className="dm-input flex-1"
          />
          <button type="submit" className="dm-btn-ghost shrink-0">
            + Tambah
          </button>
        </form>
      </div>

      {/* Dompet Multi-Mata Uang */}
      <div className="dm-card p-4 space-y-3">
        <div>
          <h3 className="text-base font-bold m-0">Dompet Multi-Mata Uang</h3>
          <p className="text-xs m-0 mt-0.5" style={{ color: 'var(--mu)' }}>
            Setiap dompet mendukung mata uang berbeda (IDR, USD, SGD, EUR, JPY, dll)
          </p>
        </div>

        <div className="space-y-2">
          {state.wallets.map((w) => (
            <div key={w.id} className="flex items-center gap-2">
              <span className="flex-1 truncate text-sm font-medium">
                {w.icon} {w.name}
              </span>
              <select
                value={w.cur || 'IDR'}
                onChange={(e) => onUpdateWalletCur(w.id, e.target.value as CurrencyCode)}
                className="dm-input w-28 text-xs font-semibold"
              >
                {CUR_LIST.map((cur) => (
                  <option key={cur} value={cur}>
                    {cur} ({CUR_META[cur].symbol.trim()})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => onDeleteWallet(w.id)}
                className="p-2"
                style={{ color: 'var(--mu)' }}
                aria-label="Hapus dompet"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!walName.trim()) return;
            onAddWallet({
              id: uid('w'),
              name: walName.trim(),
              icon: walIcon.trim() || '👛',
              cur: walCur,
            });
            playSound('cash');
            setWalName('');
          }}
          className="grid grid-cols-12 gap-2 pt-2 border-t"
          style={{ borderColor: 'var(--bd)' }}
        >
          <input
            type="text"
            value={walIcon}
            onChange={(e) => setWalIcon(e.target.value)}
            className="dm-input col-span-2 text-center"
            maxLength={4}
            aria-label="Ikon dompet"
          />
          <input
            type="text"
            value={walName}
            onChange={(e) => setWalName(e.target.value)}
            placeholder="Tunai, BCA, GoPay, Wise USD..."
            className="dm-input col-span-6"
          />
          <select
            value={walCur}
            onChange={(e) => setWalCur(e.target.value as CurrencyCode)}
            className="dm-input col-span-4 text-xs"
          >
            {CUR_LIST.map((cur) => (
              <option key={cur} value={cur}>
                {cur}
              </option>
            ))}
          </select>
          <button type="submit" className="dm-btn-ghost col-span-12">
            + Tambah Dompet
          </button>
        </form>
      </div>

      {/* Template Catat Cepat */}
      <div className="dm-card p-4 space-y-3">
        <h3 className="text-base font-bold m-0">Template Catat Cepat</h3>
        {state.templates.length === 0 ? (
          <div className="text-xs" style={{ color: 'var(--mu)' }}>
            Belum ada template
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--bd)' }}>
            {state.templates.map((t) => {
              const wObj = state.wallets.find((x) => x.id === t.w);
              return (
                <div
                  key={t.id}
                  className="py-2.5 flex items-center gap-2.5"
                  style={{ borderColor: 'var(--bd)' }}
                >
                  <span className="text-lg">{t.icon}</span>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold truncate">{t.name}</div>
                    <div className="text-xs amt" style={{ color: 'var(--mu)' }}>
                      {fmtCur(t.amt, wObj?.cur || 'IDR')} · {wObj?.name || 'Dompet'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteTemplate(t.id)}
                    className="p-2"
                    style={{ color: 'var(--mu)' }}
                    aria-label="Hapus template"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const num = Number(tplAmt);
            if (!tplName.trim() || !(num > 0)) return;
            onAddTemplate({
              id: uid('tpl'),
              name: tplName.trim(),
              icon: tplIcon.trim() || '⚡',
              type: tplType,
              cat: tplCat,
              amt: num,
              note: tplName.trim(),
              w: tplW,
            });
            playSound('cash');
            setTplName('');
            setTplAmt('');
          }}
          className="space-y-2 pt-2 border-t"
          style={{ borderColor: 'var(--bd)' }}
        >
          <div className="grid grid-cols-12 gap-2">
            <input
              type="text"
              value={tplIcon}
              onChange={(e) => setTplIcon(e.target.value)}
              className="dm-input col-span-2 text-center"
              maxLength={4}
            />
            <input
              type="text"
              value={tplName}
              onChange={(e) => setTplName(e.target.value)}
              placeholder="Nama tombol (cth: Parkir)"
              className="dm-input col-span-6"
            />
            <input
              type="number"
              inputMode="decimal"
              value={tplAmt}
              onChange={(e) => setTplAmt(e.target.value)}
              placeholder="Nominal"
              className="dm-input col-span-4 mono"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <select
              value={tplType}
              onChange={(e) => {
                const nt = e.target.value as 'out' | 'in';
                setTplType(nt);
                setTplCat(nt === 'in' ? INC_CATS[0].id : state.cats[0]?.id || 'c1');
              }}
              className="dm-input text-xs"
            >
              <option value="out">Pengeluaran</option>
              <option value="in">Pemasukan</option>
            </select>
            <select
              value={tplCat}
              onChange={(e) => setTplCat(e.target.value)}
              className="dm-input text-xs"
            >
              {(tplType === 'in' ? INC_CATS : state.cats).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.icon} {c.name}
                </option>
              ))}
            </select>
            <select
              value={tplW}
              onChange={(e) => setTplW(e.target.value)}
              className="dm-input text-xs"
            >
              {state.wallets.map((wal) => (
                <option key={wal.id} value={wal.id}>
                  {wal.icon} {wal.name}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className="dm-btn-ghost w-full">
            + Tambah Template Catat Cepat
          </button>
        </form>
      </div>
    </div>
  );
};
