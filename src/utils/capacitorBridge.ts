import type { Bill, Debt, NotifConfig, QuickTemplate } from '../types';
import { mk, rp, today } from './format';

interface CapacitorWindow extends Window {
  Capacitor?: {
    isNativePlatform?: () => boolean;
    getPlatform?: () => string;
    Plugins?: Record<string, any>;
  };
}

function getCap() {
  return (window as CapacitorWindow).Capacitor;
}

export function isNativeCapacitor(): boolean {
  try {
    return Boolean(getCap()?.isNativePlatform?.());
  } catch {
    return false;
  }
}

/* ============================================================
   1. NOTIFIKASI TERJADWAL (LocalNotifications + Web fallback)
   ============================================================ */
export interface ScheduledPreviewItem {
  id: number;
  title: string;
  body: string;
  at: Date;
  kind: 'bill-h3' | 'bill-h1' | 'debt' | 'daily';
}

export function buildPendingNotifications(
  bills: Bill[],
  debts: Debt[],
  notif: NotifConfig
): ScheduledPreviewItem[] {
  if (!notif.enabled) return [];
  const items: ScheduledPreviewItem[] = [];
  const now = new Date();
  const curMonth = mk(today());

  const nextBillDate = (day: number, offsetDays: number): Date => {
    const base = new Date(now.getFullYear(), now.getMonth(), day, 9, 0, 0, 0);
    base.setDate(base.getDate() + offsetDays);
    if (base.getTime() <= now.getTime()) {
      const nextM = new Date(now.getFullYear(), now.getMonth() + 1, day, 9, 0, 0, 0);
      nextM.setDate(nextM.getDate() + offsetDays);
      return nextM;
    }
    return base;
  };

  bills.forEach((b, idx) => {
    if (b.last === curMonth) return;
    if (notif.billH3) {
      items.push({
        id: 1000 + idx * 10 + 3,
        title: `Pengingat Tagihan H-3: ${b.name}`,
        body: `Tagihan ${b.name} sebesar ${rp(b.amt)} jatuh tempo tanggal ${b.day}.`,
        at: nextBillDate(b.day, -3),
        kind: 'bill-h3',
      });
    }
    if (notif.billH1) {
      items.push({
        id: 1000 + idx * 10 + 1,
        title: `Tagihan Besok Jatuh Tempo: ${b.name}`,
        body: `Jangan lupa bayar ${b.name} (${rp(b.amt)}) besok tanggal ${b.day}.`,
        at: nextBillDate(b.day, -1),
        kind: 'bill-h1',
      });
    }
  });

  if (notif.debtDue) {
    debts.forEach((d, idx) => {
      if (d.paid >= d.amt || !d.due) return;
      const [y, m, day] = d.due.split('-').map(Number);
      if (!y || !m || !day) return;
      const sisa = d.amt - d.paid;
      const label = d.dir === 'in' ? `Piutang dari ${d.who}` : `Utang ke ${d.who}`;
      const h1 = new Date(y, m - 1, day - 1, 9, 0, 0, 0);
      if (h1.getTime() > now.getTime()) {
        items.push({
          id: 3000 + idx * 10 + 1,
          title: `Jatuh Tempo Besok: ${label}`,
          body: `Sisa ${rp(sisa)} jatuh tempo besok (${d.due}).`,
          at: h1,
          kind: 'debt',
        });
      }
      const h0 = new Date(y, m - 1, day, 8, 30, 0, 0);
      if (h0.getTime() > now.getTime()) {
        items.push({
          id: 3000 + idx * 10,
          title: `Hari Ini Jatuh Tempo: ${label}`,
          body: `Sisa ${rp(sisa)} jatuh tempo hari ini.`,
          at: h0,
          kind: 'debt',
        });
      }
    });
  }

  if (notif.dailyReminder) {
    const [hh, mm] = (notif.dailyTime || '20:00').split(':').map(Number);
    const nextDaily = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      hh || 20,
      mm || 0,
      0,
      0
    );
    if (nextDaily.getTime() <= now.getTime()) {
      nextDaily.setDate(nextDaily.getDate() + 1);
    }
    items.push({
      id: 9001,
      title: 'Pengingat Harian Dompetku',
      body: 'Sudah catat pemasukan & pengeluaran hari ini?',
      at: nextDaily,
      kind: 'daily',
    });
  }

  return items.sort((a, b) => a.at.getTime() - b.at.getTime());
}

export async function requestNotificationPermission(): Promise<'granted' | 'denied' | 'unsupported'> {
  const ln = getCap()?.Plugins?.LocalNotifications;
  if (ln) {
    try {
      const res = await ln.requestPermissions();
      return res?.display === 'granted' ? 'granted' : 'denied';
    } catch {
      return 'denied';
    }
  }
  if (typeof Notification !== 'undefined') {
    try {
      const res = await Notification.requestPermission();
      return res === 'granted' ? 'granted' : 'denied';
    } catch {
      return 'denied';
    }
  }
  return 'unsupported';
}

