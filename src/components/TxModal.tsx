import React, { useEffect, useState } from 'react';
import { Camera, Repeat, Sparkles, Trash2, X } from 'lucide-react';
import type {
  Category,
  KursData,
  QuickTemplate,
  RecFreq,
  RecurringTx,
  Tx,
  TxType,
  Wallet,
} from '../types';
import {
  INC_CATS,
  addFreqDate,
  compressImage,
  convertCur,
  fmtCur,
  today,
  uid,
  walletCurrency,
} from '../utils/format';
import { playSound } from '../utils/sound';

interface TxModalProps {
  open: boolean;
  editTx?: Tx | null;
  presetTemplate?: QuickTemplate | null;
  cats: Category[];
  wallets: Wallet[];
  kurs?: KursData;
  onClose: () => void;
  onSaveTx: (
    tx: Tx,
    options: {
      isEdit: boolean;
      newRecurring?: RecurringTx;
      newTemplate?: QuickTemplate;
    }
  ) => void;
}

export const TxModal: React.FC<TxModalProps> = ({
  open,
  editTx,
  presetTemplate,
  cats,
  wallets,
  kurs,
  onClose,
  onSaveTx,
}) => {
  const [type, setType] = useState<TxType>('out');
  const [amt, setAmt] = useState('');
  const [amt2, setAmt2] = useState('');
  const [cat, setCat] = useState(cats[0]?.id || 'c1');
  const [w, setW] = useState(wallets[0]?.id || 'w1');
  const [w2, setW2] = useState(wallets[1]?.id || wallets[0]?.id || 'w1');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(today());
  const [receipt, setReceipt] = useState<string | undefined>(undefined);
  const [makeRecurring, setMakeRecurring] = useState(false);
  const [freq, setFreq] = useState<RecFreq>('monthly');
  const [makeTemplate, setMakeTemplate] = useState(false);
  const [tplName, setTplName] = useState('');
  const [error, setError] = useState('');
  const [imgBusy, setImgBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    setMakeRecurring(false);
    setMakeTemplate(false);
    setTplName('');

    if (editTx) {
      setType(editTx.type);
      setAmt(String(editTx.amt));
      setAmt2(editTx.amt2 != null ? String(editTx.amt2) : '');
      setCat(editTx.cat || (editTx.type === 'in' ? 'gaji' : cats[0]?.id || 'c1'));
      setW(editTx.w || wallets[0]?.id || 'w1');
      setW2(editTx.w2 || wallets[1]?.id || wallets[0]?.id || 'w1');
      setNote(editTx.note || '');
      setDate(editTx.date || today());
      setReceipt(editTx.receipt);
    } else if (presetTemplate) {
      setType(presetTemplate.type);
      setAmt(String(presetTemplate.amt));
      setAmt2('');
      setCat(presetTemplate.cat || (presetTemplate.type === 'in' ? 'gaji' : cats[0]?.id || 'c1'));
      setW(presetTemplate.w || wallets[0]?.id || 'w1');
      setW2(presetTemplate.w2 || wallets[1]?.id || wallets[0]?.id || 'w1');
      setNote(presetTemplate.note || presetTemplate.name);
      setDate(today());
      setReceipt(undefined);
    } else {
      setType('out');
      setAmt('');
      setAmt2('');
      setCat(cats[0]?.id || 'c1');
      setW(wallets[0]?.id || 'w1');
      setW2(wallets[1]?.id || wallets[0]?.id || 'w1');
      setNote('');
      setDate(today());
      setReceipt(undefined);
    }
  }, [open, editTx, presetTemplate, cats, wallets]);

  const fromCur = walletCurrency(w, wallets);
  const toCur = walletCurrency(w2, wallets);
  const isCrossCurrency = type === 'tf' && fromCur !== toCur;

  useEffect(() => {
    if (isCrossCurrency && Number(amt) > 0 && !editTx?.amt2) {
      const est = convertCur(Number(amt), fromCur, toCur, kurs);
      setAmt2(toCur === 'IDR' || toCur === 'JPY' ? String(Math.round(est)) : est.toFixed(2));
    }
  }, [amt, fromCur, toCur, isCrossCurrency, kurs, editTx]);

  if (!open) return null;

  const handleTypeChange = (nextType: TxType) => {
    setType(nextType);
    if (nextType === 'in') {
      setCat(INC_CATS[0].id);
    } else if (nextType === 'out') {
      setCat(cats[0]?.id || 'c1');
    } else {
      setCat('');
    }
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImgBusy(true);
    try {
      const dataUrl = await compressImage(file, 720, 0.65);
      setReceipt(dataUrl);
      playSound('tap');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses foto struk');
    } finally {
      setImgBusy(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmt = Number(amt);
    if (!(numAmt > 0)) {
      playSound('error');
      setError('Isi jumlah lebih dari 0');
      return;
    }
    if (type === 'tf' && w === w2) {
      playSound('error');
      setError('Pilih dua dompet berbeda untuk transfer');
      return;
    }
    let parsedAmt2: number | undefined;
    if (isCrossCurrency) {
      parsedAmt2 = Number(amt2);
      if (!(parsedAmt2 > 0)) {
        playSound('error');
        setError('Isi nominal diterima di dompet tujuan');
        return;
      }
    }

    const txObj: Tx = {
      id: editTx ? editTx.id : uid('t'),
      type,
      cat: type === 'tf' ? '' : cat,
      amt: numAmt,
      ...(parsedAmt2 != null ? { amt2: parsedAmt2 } : {}),
      note: note.trim(),
      date: date || today(),
      w,
      ...(type === 'tf' ? { w2 } : {}),
      ...(receipt ? { receipt } : {}),
      ...(editTx?.recId ? { recId: editTx.recId } : {}),
    };

    let newRecurring: RecurringTx | undefined;
    if (makeRecurring && !editTx) {
      newRecurring = {
        id: uid('rec'),
        type,
        cat: type === 'tf' ? '' : cat,
        amt: numAmt,
        note: note.trim() || 'Transaksi berulang',
        w,
        ...(type === 'tf' ? { w2 } : {}),
        freq,
        nextDate: addFreqDate(date || today(), freq),
        active: true,
      };
      txObj.recId = newRecurring.id;
    }

    let newTemplate: QuickTemplate | undefined;
    if (makeTemplate && !editTx) {
      const catIcon =
        type === 'tf'
          ? '🔁'
          : (type === 'in' ? INC_CATS : cats).find((c) => c.id === cat)?.icon || '⚡';
      newTemplate = {
        id: uid('tpl'),
        name: tplName.trim() || note.trim() || 'Catat cepat',
        icon: catIcon,
        type,
        cat: type === 'tf' ? '' : cat,
        amt: numAmt,
        note: note.trim() || tplName.trim(),
        w,
        ...(type === 'tf' ? { w2 } : {}),
      };
    }

    playSound('cash');
    onSaveTx(txObj, {
      isEdit: Boolean(editTx),
      newRecurring,
      newTemplate,
    });
  };

  const activeCategories = type === 'in' ? INC_CATS : cats;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(4px)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-[520px] max-h-[92vh] overflow-y-auto dm-card p-5 rounded-b-none sm:rounded-[var(--radius)]"
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold m-0">
            {editTx ? 'Edit Transaksi' : 'Catat Transaksi'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-full flex items-center justify-center"
            style={{ background: 'var(--ip)' }}
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Jenis Transaksi */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl mb-4" style={{ background: 'var(--ip)' }}>
          {(
            [
              ['out', 'Pengeluaran'],
              ['in', 'Pemasukan'],
              ['tf', 'Transfer'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => handleTypeChange(id)}
              className="min-h-[40px] rounded-lg text-sm font-semibold transition-all"
              style={
                type === id
                  ? { background: 'var(--cd)', color: 'var(--ac)', boxShadow: 'var(--sh)' }
                  : { color: 'var(--mu)' }
              }
            >
              {label}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--mu)' }}>
              Jumlah ({fromCur})
            </label>
            <input
              type="number"
              inputMode="decimal"
              step="any"
              placeholder="0"
              value={amt}
              onChange={(e) => setAmt(e.target.value)}
              className="dm-input text-lg font-bold mono"
              autoFocus
            />
          </div>

          {type !== 'tf' && (
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--mu)' }}>
                Kategori
              </label>
              <select
                value={cat}
                onChange={(e) => setCat(e.target.value)}
                className="dm-input"
              >
                {activeCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.icon} {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className={type === 'tf' ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : ''}>
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--mu)' }}>
                {type === 'tf' ? 'Dari Dompet' : 'Dompet'}
              </label>
              <select value={w} onChange={(e) => setW(e.target.value)} className="dm-input">
                {wallets.map((wal) => (
                  <option key={wal.id} value={wal.id}>
                    {wal.icon} {wal.name} ({wal.cur || 'IDR'})
                  </option>
                ))}
              </select>
            </div>

            {type === 'tf' && (
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--mu)' }}>
                  Ke Dompet
                </label>
                <select value={w2} onChange={(e) => setW2(e.target.value)} className="dm-input">
                  {wallets.map((wal) => (
                    <option key={wal.id} value={wal.id}>
                      {wal.icon} {wal.name} ({wal.cur || 'IDR'})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {isCrossCurrency && (
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--mu)' }}>
                Nominal diterima di dompet tujuan ({toCur})
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                value={amt2}
                onChange={(e) => setAmt2(e.target.value)}
                className="dm-input mono"
              />
              {Number(amt2) > 0 && (
                <div className="text-xs mt-1" style={{ color: 'var(--mu)' }}>
                  Konversi ke {fmtCur(Number(amt2), toCur)}
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--mu)' }}>
                Catatan
              </label>
              <input
                type="text"
                placeholder="Makan siang, kopi, gaji..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="dm-input"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--mu)' }}>
                Tanggal
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="dm-input"
              />
            </div>
          </div>

          {/* Foto Struk */}
          <div>
            <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--mu)' }}>
              Foto Struk (opsional, otomatis dikompresi)
            </label>
            {receipt ? (
              <div className="relative rounded-xl overflow-hidden border" style={{ borderColor: 'var(--bd)' }}>
                <img
                  src={receipt}
                  alt="Struk transaksi"
                  className="w-full max-h-48 object-cover"
                />
                <button
                  type="button"
                  onClick={() => setReceipt(undefined)}
                  className="absolute top-2 right-2 px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1"
                  style={{ background: 'rgba(0,0,0,0.72)', color: '#fff' }}
                >
                  <Trash2 className="w-3.5 h-3.5" /> Hapus Foto
                </button>
              </div>
            ) : (
              <label className="dm-btn-ghost w-full cursor-pointer text-sm">
                <Camera className="w-4 h-4" />
                {imgBusy ? 'Mengompres foto...' : 'Ambil / Pilih Foto Struk'}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFile}
                  className="hidden"
                />
              </label>
            )}
          </div>

          {/* Opsi lanjutan: Berulang & Template */}
          {!editTx && (
            <div className="pt-2 space-y-2 border-t" style={{ borderColor: 'var(--bd)' }}>
              <label className="flex items-center gap-2.5 text-sm cursor-pointer min-h-[36px]">
                <input
                  type="checkbox"
                  checked={makeRecurring}
                  onChange={(e) => setMakeRecurring(e.target.checked)}
                  className="w-4 h-4 accent-[var(--ac)]"
                />
                <Repeat className="w-4 h-4" style={{ color: 'var(--ac)' }} />
                <span>Jadikan transaksi berulang otomatis</span>
              </label>

              {makeRecurring && (
                <select
                  value={freq}
                  onChange={(e) => setFreq(e.target.value as RecFreq)}
                  className="dm-input text-sm"
                >
                  <option value="daily">Ulangi Setiap Hari</option>
                  <option value="weekly">Ulangi Setiap Minggu</option>
                  <option value="monthly">Ulangi Setiap Bulan</option>
                  <option value="yearly">Ulangi Setiap Tahun</option>
                </select>
              )}

              <label className="flex items-center gap-2.5 text-sm cursor-pointer min-h-[36px]">
                <input
                  type="checkbox"
                  checked={makeTemplate}
                  onChange={(e) => setMakeTemplate(e.target.checked)}
                  className="w-4 h-4 accent-[var(--ac)]"
                />
                <Sparkles className="w-4 h-4" style={{ color: 'var(--ac)' }} />
                <span>Simpan juga sebagai template Catat Cepat</span>
              </label>

              {makeTemplate && (
                <input
                  type="text"
                  placeholder="Nama tombol cepat (cth: Kopi Pagi)"
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                  className="dm-input text-sm"
                />
              )}
            </div>
          )}

          {error && (
            <p className="text-sm font-medium m-0" style={{ color: 'var(--out)' }}>
              {error}
            </p>
          )}

          <div className="flex gap-2.5 pt-2">
            <button type="button" onClick={onClose} className="dm-btn-ghost flex-1">
              Batal
            </button>
            <button type="submit" className="dm-btn-primary flex-1">
              {editTx ? 'Simpan Perubahan' : 'Simpan'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
