import type { Category, Tx, TxType } from '../types';
import { pad } from './format';

export interface ParsedCsv {
  headers: string[];
  rows: string[][];
  delimiter: string;
}

export interface CsvColumnMapping {
  dateCol: number;
  noteCol: number;
  amountCol: number; // single amount column (used if debitCol/creditCol == -1)
  debitCol: number; // -1 if unused
  creditCol: number; // -1 if unused
  typeCol: number; // -1 if unused (optional 'DB'/'CR'/'MASUK'/'KELUAR')
}

export interface CsvPreviewRow {
  idx: number;
  date: string;
  note: string;
  type: TxType;
  amt: number;
  cat: string;
  isDuplicate: boolean;
  selected: boolean;
}

export function parseCsvText(text: string): ParsedCsv {
  const clean = text.replace(/^\uFEFF/, '').trim();
  if (!clean) return { headers: [], rows: [], delimiter: ',' };

  const firstLines = clean.split(/\r?\n/).slice(0, 5).join('\n');
  const counts = {
    ';': (firstLines.match(/;/g) || []).length,
    ',': (firstLines.match(/,/g) || []).length,
    '\t': (firstLines.match(/\t/g) || []).length,
  };
  const delimiter =
    counts[';'] > counts[','] && counts[';'] >= counts['\t']
      ? ';'
      : counts['\t'] > counts[',']
        ? '\t'
        : ',';

  const matrix: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field.trim());
      if (row.some((c) => c !== '')) matrix.push(row);
      row = [];
      field = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field.trim());
      if (row.some((c) => c !== '')) matrix.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  row.push(field.trim());
  if (row.some((c) => c !== '')) matrix.push(row);

  if (matrix.length === 0) return { headers: [], rows: [], delimiter };
  const [headers, ...rows] = matrix;
  return { headers, rows, delimiter };
}

export function detectColumns(headers: string[]): CsvColumnMapping {
  const low = headers.map((h) => h.toLowerCase());
  const findIdx = (patterns: RegExp[]) =>
    low.findIndex((h) => patterns.some((p) => p.test(h)));

  const dateCol = Math.max(0, findIdx([/tgl|tanggal|date|waktu/]));
  const noteCol = Math.max(
    0,
    findIdx([/ket|keterangan|uraian|deskripsi|catatan|memo|desc|berita/])
  );
  const debitCol = findIdx([/debit|keluar|tarik|dr\b/]);
  const creditCol = findIdx([/kredit|credit|masuk|setor|cr\b/]);
  const amountCol = findIdx([/nominal|jumlah|amount|nilai|mutasi/]);
  const typeCol = findIdx([/jenis|tipe|type|dk|d\/k|arus/]);

  return {
    dateCol,
    noteCol: noteCol === dateCol && headers.length > 1 ? 1 : noteCol,
    amountCol: amountCol >= 0 ? amountCol : headers.length > 2 ? 2 : 0,
    debitCol,
    creditCol,
    typeCol,
  };
}

export function parseIndonesianDate(raw: string): string | null {
  const s = raw.trim().split(/\s+/)[0];
  if (!s) return null;

  // YYYY-MM-DD or YYYY/MM/DD
  let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (m) {
    return `${m[1]}-${pad(+m[2])}-${pad(+m[3])}`;
  }

  // DD/MM/YYYY or DD-MM-YYYY
  m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/);
  if (m) {
    const year = m[3].length === 2 ? `20${m[3]}` : m[3];
    const d = +m[1];
    const mo = +m[2];
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      return `${year}-${pad(mo)}-${pad(d)}`;
    }
  }

  // DD/MM (assume current year)
  m = s.match(/^(\d{1,2})[-/](\d{1,2})$/);
  if (m) {
    const y = new Date().getFullYear();
    return `${y}-${pad(+m[2])}-${pad(+m[1])}`;
  }

  return null;
}

export function parseIndonesianAmount(raw: string): number {
  if (!raw) return 0;
  let s = raw.replace(/[RpIDR\s]/gi, '').trim();
  if (!s) return 0;

  let neg = false;
  if (s.startsWith('(') && s.endsWith(')')) {
    neg = true;
    s = s.slice(1, -1);
  }
  if (s.startsWith('-')) {
    neg = true;
    s = s.slice(1);
  }

  // Determine decimal separator:
  // Case "150.000,00" -> dot thousand, comma decimal
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s)) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(s)) {
    // Case "150,000.00" -> comma thousand, dot decimal
    s = s.replace(/,/g, '');
  } else if (/^\d+,\d{1,2}$/.test(s)) {
    s = s.replace(',', '.');
  } else {
    s = s.replace(/,/g, '');
  }

  const val = parseFloat(s);
  if (!Number.isFinite(val)) return 0;
  return neg ? -val : val;
}

