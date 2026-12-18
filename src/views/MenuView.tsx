import React from 'react';
import {
  BarChart3,
  Coins,
  FileSpreadsheet,
  Handshake,
  HeartHandshake,
  Repeat,
  Settings,
  ShieldCheck,
  Smartphone,
  Tags,
  Target,
  Trash2,
} from 'lucide-react';
import type { DompetkuState, ViewId } from '../types';

interface MenuViewProps {
  state: DompetkuState;
  onNavigate: (view: ViewId) => void;
}

export const MenuView: React.FC<MenuViewProps> = ({ state, onNavigate }) => {
  const coreItems: { id: ViewId; label: string; sub: string; icon: React.ReactNode }[] = [
    {
      id: 'debt',
      label: 'Utang & Piutang',
      sub: 'Cicilan & patungan',
      icon: <Handshake className="w-6 h-6" />,
    },
    {
      id: 'goal',
      label: 'Target Tabungan',
      sub: `${state.goals.length} target aktif`,
      icon: <Target className="w-6 h-6" />,
    },
    {
      id: 'cat',
      label: 'Kategori & Dompet',
      sub: `${state.wallets.length} dompet · Template`,
      icon: <Tags className="w-6 h-6" />,
    },
    {
      id: 'kurs',
      label: 'Kurs & Emas',
      sub: `${state.goldLots.reduce((a, g) => a + g.grams, 0).toFixed(1)} gr emas`,
      icon: <Coins className="w-6 h-6" />,
    },
    {
      id: 'rec',
      label: 'Transaksi Berulang',
      sub: `${state.recurring.filter((r) => r.active).length} jadwal aktif`,
      icon: <Repeat className="w-6 h-6" />,
    },
    {
      id: 'set',
      label: 'Pengaturan',
      sub: '8 Tema, PIN, Notifikasi',
      icon: <Settings className="w-6 h-6" />,
    },
  ];

  const newToolItems: { id: ViewId; label: string; sub: string; icon: React.ReactNode }[] = [
    {
      id: 'csv',
      label: 'Impor CSV Bank',
      sub: 'Deteksi duplikat',
      icon: <FileSpreadsheet className="w-6 h-6" />,
    },
    {
      id: 'report',
      label: 'Laporan & PDF',
      sub: 'Ringkasan tahunan',
      icon: <BarChart3 className="w-6 h-6" />,
    },
    {
      id: 'ef',
      label: 'Dana Darurat',
      sub: `Target ${state.ef.targetMonths} bulan`,
      icon: <ShieldCheck className="w-6 h-6" />,
    },
    {
      id: 'zakat',
      label: 'Zakat & Sedekah',
      sub: 'Kalkulator & catatan',
      icon: <HeartHandshake className="w-6 h-6" />,
    },
    {
      id: 'widget',
      label: 'Widget Layar Utama',
      sub: `${state.widgetSlots.length} tombol cepat`,
      icon: <Smartphone className="w-6 h-6" />,
    },
    {
      id: 'trash',
      label: 'Tempat Sampah',
      sub: `${state.trash.length} item (30 hari)`,
      icon: <Trash2 className="w-6 h-6" />,
    },
  ];

  return (
    <div className="space-y-4">
      <div id="menu-grid" className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {coreItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onNavigate(item.id)}
            className="dm-card p-4 text-left flex flex-col gap-2 hover:border-[var(--ac)] active:scale-[0.98]"
          >
            <div style={{ color: 'var(--ac)' }}>{item.icon}</div>
            <div>
              <div className="text-sm font-bold leading-snug">{item.label}</div>
              <div className="text-xs mt-0.5" style={{ color: 'var(--mu)' }}>
                {item.sub}
              </div>
            </div>
          </button>
        ))}
      </div>

      <div>
        <div className="text-xs font-bold mb-2 px-1" style={{ color: 'var(--mu)' }}>
          Perencanaan, Impor &amp; Pemulihan
        </div>
        <div id="menu-new-tools" className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {newToolItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className="dm-card p-4 text-left flex flex-col gap-2 hover:border-[var(--ac)] active:scale-[0.98]"
            >
              <div style={{ color: 'var(--ac)' }}>{item.icon}</div>
              <div>
                <div className="text-sm font-bold leading-snug">{item.label}</div>
                <div className="text-xs mt-0.5" style={{ color: 'var(--mu)' }}>
                  {item.sub}
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
