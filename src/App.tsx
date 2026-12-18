import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CalendarClock,
  Eye,
  EyeOff,
  Home,
  LayoutGrid,
  Lock,
  Plus,
  ReceiptText,
} from 'lucide-react';
import type {
  Bill,
  Category,
  CurrencyCode,
  Debt,
  DompetkuState,
  EmergencyFundConfig,
  Goal,
  GoldLot,
  QuickTemplate,
  RecurringTx,
  TrashItem,
  TrashKind,
  Tx,
  ViewId,
  Wallet,
  ZakatEntry,
} from './types';
import {
  CURRENT_TOUR_VER,
  loadState,
  processDueRecurring,
  saveState,
} from './storage';
import { applyTheme } from './themes';
import {
  catOf,
  mk,
  rp,
  toIdr,
  today,
  uid,
  walletCurrency,
} from './utils/format';
import { playSound, setSoundEnabled } from './utils/sound';
import {
  subscribeDeepLink,
  syncScheduledNotifications,
  syncWidgetData,
} from './utils/capacitorBridge';
import { LockScreen } from './components/LockScreen';
import { TourOverlay } from './components/TourOverlay';
import { TxModal } from './components/TxModal';
import { TxDetailModal } from './components/TxDetailModal';
import { HomeView } from './views/HomeView';
import { HistoryView } from './views/HistoryView';
import { BillsView, RecurringView } from './views/BillsAndRecurringView';
import { CatWalletView, DebtView, GoalView } from './views/FinanceToolsViews';
import { KursGoldView } from './views/KursGoldView';
import { CsvImportView } from './views/CsvImportView';
import { ReportView } from './views/ReportView';
import { EmergencyFundView, ZakatView } from './views/WealthView';
import { TrashView, WidgetView } from './views/TrashAndWidgetViews';
import { SettingsView } from './views/SettingsView';
import { MenuView } from './views/MenuView';

const VIEW_TITLES: Record<ViewId, string> = {
  home: 'Beranda',
  hist: 'Riwayat',
  bill: 'Tagihan Rutin',
  menu: 'Menu',
  debt: 'Utang & Piutang',
  goal: 'Target Tabungan',
  cat: 'Kategori & Dompet',
  kurs: 'Kurs & Emas',
  set: 'Pengaturan',
  rec: 'Transaksi Berulang',
  trash: 'Tempat Sampah',
  csv: 'Impor CSV Bank',
  report: 'Laporan Tahunan',
  ef: 'Dana Darurat',
  zakat: 'Zakat & Sedekah',
  widget: 'Widget Layar Utama',
};

const ROOT_VIEWS: ViewId[] = ['home', 'hist', 'bill', 'menu'];

