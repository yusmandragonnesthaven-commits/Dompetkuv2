import type { DompetkuState, Tx } from './types';
import { addFreqDate, today, uid } from './utils/format';

export const STORAGE_KEY = 'dompetku';
export const CURRENT_SCHEMA_VER = 4;
export const CURRENT_TOUR_VER = 2;
export const TRASH_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

export function createDefaultState(): DompetkuState {
  return {
    tx: [],
    cats: [
      { id: 'c1', name: 'Makan', icon: '🍜' },
      { id: 'c2', name: 'Transport', icon: '🚗' },
      { id: 'c3', name: 'Hiburan', icon: '🎬' },
      { id: 'c4', name: 'Tagihan', icon: '🧾' },
    ],
    wallets: [{ id: 'w1', name: 'Tunai', icon: '👛', cur: 'IDR' }],
    bud: {},
    goals: [],
    debts: [],
    bills: [],
    pin: '',
    fail: 0,
    until: 0,
    antam: 0,
    gram: 0,
    hide: false,
    tour: 0,

    // Phase 1
    theme: 'auto',
    accent: '#6c4de6',
    sound: true,
    recurring: [],
    templates: [
      {
        id: 'tpl1',
        name: 'Kopi Pagi',
        icon: '☕',
        type: 'out',
        cat: 'c1',
        amt: 25000,
        note: 'Kopi',
        w: 'w1',
      },
      {
        id: 'tpl2',
        name: 'Makan Siang',
        icon: '🍜',
        type: 'out',
        cat: 'c1',
        amt: 35000,
        note: 'Makan siang',
        w: 'w1',
      },
      {
        id: 'tpl3',
        name: 'Transport',
        icon: '🛵',
        type: 'out',
        cat: 'c2',
        amt: 20000,
        note: 'Ongkos harian',
        w: 'w1',
      },
    ],
    trash: [],

    // Phase 2
    notif: {
      enabled: true,
      billH3: true,
      billH1: true,
      debtDue: true,
      dailyReminder: false,
      dailyTime: '20:00',
    },
    bio: {
      enabled: false,
    },

    // Phase 3
    ef: {
      targetMonths: 6,
      manualMonthlyExpense: 0,
      walletIds: ['w1'],
    },
    goldLots: [],
    zakat: [],

    // Phase 4
    widgetSlots: ['tpl1', 'tpl2', 'tpl3'],
    widgetStyle: 'grid',
    tourVer: 0,
    schemaVer: CURRENT_SCHEMA_VER,
  };
}

export function purgeExpiredTrash(state: DompetkuState): DompetkuState {
  const cutoff = Date.now() - TRASH_RETENTION_MS;
  const filtered = state.trash.filter((item) => item.deletedAt >= cutoff);
  if (filtered.length === state.trash.length) return state;
  return { ...state, trash: filtered };
}

export function processDueRecurring(state: DompetkuState): {
  state: DompetkuState;
  generatedCount: number;
} {
  const nowDate = today();
  let generatedCount = 0;
  const newTxs: Tx[] = [];
  const nextRecurring = state.recurring.map((rule) => {
    if (!rule.active || !rule.nextDate) return rule;
    let cursor = rule.nextDate;
    let guard = 0;
    while (cursor <= nowDate && guard < 60) {
      const exists =
        state.tx.some((t) => t.recId === rule.id && t.date === cursor) ||
        newTxs.some((t) => t.recId === rule.id && t.date === cursor);
      if (!exists) {
        newTxs.push({
          id: uid('t'),
          type: rule.type,
          cat: rule.cat,
          amt: rule.amt,
          note: rule.note || 'Transaksi berulang',
          date: cursor,
          w: rule.w,
          ...(rule.type === 'tf' && rule.w2 ? { w2: rule.w2 } : {}),
          recId: rule.id,
        });
        generatedCount++;
      }
      cursor = addFreqDate(cursor, rule.freq);
      guard++;
    }
    if (cursor === rule.nextDate) return rule;
    return { ...rule, nextDate: cursor };
  });

  if (generatedCount === 0 && nextRecurring.every((r, idx) => r === state.recurring[idx])) {
    return { state, generatedCount: 0 };
  }

  return {
    state: {
      ...state,
      tx: [...state.tx, ...newTxs],
      recurring: nextRecurring,
    },
    generatedCount,
  };
}

