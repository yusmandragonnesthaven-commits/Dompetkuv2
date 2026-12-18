import React from 'react';
import { LayoutGrid, RotateCcw, Smartphone, Trash2, Zap } from 'lucide-react';
import type { DompetkuState, QuickTemplate, TrashKind } from '../types';
import { TRASH_RETENTION_MS } from '../storage';
import { fmtCur, walletCurrency } from '../utils/format';

/* ============================================================
   TEMPAT SAMPAH 30 HARI
   ============================================================ */
interface TrashViewProps {
  state: DompetkuState;
  onRestore: (trashId: string) => void;
  onPurgeOne: (trashId: string) => void;
  onEmptyTrash: () => void;
}

const KIND_NAME: Record<TrashKind, string> = {
  tx: 'Transaksi',
  bills: 'Tagihan',
  debts: 'Utang/Piutang',
  goals: 'Target',
  cats: 'Kategori',
  wallets: 'Dompet',
  recurring: 'Berulang',
  templates: 'Template',
  goldLots: 'Emas',
  zakat: 'Zakat/Sedekah',
};

export const TrashView: React.FC<TrashViewProps> = ({
  state,
  onRestore,
  onPurgeOne,
  onEmptyTrash,
}) => {
  const now = Date.now();

  return (
    <div className="space-y-3">
      <div className="dm-card p-4">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="text-base font-bold m-0">Tempat Sampah (30 Hari)</h3>
            <p className="text-xs m-0 mt-0.5" style={{ color: 'var(--mu)' }}>
              Item yang dihapus tersimpan selama 30 hari sebelum terhapus permanen otomatis
            </p>
          </div>
          {state.trash.length > 0 && (
            <button
              type="button"
              onClick={onEmptyTrash}
              className="dm-btn-ghost text-xs shrink-0"
              style={{ color: 'var(--out)' }}
            >
              Kosongkan
            </button>
          )}
        </div>

        {state.trash.length === 0 ? (
          <div className="text-sm text-center py-8" style={{ color: 'var(--mu)' }}>
            Tempat sampah kosong
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--bd)' }}>
            {state.trash
              .slice()
              .sort((a, b) => b.deletedAt - a.deletedAt)
              .map((item) => {
                const daysLeft = Math.max(
                  1,
                  Math.ceil((item.deletedAt + TRASH_RETENTION_MS - now) / 86400000)
                );
                return (
                  <div
                    key={item.id}
                    className="py-3 flex items-center gap-3"
                    style={{ borderColor: 'var(--bd)' }}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold truncate">{item.label}</div>
                      <div className="text-xs" style={{ color: 'var(--mu)' }}>
                        {KIND_NAME[item.kind]} · Sisa {daysLeft} hari
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRestore(item.id)}
                      className="dm-btn-ghost text-xs min-h-[36px] px-3"
                      style={{ color: 'var(--in)' }}
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Pulihkan
                    </button>
                    <button
                      type="button"
                      onClick={() => onPurgeOne(item.id)}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center"
                      style={{ color: 'var(--out)' }}
                      aria-label="Hapus permanen"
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

/* ============================================================
   WIDGET LAYAR UTAMA (CATAT CEPAT)
   ============================================================ */
interface WidgetViewProps {
  state: DompetkuState;
  onUpdateWidget: (slots: string[], style: 'grid' | 'bar') => void;
  onTriggerQuick: (tpl: QuickTemplate) => void;
}

export const WidgetView: React.FC<WidgetViewProps> = ({
  state,
  onUpdateWidget,
  onTriggerQuick,
}) => {
  const pinnedTemplates = state.widgetSlots
    .map((id) => state.templates.find((t) => t.id === id))
    .filter((t): t is QuickTemplate => Boolean(t))
    .slice(0, 4);

  const toggleSlot = (tplId: string) => {
    const exists = state.widgetSlots.includes(tplId);
    if (exists) {
      onUpdateWidget(
        state.widgetSlots.filter((id) => id !== tplId),
        state.widgetStyle
      );
    } else if (state.widgetSlots.length < 4) {
      onUpdateWidget([...state.widgetSlots, tplId], state.widgetStyle);
    }
  };

  return (
    <div className="space-y-3">
      {/* Live Widget Preview */}
      <div className="dm-card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold m-0 flex items-center gap-2">
              <Smartphone className="w-4 h-4" style={{ color: 'var(--ac)' }} />
              Pratinjau Widget Layar Utama
            </h3>
            <p className="text-xs m-0 mt-0.5" style={{ color: 'var(--mu)' }}>
              Ketuk salah satu tombol di bawah untuk menguji catat cepat 1 ketukan
            </p>
          </div>
          <div className="flex gap-1 p-1 rounded-xl" style={{ background: 'var(--ip)' }}>
            <button
              type="button"
              onClick={() => onUpdateWidget(state.widgetSlots, 'grid')}
              className="px-2.5 py-1 rounded-lg text-xs font-semibold"
              style={
                state.widgetStyle === 'grid'
                  ? { background: 'var(--cd)', color: 'var(--ac)' }
                  : { color: 'var(--mu)' }
              }
            >
              2×2
            </button>
            <button
              type="button"
              onClick={() => onUpdateWidget(state.widgetSlots, 'bar')}
              className="px-2.5 py-1 rounded-lg text-xs font-semibold"
              style={
                state.widgetStyle === 'bar'
                  ? { background: 'var(--cd)', color: 'var(--ac)' }
                  : { color: 'var(--mu)' }
              }
            >
              Bar
            </button>
          </div>
        </div>

        {/* Simulated Android Home Screen Frame */}
        <div
          className="rounded-2xl p-4 border"
          style={{
            background:
              'linear-gradient(135deg, rgba(var(--ac-rgb), 0.16) 0%, rgba(15, 23, 42, 0.08) 100%)',
            borderColor: 'var(--bd)',
          }}
        >
          <div className="dm-card p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5" style={{ color: 'var(--ac)' }} />
                Dompetku · Catat Cepat
              </span>
              <span className="text-[11px]" style={{ color: 'var(--mu)' }}>
                {pinnedTemplates.length}/4 slot
              </span>
            </div>

            {pinnedTemplates.length === 0 ? (
              <div className="text-xs text-center py-4" style={{ color: 'var(--mu)' }}>
                Pilih minimal 1 template di bawah untuk ditampilkan di widget
              </div>
            ) : (
              <div
                className={
                  state.widgetStyle === 'bar'
                    ? 'grid grid-cols-4 gap-1.5'
                    : 'grid grid-cols-2 gap-2'
                }
              >
                {pinnedTemplates.map((tpl) => {
                  const cur = walletCurrency(tpl.w, state.wallets);
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => onTriggerQuick(tpl)}
                      className="p-2.5 rounded-xl text-left transition-transform active:scale-95"
                      style={{ background: 'var(--ip)', border: '1px solid var(--bd)' }}
                    >
                      <div className="text-lg leading-none mb-1">{tpl.icon}</div>
                      <div className="text-xs font-bold truncate">{tpl.name}</div>
                      <div className="text-[10px] mono amt" style={{ color: 'var(--mu)' }}>
                        {fmtCur(tpl.amt, cur)}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Pilih Template Widget */}
      <div className="dm-card p-4 space-y-2.5">
        <h3 className="text-sm font-bold m-0 flex items-center gap-1.5">
          <LayoutGrid className="w-4 h-4" style={{ color: 'var(--ac)' }} />
          Pilih Hingga 4 Template untuk Widget
        </h3>
        {state.templates.length === 0 ? (
          <div className="text-xs py-3" style={{ color: 'var(--mu)' }}>
            Buat template terlebih dahulu di Beranda atau Menu &gt; Kategori &amp; Dompet.
          </div>
        ) : (
          <div className="space-y-1.5">
            {state.templates.map((tpl) => {
              const pinned = state.widgetSlots.includes(tpl.id);
              const cur = walletCurrency(tpl.w, state.wallets);
              return (
                <label
                  key={tpl.id}
                  className="flex items-center justify-between p-2.5 rounded-xl cursor-pointer"
                  style={{ background: 'var(--ip)' }}
                >
                  <span className="flex items-center gap-2.5 text-sm">
                    <input
                      type="checkbox"
                      checked={pinned}
                      onChange={() => toggleSlot(tpl.id)}
                      className="w-4 h-4 accent-[var(--ac)]"
                    />
                    <span>{tpl.icon}</span>
                    <span className="font-medium">{tpl.name}</span>
                  </span>
                  <span className="text-xs mono amt" style={{ color: 'var(--mu)' }}>
                    {fmtCur(tpl.amt, cur)}
                  </span>
                </label>
              );
            })}
          </div>
        )}

        <div className="text-xs pt-2 border-t" style={{ color: 'var(--mu)', borderColor: 'var(--bd)' }}>
          Data widget disinkronkan ke <code className="mono">dompetku_widget</code> (Capacitor Preferences) dan menerima deep-link{' '}
          <code className="mono">dompetku://catat-cepat?tpl=ID</code> saat widget Android diketuk.
        </div>
      </div>
    </div>
  );
};