export async function syncScheduledNotifications(
  bills: Bill[],
  debts: Debt[],
  notif: NotifConfig
): Promise<{ count: number; mode: 'capacitor' | 'web' }> {
  const planned = buildPendingNotifications(bills, debts, notif);
  const ln = getCap()?.Plugins?.LocalNotifications;

  if (ln) {
    try {
      const pending = await ln.getPending();
      if (pending?.notifications?.length) {
        await ln.cancel({
          notifications: pending.notifications.map((n: { id: number }) => ({ id: n.id })),
        });
      }
      if (planned.length > 0) {
        await ln.schedule({
          notifications: planned.map((p) => {
            if (p.kind === 'daily') {
              const [hour, minute] = (notif.dailyTime || '20:00').split(':').map(Number);
              return {
                id: p.id,
                title: p.title,
                body: p.body,
                schedule: { on: { hour: hour || 20, minute: minute || 0 }, repeats: true },
              };
            }
            return {
              id: p.id,
              title: p.title,
              body: p.body,
              schedule: { at: p.at },
            };
          }),
        });
      }
      return { count: planned.length, mode: 'capacitor' };
    } catch {
      // Fallback below
    }
  }

  return { count: planned.length, mode: 'web' };
}

export async function sendTestNotification(): Promise<boolean> {
  const ln = getCap()?.Plugins?.LocalNotifications;
  if (ln) {
    try {
      await ln.schedule({
        notifications: [
          {
            id: 9999,
            title: 'Dompetku — Uji Notifikasi',
            body: 'Notifikasi pengingat tagihan & harian aktif!',
            schedule: { at: new Date(Date.now() + 1500) },
          },
        ],
      });
      return true;
    } catch {
      // fall through
    }
  }
  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    new Notification('Dompetku — Uji Notifikasi', {
      body: 'Notifikasi pengingat tagihan & harian siap digunakan.',
    });
    return true;
  }
  return false;
}

/* ============================================================
   2. LOGIN SIDIK JARI / BIOMETRIK (Capacitor + WebAuthn)
   ============================================================ */
export async function checkBiometricSupport(): Promise<{
  available: boolean;
  mode: 'capacitor' | 'webauthn' | 'none';
}> {
  const bio = getCap()?.Plugins?.NativeBiometric || getCap()?.Plugins?.BiometricAuth;
  if (bio) {
    try {
      const res = await bio.isAvailable();
      if (res?.isAvailable) return { available: true, mode: 'capacitor' };
    } catch {
      // ignore
    }
  }
  if (
    typeof window !== 'undefined' &&
    window.PublicKeyCredential &&
    typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function'
  ) {
    try {
      const ok = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
      if (ok) return { available: true, mode: 'webauthn' };
    } catch {
      // ignore
    }
  }
  return { available: false, mode: 'none' };
}

export async function registerBiometric(): Promise<{ ok: boolean; credId?: string; message: string }> {
  const bio = getCap()?.Plugins?.NativeBiometric || getCap()?.Plugins?.BiometricAuth;
  if (bio) {
    try {
      await bio.verifyIdentity({
        reason: 'Aktifkan kunci sidik jari untuk Dompetku',
        title: 'Verifikasi Sidik Jari',
        subtitle: 'Gunakan sidik jari atau biometrik perangkat',
        negativeButtonText: 'Gunakan PIN',
      });
      return { ok: true, credId: 'native-bio', message: 'Sidik jari perangkat diaktifkan' };
    } catch {
      return { ok: false, message: 'Verifikasi biometrik dibatalkan atau gagal' };
    }
  }

  if (typeof navigator !== 'undefined' && navigator.credentials && window.PublicKeyCredential) {
    try {
      const challenge = crypto.getRandomValues(new Uint8Array(32));
      const userId = crypto.getRandomValues(new Uint8Array(16));
      const cred = (await navigator.credentials.create({
        publicKey: {
          challenge,
          rp: { name: 'Dompetku' },
          user: { id: userId, name: 'dompetku-user', displayName: 'Pengguna Dompetku' },
          pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
          authenticatorSelection: {
            authenticatorAttachment: 'platform',
            userVerification: 'required',
          },
          timeout: 45000,
        },
      })) as PublicKeyCredential | null;

      if (cred?.rawId) {
        const b64 = btoa(String.fromCharCode(...new Uint8Array(cred.rawId)));
        return { ok: true, credId: b64, message: 'Biometrik WebAuthn berhasil didaftarkan' };
      }
    } catch {
      // In iframe or non-platform browser, allow simulation/soft biometric flag? Better tell clearly or fallback
      return {
        ok: false,
        message: 'Biometrik browser tidak tersedia di lingkungan ini. Gunakan PIN atau buka di APK Android.',
      };
    }
  }

  return {
    ok: false,
    message: 'Sensor sidik jari tidak tersedia di browser ini. PIN tetap aktif.',
  };
}

