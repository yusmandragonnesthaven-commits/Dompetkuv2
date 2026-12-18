import React, { useMemo, useState } from 'react';
import { HeartHandshake, ShieldCheck, Trash2 } from 'lucide-react';
import type { DompetkuState, EmergencyFundConfig, ZakatEntry, ZakatKind } from '../types';
import { mk, rp, toIdr, today, uid, walletBalance, walletCurrency } from '../utils/format';
import { playSound } from '../utils/sound';

/* ============================================================
   DANA DARURAT (EMERGENCY FUND)
   ============================================================ */
interface EmergencyFundViewProps {
  state: DompetkuState;
  onUpdateEf: (ef: EmergencyFundConfig) => void;
}

export const EmergencyFundView: React.FC<EmergencyFundViewProps> = ({ state, onUpdateEf }) => {
  const ef = state.ef;

  const avgMonthlyOut = useMemo(() => {
    const monthlyTotals: Record<string, number> = {};
    state.tx
      .filter((t) => t.type === 'out')
      .forEach((t) => {
        const m = mk(t.date);
        const val = toIdr(t.amt, walletCurrency(t.w || 'w1', state.wallets), state.kurs);
        monthlyTotals[m] = (monthlyTotals[m] || 0) + val;
      });
    const keys = Object.keys(monthlyTotals).sort().slice(-6);
    if (keys.length === 0) return 0;
    return keys.reduce((a, k) => a + monthlyTotals[k], 0) / keys.length;
  }, [state.tx, state.wallets, state.kurs]);

  const baseMonthly = ef.manualMonthlyExpense > 0 ? ef.manualMonthlyExpense : avgMonthlyOut;
  const targetAmount = baseMonthly * ef.targetMonths;

  const currentFund = state.wallets
    .filter((w) => ef.walletIds.includes(w.id))
    .reduce((a, w) => a + toIdr(walletBalance(w.id, state.tx), w.cur || 'IDR', state.kurs), 0);

  const pct = targetAmount > 0 ? Math.min((currentFund / targetAmount) * 100, 100) : 0;
  const shortfall = Math.max(0, targetAmount - currentFund);

  const toggleWallet = (id: string) => {
    const exists = ef.walletIds.includes(id);
    const nextIds = exists ? ef.walletIds.filter((x) => x !== id) : [...ef.walletIds, id];
    onUpdateEf({ ...ef, walletIds: nextIds });
  };

  return (
    <div className="space-y-3">
      <div className="dm-card dm-hero p-5">
        <div className="flex items-center gap-2 text-xs opacity-90">
          <ShieldCheck className="w-4 h-4" />
          <span>Kesiapan Dana Darurat ({ef.targetMonths} Bulan Pengeluaran)</span>
        </div>
        <div className="text-3xl font-extrabold mono amt mt-1">{Math.round(pct)}%</div>
        <div className="h-2.5 rounded-full overflow-hidden mt-3 bg-white/25">
          <div className="h-full rounded-full bg-white transition-all" style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-2.5 flex flex-wrap justify-between gap-2 text-xs opacity-90 amt">
          <span>Terkumpul: {rp(currentFund)}</span>
          <span>Target: {rp(targetAmount)}</span>
        </div>
      </div>

      <div className="dm-card p-4 space-y-3">
        <h3 className="text-base font-bold m-0">Pengaturan Target Dana Darurat</h3>

        <div>
          <label className="block text-xs mb-1" style={{ color: 'var(--mu)' }}>
            Lama Ketahanan Target
          </label>
          <div className="grid grid-cols-4 gap-2">
            {[3, 6, 9, 12].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onUpdateEf({ ...ef, targetMonths: m })}
                className="min-h-[40px] rounded-xl text-xs font-bold"
                style={
                  ef.targetMonths === m
                    ? { background: 'var(--ac)', color: 'var(--ac-tx)' }
                    : { background: 'var(--ip)', color: 'var(--tx)' }
                }
              >
                {m} Bulan
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs mb-1" style={{ color: 'var(--mu)' }}>
            Pengeluaran Bulanan Acuan (kosongkan = otomatis rata-rata {rp(avgMonthlyOut)})
          </label>
          <input
            type="number"
            inputMode="decimal"
            value={ef.manualMonthlyExpense || ''}
            onChange={(e) =>
              onUpdateEf({ ...ef, manualMonthlyExpense: Number(e.target.value) || 0 })
            }
            placeholder={avgMonthlyOut > 0 ? String(Math.round(avgMonthlyOut)) : 'Contoh: 4000000'}
            className="dm-input mono"
          />
        </div>

        <div>
          <label className="block text-xs mb-1.5" style={{ color: 'var(--mu)' }}>
            Dompet yang Dihitung sebagai Dana Darurat
          </label>
          <div className="space-y-1.5">
            {state.wallets.map((w) => {
              const checked = ef.walletIds.includes(w.id);
              const bal = toIdr(walletBalance(w.id, state.tx), w.cur || 'IDR', state.kurs);
              return (
                <label
                  key={w.id}
                  className="flex items-center justify-between p-2.5 rounded-xl cursor-pointer"
                  style={{ background: 'var(--ip)' }}
                >
                  <span className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleWallet(w.id)}
                      className="w-4 h-4 accent-[var(--ac)]"
                    />
                    {w.icon} {w.name}
                  </span>
                  <span className="text-xs font-bold mono amt">{rp(bal)}</span>
                </label>
              );
            })}
          </div>
        </div>

        <div className="text-xs pt-1" style={{ color: 'var(--mu)' }}>
          {targetAmount === 0
            ? 'Isi pengeluaran acuan atau catat transaksi pengeluaran terlebih dahulu.'
            : shortfall === 0
              ? 'Selamat! Dana darurat Anda sudah mencapai target penuh.'
              : `Kekurangan menuju target: ${rp(shortfall)}.`}
        </div>
      </div>
    </div>
  );
};