export function guessCategory(note: string, type: TxType, cats: Category[]): string {
  const n = note.toLowerCase();
  if (type === 'in') {
    if (/gaji|salary|payroll|thr|bonus|tunjangan/.test(n)) return 'gaji';
    return 'side';
  }
  if (type === 'tf') return '';

  const findCat = (keywords: RegExp, fallbackIdx: number) => {
    const byName = cats.find((c) => keywords.test(c.name.toLowerCase()));
    if (byName) return byName.id;
    return cats[fallbackIdx]?.id || cats[0]?.id || 'c1';
  };

  if (
    /makan|minum|kopi|coffee|resto|warung|warteg|gofood|grabfood|shopeefood|indomaret|alfamart|supermarket|bakso|nasi|mie|kafe|cafe|starbucks|roti/.test(
      n
    )
  ) {
    return findCat(/makan|kuliner|food|belanja/, 0);
  }
  if (
    /gojek|grab|maxim|uber|bensin|pertamina|shell|spbu|parkir|tol|kai|krl|mrt|tj|transjakarta|tiket|ojek|service|motor|mobil/.test(
      n
    )
  ) {
    return findCat(/transport|kendaraan|jalan/, 1);
  }
  if (
    /netflix|spotify|youtube|bioskop|xxi|cgv|game|steam|playstation|shopee|tokopedia|lazada|blibli|liburan|hotel|hiburan/.test(
      n
    )
  ) {
    return findCat(/hiburan|belanja|lifestyle/, 2);
  }
  if (
    /pln|listrik|token|pdam|air|internet|indihome|biznet|telkom|telkomsel|xl|indosat|puls|paket data|bpjs|asuransi|cicilan|kpr|sewa|kos|pajak/.test(
      n
    )
  ) {
    return findCat(/tagihan|utilitas|rutin/, 3);
  }

  return cats[0]?.id || 'c1';
}

export function buildCsvPreview(
  rows: string[][],
  mapping: CsvColumnMapping,
  walletId: string,
  cats: Category[],
  existingTx: Tx[]
): CsvPreviewRow[] {
  const result: CsvPreviewRow[] = [];

  rows.forEach((cols, idx) => {
    const rawDate = cols[mapping.dateCol] || '';
    const date = parseIndonesianDate(rawDate);
    if (!date) return;

    const note = (cols[mapping.noteCol] || '').trim();
    let type: TxType = 'out';
    let amt = 0;

    if (mapping.debitCol >= 0 || mapping.creditCol >= 0) {
      const deb = mapping.debitCol >= 0 ? Math.abs(parseIndonesianAmount(cols[mapping.debitCol] || '')) : 0;
      const cre = mapping.creditCol >= 0 ? Math.abs(parseIndonesianAmount(cols[mapping.creditCol] || '')) : 0;
      if (cre > 0 && deb === 0) {
        type = 'in';
        amt = cre;
      } else if (deb > 0) {
        type = 'out';
        amt = deb;
      } else if (cre > 0) {
        type = 'in';
        amt = cre;
      }
    } else {
      const rawAmt = parseIndonesianAmount(cols[mapping.amountCol] || '');
      amt = Math.abs(rawAmt);
      if (mapping.typeCol >= 0) {
        const tp = (cols[mapping.typeCol] || '').toLowerCase();
        if (/^(cr|kredit|credit|k|in|masuk|\+)$/.test(tp) || /kredit|masuk/.test(tp)) {
          type = 'in';
        } else {
          type = 'out';
        }
      } else {
        type = rawAmt > 0 && /\+|kredit|cr/i.test(cols[mapping.amountCol] || '') ? 'in' : rawAmt < 0 ? 'out' : 'out';
        // If signed column has positive and negative values
        if (rawAmt > 0 && rows.some((r) => parseIndonesianAmount(r[mapping.amountCol] || '') < 0)) {
          type = 'in';
        }
      }
    }

    if (!(amt > 0)) return;

    const normalizedNote = note.toLowerCase().replace(/\s+/g, ' ');
    const isDuplicate = existingTx.some((t) => {
      if (t.date !== date || Math.round(t.amt) !== Math.round(amt)) return false;
      if ((t.w || 'w1') === walletId) return true;
      const existingNote = (t.note || '').toLowerCase().replace(/\s+/g, ' ');
      return normalizedNote && existingNote && existingNote === normalizedNote;
    });

    result.push({
      idx,
      date,
      note: note || 'Mutasi bank',
      type,
      amt: Math.round(amt),
      cat: guessCategory(note, type, cats),
      isDuplicate,
      selected: !isDuplicate,
    });
  });

  return result;
}

export const SAMPLE_CSV_CONTENT = `Tanggal,Keterangan,Debit,Kredit
2026-12-01,Gaji Bulanan PT Nusantara,0,8500000
2026-12-02,GOFOOD Makan Siang Ayam Bakar,45000,0
2026-12-03,SPBU Pertamina Pertamax,100000,0
2026-12-05,PLN Token Listrik Rumah,250000,0
2026-12-07,Netflix Langganan Bulanan,186000,0
2026-12-10,Transfer Masuk Bonus Proyek,0,1200000
`;
