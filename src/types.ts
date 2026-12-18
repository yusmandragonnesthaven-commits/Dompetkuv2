export type TxType = 'in' | 'out' | 'tf';

export type ThemeId =
  | 'auto'
  | 'ios'
  | 'win7'
  | 'pastel'
  | 'glass'
  | 'clay'
  | 'bento'
  | 'aurora';

export type RecFreq = 'daily' | 'weekly' | 'monthly' | 'yearly';

export type CurrencyCode =
  | 'IDR'
  | 'USD'
  | 'EUR'
  | 'SGD'
  | 'MYR'
  | 'JPY'
  | 'SAR'
  | 'AUD'
  | 'GBP'
  | 'CNY';

export interface Tx {
  id: string;
  type: TxType;
  cat: string;
  amt: number;
  amt2?: number; // destination amount if cross-currency transfer
  note: string;
  date: string; // YYYY-MM-DD
  w: string;
  w2?: string;
  receipt?: string; // compressed base64 data URL
  recId?: string; // originating recurring rule ID
}

export interface Category {
  id: string;
  name: string;
  icon: string;
}

export interface Wallet {
  id: string;
  name: string;
  icon: string;
  cur?: CurrencyCode;
}

export interface Goal {
  id: string;
  name: string;
  target: number;
  saved: number;
}

export interface Debt {
  id: string;
  dir: 'in' | 'out';
  who: string;
  amt: number;
  paid: number;
  due: string;
  note: string;
}

export interface Bill {
  id: string;
  name: string;
  amt: number;
  day: number;
  cat: string;
  w: string;
  last: string; // YYYY-MM
}

export interface PinRecord {
  s: string;
  h: string;
}

export interface KursData {
  at: number;
  r: Record<string, number>;
}

export interface RecurringTx {
  id: string;
  type: TxType;
  cat: string;
  amt: number;
  note: string;
  w: string;
  w2?: string;
  freq: RecFreq;
  nextDate: string; // YYYY-MM-DD
  active: boolean;
}

export interface QuickTemplate {
  id: string;
  name: string;
  icon: string;
  type: TxType;
  cat: string;
  amt: number;
  note: string;
  w: string;
  w2?: string;
}

export type TrashKind =
  | 'tx'
  | 'bills'
  | 'debts'
  | 'goals'
  | 'cats'
  | 'wallets'
  | 'recurring'
  | 'templates'
  | 'goldLots'
  | 'zakat';

export interface TrashItem {
  id: string;
  kind: TrashKind;
  data: any;
  deletedAt: number;
  label: string;
}

export interface NotifConfig {
  enabled: boolean;
  billH3: boolean;
  billH1: boolean;
  debtDue: boolean;
  dailyReminder: boolean;
  dailyTime: string; // HH:mm
}

export interface BioConfig {
  enabled: boolean;
  credId?: string;
}

export interface EmergencyFundConfig {
  targetMonths: number;
  manualMonthlyExpense: number;
  walletIds: string[];
}

export interface GoldLot {
  id: string;
  date: string;
  grams: number;
  pricePerGram: number;
  note?: string;
}

export type ZakatKind = 'mal' | 'penghasilan' | 'fitrah' | 'sedekah' | 'infak';

export interface ZakatEntry {
  id: string;
  date: string;
  kind: ZakatKind;
  amt: number;
  note: string;
  w?: string;
}

export interface DompetkuState {
  // Original keys preserved identically
  tx: Tx[];
  cats: Category[];
  wallets: Wallet[];
  bud: Record<string, number>;
  goals: Goal[];
  debts: Debt[];
  bills: Bill[];
  pin: string | PinRecord;
  fail: number;
  until: number;
  antam: number;
  gram: number;
  hide: boolean;
  kurs?: KursData;
  tour?: number;

  // Phase 1
  theme: ThemeId;
  accent: string;
  sound: boolean;
  recurring: RecurringTx[];
  templates: QuickTemplate[];
  trash: TrashItem[];

  // Phase 2
  notif: NotifConfig;
  bio: BioConfig;

  // Phase 3
  ef: EmergencyFundConfig;
  goldLots: GoldLot[];
  zakat: ZakatEntry[];

  // Phase 4
  widgetSlots: string[];
  widgetStyle: 'grid' | 'bar';
  tourVer: number;
  schemaVer: number;
}

export type ViewId =
  | 'home'
  | 'hist'
  | 'bill'
  | 'menu'
  | 'debt'
  | 'goal'
  | 'cat'
  | 'kurs'
  | 'set'
  | 'rec'
  | 'trash'
  | 'csv'
  | 'report'
  | 'ef'
  | 'zakat'
  | 'widget';