export default function App() {
  const initialLoad = useRef(loadState());
  const [state, setState] = useState<DompetkuState>(initialLoad.current.state);
  const [view, setView] = useState<ViewId>('home');
  const [locked, setLocked] = useState<boolean>(() => Boolean(initialLoad.current.state.pin));
  const [tourMode, setTourMode] = useState<'none' | 'full' | 'mini'>('none');

  // Modals
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Tx | null>(null);
  const [presetTemplate, setPresetTemplate] = useState<QuickTemplate | null>(null);
  const [detailTx, setDetailTx] = useState<Tx | null>(null);
  const [loadingKurs, setLoadingKurs] = useState(false);

  // Toast with optional Undo
  const [toastData, setToastData] = useState<{
    msg: string;
    undo?: () => void;
  } | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const showToast = useCallback((msg: string, undo?: () => void) => {
    setToastData({ msg, undo });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(
      () => setToastData(null),
      undo ? 6000 : 3200
    );
  }, []);

  // Persist to localStorage('dompetku') whenever state changes
  useEffect(() => {
    saveState(state);
    setSoundEnabled(state.sound);
    applyTheme(state.theme, state.accent);
    document.body.classList.toggle('hide-amounts', state.hide);
  }, [state]);

  // Listen to OS dark mode changes when theme === 'auto'
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return;
    const onChange = () => applyTheme(state.theme, state.accent);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, [state.theme, state.accent]);

  // Notify if recurring transactions generated at startup
  useEffect(() => {
    if (initialLoad.current.generatedRecurring > 0) {
      showToast(
        `${initialLoad.current.generatedRecurring} transaksi berulang dicatat otomatis`
      );
    }
  }, [showToast]);

  // Sync Capacitor LocalNotifications & Home Screen Widget preferences
  useEffect(() => {
    syncScheduledNotifications(state.bills, state.debts, state.notif);
  }, [state.bills, state.debts, state.notif]);

  useEffect(() => {
    syncWidgetData(state.templates, state.widgetSlots, state.widgetStyle);
  }, [state.templates, state.widgetSlots, state.widgetStyle]);

  // Tour check helper
  const evaluateTour = useCallback((s: DompetkuState) => {
    if (!s.tour && !s.tourVer) {
      setTourMode('full');
    } else if (s.tour === 1 && s.tourVer < CURRENT_TOUR_VER) {
      setTourMode('mini');
    }
  }, []);

  useEffect(() => {
    if (!initialLoad.current.state.pin) {
      evaluateTour(initialLoad.current.state);
    }
  }, [evaluateTour]);

  // Auto-lock on background (>30s) or idle (>120s)
  useEffect(() => {
    let hiddenAt = 0;
    const onVis = () => {
      if (document.hidden) {
        hiddenAt = Date.now();
      } else if (hiddenAt && Date.now() - hiddenAt > 30000) {
        setState((prev) => {
          if (prev.pin) setLocked(true);
          return prev;
        });
      }
    };
    document.addEventListener('visibilitychange', onVis);

    let idleTimer: number | undefined;
    const armIdle = () => {
      if (idleTimer) window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => {
        setState((prev) => {
          if (prev.pin) setLocked(true);
          return prev;
        });
      }, 120000);
    };
    const events = ['pointerdown', 'keydown'] as const;
    events.forEach((ev) => document.addEventListener(ev, armIdle));
    armIdle();

    return () => {
      document.removeEventListener('visibilitychange', onVis);
      events.forEach((ev) => document.removeEventListener(ev, armIdle));
      if (idleTimer) window.clearTimeout(idleTimer);
    };
  }, []);

  // Kurs fetch
  const refreshKurs = useCallback(async () => {
    setLoadingKurs(true);
    try {
      const res = await fetch('https://open.er-api.com/v6/latest/USD');
      const json = await res.json();
      if (json.result === 'success' && json.rates) {
        setState((prev) => ({
          ...prev,
          kurs: { at: Date.now(), r: json.rates },
        }));
        playSound('cash');
        showToast('Kurs mata uang diperbarui');
      } else {
        throw new Error('Invalid');
      }
    } catch {
      playSound('error');
      showToast('Gagal memuat kurs. Periksa koneksi internet.');
    } finally {
      setLoadingKurs(false);
    }
  }, [showToast]);

  const navigate = useCallback(
    (next: ViewId) => {
      playSound('tap');
      setView(next);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (next === 'kurs' && (!state.kurs || Date.now() - state.kurs.at > 3600000)) {
        refreshKurs();
      }
    },
    [state.kurs, refreshKurs]
  );

  // Budget alert helper
  const checkBudgetAlert = useCallback(
    (tx: Tx, allTxs: Tx[], currentState: DompetkuState) => {
      if (tx.type !== 'out') return;
      const limit = currentState.bud[tx.cat];
      if (!(limit > 0)) return;
      const monthKey = mk(tx.date);
      const spent = allTxs
        .filter((x) => x.type === 'out' && x.cat === tx.cat && mk(x.date) === monthKey)
        .reduce(
          (acc, x) =>
            acc + toIdr(x.amt, walletCurrency(x.w || 'w1', currentState.wallets), currentState.kurs),
          0
        );
      if (spent >= limit) {
        const cName = catOf(tx, currentState.cats).name;
        window.setTimeout(() => showToast(`Anggaran ${cName} bulan ini terlewati!`), 100);
      }
    },
    [showToast]
  );

  // Quick 1-tap template execution
  const executeQuickTemplate = useCallback(
    (tpl: QuickTemplate) => {
      const txObj: Tx = {
        id: uid('t'),
        type: tpl.type,
        cat: tpl.cat,
        amt: tpl.amt,
        note: tpl.note || tpl.name,
        date: today(),
        w: tpl.w || state.wallets[0]?.id || 'w1',
        ...(tpl.type === 'tf' && tpl.w2 ? { w2: tpl.w2 } : {}),
      };
      setState((prev) => {
        const nextTxs = [...prev.tx, txObj];
        checkBudgetAlert(txObj, nextTxs, prev);
        return { ...prev, tx: nextTxs };
      });
      playSound('cash');
      showToast(`Tercatat: ${tpl.icon} ${tpl.name} (${rp(tpl.amt)})`, () => {
        setState((prev) => ({
          ...prev,
          tx: prev.tx.filter((t) => t.id !== txObj.id),
        }));
        playSound('restore');
      });
    },
    [state.wallets, checkBudgetAlert, showToast]
  );

  // Deep link handler for Home Screen Widget
  useEffect(() => {
    return subscribeDeepLink((tplId) => {
      const found = state.templates.find((t) => t.id === tplId);
      if (found) {
        setPresetTemplate(found);
        setEditingTx(null);
        setTxModalOpen(true);
      }
    });
  }, [state.templates]);

  // 30-day Trash soft-delete + Undo
  const moveToTrash = useCallback(
    (kind: TrashKind, id: string) => {
      let removedSnapshot: TrashItem | null = null;
      setState((prev) => {
        const arr = [...(prev[kind] as any[])];
        const idx = arr.findIndex((item) => item.id === id);
        if (idx < 0) return prev;
        const [removed] = arr.splice(idx, 1);

        let label = removed.name || removed.note || removed.who || 'Item';
        if (kind === 'tx') {
          label = `${removed.note || catOf(removed, prev.cats).name} (${rp(removed.amt)})`;
        } else if (kind === 'goldLots') {
          label = `Emas ${removed.grams} gr (${removed.date})`;
        } else if (kind === 'zakat') {
          label = `${removed.note} (${rp(removed.amt)})`;
        }

        const trashEntry: TrashItem = {
          id: uid('tr'),
          kind,
          data: removed,
          deletedAt: Date.now(),
          label,
        };
        removedSnapshot = trashEntry;

        const next: DompetkuState = {
          ...prev,
          [kind]: arr,
          trash: [...prev.trash, trashEntry],
        };

        if (kind === 'goldLots') {
          next.gram = arr.reduce((a, g) => a + (Number(g.grams) || 0), 0);
        }
        return next;
      });

      playSound('delete');
      showToast('Dipindahkan ke Tempat Sampah (30 hari)', () => {
        if (!removedSnapshot) return;
        const snap = removedSnapshot;
        setState((prev) => {
          const restoredArr = [...(prev[snap.kind] as any[]), snap.data];
          const next: DompetkuState = {
            ...prev,
            [snap.kind]: restoredArr,
            trash: prev.trash.filter((t) => t.id !== snap.id),
          };
          if (snap.kind === 'goldLots') {
            next.gram = restoredArr.reduce((a, g) => a + (Number(g.grams) || 0), 0);
          }
          return next;
        });
        playSound('restore');
      });
    },
    [showToast]
  );

  const restoreFromTrash = (trashId: string) => {
    setState((prev) => {
      const item = prev.trash.find((t) => t.id === trashId);
      if (!item) return prev;
      const arr = [...(prev[item.kind] as any[])];
      if (!arr.some((x) => x.id === item.data?.id)) {
        arr.push(item.data);
      }
      const next: DompetkuState = {
        ...prev,
        [item.kind]: arr,
        trash: prev.trash.filter((t) => t.id !== trashId),
      };
      if (item.kind === 'goldLots') {
        next.gram = arr.reduce((a, g) => a + (Number(g.grams) || 0), 0);
      }
      return next;
    });
    playSound('restore');
    showToast('Data berhasil dipulihkan');
  };

  const isSubView = !ROOT_VIEWS.includes(view);

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Header */}
      <header
        className="sticky top-0 z-30 backdrop-blur-md border-b"
        style={{
          background: 'var(--nav-bg)',
          borderColor: 'var(--bd)',
          paddingTop: 'env(safe-area-inset-top)',
        }}
      >
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            {isSubView && (
              <button
                type="button"
                onClick={() => navigate('menu')}
                className="w-10 h-10 -ml-2 rounded-xl flex items-center justify-center shrink-0"
                aria-label="Kembali ke Menu"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}
            <h1 className="text-lg sm:text-xl font-extrabold m-0 truncate">
              {VIEW_TITLES[view]}
            </h1>
          </div>

          {/* Desktop inline navigation */}
          <nav className="hidden md:flex items-center gap-5 text-sm font-semibold">
            {(
              [
                ['home', 'Beranda'],
                ['hist', 'Riwayat'],
                ['bill', 'Tagihan'],
                ['menu', 'Menu'],
              ] as const
            ).map(([id, label]) => {
              const active =
                view === id || (id === 'menu' && !ROOT_VIEWS.includes(view));
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => navigate(id)}
                  className="py-1.5 whitespace-nowrap transition-colors"
                  style={{
                    color: active ? 'var(--ac)' : 'var(--mu)',
                    borderBottom: active ? '2px solid var(--ac)' : '2px solid transparent',
                  }}
                >
                  {label}
                </button>
              );
            })}
          </nav>

          {/* Header Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                playSound('tap');
                setState((prev) => ({ ...prev, hide: !prev.hide }));
              }}
              className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ background: 'var(--ip)' }}
              aria-label={state.hide ? 'Tampilkan nominal' : 'Sembunyikan nominal'}
              title={state.hide ? 'Tampilkan nominal' : 'Sembunyikan nominal'}
            >
              {state.hide ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                if (state.pin) {
                  playSound('tap');
                  setLocked(true);
                } else {
                  showToast('Aktifkan PIN dulu di Pengaturan');
                }
              }}
              className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ background: 'var(--ip)' }}
              aria-label="Kunci aplikasi"
              title="Kunci aplikasi"
            >
              <Lock className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingTx(null);
                setPresetTemplate(null);
                setTxModalOpen(true);
              }}
              className="hidden md:inline-flex dm-btn-primary text-xs min-h-[40px] px-3.5"
            >
              <Plus className="w-4 h-4" /> Catat
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-3.5 sm:px-6 pt-4 pb-28 md:pb-12">
        {view === 'home' && (
          <HomeView
            state={state}
            onQuickTemplate={executeQuickTemplate}
            onAddTemplate={() => navigate('cat')}
            onNavigate={navigate}
          />
        )}

        {view === 'hist' && (
          <HistoryView
            state={state}
            onSelectTx={(tx) => setDetailTx(tx)}
            onDeleteTx={(id) => moveToTrash('tx', id)}
            onNavigate={navigate}
          />
        )}

        {view === 'bill' && (
          <BillsView
            state={state}
            onPayBill={(id) => {
              const curMonth = mk(today());
              const b = state.bills.find((x) => x.id === id);
              if (!b || b.last === curMonth) return;
              const newTx: Tx = {
                id: uid('t'),
                type: 'out',
                cat: b.cat,
                amt: b.amt,
                note: b.name,
                date: today(),
                w: b.w,
              };
              setState((prev) => ({
                ...prev,
                tx: [...prev.tx, newTx],
                bills: prev.bills.map((x) => (x.id === id ? { ...x, last: curMonth } : x)),
              }));
              playSound('cash');
              showToast(`${b.name} dibayar dan dicatat`);
            }}
            onAddBill={(bill: Bill) =>
              setState((prev) => ({ ...prev, bills: [...prev.bills, bill] }))
            }
            onDeleteBill={(id) => moveToTrash('bills', id)}
            onNavigate={navigate}
          />
        )}

        {view === 'menu' && <MenuView state={state} onNavigate={navigate} />}

        {view === 'debt' && (
          <DebtView
            state={state}
            onAddDebt={(d: Debt) =>
              setState((prev) => ({ ...prev, debts: [...prev.debts, d] }))
            }
            onPayDebt={(id, amount) => {
              setState((prev) => ({
                ...prev,
                debts: prev.debts.map((d) =>
                  d.id === id ? { ...d, paid: Math.min(d.amt, d.paid + amount) } : d
                ),
              }));
              showToast('Pembayaran cicilan dicatat');
            }}
            onDeleteDebt={(id) => moveToTrash('debts', id)}
            onSplitBill={(total, friends, note, cat, w) => {
              const each = Math.round(total / (friends.length + 1));
              const txObj: Tx = {
                id: uid('t'),
                type: 'out',
                cat,
                amt: total,
                note,
                date: today(),
                w,
              };
              const newDebts: Debt[] = friends.map((who) => ({
                id: uid('d'),
                dir: 'in',
                who,
                amt: each,
                paid: 0,
                due: '',
                note,
              }));
              setState((prev) => ({
                ...prev,
                tx: [...prev.tx, txObj],
                debts: [...prev.debts, ...newDebts],
              }));
              showToast(`Bagian per orang ${rp(each)}, dicatat sebagai piutang`);
            }}
          />
        )}

        {view === 'goal' && (
          <GoalView
            state={state}
            onAddGoal={(g: Goal) =>
              setState((prev) => ({ ...prev, goals: [...prev.goals, g] }))
            }
            onDepositGoal={(id, amt) => {
              setState((prev) => ({
                ...prev,
                goals: prev.goals.map((g) =>
                  g.id === id ? { ...g, saved: g.saved + amt } : g
                ),
              }));
              showToast('Setoran target tabungan disimpan');
            }}
            onDeleteGoal={(id) => moveToTrash('goals', id)}
          />
        )}

        {view === 'cat' && (
          <CatWalletView
            state={state}
            onUpdateBudget={(catId, val) =>
              setState((prev) => ({ ...prev, bud: { ...prev.bud, [catId]: val } }))
            }
            onAddCat={(c: Category) =>
              setState((prev) => ({ ...prev, cats: [...prev.cats, c] }))
            }
            onDeleteCat={(id) => moveToTrash('cats', id)}
            onAddWallet={(w: Wallet) =>
              setState((prev) => ({ ...prev, wallets: [...prev.wallets, w] }))
            }
            onUpdateWalletCur={(id, cur: CurrencyCode) =>
              setState((prev) => ({
                ...prev,
                wallets: prev.wallets.map((w) => (w.id === id ? { ...w, cur } : w)),
              }))
            }
            onDeleteWallet={(id) => moveToTrash('wallets', id)}
            onAddTemplate={(t: QuickTemplate) =>
              setState((prev) => ({ ...prev, templates: [...prev.templates, t] }))
            }
            onDeleteTemplate={(id) => moveToTrash('templates', id)}
          />
        )}

        {view === 'kurs' && (
          <KursGoldView
            state={state}
            loadingKurs={loadingKurs}
            onRefreshKurs={refreshKurs}
            onSetAntam={(val) => setState((prev) => ({ ...prev, antam: val }))}
            onAddGoldLot={(lot: GoldLot) =>
              setState((prev) => {
                const nextLots = [...prev.goldLots, lot];
                return {
                  ...prev,
                  goldLots: nextLots,
                  gram: nextLots.reduce((a, g) => a + g.grams, 0),
                };
              })
            }
            onDeleteGoldLot={(id) => moveToTrash('goldLots', id)}
          />
        )}

        {view === 'rec' && (
          <RecurringView
            state={state}
            onAddRecurring={(rule: RecurringTx) =>
              setState((prev) => {
                const { state: processed } = processDueRecurring({
                  ...prev,
                  recurring: [...prev.recurring, rule],
                });
                return processed;
              })
            }
            onToggleRecurring={(id) =>
              setState((prev) => ({
                ...prev,
                recurring: prev.recurring.map((r) =>
                  r.id === id ? { ...r, active: !r.active } : r
                ),
              }))
            }
            onDeleteRecurring={(id) => moveToTrash('recurring', id)}
            onProcessNow={() => {
              let count = 0;
              setState((prev) => {
                const res = processDueRecurring(prev);
                count = res.generatedCount;
                return res.state;
              });
              showToast(
                count > 0
                  ? `${count} transaksi berulang diproses`
                  : 'Semua jadwal berulang sudah mutakhir'
              );
            }}
          />
        )}

        {view === 'trash' && (
          <TrashView
            state={state}
            onRestore={restoreFromTrash}
            onPurgeOne={(id) => {
              setState((prev) => ({
                ...prev,
                trash: prev.trash.filter((t) => t.id !== id),
              }));
              playSound('delete');
              showToast('Dihapus permanen');
            }}
            onEmptyTrash={() => {
              setState((prev) => ({ ...prev, trash: [] }));
              playSound('delete');
              showToast('Tempat sampah dikosongkan');
            }}
          />
        )}

        {view === 'csv' && (
          <CsvImportView
            state={state}
            onImportTxs={(txs) => {
              setState((prev) => ({ ...prev, tx: [...prev.tx, ...txs] }));
              showToast(`${txs.length} transaksi mutasi berhasil diimpor`);
            }}
            onDone={() => navigate('hist')}
          />
        )}

        {view === 'report' && <ReportView state={state} onNotify={showToast} />}

        {view === 'ef' && (
          <EmergencyFundView
            state={state}
            onUpdateEf={(ef: EmergencyFundConfig) => setState((prev) => ({ ...prev, ef }))}
          />
        )}

        {view === 'zakat' && (
          <ZakatView
            state={state}
            onAddZakat={(entry: ZakatEntry, recordAsTx: boolean) => {
              setState((prev) => {
                const nextTxs = recordAsTx
                  ? [
                      ...prev.tx,
                      {
                        id: uid('t'),
                        type: 'out' as const,
                        cat: prev.cats[0]?.id || 'c1',
                        amt: entry.amt,
                        note: entry.note,
                        date: entry.date,
                        w: entry.w || prev.wallets[0]?.id || 'w1',
                      },
                    ]
                  : prev.tx;
                return {
                  ...prev,
                  zakat: [...prev.zakat, entry],
                  tx: nextTxs,
                };
              });
              showToast('Catatan zakat/sedekah disimpan');
            }}
            onDeleteZakat={(id) => moveToTrash('zakat', id)}
          />
        )}

        {view === 'widget' && (
          <WidgetView
            state={state}
            onUpdateWidget={(widgetSlots, widgetStyle) =>
              setState((prev) => ({ ...prev, widgetSlots, widgetStyle }))
            }
            onTriggerQuick={executeQuickTemplate}
          />
        )}

        {view === 'set' && (
          <SettingsView
            state={state}
            onUpdateState={(updater) => setState(updater)}
            onRestoreBackup={(restored) => setState(restored)}
            onNotify={showToast}
            onStartTour={(mode) => setTourMode(mode)}
          />
        )}
      </main>

      {/* Mobile Floating Action Button + Bottom Navigation */}
      <button
        id="fab-add"
        type="button"
        onClick={() => {
          playSound('tap');
          setEditingTx(null);
          setPresetTemplate(null);
          setTxModalOpen(true);
        }}
        className="md:hidden fixed left-1/2 -translate-x-1/2 z-30 w-14 h-14 rounded-full flex items-center justify-center shadow-lg transition-transform active:scale-90"
        style={{
          bottom: 'calc(22px + env(safe-area-inset-bottom))',
          background: 'var(--ac)',
          color: 'var(--ac-tx)',
          border: '4px solid var(--cd)',
        }}
        aria-label="Tambah transaksi"
      >
        <Plus className="w-7 h-7" />
      </button>

      <nav
        className="md:hidden fixed left-0 right-0 bottom-0 z-20 dm-nav flex items-center px-1"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)', height: 'calc(58px + env(safe-area-inset-bottom))' }}
      >
        {(
          [
            ['home', 'Beranda', Home],
            ['hist', 'Riwayat', ReceiptText],
          ] as const
        ).map(([id, label, Icon]) => {
          const active = view === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => navigate(id)}
              className="flex-1 flex flex-col items-center justify-center py-1 text-[11px] font-semibold"
              style={{ color: active ? 'var(--ac)' : 'var(--mu)' }}
            >
              <Icon className="w-5 h-5 mb-0.5" />
              <span>{label}</span>
            </button>
          );
        })}
        <span className="w-16 shrink-0" />
        {(
          [
            ['bill', 'Tagihan', CalendarClock],
            ['menu', 'Menu', LayoutGrid],
          ] as const
        ).map(([id, label, Icon]) => {
          const active = view === id || (id === 'menu' && !ROOT_VIEWS.includes(view));
          return (
            <button
              key={id}
              type="button"
              onClick={() => navigate(id)}
              className="flex-1 flex flex-col items-center justify-center py-1 text-[11px] font-semibold"
              style={{ color: active ? 'var(--ac)' : 'var(--mu)' }}
            >
              <Icon className="w-5 h-5 mb-0.5" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <TxModal
        open={txModalOpen}
        editTx={editingTx}
        presetTemplate={presetTemplate}
        cats={state.cats}
        wallets={state.wallets}
        kurs={state.kurs}
        onClose={() => setTxModalOpen(false)}
        onSaveTx={(txObj, opts) => {
          setState((prev) => {
            const nextTxs = opts.isEdit
              ? prev.tx.map((t) => (t.id === txObj.id ? txObj : t))
              : [...prev.tx, txObj];
            const nextRecurring = opts.newRecurring
              ? [...prev.recurring, opts.newRecurring]
              : prev.recurring;
            const nextTemplates = opts.newTemplate
              ? [...prev.templates, opts.newTemplate]
              : prev.templates;
            if (!opts.isEdit) checkBudgetAlert(txObj, nextTxs, prev);
            return {
              ...prev,
              tx: nextTxs,
              recurring: nextRecurring,
              templates: nextTemplates,
            };
          });
          setTxModalOpen(false);
          showToast(opts.isEdit ? 'Transaksi diperbarui' : 'Transaksi dicatat');
        }}
      />

      <TxDetailModal
        tx={detailTx}
        cats={state.cats}
        wallets={state.wallets}
        onClose={() => setDetailTx(null)}
        onEdit={(tx) => {
          setDetailTx(null);
          setEditingTx(tx);
          setPresetTemplate(null);
          setTxModalOpen(true);
        }}
        onDelete={(id) => {
          setDetailTx(null);
          moveToTrash('tx', id);
        }}
        onSaveTemplate={(tx) => {
          const catIcon = catOf(tx, state.cats).icon;
          const tpl: QuickTemplate = {
            id: uid('tpl'),
            name: tx.note || catOf(tx, state.cats).name,
            icon: catIcon,
            type: tx.type,
            cat: tx.cat,
            amt: tx.amt,
            note: tx.note || catOf(tx, state.cats).name,
            w: tx.w,
            ...(tx.w2 ? { w2: tx.w2 } : {}),
          };
          setState((prev) => ({ ...prev, templates: [...prev.templates, tpl] }));
          setDetailTx(null);
          playSound('cash');
          showToast('Disimpan ke template Catat Cepat');
        }}
      />

      {/* Toast */}
      {toastData && (
        <div
          className="fixed left-3 right-3 z-[90] max-w-md mx-auto"
          style={{ top: 'calc(14px + env(safe-area-inset-top))' }}
        >
          <div
            className="rounded-2xl px-4 py-3 flex items-center justify-between gap-3 shadow-xl"
            style={{ background: 'var(--tx)', color: 'var(--bg)' }}
          >
            <span className="text-sm font-medium">{toastData.msg}</span>
            {toastData.undo && (
              <button
                type="button"
                onClick={() => {
                  const fn = toastData.undo;
                  setToastData(null);
                  fn?.();
                }}
                className="px-3 py-1 rounded-lg text-xs font-bold shrink-0"
                style={{ background: 'var(--bg)', color: 'var(--ac)' }}
              >
                Urungkan
              </button>
            )}
          </div>
        </div>
      )}

      {/* Lock Screen */}
      <LockScreen
        open={locked}
        storedPin={state.pin}
        failCount={state.fail}
        lockedUntil={state.until}
        bio={state.bio}
        onUnlock={(upgradedPin) => {
          setState((prev) => ({
            ...prev,
            pin: upgradedPin || prev.pin,
            fail: 0,
            until: 0,
          }));
          setLocked(false);
          evaluateTour(state);
        }}
        onFail={(nextFail, nextUntil) =>
          setState((prev) => ({ ...prev, fail: nextFail, until: nextUntil }))
        }
      />

      {/* Tour Overlay */}
      <TourOverlay
        mode={tourMode}
        onNavigate={navigate}
        onFinish={() => {
          setTourMode('none');
          setState((prev) => ({ ...prev, tour: 1, tourVer: CURRENT_TOUR_VER }));
          navigate('home');
        }}
      />
    </div>
  );
}