/* ============================================================
   ZAKAT & SEDEKAH
   ============================================================ */
interface ZakatViewProps {
  state: DompetkuState;
  onAddZakat: (entry: ZakatEntry, recordAsTx: boolean) => void;
  onDeleteZakat: (id: string) => void;
}

const KIND_LABELS: Record<ZakatKind, string> = {
  mal: 'Zakat Mal',
  penghasilan: 'Zakat Penghasilan',
  fitrah: 'Zakat Fitrah',
  sedekah: 'Sedekah',
  infak: 'Infak',
};

export const ZakatView: React.FC<ZakatViewProps> = ({
  state,
  onAddZakat,
  onDeleteZakat,
}) => {
  const goldPrice = state.antam > 0 ? state.antam : 1500000;
  const nisabMal = 85 * goldPrice;
  const nisabMonthly = nisabMal / 12;

  const totalWalletIdr = state.wallets.reduce(
    (a, w) => a + toIdr(walletBalance(w.id, state.tx), w.cur || 'IDR', state.kurs),
    0
  );
  const goldVal =
    state.goldLots.reduce((a, g) => a + g.grams, 0) * (state.antam > 0 ? state.antam : goldPrice);
  const debtOut = state.debts
    .filter((d) => d.dir === 'out')
    .reduce((a, d) => a + Math.max(0, d.amt - d.paid), 0);

  const [calcTab, setCalcTab] = useState<'mal' | 'profesi' | 'fitrah'>('mal');
  const [extraAsset, setExtraAsset] = useState('0');
  const [monthlyIncome, setMonthlyIncome] = useState('');
  const [fitrahPeople, setFitrahPeople] = useState('1');
  const [fitrahPrice, setFitrahPrice] = useState('45000');

  // Record form
  const [kind, setKind] = useState<ZakatKind>('sedekah');
  const [amt, setAmt] = useState('');
  const [date, setDate] = useState(today());
  const [note, setNote] = useState('');
  const [walletId, setWalletId] = useState(state.wallets[0]?.id || 'w1');
  const [recordAsTx, setRecordAsTx] = useState(true);

  const netMalWealth = Math.max(0, totalWalletIdr + goldVal + (Number(extraAsset) || 0) - debtOut);
  const wajibMal = netMalWealth >= nisabMal;
  const zakatMalDue = wajibMal ? Math.round(netMalWealth * 0.025) : 0;

  const profesiVal = Number(monthlyIncome) || 0;
  const wajibProfesi = profesiVal >= nisabMonthly;
  const zakatProfesiDue = wajibProfesi ? Math.round(profesiVal * 0.025) : 0;

  const zakatFitrahDue = (Number(fitrahPeople) || 0) * (Number(fitrahPrice) || 0);

  const yearNow = today().slice(0, 4);
  const totalYearPaid = state.zakat
    .filter((z) => z.date.startsWith(yearNow))
    .reduce((a, z) => a + z.amt, 0);

  const applyCalcToForm = (k: ZakatKind, val: number) => {
    setKind(k);
    setAmt(String(Math.round(val)));
    setNote(KIND_LABELS[k]);
    playSound('tap');
  };

  const submitEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amt);
    if (!(num > 0)) {
      playSound('error');
      return;
    }
    onAddZakat(
      {
        id: uid('z'),
        date: date || today(),
        kind,
        amt: num,
        note: note.trim() || KIND_LABELS[kind],
        w: walletId,
      },
      recordAsTx
    );
    playSound('cash');
    setAmt('');
    setNote('');
  };

  return (
    <div className="space-y-3">
      <div className="dm-card dm-hero p-5">
        <div className="flex items-center gap-2 text-xs opacity-90">
          <HeartHandshake className="w-4 h-4" />
          <span>Total Zakat &amp; Sedekah Tahun {yearNow}</span>
        </div>
        <div className="text-3xl font-extrabold mono amt mt-1">{rp(totalYearPaid)}</div>
        <div className="text-xs opacity-85 mt-1">
          Acuan nisab 85g emas: {rp(nisabMal)} ({state.antam > 0 ? 'sesuai harga Antam Anda' : 'estimasi Rp1,5jt/gr'})
        </div>
      </div>

      {/* Kalkulator Zakat */}
      <div className="dm-card p-4 space-y-3">
        <h3 className="text-base font-bold m-0">Kalkulator Zakat</h3>
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl" style={{ background: 'var(--ip)' }}>
          {(
            [
              ['mal', 'Zakat Mal'],
              ['profesi', 'Penghasilan'],
              ['fitrah', 'Fitrah'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setCalcTab(id)}
              className="min-h-[38px] rounded-lg text-xs font-semibold"
              style={
                calcTab === id
                  ? { background: 'var(--cd)', color: 'var(--ac)' }
                  : { color: 'var(--mu)' }
              }
            >
              {label}
            </button>
          ))}
        </div>

        {calcTab === 'mal' && (
          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span style={{ color: 'var(--mu)' }}>Saldo seluruh dompet</span>
              <strong className="mono amt">{rp(totalWalletIdr)}</strong>
            </div>
            <div className="flex justify-between">
              <span style={{ color: 'var(--mu)' }}>Nilai portofolio emas</span>
              <strong className="mono amt">{rp(goldVal)}</strong>
            </div>
            <div className="flex justify-between">
              <span style={{ color: 'var(--mu)' }}>Dikurangi utang jatuh tempo</span>
              <strong className="mono amt" style={{ color: 'var(--out)' }}>
                -{rp(debtOut)}
              </strong>
            </div>
            <div>
              <label className="block mb-1" style={{ color: 'var(--mu)' }}>
                Aset simpanan lain (deposito/saham/tabungan lain)
              </label>
              <input
                type="number"
                inputMode="decimal"
                value={extraAsset}
                onChange={(e) => setExtraAsset(e.target.value)}
                className="dm-input mono text-xs"
              />
            </div>
            <div className="p-3 rounded-xl flex items-center justify-between" style={{ background: 'var(--ip)' }}>
              <div>
                <div className="font-bold">Harta Bersih: {rp(netMalWealth)}</div>
                <div style={{ color: wajibMal ? 'var(--in)' : 'var(--mu)' }}>
                  {wajibMal ? 'Wajib zakat (2,5%)' : 'Belum mencapai nisab 85g emas'}
                </div>
              </div>
              {wajibMal && (
                <button
                  type="button"
                  onClick={() => applyCalcToForm('mal', zakatMalDue)}
                  className="dm-btn-primary text-xs min-h-[36px] px-3"
                >
                  Catat {rp(zakatMalDue)}
                </button>
              )}
            </div>
          </div>
        )}

        {calcTab === 'profesi' && (
          <div className="space-y-2 text-xs">
            <label className="block" style={{ color: 'var(--mu)' }}>
              Penghasilan bulanan (Rp) · Nisab/bln: {rp(nisabMonthly)}
            </label>
            <input
              type="number"
              inputMode="decimal"
              value={monthlyIncome}
              onChange={(e) => setMonthlyIncome(e.target.value)}
              placeholder="Contoh: 12000000"
              className="dm-input mono"
            />
            <div className="p-3 rounded-xl flex items-center justify-between" style={{ background: 'var(--ip)' }}>
              <div>
                <div className="font-bold">
                  {wajibProfesi ? `Zakat 2,5%: ${rp(zakatProfesiDue)}` : 'Belum wajib nisab bulanan'}
                </div>
                <div style={{ color: 'var(--mu)' }}>Atau tetap salurkan sebagai infak</div>
              </div>
              {profesiVal > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    applyCalcToForm(
                      wajibProfesi ? 'penghasilan' : 'infak',
                      wajibProfesi ? zakatProfesiDue : Math.round(profesiVal * 0.025)
                    )
                  }
                  className="dm-btn-primary text-xs min-h-[36px] px-3"
                >
                  Gunakan
                </button>
              )}
            </div>
          </div>
        )}

        {calcTab === 'fitrah' && (
          <div className="space-y-2 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block mb-1" style={{ color: 'var(--mu)' }}>
                  Jumlah Jiwa
                </label>
                <input
                  type="number"
                  min={1}
                  value={fitrahPeople}
                  onChange={(e) => setFitrahPeople(e.target.value)}
                  className="dm-input mono"
                />
              </div>
              <div>
                <label className="block mb-1" style={{ color: 'var(--mu)' }}>
                  Nominal per Jiwa (Rp)
                </label>
                <input
                  type="number"
                  value={fitrahPrice}
                  onChange={(e) => setFitrahPrice(e.target.value)}
                  className="dm-input mono"
                />
              </div>
            </div>
            <div className="p-3 rounded-xl flex items-center justify-between" style={{ background: 'var(--ip)' }}>
              <div className="font-bold">Total Zakat Fitrah: {rp(zakatFitrahDue)}</div>
              {zakatFitrahDue > 0 && (
                <button
                  type="button"
                  onClick={() => applyCalcToForm('fitrah', zakatFitrahDue)}
                  className="dm-btn-primary text-xs min-h-[36px] px-3"
                >
                  Catat
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Catat Zakat / Sedekah */}
      <form onSubmit={submitEntry} className="dm-card p-4 space-y-3">
        <h3 className="text-base font-bold m-0">Catat Zakat, Infak &amp; Sedekah</h3>
        <div className="grid grid-cols-2 gap-2.5">
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as ZakatKind)}
            className="dm-input text-xs"
          >
            <option value="sedekah">Sedekah</option>
            <option value="infak">Infak</option>
            <option value="mal">Zakat Mal</option>
            <option value="penghasilan">Zakat Penghasilan</option>
            <option value="fitrah">Zakat Fitrah</option>
          </select>
          <input
            type="number"
            inputMode="decimal"
            value={amt}
            onChange={(e) => setAmt(e.target.value)}
            placeholder="Nominal (Rp)"
            className="dm-input mono text-xs"
          />
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="dm-input text-xs"
          />
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Lembaga / penerima"
            className="dm-input text-xs"
          />
        </div>
        <label className="flex items-center gap-2 text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={recordAsTx}
            onChange={(e) => setRecordAsTx(e.target.checked)}
            className="w-4 h-4 accent-[var(--ac)]"
          />
          <span>Potong saldo dompet sekaligus:</span>
        </label>
        {recordAsTx && (
          <select
            value={walletId}
            onChange={(e) => setWalletId(e.target.value)}
            className="dm-input text-xs"
          >
            {state.wallets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.icon} {w.name}
              </option>
            ))}
          </select>
        )}
        <button type="submit" className="dm-btn-primary w-full">
          Simpan Catatan Kebaikan
        </button>
      </form>

      {/* Riwayat */}
      <div className="dm-card p-4">
        <h3 className="text-sm font-bold m-0 mb-2">Riwayat Zakat &amp; Sedekah</h3>
        {state.zakat.length === 0 ? (
          <div className="text-xs text-center py-4" style={{ color: 'var(--mu)' }}>
            Belum ada catatan zakat atau sedekah
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--bd)' }}>
            {state.zakat
              .slice()
              .sort((a, b) => b.date.localeCompare(a.date))
              .map((z) => (
                <div
                  key={z.id}
                  className="py-2.5 flex items-center gap-3"
                  style={{ borderColor: 'var(--bd)' }}
                >
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold truncate">{z.note}</div>
                    <div className="text-xs" style={{ color: 'var(--mu)' }}>
                      {KIND_LABELS[z.kind]} · {z.date}
                    </div>
                  </div>
                  <strong className="text-sm mono amt" style={{ color: 'var(--in)' }}>
                    {rp(z.amt)}
                  </strong>
                  <button
                    type="button"
                    onClick={() => onDeleteZakat(z.id)}
                    className="p-1.5"
                    style={{ color: 'var(--mu)' }}
                    aria-label="Hapus catatan"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
          </div>
        )}
      </div>
    </div>
  );
};