export async function verifyBiometric(credId?: string): Promise<boolean> {
  const bio = getCap()?.Plugins?.NativeBiometric || getCap()?.Plugins?.BiometricAuth;
  if (bio) {
    try {
      await bio.verifyIdentity({
        reason: 'Buka kunci Dompetku',
        title: 'Login Sidik Jari Dompetku',
        subtitle: 'Sentuh sensor sidik jari atau gunakan PIN cadangan',
        negativeButtonText: 'Gunakan PIN',
      });
      return true;
    } catch {
      return false;
    }
  }

  if (credId && credId !== 'native-bio' && navigator.credentials && window.PublicKeyCredential) {
    try {
      const rawId = Uint8Array.from(atob(credId), (c) => c.charCodeAt(0));
      const assertion = await navigator.credentials.get({
        publicKey: {
          challenge: crypto.getRandomValues(new Uint8Array(32)),
          allowCredentials: [{ id: rawId, type: 'public-key' }],
          userVerification: 'required',
          timeout: 45000,
        },
      });
      return Boolean(assertion);
    } catch {
      return false;
    }
  }

  return false;
}

/* ============================================================
   3. SHARE SHEET & CADANGAN (Capacitor Share / Filesystem / Web)
   ============================================================ */
export function downloadBlob(filename: string, content: BlobPart, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export async function shareFileOrDownload(
  filename: string,
  textOrBase64: string,
  mime: string,
  title: string,
  isBase64 = false
): Promise<'capacitor' | 'webshare' | 'download'> {
  const fs = getCap()?.Plugins?.Filesystem;
  const share = getCap()?.Plugins?.Share;

  // 1. Native Capacitor Android Share Sheet (includes Google Drive "Simpan ke Drive")
  if (fs && share) {
    try {
      const dataToWrite = isBase64
        ? textOrBase64
        : btoa(unescape(encodeURIComponent(textOrBase64)));
      const saved = await fs.writeFile({
        path: filename,
        data: dataToWrite,
        directory: 'CACHE',
      });
      await share.share({
        title,
        text: `${title} (${filename})`,
        url: saved.uri,
        dialogTitle: 'Bagikan / Simpan ke Google Drive',
      });
      return 'capacitor';
    } catch {
      // fall through
    }
  }

  // 2. Web Share API with File support (mobile browsers)
  if (typeof navigator !== 'undefined' && navigator.share && navigator.canShare) {
    try {
      const blob = isBase64
        ? await (await fetch(`data:${mime};base64,${textOrBase64}`)).blob()
        : new Blob([textOrBase64], { type: mime });
      const file = new File([blob], filename, { type: mime });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          title,
          text: title,
          files: [file],
        });
        return 'webshare';
      }
    } catch {
      // user cancelled or unsupported -> fall back to download
    }
  }

  // 3. Direct browser download fallback
  if (isBase64) {
    const bin = Uint8Array.from(atob(textOrBase64), (c) => c.charCodeAt(0));
    downloadBlob(filename, bin, mime);
  } else {
    downloadBlob(filename, textOrBase64, mime);
  }
  return 'download';
}

/* ============================================================
   4. WIDGET LAYAR UTAMA SYNC & DEEP LINK
   ============================================================ */
export async function syncWidgetData(
  templates: QuickTemplate[],
  widgetSlots: string[],
  widgetStyle: 'grid' | 'bar'
): Promise<void> {
  const pinned = widgetSlots
    .map((id) => templates.find((t) => t.id === id))
    .filter((t): t is QuickTemplate => Boolean(t))
    .slice(0, 4);

  const payload = JSON.stringify({
    updatedAt: Date.now(),
    style: widgetStyle,
    slots: pinned.map((p) => ({
      id: p.id,
      name: p.name,
      icon: p.icon,
      amt: p.amt,
      type: p.type,
      uri: `dompetku://catat-cepat?tpl=${encodeURIComponent(p.id)}`,
    })),
  });

  try {
    localStorage.setItem('dompetku_widget', payload);
  } catch {
    // ignore
  }

  const prefs = getCap()?.Plugins?.Preferences;
  if (prefs) {
    try {
      await prefs.set({ key: 'dompetku_widget', value: payload });
    } catch {
      // ignore
    }
  }
}

export function subscribeDeepLink(onTemplateId: (tplId: string) => void): () => void {
  const checkUrl = (urlStr: string) => {
    try {
      const url = new URL(urlStr, window.location.origin);
      const tpl = url.searchParams.get('tpl') || url.searchParams.get('quick');
      if (tpl) onTemplateId(tpl);
    } catch {
      // handle custom scheme dompetku://catat-cepat?tpl=...
      const m = urlStr.match(/[?&](?:tpl|quick)=([^&#]+)/);
      if (m) onTemplateId(decodeURIComponent(m[1]));
    }
  };

  checkUrl(window.location.href);

  const appPlugin = getCap()?.Plugins?.App;
  let listenerHandle: { remove?: () => void } | null = null;
  if (appPlugin?.addListener) {
    appPlugin
      .addListener('appUrlOpen', (data: { url?: string }) => {
        if (data?.url) checkUrl(data.url);
      })
      .then((h: { remove?: () => void }) => {
        listenerHandle = h;
      })
      .catch(() => {});
  }

  const onHash = () => checkUrl(window.location.href);
  window.addEventListener('hashchange', onHash);

  return () => {
    window.removeEventListener('hashchange', onHash);
    listenerHandle?.remove?.();
  };
}
