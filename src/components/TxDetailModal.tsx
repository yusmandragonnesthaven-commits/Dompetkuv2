import React from 'react';
import { Edit3, Repeat, Sparkles, Trash2, X } from 'lucide-react';
import type { Category, Tx, Wallet } from '../types';
import { catOf, fmtCur, fmtDateId, walletCurrency } from '../utils/format';

interface TxDetailModalProps {
  tx: Tx | null;
  cats: Category[];
  wallets: Wallet[];
  onClose: () => void;
  onEdit: (tx: Tx) => void;
  onDelete: (txId: string) => void;
  onSaveTemplate: (tx: Tx) => void;
}

export const TxDetailModal: React.FC<TxDetailModalProps> = ({
  tx,
  cats,
  wallets,
  onClose,
  onEdit,
  onDelete,
  onSaveTemplate,
}) => {
  if (!tx) return null;

  const cat = catOf(tx, cats);
  const w1 = wallets.find((w) => w.id === (tx.w || 'w1'));
  const w2 = tx.w2 ? wallets.find((w) => w.id === tx.w2) : undefined;
  const cur = walletCurrency(tx.w || 'w1', wallets);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(4px)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[480px] max-h-[90vh] overflow-y-auto dm-card p-5 rounded-b-none sm:rounded-[var(--radius)]">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl">{cat.icon}</span>
            <div>
              <h3 className="text-base font-bold m-0">{tx.note || cat.name}</h3>
              <div className="text-xs" style={{ color: 'var(--mu)' }}>
                {cat.name} · {fmtDateId(tx.date)}
              </div>
            </div>
          </div>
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

        <div
          className="p-4 rounded-2xl mb-4 text-center"
          style={{ background: 'var(--ip)' }}
        >
          <div className="text-xs mb-1" style={{ color: 'var(--mu)' }}>
            {tx.type === 'in' ? 'Pemasukan' : tx.type === 'out' ? 'Pengeluaran' : 'Transfer Antar Dompet'}
          </div>
          <div
            className="text-2xl font-extrabold mono amt"
            style={{
              color:
                tx.type === 'in' ? 'var(--in)' : tx.type === 'out' ? 'var(--out)' : 'var(--tx)',
            }}
          >
            {tx.type === 'in' ? '+' : tx.type === 'out' ? '-' : ''}
            {fmtCur(tx.amt, cur)}
          </div>
          <div className="text-xs mt-1.5" style={{ color: 'var(--mu)' }}>
            {w1 ? `${w1.icon} ${w1.name}` : 'Dompet'}
            {tx.type === 'tf' && w2 ? ` → ${w2.icon} ${w2.name}` : ''}
            {tx.amt2 != null && w2 ? ` (${fmtCur(tx.amt2, w2.cur || 'IDR')})` : ''}
          </div>
          {tx.recId && (
            <div className="text-xs mt-1 inline-flex items-center gap-1" style={{ color: 'var(--ac)' }}>
              <Repeat className="w-3.5 h-3.5" /> Dibuat otomatis oleh jadwal berulang
            </div>
          )}
        </div>

        {tx.receipt && (
          <div className="mb-4">
            <div className="text-xs font-semibold mb-1.5" style={{ color: 'var(--mu)' }}>
              Foto Struk
            </div>
            <img
              src={tx.receipt}
              alt="Foto struk"
              className="w-full max-h-[340px] object-contain rounded-xl border"
              style={{ borderColor: 'var(--bd)', background: '#000' }}
            />
          </div>
        )}

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => onSaveTemplate(tx)}
            className="dm-btn-ghost text-xs px-2"
          >
            <Sparkles className="w-4 h-4" /> Template
          </button>
          <button
            type="button"
            onClick={() => onEdit(tx)}
            className="dm-btn-ghost text-xs px-2"
          >
            <Edit3 className="w-4 h-4" /> Edit
          </button>
          <button
            type="button"
            onClick={() => onDelete(tx.id)}
            className="dm-btn-ghost text-xs px-2"
            style={{ color: 'var(--out)' }}
          >
            <Trash2 className="w-4 h-4" /> Hapus
          </button>
        </div>
      </div>
    </div>
  );
};
