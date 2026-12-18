import React, { useEffect, useState } from 'react';
import type { ViewId } from '../types';

export interface TourStep {
  view: ViewId;
  selector?: string;
  title: string;
  text: string;
}

export const FULL_TOUR_STEPS: TourStep[] = [
  {
    view: 'home',
    title: 'Selamat datang di Dompetku!',
    text: 'Aplikasi pencatat keuangan pribadi offline. Mari ikuti tur singkat fitur utama & terbaru.',
  },
  {
    view: 'home',
    selector: '#fab-add',
    title: 'Catat Cepat & Foto Struk',
    text: 'Ketuk tombol + untuk mencatat pemasukan, pengeluaran, transfer antar dompet, foto struk belanja, atau menjadikannya transaksi berulang.',
  },
  {
    view: 'home',
    selector: '#home-balance',
    title: 'Ringkasan Saldo & Mata Uang',
    text: 'Pantau saldo bulan ini dan total kekayaan bersih lintas mata uang. Ketuk ikon mata di kanan atas untuk menyembunyikan nominal.',
  },
  {
    view: 'home',
    selector: '#home-quick',
    title: 'Template Catat Cepat & Widget',
    text: 'Catat pengeluaran rutin dalam 1 ketukan dari Beranda atau pasang di Widget Layar Utama Android.',
  },
  {
    view: 'bill',
    selector: '#bill-list',
    title: 'Tagihan & Notifikasi H-3 / H-1',
    text: 'Ketuk Bayar agar tagihan otomatis tercatat. Pengingat otomatis dapat aktif H-3 dan H-1 sebelum jatuh tempo.',
  },
  {
    view: 'menu',
    selector: '#menu-grid',
    title: 'Fitur Lengkap Keuangan',
    text: 'Di Menu tersedia Utang/Piutang, Patungan, Impor CSV Bank, Laporan Tahunan PDF, Dana Darurat, Portofolio Emas, Zakat, Tempat Sampah 30 Hari, dan 8 Tema.',
  },
  {
    view: 'set',
    selector: '#set-theme',
    title: '8 Tema, Sidik Jari & Cadangan',
    text: 'Pilih 8 tema favorit (iOS, Win 7 Aero, Pastel, Glass, Clay, Bento, Aurora, Otomatis), aktifkan PIN/sidik jari, dan bagikan cadangan JSON.',
  },
];

export const MINI_NEW_TOUR_STEPS: TourStep[] = [
  {
    view: 'home',
    title: 'Apa yang Baru di Dompetku!',
    text: 'Data lama Anda aman bermigrasi. Ini tur mini 30 detik khusus untuk fitur-fitur baru Anda.',
  },
  {
    view: 'home',
    selector: '#home-quick',
    title: 'Template Catat Cepat & Widget',
    text: 'Buat template sekali ketuk di sini dan pasang ke Widget Layar Utama lewat Menu > Widget Layar Utama.',
  },
  {
    view: 'menu',
    selector: '#menu-new-tools',
    title: 'Impor CSV, Laporan PDF, Emas, Zakat & Darurat',
    text: 'Impor mutasi bank CSV otomatis, ekspor Laporan Tahunan PDF, lacak untung/rugi tiap beli emas, hitung zakat, dana darurat, dan pulihkan data di Tempat Sampah 30 hari.',
  },
  {
    view: 'set',
    selector: '#set-theme',
    title: '8 Tema, Efek Suara, Notifikasi & Sidik Jari',
    text: 'Ganti 8 tema + warna aksen, nyalakan pengingat tagihan H-3/H-1, login sidik jari (PIN tetap sebagai cadangan), dan bagikan cadangan JSON ke Drive.',
  },
];

interface TourOverlayProps {
  mode: 'none' | 'full' | 'mini';
  onNavigate: (view: ViewId) => void;
  onFinish: () => void;
}

export const TourOverlay: React.FC<TourOverlayProps> = ({ mode, onNavigate, onFinish }) => {
  const [stepIdx, setStepIdx] = useState(0);
  const [holeRect, setHoleRect] = useState<DOMRect | null>(null);

  const steps = mode === 'mini' ? MINI_NEW_TOUR_STEPS : FULL_TOUR_STEPS;
  const current = steps[stepIdx];

  useEffect(() => {
    if (mode === 'none') {
      setStepIdx(0);
      setHoleRect(null);
      return;
    }
    if (!current) return;
    onNavigate(current.view);

    const t1 = window.setTimeout(() => {
      if (!current.selector) {
        setHoleRect(null);
        return;
      }
      const el = document.querySelector(current.selector);
      if (!el) {
        setHoleRect(null);
        return;
      }
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      const t2 = window.setTimeout(() => {
        setHoleRect(el.getBoundingClientRect());
      }, 240);
      return () => window.clearTimeout(t2);
    }, 120);

    return () => window.clearTimeout(t1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, stepIdx]);

  if (mode === 'none' || !current) return null;

  const isLowerHalf = holeRect ? holeRect.top > window.innerHeight / 2 : false;

  return (
    <div
      className="fixed inset-0 z-[100]"
      style={{ background: holeRect ? 'transparent' : 'rgba(0,0,0,0.68)' }}
    >
      {holeRect && (
        <div
          className="fixed rounded-2xl pointer-events-none transition-all duration-300"
          style={{
            left: Math.max(4, holeRect.left - 6),
            top: Math.max(4, holeRect.top - 6),
            width: holeRect.width + 12,
            height: holeRect.height + 12,
            boxShadow: '0 0 0 100vmax rgba(0, 0, 0, 0.68)',
          }}
        />
      )}

      <div
        className="fixed left-4 right-4 max-w-[440px] mx-auto dm-card p-5"
        style={{
          top: !holeRect ? '28%' : isLowerHalf ? 'calc(16px + env(safe-area-inset-top))' : 'auto',
          bottom: !holeRect ? 'auto' : isLowerHalf ? 'auto' : 'calc(20px + env(safe-area-inset-bottom))',
        }}
      >
        <div className="text-xs font-semibold mb-1" style={{ color: 'var(--ac)' }}>
          {mode === 'mini' ? 'Tur Fitur Baru' : 'Panduan Dompetku'} · {stepIdx + 1}/{steps.length}
        </div>
        <h3 className="text-base font-bold m-0 mb-1.5">{current.title}</h3>
        <p className="text-sm m-0 mb-4" style={{ color: 'var(--mu)' }}>
          {current.text}
        </p>

        <div className="flex items-center gap-2">
          <button type="button" className="dm-btn-ghost text-sm" onClick={onFinish}>
            Lewati
          </button>
          {stepIdx > 0 && (
            <button
              type="button"
              className="dm-btn-ghost text-sm"
              onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            >
              Kembali
            </button>
          )}
          <button
            type="button"
            className="dm-btn-primary text-sm ml-auto"
            onClick={() => {
              if (stepIdx >= steps.length - 1) onFinish();
              else setStepIdx((i) => i + 1);
            }}
          >
            {stepIdx === 0 ? 'Mulai' : stepIdx === steps.length - 1 ? 'Selesai' : 'Lanjut'}
          </button>
        </div>
      </div>
    </div>
  );
};
