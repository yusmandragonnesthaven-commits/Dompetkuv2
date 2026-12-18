import React, { useMemo, useState } from 'react';
import { AlertTriangle, Check, Download, FileSpreadsheet, Upload } from 'lucide-react';
import type { DompetkuState, Tx } from '../types';
import { INC_CATS, fmtCur, uid, walletCurrency } from '../utils/format';
import {
  SAMPLE_CSV_CONTENT,
  buildCsvPreview,
  detectColumns,
  parseCsvText,
  type CsvColumnMapping,
} from '../utils/csvImport';
import { downloadBlob } from '../utils/capacitorBridge';
import { playSound } from '../utils/sound';

interface CsvImportViewProps {
  state: DompetkuState;
  onImportTxs: (txs: Tx[]) => void;
  onDone: () => void;
}

export const CsvImportView: React.FC<CsvImportViewProps> = ({
  state,
  onImportTxs,
  onDone,
}) => {
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<CsvColumnMapping>({
    dateCol: 0,
    noteCol: 1,
    amountCol: 2,
    debitCol: -1,
    creditCol: -1,
    typeCol: -1,
  });
  const [walletId, setWalletId] = useState(state.wallets[0]?.id || 'w1');
  const [overrides, setOverrides] = useState<
    Record<number, { selected?: boolean; cat?: string }>
  >({});

  const loadCsvContent = (text: string) => {
    const parsed = parseCsvText(text);
    setHeaders(parsed.headers);
    setRows(parsed.rows);
    if (parsed.headers.length > 0) {
      setMapping(detectColumns(parsed.headers));
    }
    setOverrides({});
    playSound('tap');
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => loadCsvContent(String(reader.result || ''));
    reader.readAsText(file);
  };

  const previewRows = useMemo(() => {
    if (rows.length === 0) return [];
    return buildCsvPreview(rows, mapping, walletId, state.cats, state.tx).map((r) => ({
      ...r,
      selected: overrides[r.idx]?.selected ?? r.selected,
      cat: overrides[r.idx]?.cat ?? r.cat,
    }));
  }, [rows, mapping, walletId, state.cats, state.tx, overrides]);

  const selectedRows = previewRows.filter((r) => r.selected);
  const dupCount = previewRows.filter((r) => r.isDuplicate).length;
  const walCur = walletCurrency(walletId, state.wallets);

  const handleConfirmImport = () => {
    if (selectedRows.length === 0) return;
    const txs: Tx[] = selectedRows.map((r) => ({
      id: uid('t'),
      type: r.type,
      cat: r.cat,
      amt: r.amt,
      note: r.note,
      date: r.date,
      w: walletId,
    }));
    playSound('cash');
    onImportTxs(txs);
    onDone();
  };

  return (
    <div className="space-y-3">
      <div className="dm-card p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold m-0 flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5" style={{ color: 'var(--ac)' }} />
              Impor Mutasi Bank (CSV)
            </h3>
            <p className="text-xs m-0 mt-1" style={{ color: 'var(--mu)' }}>
              Pilih kolom CSV, deteksi transaksi duplikat otomatis, dan tebak kategori offline.
            </p>
          </div>
          <button
            type="button"
            onClick={() => downloadBlob('contoh-mutasi.csv', SAMPLE_CSV_CONTENT, 'text/csv')}
            className="dm-btn-ghost text-xs shrink-0"
          >
            <Download className="w-3.5 h-3.5" /> Contoh CSV
          </button>
        </div>

        <label className="dm-btn-primary w-full cursor-pointer">
          <Upload className="w-4 h-4" /> Pilih File Mutasi (.csv)
          <input type="file" accept=".csv,.txt,text/csv" onChange={handleFile} className="hidden" />
        </label>
      </div>

      {headers.length > 0 && (
        <>
          {/* Pemetaan Kolom */}
          <div className="dm-card p-4 space-y-3">
            <h3 className="text-sm font-bold m-0">1. Pilih Kolom &amp; Dompet Tujuan</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div>
                <label className="block mb-1" style={{ color: 'var(--mu)' }}>
                  Dompet Tujuan
                </label>
                <select
                  value={walletId}
                  onChange={(e) => setWalletId(e.target.value)}
                  className="dm-input text-xs"
                >
                  {state.wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.icon} {w.name} ({w.cur || 'IDR'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block mb-1" style={{ color: 'var(--mu)' }}>
                  Kolom Tanggal
                </label>
                <select
                  value={mapping.dateCol}
                  onChange={(e) => setMapping({ ...mapping, dateCol: Number(e.target.value) })}
                  className="dm-input text-xs"
                >
                  {headers.map((h, i) => (
                    <option key={i} value={i}>
                      {i + 1}. {h || `Kolom ${i + 1}`}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block mb-1" style={{ color: 'var(--mu)' }}>
                  Kolom Keterangan / Catatan
                </label>
                <select
                  value={mapping.noteCol}
                  onChange={(e) => setMapping({ ...mapping, noteCol: Number(e.target.value) })}
                  className="dm-input text-xs"
                >
                  {headers.map((h, i) => (
                    <option key={i} value={i}>
                      {i + 1}. {h || `Kolom ${i + 1}`}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block mb-1" style={{ color: 'var(--mu)' }}>
                  Kolom Debit (Keluar, opsional)
                </label>
                <select
                  value={mapping.debitCol}
                  onChange={(e) => setMapping({ ...mapping, debitCol: Number(e.target.value) })}
                  className="dm-input text-xs"
                >
                  <option value={-1}>— Tidak pakai kolom Debit terpisah —</option>
                  {headers.map((h, i) => (
                    <option key={i} value={i}>
                      {i + 1}. {h || `Kolom ${i + 1}`}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block mb-1" style={{ color: 'var(--mu)' }}>
                  Kolom Kredit (Masuk, opsional)
                </label>
                <select
                  value={mapping.creditCol}
                  onChange={(e) => setMapping({ ...mapping, creditCol: Number(e.target.value) })}
                  className="dm-input text-xs"
                >
                  <option value={-1}>— Tidak pakai kolom Kredit terpisah —</option>
                  {headers.map((h, i) => (
                    <option key={i} value={i}>
                      {i + 1}. {h || `Kolom ${i + 1}`}
                    </option>
                  ))}
                </select>
              </div>

              {mapping.debitCol < 0 && mapping.creditCol < 0 && (
                <>
                  <div>
                    <label className="block mb-1" style={{ color: 'var(--mu)' }}>
                      Kolom Nominal Tunggal
                    </label>
                    <select
                      value={mapping.amountCol}
                      onChange={(e) =>
                        setMapping({ ...mapping, amountCol: Number(e.target.value) })
                      }
                      className="dm-input text-xs"
                    >
                      {headers.map((h, i) => (
                        <option key={i} value={i}>
                          {i + 1}. {h || `Kolom ${i + 1}`}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block mb-1" style={{ color: 'var(--mu)' }}>
                      Kolom Tipe (DB/CR, opsional)
                    </label>
                    <select
                      value={mapping.typeCol}
                      onChange={(e) => setMapping({ ...mapping, typeCol: Number(e.target.value) })}
                      className="dm-input text-xs"
                    >
                      <option value={-1}>— Deteksi dari tanda +/- —</option>
                      {headers.map((h, i) => (
                        <option key={i} value={i}>
                          {i + 1}. {h || `Kolom ${i + 1}`}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Pratinjau */}
          <div className="dm-card p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold m-0">
                2. Pratinjau ({selectedRows.length} dari {previewRows.length} baris dipilih)
              </h3>
              {dupCount > 0 && (
                <span
                  className="text-xs font-semibold inline-flex items-center gap-1"
                  style={{ color: 'var(--warn)' }}
                >
                  <AlertTriangle className="w-3.5 h-3.5" /> {dupCount} dugaan duplikat dilewati
                </span>
              )}
            </div>

            {previewRows.length === 0 ? (
              <div className="text-sm text-center py-6" style={{ color: 'var(--mu)' }}>
                Tidak ada baris transaksi valid. Periksa pemetaan kolom tanggal &amp; nominal.
              </div>
            ) : (
              <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                {previewRows.map((row) => {
                  const catOptions = row.type === 'in' ? INC_CATS : state.cats;
                  return (
                    <div
                      key={row.idx}
                      className="p-2.5 rounded-xl border flex flex-col sm:flex-row sm:items-center gap-2"
                      style={{
                        borderColor: row.isDuplicate ? 'var(--warn)' : 'var(--bd)',
                        background: 'var(--ip)',
                        opacity: row.selected ? 1 : 0.6,
                      }}
                    >
                      <label className="flex items-start gap-2.5 flex-1 min-w-0 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={row.selected}
                          onChange={(e) =>
                            setOverrides((prev) => ({
                              ...prev,
                              [row.idx]: { ...prev[row.idx], selected: e.target.checked },
                            }))
                          }
                          className="mt-1 w-4 h-4 accent-[var(--ac)] shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-bold truncate">{row.note}</div>
                          <div className="text-[11px]" style={{ color: 'var(--mu)' }}>
                            {row.date}
                            {row.isDuplicate ? ' · Kemungkinan duplikat' : ''}
                          </div>
                        </div>
                      </label>

                      <div className="flex items-center justify-between sm:justify-end gap-2 pl-6 sm:pl-0">
                        <select
                          value={row.cat}
                          onChange={(e) =>
                            setOverrides((prev) => ({
                              ...prev,
                              [row.idx]: { ...prev[row.idx], cat: e.target.value },
                            }))
                          }
                          className="dm-input text-xs py-1 px-2 min-h-[34px] w-32"
                        >
                          {catOptions.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.icon} {c.name}
                            </option>
                          ))}
                        </select>
                        <div
                          className="text-xs font-bold mono amt shrink-0"
                          style={{ color: row.type === 'in' ? 'var(--in)' : 'var(--out)' }}
                        >
                          {row.type === 'in' ? '+' : '-'}
                          {fmtCur(row.amt, walCur)}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              disabled={selectedRows.length === 0}
              onClick={handleConfirmImport}
              className="dm-btn-primary w-full disabled:opacity-50"
            >
              <Check className="w-4 h-4" /> Impor {selectedRows.length} Transaksi Terpilih
            </button>
          </div>
        </>
      )}
    </div>
  );
};
