import type { Category, CurrencyCode, KursData, RecFreq, Tx, Wallet } from '../types';

export const BL = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export const INC_CATS: Category[] = [
  { id: 'gaji', name: 'Gaji', icon: '💼' },
  { id: 'side', name: 'Sampingan', icon: '🛠️' },
];

export const CUR_LIST: CurrencyCode[] = [
  'IDR',
  'USD',
  'EUR',
  'SGD',
  'MYR',
  'JPY',
  'SAR',
  'AUD',
  'GBP',
  'CNY',
];

export const CUR_META: Record<CurrencyCode, { symbol: string; name: string; decimals: number }> = {
  IDR: { symbol: 'Rp', name: 'Rupiah Indonesia', decimals: 0 },
  USD: { symbol: '$', name: 'Dolar AS', decimals: 2 },
  EUR: { symbol: '€', name: 'Euro', decimals: 2 },
  SGD: { symbol: 'S$', name: 'Dolar Singapura', decimals: 2 },
  MYR: { symbol: 'RM', name: 'Ringgit Malaysia', decimals: 2 },
  JPY: { symbol: '¥', name: 'Yen Jepang', decimals: 0 },
  SAR: { symbol: 'SAR ', name: 'Riyal Saudi', decimals: 2 },
  AUD: { symbol: 'A$', name: 'Dolar Australia', decimals: 2 },
  GBP: { symbol: '£', name: 'Pound Inggris', decimals: 2 },
  CNY: { symbol: '¥', name: 'Yuan Tiongkok', decimals: 2 },
};

// Offline reference rates relative to 1 USD (used only when live kurs hasn't been fetched yet)
export const DEFAULT_USD_RATES: Record<string, number> = {
  IDR: 16200,
  USD: 1,
  EUR: 0.92,
  SGD: 1.34,
  MYR: 4.45,
  JPY: 152,
  SAR: 3.75,
  AUD: 1.54,
  GBP: 0.79,
  CNY: 7.24,
};

export function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function mk(d: string): string {
  return d.slice(0, 7);
}

export function uid(prefix: string): string {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
}

export function rp(n: number): string {
  const sign = n < 0 ? '-' : '';
  return `${sign}Rp${Math.round(Math.abs(n)).toLocaleString('id-ID')}`;
}

export function fmtCur(n: number, cur: CurrencyCode = 'IDR'): string {
  if (cur === 'IDR') return rp(n);
  const meta = CUR_META[cur] || { symbol: `${cur} `, decimals: 2 };
  const sign = n < 0 ? '-' : '';
  const abs = Math.abs(n);
  const formatted = abs.toLocaleString('id-ID', {
    minimumFractionDigits: meta.decimals === 0 ? 0 : Math.min(2, meta.decimals),
    maximumFractionDigits: meta.decimals,
  });
  return `${sign}${meta.symbol}${formatted}`;
}

export function rateToIdr(cur: CurrencyCode, kurs?: KursData): number {
  if (cur === 'IDR') return 1;
  const rates = kurs?.r && kurs.r.IDR ? kurs.r : DEFAULT_USD_RATES;
  const idrPerUsd = rates.IDR || DEFAULT_USD_RATES.IDR;
  const curPerUsd = rates[cur] || DEFAULT_USD_RATES[cur] || 1;
  return idrPerUsd / curPerUsd;
}

export function toIdr(amount: number, cur: CurrencyCode = 'IDR', kurs?: KursData): number {
  return amount * rateToIdr(cur, kurs);
}

export function convertCur(
  amount: number,
  from: CurrencyCode,
  to: CurrencyCode,
  kurs?: KursData
): number {
  if (from === to) return amount;
  const idr = toIdr(amount, from, kurs);
  const targetRate = rateToIdr(to, kurs);
  return targetRate > 0 ? idr / targetRate : amount;
}

export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}

export function addFreqDate(dateStr: string, freq: RecFreq): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (freq === 'daily') dt.setDate(dt.getDate() + 1);
  else if (freq === 'weekly') dt.setDate(dt.getDate() + 7);
  else if (freq === 'monthly') {
    const targetMonth = dt.getMonth() + 1;
    dt.setDate(1);
    dt.setMonth(targetMonth);
    const maxDay = new Date(dt.getFullYear(), dt.getMonth() + 1, 0).getDate();
    dt.setDate(Math.min(d, maxDay));
  } else if (freq === 'yearly') {
    dt.setFullYear(dt.getFullYear() + 1);
  }
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}

export function catOf(t: Pick<Tx, 'type' | 'cat'>, cats: Category[]): { name: string; icon: string } {
  if (t.type === 'tf') return { name: 'Transfer', icon: '🔁' };
  const list = t.type === 'in' ? INC_CATS : cats;
  return list.find((c) => c.id === t.cat) || { name: 'Lainnya', icon: '📦' };
}

export function walletBalance(walletId: string, txs: Tx[]): number {
  return txs.reduce((acc, t) => {
    const w = t.w || 'w1';
    if (t.type === 'in' && w === walletId) acc += t.amt;
    if (t.type === 'out' && w === walletId) acc -= t.amt;
    if (t.type === 'tf') {
      if (w === walletId) acc -= t.amt;
      if (t.w2 === walletId) acc += t.amt2 != null ? t.amt2 : t.amt;
    }
    return acc;
  }, 0);
}

export function walletCurrency(walletId: string, wallets: Wallet[]): CurrencyCode {
  return wallets.find((w) => w.id === walletId)?.cur || 'IDR';
}

export function fmtDateId(dateStr: string): string {
  if (!dateStr || dateStr.length < 10) return dateStr;
  const day = dateStr.slice(8, 10);
  const mon = BL[Number(dateStr.slice(5, 7)) - 1]?.slice(0, 3) || '';
  return `${day} ${mon} ${dateStr.slice(0, 4)}`;
}

export async function compressImage(file: File, maxWidth = 720, quality = 0.65): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca gambar'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak didukung'));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas tidak tersedia'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
