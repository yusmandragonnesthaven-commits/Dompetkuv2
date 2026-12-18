import React, { useEffect, useState } from 'react';
import { Fingerprint, Lock } from 'lucide-react';
import type { BioConfig, PinRecord } from '../types';
import { verifyBiometric } from '../utils/capacitorBridge';
import { verifyPin } from '../utils/security';
import { playSound } from '../utils/sound';

interface LockScreenProps {
  open: boolean;
  storedPin: string | PinRecord;
  failCount: number;
  lockedUntil: number;
  bio: BioConfig;
  onUnlock: (upgradedPin?: PinRecord) => void;
  onFail: (nextFail: number, nextUntil: number) => void;
}

export const LockScreen: React.FC<LockScreenProps> = ({
  open,
  storedPin,
  failCount,
  lockedUntil,
  bio,
  onUnlock,
  onFail,
}) => {
  const [pinInput, setPinInput] = useState('');
  const [error, setError] = useState('');
  const [waitSec, setWaitSec] = useState(0);
  const [bioBusy, setBioBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPinInput('');
    setError('');
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const updateTimer = () => {
      const rem = Math.ceil((lockedUntil - Date.now()) / 1000);
      setWaitSec(rem > 0 ? rem : 0);
    };
    updateTimer();
    const id = window.setInterval(updateTimer, 1000);
    return () => window.clearInterval(id);
  }, [open, lockedUntil]);

  useEffect(() => {
    if (open && bio.enabled && waitSec === 0) {
      // Auto-prompt biometric once when lock screen opens
      const timer = window.setTimeout(() => {
        handleBiometric();
      }, 250);
      return () => window.clearTimeout(timer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleBiometric = async () => {
    if (bioBusy || waitSec > 0) return;
    setBioBusy(true);
    const ok = await verifyBiometric(bio.credId);
    setBioBusy(false);
    if (ok) {
      playSound('restore');
      onUnlock();
    } else {
      setError('Sidik jari tidak dikenali. Gunakan PIN cadangan.');
    }
  };

  const handlePinSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (waitSec > 0) return;
    const res = await verifyPin(pinInput, storedPin);
    if (res.ok) {
      playSound('restore');
      onUnlock(res.upgraded);
    } else {
      playSound('error');
      const nextFail = failCount + 1;
      const nextUntil =
        nextFail >= 5
          ? Date.now() + 30000 * Math.pow(2, Math.min(nextFail - 5, 6))
          : 0;
      onFail(nextFail, nextUntil);
      setPinInput('');
      if (nextUntil > Date.now()) {
        setError('');
      } else {
        setError(`PIN salah. Sisa percobaan: ${Math.max(1, 5 - nextFail)}`);
      }
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex flex-col items-center justify-center p-6"
      style={{ background: '#110d24', color: '#ffffff' }}
    >
      <div
        className="w-16 h-16 rounded-2xl flex items-center justify-center mb-4"
        style={{ background: 'rgba(255,255,255,0.1)' }}
      >
        <Lock className="w-8 h-8" />
      </div>
      <h2 className="text-xl font-bold m-0">Masukkan PIN Dompetku</h2>
      <p className="text-sm mt-1 mb-5" style={{ color: '#a8a2c8' }}>
        {bio.enabled
          ? 'Gunakan sidik jari atau masukkan PIN cadangan'
          : 'Aplikasi terkunci demi keamanan data Anda'}
      </p>

      <form onSubmit={handlePinSubmit} className="w-full max-w-[240px] flex flex-col gap-3">
        <input
          type="password"
          inputMode="numeric"
          maxLength={6}
          autoFocus
          value={pinInput}
          onChange={(e) => setPinInput(e.target.value)}
          placeholder="••••••"
          className="w-full text-center text-xl tracking-[0.4em] rounded-xl px-4 py-3 outline-none"
          style={{
            background: 'rgba(255,255,255,0.12)',
            border: '1px solid rgba(255,255,255,0.22)',
            color: '#ffffff',
          }}
        />

        {waitSec > 0 ? (
          <p className="text-xs text-center" style={{ color: '#ff8da6' }}>
            Terlalu banyak percobaan. Coba lagi dalam {waitSec} detik
          </p>
        ) : error ? (
          <p className="text-xs text-center" style={{ color: '#ff8da6' }}>
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={waitSec > 0}
          className="dm-btn-primary w-full disabled:opacity-50"
        >
          Buka dengan PIN
        </button>

        {bio.enabled && (
          <button
            type="button"
            disabled={waitSec > 0 || bioBusy}
            onClick={handleBiometric}
            className="w-full min-h-[44px] rounded-xl px-4 py-2.5 text-sm font-semibold flex items-center justify-center gap-2 transition-opacity disabled:opacity-50"
            style={{
              background: 'rgba(255,255,255,0.12)',
              border: '1px solid rgba(255,255,255,0.2)',
              color: '#ffffff',
            }}
          >
            <Fingerprint className="w-5 h-5" />
            {bioBusy ? 'Memindai...' : 'Buka dengan Sidik Jari'}
          </button>
        )}
      </form>
    </div>
  );
};
