import React, { useEffect, useState } from 'react';
import {
  Bell,
  CloudUpload,
  Download,
  Fingerprint,
  HelpCircle,
  Lock,
  Palette,
  Share2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { DompetkuState, NotifConfig, ThemeId } from '../types';
import { ACCENT_PRESETS, THEMES } from '../themes';
import { catOf } from '../utils/format';
import {
  buildPendingNotifications,
  checkBiometricSupport,
  registerBiometric,
  requestNotificationPermission,
  sendTestNotification,
  shareFileOrDownload,
  syncScheduledNotifications,
} from '../utils/capacitorBridge';
import { makePinHash, verifyPin } from '../utils/security';
import { migrateState } from '../storage';
import { playSound } from '../utils/sound';

interface SettingsViewProps {
  state: DompetkuState;
  onUpdateState: (updater: (prev: DompetkuState) => DompetkuState) => void;
  onRestoreBackup: (restored: DompetkuState) => void;
  onNotify: (msg: string) => void;
  onStartTour: (mode: 'full' | 'mini') => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  state,
  onUpdateState,
  onRestoreBackup,
  onNotify,
  onStartTour,
}) => {
  const [pinCur, setPinCur] = useState('');
  const [pinNew, setPinNew] = useState('');
  const [pinRep, setPinRep] = useState('');
  const [bioSupport, setBioSupport] = useState<{
    available: boolean;
    mode: 'capacitor' | 'webauthn' | 'none';
  }>({ available: false, mode: 'none' });

  useEffect(() => {
    checkBiometricSupport().then(setBioSupport);
  }, []);

  const plannedNotifs = buildPendingNotifications(state.bills, state.debts, state.notif);

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (state.pin) {
      const check = await verifyPin(pinCur, state.pin);
      if (!check.ok) {
        playSound('error');
        onNotify('PIN saat ini salah');
        return;
      }
    }
    if (!/^\d{4,6}$/.test(pinNew)) {
      playSound('error');
      onNotify('PIN baru harus 4 sampai 6 angka');
      return;
    }
    if (pinNew !== pinRep) {
      playSound('error');
      onNotify('Ulangi PIN tidak sama');
      return;
    }
    const hashed = await makePinHash(pinNew);
    onUpdateState((prev) => ({ ...prev, pin: hashed, fail: 0, until: 0 }));
    playSound('cash');
    setPinCur('');
    setPinNew('');
    setPinRep('');
    onNotify('PIN berhasil disimpan');
  };

  const handleRemovePin = async () => {
    if (!state.pin) {
      onNotify('PIN belum aktif');
      return;
    }
    const check = await verifyPin(pinCur, state.pin);
    if (!check.ok) {
      playSound('error');
      onNotify('Isi PIN saat ini dengan benar');
      return;
    }
    onUpdateState((prev) => ({
      ...prev,
      pin: '',
      fail: 0,
      until: 0,
      bio: { enabled: false },
    }));
    playSound('delete');
    setPinCur('');
    onNotify('PIN dan kunci sidik jari dihapus');
  };

  const handleToggleBio = async () => {
    if (!state.pin) {
      playSound('error');
      onNotify('Aktifkan PIN terlebih dahulu sebagai cadangan');
      return;
    }
    if (state.bio.enabled) {
      onUpdateState((prev) => ({ ...prev, bio: { enabled: false } }));
      playSound('tap');
      onNotify('Login sidik jari dinonaktifkan');
      return;
    }
    const res = await registerBiometric();
    if (res.ok) {
      onUpdateState((prev) => ({
        ...prev,
        bio: { enabled: true, credId: res.credId },
      }));
      playSound('cash');
    } else {
      playSound('error');
    }
    onNotify(res.message);
  };

  const updateNotif = async (patch: Partial<NotifConfig>) => {
    const nextNotif = { ...state.notif, ...patch };
    onUpdateState((prev) => ({ ...prev, notif: nextNotif }));
    if (patch.enabled) {
      await requestNotificationPermission();
    }
    const res = await syncScheduledNotifications(state.bills, state.debts, nextNotif);
    playSound('tap');
    onNotify(
      nextNotif.enabled
        ? `${res.count} pengingat terjadwal disinkronkan`
        : 'Pengingat notifikasi dinonaktifkan'
    );
  };

  const handleTestNotif = async () => {
    const perm = await requestNotificationPermission();
    const sent = await sendTestNotification();
    if (sent) {
      playSound('cash');
      onNotify('Notifikasi uji coba dikirim');
    } else if (perm === 'denied') {
      playSound('error');
      onNotify('Izin notifikasi ditolak di pengaturan perangkat/browser');
    } else {
      onNotify(
        `Jadwal siap (${plannedNotifs.length} pengingat). Notifikasi penuh aktif di APK Android.`
      );
    }
  };

  const handleExportCsv = async () => {
    const walletName = (id: string) =>
      state.wallets.find((w) => w.id === id)?.name || '';
    const rows = state.tx
      .slice()
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((x) =>
        [
          x.date,
          x.type,
          catOf(x, state.cats).name,
          walletName(x.w || 'w1'),
          x.amt,
          `"${(x.note || '').replace(/"/g, '""')}"`,
        ].join(',')
      );
    const csv = ['Tanggal,Jenis,Kategori,Dompet,Jumlah,Catatan'].concat(rows).join('\n');
    await shareFileOrDownload('dompetku.csv', csv, 'text/csv', 'Ekspor Transaksi Dompetku');
    playSound('cash');
    onNotify('CSV siap disimpan');
  };

  const buildBackupJson = () =>
    JSON.stringify({ ...state, pin: '', fail: 0, until: 0, bio: { enabled: false } }, null, 2);

  const handleBackupShare = async (viaDriveHint: boolean) => {
    const dateTag = new Date().toISOString().slice(0, 10);
    const filename = `dompetku-cadangan-${dateTag}.json`;
    const mode = await shareFileOrDownload(
      filename,
      buildBackupJson(),
      'application/json',
      viaDriveHint
        ? 'Simpan Cadangan Dompetku ke Google Drive'
        : 'Cadangan JSON Dompetku'
    );
    playSound('cash');
    if (mode === 'capacitor') {
      onNotify(
        viaDriveHint
          ? 'Pilih "Simpan ke Drive" pada Share Sheet Android'
          : 'Share Sheet terbuka untuk membagikan cadangan'
      );
    } else if (mode === 'webshare') {
      onNotify('Cadangan dibagikan lewat Share Sheet');
    } else {
      onNotify(
        viaDriveHint
          ? 'File JSON diunduh. Unggah file tersebut ke Google Drive Anda.'
          : 'File cadangan JSON diunduh'
      );
    }
  };

  const handleRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        if (!Array.isArray(parsed.tx)) throw new Error('Invalid');
        const migrated = migrateState(parsed);
        // Preserve current PIN & biometric configuration
        migrated.pin = state.pin;
        migrated.bio = state.bio;
        onRestoreBackup(migrated);
        playSound('restore');
        onNotify('Data cadangan berhasil dipulihkan');
      } catch {
        playSound('error');
        onNotify('File cadangan JSON tidak valid');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-3">
      {/* 1. 8 Tema & Warna Aksen */}
      <div id="set-theme" className="dm-card p-4 space-y-3">
        <h3 className="text-base font-bold m-0 flex items-center gap-2">
          <Palette className="w-4 h-4" style={{ color: 'var(--ac)' }} />
          Tema Tampilan (8 Tema) &amp; Warna Aksen
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {THEMES.map((t) => {
            const active = state.theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  playSound('tap');
                  onUpdateState((prev) => ({ ...prev, theme: t.id as ThemeId }));
                }}
                className="p-2.5 rounded-xl text-left border transition-all"
                style={{
                  background: t.previewBg,
                  color: t.previewText,
                  borderColor: active ? 'var(--ac)' : 'rgba(128,128,128,0.28)',
                  boxShadow: active ? '0 0 0 2px var(--ac)' : 'none',
                }}
              >
                <div
                  className="h-5 rounded-md mb-1.5 flex items-center px-1.5 text-[10px] font-bold"
                  style={{ background: t.previewCard }}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full mr-1.5"
                    style={{ background: state.accent }}
                  />
                  Aa
                </div>
                <div className="text-xs font-bold leading-tight">{t.name}</div>
                <div className="text-[10px] opacity-75 truncate">{t.desc}</div>
              </button>
            );
          })}
        </div>

        <div className="pt-2 border-t" style={{ borderColor: 'var(--bd)' }}>
          <div className="text-xs font-semibold mb-2" style={{ color: 'var(--mu)' }}>
            Warna Aksen
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {ACCENT_PRESETS.map((p) => {
              const selected = state.accent.toLowerCase() === p.hex.toLowerCase();
              return (
                <button
                  key={p.hex}
                  type="button"
                  onClick={() => {
                    playSound('tap');
                    onUpdateState((prev) => ({ ...prev, accent: p.hex }));
                  }}
                  title={p.name}
                  aria-label={p.name}
                  className="w-8 h-8 rounded-full transition-transform active:scale-90"
                  style={{
                    background: p.hex,
                    boxShadow: selected ? '0 0 0 2px var(--cd), 0 0 0 4px var(--tx)' : 'none',
                  }}
                />
              );
            })}
            <label
              className="flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-xl cursor-pointer"
              style={{ background: 'var(--ip)', border: '1px solid var(--bd)' }}
            >
              <input
                type="color"
                value={state.accent}
                onChange={(e) =>
                  onUpdateState((prev) => ({ ...prev, accent: e.target.value }))
                }
                className="w-5 h-5 border-0 bg-transparent p-0 cursor-pointer"
              />
              <span>Kustom</span>
            </label>
          </div>
        </div>

        {/* Efek Suara */}
        <div
          className="pt-3 border-t flex items-center justify-between"
          style={{ borderColor: 'var(--bd)' }}
        >
          <div className="flex items-center gap-2.5">
            {state.sound ? (
              <Volume2 className="w-4 h-4" style={{ color: 'var(--ac)' }} />
            ) : (
              <VolumeX className="w-4 h-4" style={{ color: 'var(--mu)' }} />
            )}
            <div>
              <div className="text-sm font-semibold">Efek Suara Interaktif</div>
              <div className="text-xs" style={{ color: 'var(--mu)' }}>
                Suara halus saat catat transaksi, hapus, dan tombol
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              const next = !state.sound;
              onUpdateState((prev) => ({ ...prev, sound: next }));
              if (next) setTimeout(() => playSound('cash'), 30);
            }}
            className="px-3.5 py-2 rounded-xl text-xs font-bold min-h-[38px]"
            style={
              state.sound
                ? { background: 'var(--ac)', color: 'var(--ac-tx)' }
                : { background: 'var(--ip)', color: 'var(--mu)' }
            }
          >
            {state.sound ? 'Aktif' : 'Mati'}
          </button>
        </div>
      </div>

      {/* 2. Notifikasi Terjadwal */}
      <div className="dm-card p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold m-0 flex items-center gap-2">
            <Bell className="w-4 h-4" style={{ color: 'var(--ac)' }} />
            Notifikasi Terjadwal
          </h3>
          <button
            type="button"
            onClick={handleTestNotif}
            className="dm-btn-ghost text-xs min-h-[34px] px-3"
          >
            Uji
          </button>
        </div>

        <label className="flex items-center justify-between text-sm py-1 cursor-pointer">
          <span>Aktifkan Pengingat Notifikasi</span>
          <input
            type="checkbox"
            checked={state.notif.enabled}
            onChange={(e) => updateNotif({ enabled: e.target.checked })}
            className="w-4 h-4 accent-[var(--ac)]"
          />
        </label>

        {state.notif.enabled && (
          <div className="space-y-2 pl-2 border-l" style={{ borderColor: 'var(--bd)' }}>
            <label className="flex items-center justify-between text-xs cursor-pointer">
              <span>Tagihan H-3 sebelum jatuh tempo</span>
              <input
                type="checkbox"
                checked={state.notif.billH3}
                onChange={(e) => updateNotif({ billH3: e.target.checked })}
                className="w-4 h-4 accent-[var(--ac)]"
              />
            </label>
            <label className="flex items-center justify-between text-xs cursor-pointer">
              <span>Tagihan H-1 sebelum jatuh tempo</span>
              <input
                type="checkbox"
                checked={state.notif.billH1}
                onChange={(e) => updateNotif({ billH1: e.target.checked })}
                className="w-4 h-4 accent-[var(--ac)]"
              />
            </label>
            <label className="flex items-center justify-between text-xs cursor-pointer">
              <span>Jatuh tempo utang &amp; piutang</span>
              <input
                type="checkbox"
                checked={state.notif.debtDue}
                onChange={(e) => updateNotif({ debtDue: e.target.checked })}
                className="w-4 h-4 accent-[var(--ac)]"
              />
            </label>
            <div className="flex items-center justify-between text-xs gap-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={state.notif.dailyReminder}
                  onChange={(e) => updateNotif({ dailyReminder: e.target.checked })}
                  className="w-4 h-4 accent-[var(--ac)]"
                />
                <span>Pengingat catat harian</span>
              </label>
              <input
                type="time"
                value={state.notif.dailyTime}
                onChange={(e) => updateNotif({ dailyTime: e.target.value })}
                className="dm-input w-28 text-xs py-1 min-h-[34px]"
              />
            </div>
            <div className="text-[11px]" style={{ color: 'var(--mu)' }}>
              {plannedNotifs.length} pengingat terjadwal siap dikirim oleh Capacitor LocalNotifications.
            </div>
          </div>
        )}
      </div>

      {/* 3. Kunci PIN & Login Sidik Jari */}
      <div id="set-pin" className="dm-card p-4 space-y-3">
        <h3 className="text-base font-bold m-0 flex items-center gap-2">
          <Lock className="w-4 h-4" style={{ color: 'var(--ac)' }} />
          Kunci PIN &amp; Login Sidik Jari
        </h3>
        <p className="text-xs m-0" style={{ color: 'var(--mu)' }}>
          {state.pin
            ? 'PIN aktif. Isi PIN saat ini untuk mengubah atau menghapus.'
            : 'PIN belum aktif. Pasang PIN 4–6 angka untuk mengunci aplikasi.'}
        </p>

        <form onSubmit={handleSavePin} className="space-y-2">
          {state.pin && (
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={pinCur}
              onChange={(e) => setPinCur(e.target.value)}
              placeholder="PIN saat ini"
              className="dm-input"
            />
          )}
          <div className="grid grid-cols-2 gap-2">
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={pinNew}
              onChange={(e) => setPinNew(e.target.value)}
              placeholder="PIN baru (4-6 angka)"
              className="dm-input"
            />
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={pinRep}
              onChange={(e) => setPinRep(e.target.value)}
              placeholder="Ulangi PIN"
              className="dm-input"
            />
          </div>
          <div className="flex gap-2">
            <button type="submit" className="dm-btn-primary flex-1">
              Simpan PIN
            </button>
            {state.pin && (
              <button type="button" onClick={handleRemovePin} className="dm-btn-ghost">
                Hapus PIN
              </button>
            )}
          </div>
        </form>

        {/* Biometrik */}
        <div
          className="pt-3 border-t flex items-center justify-between gap-3"
          style={{ borderColor: 'var(--bd)' }}
        >
          <div className="flex items-center gap-2.5">
            <Fingerprint className="w-5 h-5 shrink-0" style={{ color: 'var(--ac)' }} />
            <div>
              <div className="text-sm font-semibold">Login Sidik Jari / Biometrik</div>
              <div className="text-xs" style={{ color: 'var(--mu)' }}>
                PIN tetap berfungsi sebagai cadangan.{' '}
                {bioSupport.available
                  ? `(${bioSupport.mode === 'capacitor' ? 'Sensor Native Siap' : 'WebAuthn Siap'})`
                  : '(Aktif penuh di APK Android / perangkat ber-biometrik)'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleToggleBio}
            className="px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 min-h-[38px]"
            style={
              state.bio.enabled
                ? { background: 'var(--ac)', color: 'var(--ac-tx)' }
                : { background: 'var(--ip)', color: 'var(--tx)' }
            }
          >
            {state.bio.enabled ? 'Aktif' : 'Aktifkan'}
          </button>
        </div>
      </div>

      {/* 4. Cadangan & Pulihkan Data */}
      <div className="dm-card p-4 space-y-3">
        <h3 className="text-base font-bold m-0">Data &amp; Cadangan</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button type="button" onClick={() => handleBackupShare(false)} className="dm-btn-ghost text-xs">
            <Share2 className="w-4 h-4" /> Bagikan JSON (Share Sheet)
          </button>
          <button type="button" onClick={() => handleBackupShare(true)} className="dm-btn-ghost text-xs">
            <CloudUpload className="w-4 h-4" /> Simpan ke Google Drive
          </button>
          <button type="button" onClick={handleExportCsv} className="dm-btn-ghost text-xs">
            <Download className="w-4 h-4" /> Unduh CSV
          </button>
        </div>

        <label className="dm-btn-ghost w-full cursor-pointer text-xs">
          <Upload className="w-4 h-4" /> Pulihkan dari File Cadangan (.json)
          <input type="file" accept=".json,application/json" onChange={handleRestoreFile} className="hidden" />
        </label>
      </div>

      {/* 5. Panduan & Tentang */}
      <div className="dm-card p-4 space-y-2">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onStartTour('mini')}
            className="dm-btn-ghost text-xs flex-1"
          >
            <HelpCircle className="w-4 h-4" /> Tur Fitur Baru
          </button>
          <button
            type="button"
            onClick={() => onStartTour('full')}
            className="dm-btn-ghost text-xs flex-1"
          >
            Ulangi Panduan Lengkap
          </button>
        </div>
        <div className="text-xs pt-1" style={{ color: 'var(--mu)' }}>
          Dompetku oleh yusmanfz · Data tersimpan lokal di perangkat Anda
        </div>
      </div>
    </div>
  );
};
