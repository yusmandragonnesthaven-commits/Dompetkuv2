import type { PinRecord } from '../types';

const enc = new TextEncoder();

function hex(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  return Array.from(bytes)
    .map((x) => x.toString(16).padStart(2, '0'))
    .join('');
}

// Legacy weak hash preserved strictly to verify & auto-upgrade existing PINs
function legacyHash(s: string): string {
  let h = 7;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 1000003;
  return String(h);
}

async function kdf(pin: string, salt: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: enc.encode(salt), iterations: 150000, hash: 'SHA-256' },
    key,
    256
  );
  return hex(bits);
}

export async function makePinHash(pin: string): Promise<PinRecord> {
  const s = hex(crypto.getRandomValues(new Uint8Array(16)));
  return { s, h: await kdf(pin, s) };
}

export async function verifyPin(
  input: string,
  stored: string | PinRecord
): Promise<{ ok: boolean; upgraded?: PinRecord }> {
  if (!stored) return { ok: true };
  if (typeof stored === 'string') {
    const ok = legacyHash(input) === stored;
    if (ok) {
      return { ok: true, upgraded: await makePinHash(input) };
    }
    return { ok: false };
  }
  const ok = (await kdf(input, stored.s)) === stored.h;
  return { ok };
}