export function migrateState(raw: unknown): DompetkuState {
  const base = createDefaultState();
  if (!raw || typeof raw !== 'object') {
    return base;
  }

  const r = raw as Record<string, any>;

  const wallets = Array.isArray(r.wallets) && r.wallets.length > 0
    ? r.wallets.map((w: any) => ({
        id: String(w.id || uid('w')),
        name: String(w.name || 'Dompet'),
        icon: String(w.icon || '👛'),
        cur: w.cur || 'IDR',
      }))
    : base.wallets;

  const antam = Number(r.antam) || 0;
  const legacyGram = Number(r.gram) || 0;
  let goldLots = Array.isArray(r.goldLots) ? r.goldLots : [];

  // Migrate legacy single gram field into an initial gold lot once
  if (!Array.isArray(r.goldLots) && legacyGram > 0) {
    goldLots = [
      {
        id: uid('gl'),
        date: today(),
        grams: legacyGram,
        pricePerGram: antam > 0 ? antam : 0,
        note: 'Migrasi kepemilikan emas awal',
      },
    ];
  }

  const totalGoldGram =
    goldLots.length > 0
      ? goldLots.reduce((acc: number, lot: any) => acc + (Number(lot.grams) || 0), 0)
      : legacyGram;

  const migrated: DompetkuState = {
    tx: Array.isArray(r.tx) ? r.tx : base.tx,
    cats: Array.isArray(r.cats) ? r.cats : base.cats,
    wallets,
    bud: r.bud && typeof r.bud === 'object' ? r.bud : {},
    goals: Array.isArray(r.goals) ? r.goals : [],
    debts: Array.isArray(r.debts) ? r.debts : [],
    bills: Array.isArray(r.bills) ? r.bills : [],
    pin: r.pin ?? '',
    fail: Number(r.fail) || 0,
    until: Number(r.until) || 0,
    antam,
    gram: totalGoldGram,
    hide: Boolean(r.hide),
    kurs: r.kurs && typeof r.kurs === 'object' ? r.kurs : undefined,
    tour: Number(r.tour) || 0,

    // Phase 1
    theme: r.theme || 'auto',
    accent: typeof r.accent === 'string' && r.accent ? r.accent : base.accent,
    sound: r.sound === undefined ? true : Boolean(r.sound),
    recurring: Array.isArray(r.recurring) ? r.recurring : [],
    templates: Array.isArray(r.templates) ? r.templates : base.templates,
    trash: Array.isArray(r.trash) ? r.trash : [],

    // Phase 2
    notif: {
      ...base.notif,
      ...(r.notif && typeof r.notif === 'object' ? r.notif : {}),
    },
    bio: {
      ...base.bio,
      ...(r.bio && typeof r.bio === 'object' ? r.bio : {}),
    },

    // Phase 3
    ef: {
      targetMonths: Number(r.ef?.targetMonths) || 6,
      manualMonthlyExpense: Number(r.ef?.manualMonthlyExpense) || 0,
      walletIds: Array.isArray(r.ef?.walletIds)
        ? r.ef.walletIds
        : wallets.map((w: { id: string }) => w.id).slice(0, 1),
    },
    goldLots,
    zakat: Array.isArray(r.zakat) ? r.zakat : [],

    // Phase 4
    widgetSlots: Array.isArray(r.widgetSlots)
      ? r.widgetSlots
      : (Array.isArray(r.templates) ? r.templates : base.templates)
          .slice(0, 4)
          .map((t: { id: string }) => t.id),
    widgetStyle: r.widgetStyle === 'bar' ? 'bar' : 'grid',
    tourVer: Number(r.tourVer) || 0,
    schemaVer: CURRENT_SCHEMA_VER,
  };

  return purgeExpiredTrash(migrated);
}

export function loadState(): { state: DompetkuState; generatedRecurring: number } {
  try {
    const rawStr = localStorage.getItem(STORAGE_KEY);
    const parsed = rawStr ? JSON.parse(rawStr) : null;
    const migrated = migrateState(parsed);
    const { state, generatedCount } = processDueRecurring(migrated);
    return { state, generatedRecurring: generatedCount };
  } catch {
    return { state: createDefaultState(), generatedRecurring: 0 };
  }
}

export function saveState(state: DompetkuState): void {
  try {
    const clean = purgeExpiredTrash(state);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Handle storage quota gracefully
  }
}
