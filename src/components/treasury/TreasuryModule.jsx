import React, { useState, useMemo, useEffect, startTransition } from 'react';
import {
  Wallet,
  Receipt,
  RotateCcw,
  Printer,
  History,
  ArrowDownLeft,
  ArrowUpRight,
  ShieldCheck,
  CheckCircle,
  Lock,
  Calendar,
  ChevronDown,
  ChevronUp,
  FileText,
  Filter,
  Sun,
  Moon,
  Trash2,
  Truck,
  CreditCard,
  Edit3,
} from 'lucide-react';
import { usePOS } from '../../context/POSContext';
import { ManagerPinModal } from './ManagerPinModal';
import { ZReportConfirmationModal } from './ZReportConfirmationModal';
import { DeleteShiftRecordModal } from './DeleteShiftRecordModal';
import { UndoExpenseModal } from '../expenses/UndoExpenseModal';
import { ShiftSalesModal } from './ShiftSalesModal';

export function TreasuryModule() {
  const {
    dailyTreasury,
    currentSession,
    zReportsHistory,
    shiftHistory,
    reprintShiftZReport,
    deleteShiftRecord,
    undoExpense,
    triggerPrint,
    printXReport,
    printShiftHandover,
    activeShiftType,
    closeDayAndResetDrawer,
    storeSettings,
    isManager,
    userRole,
    openEditSaleModal,
  } = usePOS();

  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [isZModalOpen, setIsZModalOpen] = useState(false);
  const [shiftToDelete, setShiftToDelete] = useState(null);
  const [selectedShiftForSales, setSelectedShiftForSales] = useState(null);
  const [expenseToUndo, setExpenseToUndo] = useState(null);
  const [toastMessage, setToastMessage] = useState('');
  const [activeTab, setActiveTab] = useState('summary'); // summary, today_sales, today_expenses, today_returns, past_zreports
  const [successNotice, setSuccessNotice] = useState('');

  // Shift Archive Security & Access Guard
  const [isArchiveUnlocked, setIsArchiveUnlocked] = useState(false);
  const [isArchivePinModalOpen, setIsArchivePinModalOpen] = useState(false);

  // Automatically reset archive access if role changes away from manager
  useEffect(() => {
    if (!isManager) {
      setIsArchiveUnlocked(false);
      if (activeTab === 'past_zreports') {
        setActiveTab('summary');
      }
    }
  }, [isManager, userRole]);

  const isArchiveAccessible = isManager || isArchiveUnlocked;

  // Shift Archive Filters & Progressive Pagination (30 per batch)
  const ARCHIVE_PAGE_SIZE = 30;
  const [archiveFilter, setArchiveFilter] = useState('all'); // 'all' | 'today' | 'week' | 'month' | 'custom'
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [expandedShiftId, setExpandedShiftId] = useState(null);
  const [archiveVisibleCount, setArchiveVisibleCount] = useState(ARCHIVE_PAGE_SIZE);
  const [salesVisibleCount, setSalesVisibleCount] = useState(ARCHIVE_PAGE_SIZE);

  useEffect(() => {
    setArchiveVisibleCount(ARCHIVE_PAGE_SIZE);
  }, [archiveFilter, customStartDate, customEndDate, activeTab]);

  useEffect(() => {
    if (activeTab === 'today_sales') {
      setSalesVisibleCount(ARCHIVE_PAGE_SIZE);
    }
  }, [activeTab]);

  const {
    directSales,
    totalDeliveryFees,
    salesReturnsTotal,
    netDirectSales,
    collectedDeposits,
    dailyExpenses,
    electronicPaymentsTotal,
    netCash,
    sessionSales,
    sessionExpenses,
    sessionReturns,
    salesCount,
    expensesCount,
    returnsCount,
  } = dailyTreasury;

  // Unify shift records from shiftHistory or zReportsHistory
  const combinedShifts = useMemo(() => {
    if (shiftHistory && shiftHistory.length > 0) {
      return shiftHistory;
    }
    return (zReportsHistory || []).map((rep) => ({
      id: rep.id,
      shiftNo: rep.reportNo,
      sessionId: rep.sessionId,
      openedAt: rep.openedAt,
      closedAt: rep.closedAt,
      closedBy: rep.closedBy,
      directSales: rep.directSales,
      salesReturns: rep.salesReturns,
      netDirectSales: (rep.directSales || 0) - (rep.salesReturns || 0),
      collectedDeposits: rep.collectedDeposits,
      dailyExpenses: rep.dailyExpenses,
      netCash: rep.netCash,
      salesCount: rep.salesCount,
      expensesCount: rep.expensesCount,
      returnsCount: rep.returnsCount,
      notes: rep.notes,
      itemizedItems: [],
    }));
  }, [shiftHistory, zReportsHistory]);

  // Robust date parser for archived shift records (handles ISO, timestamps, date-only, and shiftNo fallback)
  const parseShiftDate = (shift) => {
    const raw = shift?.closedAt || shift?.openedAt || shift?.date;
    if (raw !== undefined && raw !== null && raw !== '') {
      if (typeof raw === 'number' || /^\d{12,15}$/.test(String(raw).trim())) {
        const d = new Date(Number(raw));
        if (!Number.isNaN(d.getTime())) return d;
      }
      const str = String(raw).trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
        const [y, m, d] = str.split('-').map(Number);
        return new Date(y, m - 1, d, 12, 0, 0);
      }
      const parsed = new Date(str);
      if (!Number.isNaN(parsed.getTime())) return parsed;
    }
    const noMatch = String(shift?.shiftNo || shift?.reportNo || '').match(/(\d{4})-(\d{2})-(\d{2})/);
    if (noMatch) {
      return new Date(Number(noMatch[1]), Number(noMatch[2]) - 1, Number(noMatch[3]), 12, 0, 0);
    }
    return null;
  };

  const getLocalYmd = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  // Compute local calendar boundaries once per render
  const periodBounds = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    // Last 7 full calendar days including today (starts at local 00:00:00)
    const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6, 0, 0, 0, 0);
    // Last 30 full calendar days (or start of current calendar month, whichever is earlier)
    const thirtyDaysStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29, 0, 0, 0, 0);
    const monthCalStart = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    const monthStart = thirtyDaysStart < monthCalStart ? thirtyDaysStart : monthCalStart;
    return { now, todayStart, todayEnd, weekStart, monthStart, todayYmd: getLocalYmd(now) };
  }, [archiveFilter, combinedShifts.length]);

  const matchesArchivePeriod = (shift, periodKey) => {
    if (periodKey === 'all') return true;
    const shiftDate = parseShiftDate(shift);
    if (!shiftDate) return true;

    if (periodKey === 'today') {
      return getLocalYmd(shiftDate) === periodBounds.todayYmd;
    }
    if (periodKey === 'week') {
      return shiftDate >= periodBounds.weekStart && shiftDate <= periodBounds.todayEnd;
    }
    if (periodKey === 'month') {
      return shiftDate >= periodBounds.monthStart && shiftDate <= periodBounds.todayEnd;
    }
    if (periodKey === 'custom') {
      if (customStartDate) {
        const [y, m, d] = customStartDate.split('-').map(Number);
        const start = new Date(y, m - 1, d, 0, 0, 0, 0);
        if (shiftDate < start) return false;
      }
      if (customEndDate) {
        const [y, m, d] = customEndDate.split('-').map(Number);
        const end = new Date(y, m - 1, d, 23, 59, 59, 999);
        if (shiftDate > end) return false;
      }
      return true;
    }
    return true;
  };

  // Counts per period preset so the user sees immediately how many closed shifts exist in each range
  const archivePeriodCounts = useMemo(() => {
    let today = 0;
    let week = 0;
    let month = 0;
    combinedShifts.forEach((s) => {
      if (matchesArchivePeriod(s, 'today')) today += 1;
      if (matchesArchivePeriod(s, 'week')) week += 1;
      if (matchesArchivePeriod(s, 'month')) month += 1;
    });
    return { all: combinedShifts.length, today, week, month };
  }, [combinedShifts, periodBounds]);

  // Filtered shifts based on date selector
  const filteredShifts = useMemo(() => {
    return combinedShifts.filter((shift) => matchesArchivePeriod(shift, archiveFilter));
  }, [combinedShifts, archiveFilter, customStartDate, customEndDate, periodBounds]);

  const visibleShifts = useMemo(
    () => filteredShifts.slice(0, archiveVisibleCount),
    [filteredShifts, archiveVisibleCount]
  );

  const visibleSessionSales = useMemo(
    () => (sessionSales || []).slice(0, salesVisibleCount),
    [sessionSales, salesVisibleCount]
  );

  // Aggregated totals for the selected period
  const aggregatedPeriodTotals = useMemo(() => {
    return filteredShifts.reduce(
      (acc, s) => {
        acc.totalSales += Number(s.directSales) || 0;
        acc.totalReturns += Number(s.salesReturns) || 0;
        acc.totalDeposits += Number(s.collectedDeposits) || 0;
        acc.totalExpenses += Number(s.dailyExpenses) || 0;
        acc.netCash += Number(s.netCash) || 0;
        acc.salesCount += Number(s.salesCount) || 0;
        acc.expensesCount += Number(s.expensesCount) || 0;
        return acc;
      },
      {
        totalSales: 0,
        totalReturns: 0,
        totalDeposits: 0,
        totalExpenses: 0,
        netCash: 0,
        salesCount: 0,
        expensesCount: 0,
      }
    );
  }, [filteredShifts]);

  const handleConfirmDeleteShift = (shift) => {
    deleteShiftRecord(shift.id, shift.shiftNo || shift.reportNo, shift.sessionId);
    setToastMessage('تم حذف سجل اليومية بنجاح');
    setTimeout(() => {
      setToastMessage('');
    }, 3500);
  };

  const handleConfirmUndoExpense = () => {
    if (!expenseToUndo) return;
    undoExpense(expenseToUndo.id);
    setExpenseToUndo(null);
  };

  const handleResetPinSuccess = () => {
    setIsPinModalOpen(false);
    const zReport = closeDayAndResetDrawer('تم إغلاق الوردية وتصفير الصندوق بنجاح برمز تصفير اليومية');
    setSuccessNotice(
      `تم إغلاق اليومية وتصفير الصندوق بنجاح! تم إصدار وطباعة تقرير Z رقم (${zReport.reportNo}) وأرشفة الحسابات للوردية الجديدة.`
    );
  };

  return (
    <div className="flex flex-col h-full bg-[#FAF8F5] overflow-hidden select-none">
      {/* Executive Command Bar & Segmented Sub-tabs */}
      <div className="px-4 py-3 bg-white/95 border-b border-warm-200/90 space-y-2.5 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Session Live Info Pill */}
          <div className="flex items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-warm-50 border border-warm-200 font-mono font-bold text-stone-700">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>{currentSession.sessionId}</span>
            </span>
            <span className="text-[11px] text-stone-500 font-medium hidden sm:inline">
              فُتحت في{' '}
              <strong className="font-mono text-stone-700">
                {new Date(currentSession.openedAt).toLocaleTimeString('ar-IQ-u-nu-latn', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </strong>
            </span>
          </div>

          {/* Primary Treasury Actions */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => printXReport()}
              title="طباعة تقرير مبيعات اليوم الفوري دون تصفير الصندوق (X-Report)"
              className="bg-gradient-to-l from-gold-500 to-gold-400 hover:brightness-105 text-brand-950 font-black px-4 py-2 rounded-xl text-xs sm:text-sm flex items-center gap-2 shadow-sm transition-all cursor-pointer active:scale-95"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة مبيعات اليوم (X-Report)</span>
            </button>

            <button
              onClick={() => setIsPinModalOpen(true)}
              className="bg-gradient-to-b from-brand-700 to-brand-900 hover:brightness-110 text-white font-black px-4 py-2 rounded-xl text-xs sm:text-sm flex items-center gap-2 shadow-md shadow-brand-950/20 border border-gold-400/30 transition-all cursor-pointer active:scale-95"
            >
              <Lock className="w-4 h-4 text-gold-300" />
              <span>إغلاق اليومية وتصفير الصندوق (Z-Report)</span>
            </button>
          </div>
        </div>

        {/* Sub-Tabs Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
          {[
            { id: 'summary', label: 'الخلاصة والميزانية' },
            { id: 'today_sales', label: `فواتير المبيعات (${salesCount})` },
            { id: 'today_returns', label: `المردودات (${returnsCount})` },
            { id: 'today_expenses', label: `سندات الصرف (${expensesCount})` },
            {
              id: 'past_zreports',
              label: isArchiveAccessible
                ? `أرشيف اليوميات (${combinedShifts.length})`
                : 'أرشيف اليوميات',
              isProtected: !isArchiveAccessible,
            },
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  if (tab.id === 'past_zreports' && !isArchiveAccessible) {
                    setIsArchivePinModalOpen(true);
                    return;
                  }
                  setActiveTab(tab.id);
                }}
                title={tab.isProtected ? 'أرشيف اليوميات والتقارير (محمي برمز المدير)' : tab.label}
                className={`py-1.5 px-3.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-brand-800 text-white shadow-xs font-black'
                    : tab.isProtected
                    ? 'bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100'
                    : 'bg-warm-50 text-stone-600 hover:bg-warm-100 border border-warm-200'
                }`}
              >
                {tab.isProtected && <Lock className="w-3 h-3 text-amber-600 shrink-0" />}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 p-4 overflow-y-auto space-y-4">
        {successNotice && (
          <div className="p-3.5 bg-white border border-emerald-300 border-r-4 border-r-emerald-600 text-emerald-950 rounded-2xl flex items-center justify-between gap-3 text-xs font-bold animate-fade-in shadow-card">
            <div className="flex items-center gap-2.5">
              <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>{successNotice}</span>
            </div>
            <button
              onClick={() => setSuccessNotice('')}
              className="text-emerald-800 hover:bg-emerald-50 px-2.5 py-1 rounded-xl text-xs font-bold cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        )}

        {/* Executive Financial KPI Bento Grid */}
        {activeTab !== 'past_zreports' && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {/* 1. Direct Sales */}
              <div className="bg-white p-4 rounded-2xl border border-warm-200/80 shadow-card flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-stone-500">1. المبيعات المباشرة</span>
                  <div className="w-8 h-8 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center">
                    <ArrowUpRight className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-2.5">
                  <div className="text-xl sm:text-2xl font-mono font-black text-stone-900">
                    {directSales.toLocaleString()}{' '}
                    <span className="text-xs font-arabic font-medium text-stone-500">
                      {storeSettings.currency}
                    </span>
                  </div>
                  <div className="text-[10.5px] text-stone-400 mt-0.5 font-medium">
                    من {salesCount} عملية بيع
                  </div>
                </div>
              </div>

              {/* 2. Returns */}
              <div className="bg-white p-4 rounded-2xl border border-warm-200/80 shadow-card flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-stone-500">2. مردود المبيعات</span>
                  <div className="w-8 h-8 rounded-xl bg-warm-100 text-stone-700 flex items-center justify-center">
                    <RotateCcw className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-2.5">
                  <div className="text-xl sm:text-2xl font-mono font-black text-rose-700">
                    -{salesReturnsTotal.toLocaleString()}{' '}
                    <span className="text-xs font-arabic font-medium text-stone-500">
                      {storeSettings.currency}
                    </span>
                  </div>
                  <div className="text-[10.5px] text-stone-400 mt-0.5 font-medium">
                    من {returnsCount} سند مردود
                  </div>
                </div>
              </div>

              {/* 3. Deposits */}
              <div className="bg-white p-4 rounded-2xl border border-emerald-200/80 shadow-card flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-emerald-800">3. مقبوضات العربون</span>
                  <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                    <ArrowDownLeft className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-2.5">
                  <div className="text-xl sm:text-2xl font-mono font-black text-emerald-700">
                    +{collectedDeposits.toLocaleString()}{' '}
                    <span className="text-xs font-arabic font-medium text-emerald-800/70">
                      {storeSettings.currency}
                    </span>
                  </div>
                  <div className="text-[10.5px] text-emerald-700/70 mt-0.5 font-medium">
                    عربون وحجوزات الكيك
                  </div>
                </div>
              </div>

              {/* 4. Expenses */}
              <div className="bg-white p-4 rounded-2xl border border-rose-200/80 shadow-card flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-rose-800">4. صرفيات اليومية</span>
                  <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-700 flex items-center justify-center">
                    <Receipt className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-2.5">
                  <div className="text-xl sm:text-2xl font-mono font-black text-rose-700">
                    -{dailyExpenses.toLocaleString()}{' '}
                    <span className="text-xs font-arabic font-medium text-rose-800/70">
                      {storeSettings.currency}
                    </span>
                  </div>
                  <div className="text-[10.5px] text-rose-700/70 mt-0.5 font-medium">
                    من {expensesCount} سند صرف
                  </div>
                </div>
              </div>

              {/* 5. Net Cash Vault Card */}
              <div className="bg-gradient-to-br from-brand-800 via-brand-900 to-brand-950 text-white p-4 rounded-2xl shadow-elevated border border-gold-400/50 flex flex-col justify-between relative overflow-hidden">
                <span className="absolute -left-6 -top-6 w-20 h-20 rounded-full bg-gold-400/15 blur-xl pointer-events-none" />
                <div className="flex items-center justify-between relative z-10">
                  <span className="text-[11px] font-bold text-gold-200">5. صافي النقد بالصندوق</span>
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shadow-sm shadow-emerald-400/50" />
                </div>
                <div className="mt-2.5 relative z-10">
                  <div className="text-2xl sm:text-3xl font-mono font-black text-white tracking-tight">
                    {netCash.toLocaleString()}{' '}
                    <span className="text-xs font-arabic font-semibold text-gold-300">
                      {storeSettings.currency}
                    </span>
                  </div>
                  <div className="text-[10px] text-warm-200/75 mt-1">
                    (المبيعات - المردود + العربون) - الصرفيات
                  </div>
                </div>
              </div>
            </div>

            {/* Segregated Info Strips */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              <div className="bg-white border border-amber-200/90 border-r-4 border-r-amber-500 rounded-2xl p-3.5 flex items-center justify-between gap-3 shadow-2xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                    <Truck className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-black text-stone-900 truncate">
                      أجور التوصيل (للسائقين - معزولة عن الكاش)
                    </div>
                    <div className="text-[10.5px] text-stone-500 truncate">
                      لا تدخل في إيرادات المحل ولا تؤثر على صافي الدرج
                    </div>
                  </div>
                </div>
                <div className="font-mono text-base font-black text-amber-800 shrink-0">
                  {Number(totalDeliveryFees || 0).toLocaleString()} {storeSettings.currency}
                </div>
              </div>

              {isManager && (
                <div className="bg-white border border-indigo-200/90 border-r-4 border-r-indigo-600 rounded-2xl p-3.5 flex items-center justify-between gap-3 shadow-2xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0">
                      <CreditCard className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-stone-900 truncate">
                        مقبوضات الدفع الإلكتروني (Qi / Master)
                      </div>
                      <div className="text-[10.5px] text-stone-500 truncate">
                        معزولة بالكامل عن كاش القاصة الفعلي
                      </div>
                    </div>
                  </div>
                  <div className="font-mono text-base font-black text-indigo-800 shrink-0">
                    {Number(electronicPaymentsTotal || 0).toLocaleString()} {storeSettings.currency}
                  </div>
                </div>
              )}
            </div>
          </>
        )}
        {/* TAB 1: Summary & Formula breakdown */}
        {activeTab === 'summary' && (
          <div className="space-y-4 max-w-4xl mx-auto">
            {/* Dual Shift Comparison Breakdown */}
            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-warm-300 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between border-b border-warm-200 pb-3 gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-brand-800 text-gold-400 flex items-center justify-center font-bold">
                    <History className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-black text-stone-900 text-sm sm:text-base">
                      تفصيل أداء الورديات (الشفت الصباحي والمسائي)
                    </h3>
                    <p className="text-[11px] text-stone-500">
                      يومية مالية واحدة متصلة مع تفصيل عهدة ومبيعات كل شفت على حدة
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs font-bold text-stone-600">
                  <span className="hidden sm:inline">الشفت النشط الآن:</span>
                  <span className={`px-2.5 py-1 rounded-lg font-black text-xs ${
                    activeShiftType === 'صباحي' ? 'bg-amber-100 text-amber-950 border border-amber-300' : 'bg-indigo-100 text-indigo-950 border border-indigo-300'
                  }`}>
                    {activeShiftType === 'صباحي' ? 'الشفت الصباحي' : 'الشفت المسائي'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Morning Shift Card */}
                <div className="p-4 rounded-2xl border-2 border-amber-300 bg-amber-50/40 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-amber-200 text-amber-900 flex items-center justify-center font-bold">
                        <Sun className="w-4 h-4 text-amber-800" />
                      </div>
                      <div>
                        <div className="font-black text-stone-900 text-sm">الشفت الصباحي</div>
                        <div className="text-[10px] text-stone-500 font-bold">
                          المسؤول: {dailyTreasury.morningMetrics?.cashierName || 'كاشير الصباح'}
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => printShiftHandover('صباحي')}
                      title="طباعة وصل تسليم الشفت الصباحي (72.1mm)"
                      className="bg-amber-400 hover:bg-amber-500 text-stone-950 px-2.5 py-1.5 rounded-xl text-xs font-black flex items-center gap-1 shadow-xs cursor-pointer transition-all active:scale-95"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>ملخص الصباحي</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center pt-2 border-t border-amber-200">
                    <div className="bg-white/90 p-2 rounded-xl border border-amber-200/80">
                      <div className="text-[10px] font-bold text-stone-500">المبيعات</div>
                      <div className="text-xs font-mono font-black text-stone-900 mt-0.5">
                        {dailyTreasury.morningMetrics?.directSales.toLocaleString()}
                      </div>
                    </div>
                    <div className="bg-white/90 p-2 rounded-xl border border-amber-200/80">
                      <div className="text-[10px] font-bold text-stone-500">الصرفيات (-)</div>
                      <div className="text-xs font-mono font-black text-rose-700 mt-0.5">
                        -{dailyTreasury.morningMetrics?.dailyExpenses.toLocaleString()}
                      </div>
                    </div>
                    <div className="bg-amber-200/60 p-2 rounded-xl border border-amber-300">
                      <div className="text-[10px] font-black text-amber-950">صافي العهدة</div>
                      <div className="text-xs font-mono font-black text-stone-950 mt-0.5">
                        {dailyTreasury.morningMetrics?.netCash.toLocaleString()}
                      </div>
                    </div>
                  </div>

                  <div className="text-[10.5px] text-stone-600 flex justify-between px-1">
                    <span>عدد الفواتير: {dailyTreasury.morningMetrics?.salesCount || 0}</span>
                    <span>سندات الصرف: {dailyTreasury.morningMetrics?.expensesCount || 0}</span>
                  </div>
                </div>

                {/* Evening Shift Card */}
                <div className="p-4 rounded-2xl border-2 border-indigo-300 bg-indigo-50/40 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-indigo-200 text-indigo-900 flex items-center justify-center font-bold">
                        <Moon className="w-4 h-4 text-indigo-800" />
                      </div>
                      <div>
                        <div className="font-black text-stone-900 text-sm">الشفت المسائي</div>
                        <div className="text-[10px] text-stone-500 font-bold">
                          المسؤول: {dailyTreasury.eveningMetrics?.cashierName || 'كاشير المساء'}
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => printShiftHandover('مسائي')}
                      title="طباعة وصل تسليم الشفت المسائي (72.1mm)"
                      className="bg-indigo-600 hover:bg-indigo-700 text-white px-2.5 py-1.5 rounded-xl text-xs font-black flex items-center gap-1 shadow-xs cursor-pointer transition-all active:scale-95"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>ملخص المسائي</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center pt-2 border-t border-indigo-200">
                    <div className="bg-white/90 p-2 rounded-xl border border-indigo-200/80">
                      <div className="text-[10px] font-bold text-stone-500">المبيعات</div>
                      <div className="text-xs font-mono font-black text-stone-900 mt-0.5">
                        {dailyTreasury.eveningMetrics?.directSales.toLocaleString()}
                      </div>
                    </div>
                    <div className="bg-white/90 p-2 rounded-xl border border-indigo-200/80">
                      <div className="text-[10px] font-bold text-stone-500">الصرفيات (-)</div>
                      <div className="text-xs font-mono font-black text-rose-700 mt-0.5">
                        -{dailyTreasury.eveningMetrics?.dailyExpenses.toLocaleString()}
                      </div>
                    </div>
                    <div className="bg-indigo-200/60 p-2 rounded-xl border border-indigo-300">
                      <div className="text-[10px] font-black text-indigo-950">صافي العهدة</div>
                      <div className="text-xs font-mono font-black text-stone-950 mt-0.5">
                        {dailyTreasury.eveningMetrics?.netCash.toLocaleString()}
                      </div>
                    </div>
                  </div>

                  <div className="text-[10.5px] text-stone-600 flex justify-between px-1">
                    <span>عدد الفواتير: {dailyTreasury.eveningMetrics?.salesCount || 0}</span>
                    <span>سندات الصرف: {dailyTreasury.eveningMetrics?.expensesCount || 0}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Cash Equation Card (Overall Day) */}
            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-warm-300 shadow-xs space-y-4 text-center">
              <h3 className="font-black text-stone-800 text-sm sm:text-base">
                معادلة احتساب النقد الفعلي لليومية كاملة (الصندوق النهائي)
              </h3>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-2 text-xs sm:text-sm font-bold">
                <div className="bg-brand-50 border border-brand-200 p-3 rounded-xl flex-1 w-full text-brand-950">
                  <div className="text-[11px] text-stone-500">المبيعات المباشرة</div>
                  <div className="text-base font-mono font-black mt-0.5">
                    {directSales.toLocaleString()} {storeSettings.currency}
                  </div>
                </div>

                <div className="text-lg font-black text-stone-400">-</div>

                <div className="bg-stone-100 border border-stone-300 p-3 rounded-xl flex-1 w-full text-stone-900">
                  <div className="text-[11px] text-stone-600">مردود المبيعات</div>
                  <div className="text-base font-mono font-black mt-0.5 text-rose-700">
                    {salesReturnsTotal.toLocaleString()} {storeSettings.currency}
                  </div>
                </div>

                <div className="text-lg font-black text-stone-400">+</div>

                <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-xl flex-1 w-full text-emerald-950">
                  <div className="text-[11px] text-emerald-700">مقبوضات العربون</div>
                  <div className="text-base font-mono font-black mt-0.5">
                    {collectedDeposits.toLocaleString()} {storeSettings.currency}
                  </div>
                </div>

                <div className="text-lg font-black text-stone-400">-</div>

                <div className="bg-rose-50 border border-rose-200 p-3 rounded-xl flex-1 w-full text-rose-950">
                  <div className="text-[11px] text-rose-700">صرفيات اليومية</div>
                  <div className="text-base font-mono font-black mt-0.5">
                    {dailyExpenses.toLocaleString()} {storeSettings.currency}
                  </div>
                </div>

                <div className="text-lg font-black text-stone-400">=</div>

                <div className="bg-brand-800 border border-brand-950 p-3 rounded-xl flex-1 w-full text-white shadow-md">
                  <div className="text-[11px] text-gold-300">صافي النقد الفعلي</div>
                  <div className="text-base font-mono font-black mt-0.5">
                    {netCash.toLocaleString()} {storeSettings.currency}
                  </div>
                </div>
              </div>

              <div className="p-3 bg-warm-100 rounded-xl text-xs text-stone-700 leading-relaxed text-right">
                <strong>حماية أمنية:</strong> تصفير الصندوق وإغلاق اليومية محمي برمز تصفير اليومية المعتمد. عند التصفير، يُطبع تقرير Z اليومي وتُعاد العدادات النشطة للصفر دون حذف أي فواتير تاريخية.
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: Today's Sales Invoices */}
        {activeTab === 'today_sales' && (
          <div className="bg-white rounded-2xl border border-warm-200 shadow-xs">
            <table className="w-full text-right text-xs">
              <thead className="bg-warm-100 font-bold text-stone-700 border-b border-warm-200 sticky top-0 z-10 shadow-xs">
                <tr>
                  <th className="py-2.5 px-3 sticky top-0 bg-warm-100 z-10 first:rounded-tr-2xl">رقم الفاتورة</th>
                  <th className="py-2.5 px-3 sticky top-0 bg-warm-100 z-10">الوقت</th>
                  <th className="py-2.5 px-3 sticky top-0 bg-warm-100 z-10">الشفت</th>
                  <th className="py-2.5 px-3 sticky top-0 bg-warm-100 z-10">الزبون</th>
                  <th className="py-2.5 px-3 sticky top-0 bg-warm-100 z-10">طريقة الدفع</th>
                  <th className="py-2.5 px-3 sticky top-0 bg-warm-100 z-10">الأصناف</th>
                  <th className="py-2.5 px-3 sticky top-0 bg-warm-100 z-10">الصافي</th>
                  <th className="py-2.5 px-3 text-center sticky top-0 bg-warm-100 z-10 last:rounded-tl-2xl">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-warm-100">
                {visibleSessionSales.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="py-8 text-center text-stone-400 font-bold">
                      لا توجد مبيعات مسجلة في اليومية النشطة حتى الآن
                    </td>
                  </tr>
                ) : (
                  visibleSessionSales.map((sale) => {
                    const isCard =
                      String(sale.paymentMethod).includes('بطاقة') ||
                      String(sale.paymentMethod).includes('إلكتروني') ||
                      String(sale.paymentMethod).includes('card') ||
                      String(sale.paymentMethod).includes('qi');

                    return (
                      <tr key={sale.id} className="hover:bg-warm-50/60">
                        <td className="py-2.5 px-3 font-mono font-bold text-brand-900">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span>{sale.receiptNo}</span>
                            {sale.editedBy && (
                              <span
                                title={`تم تعديل الفاتورة بواسطة المدير: ${sale.editNote || ''}`}
                                className="bg-blue-100 text-blue-800 border border-blue-200 text-[9px] px-1.5 py-0.2 rounded font-sans font-bold"
                              >
                                مُعدّلة
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-stone-500">
                          {new Date(sale.date).toLocaleTimeString('ar-IQ-u-nu-latn', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-black inline-flex items-center gap-1 ${
                              sale.shiftType === 'مسائي'
                                ? 'bg-indigo-100 text-indigo-900 border border-indigo-200'
                                : 'bg-amber-100 text-amber-900 border border-amber-200'
                            }`}
                          >
                            {sale.shiftType === 'مسائي' ? 'مسائي' : 'صباحي'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-stone-800">
                          {sale.customerName}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-md font-bold text-[11px] inline-flex items-center gap-1 ${
                              isCard
                                ? 'bg-blue-100 text-blue-900 border border-blue-200'
                                : 'bg-emerald-100 text-emerald-900 border border-emerald-200'
                            }`}
                          >
                            {isCard ? 'بطاقة 💳' : 'نقداً 💵'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-stone-500 text-[11px]">
                          {sale.items.map((i) => `${i.product.name} (×${i.quantity})`).join('، ')}
                        </td>
                        <td className="py-2.5 px-3 font-mono font-black text-brand-900 text-sm">
                          {sale.netTotal.toLocaleString()} {storeSettings.currency}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            {isManager && (
                              <button
                                onClick={() => openEditSaleModal(sale)}
                                title="تعديل الفاتورة / طريقة الدفع (صلاحية المدير العام)"
                                className="p-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 hover:text-blue-900 border border-blue-200 rounded-lg transition-all cursor-pointer shadow-2xs"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              onClick={() => triggerPrint('sale', sale)}
                              title="إعادة طباعة الفاتورة"
                              className="p-1.5 hover:bg-brand-50 text-stone-600 hover:text-brand-800 rounded-lg transition-colors cursor-pointer"
                            >
                              <Printer className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>

            {sessionSales.length > ARCHIVE_PAGE_SIZE && (
              <div className="px-4 py-3 bg-warm-50/80 border-t border-warm-200 flex flex-wrap items-center justify-between gap-2 rounded-b-2xl">
                <span className="text-xs font-bold text-stone-600">
                  عرض <span className="font-mono font-black text-brand-900">{visibleSessionSales.length}</span> من أصل{' '}
                  <span className="font-mono font-black text-stone-900">{sessionSales.length}</span> فاتورة
                </span>
                {sessionSales.length > visibleSessionSales.length ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSalesVisibleCount((prev) => prev + ARCHIVE_PAGE_SIZE)}
                      className="px-3.5 py-1.5 rounded-xl bg-brand-800 hover:bg-brand-900 text-white font-black text-xs flex items-center gap-1 cursor-pointer active:scale-95"
                    >
                      <ChevronDown className="w-3.5 h-3.5 text-gold-300" />
                      <span>تحميل المزيد (+{Math.min(ARCHIVE_PAGE_SIZE, sessionSales.length - visibleSessionSales.length)})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => startTransition(() => setSalesVisibleCount(sessionSales.length))}
                      className="px-3 py-1.5 rounded-xl bg-warm-100 hover:bg-warm-200 text-stone-800 border border-warm-300 font-bold text-xs cursor-pointer active:scale-95"
                    >
                      تحميل الكل ({sessionSales.length})
                    </button>
                  </div>
                ) : (
                  <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-xl">
                    تم عرض جميع فواتير الوردية ✓
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: Today's Returns */}
        {activeTab === 'today_returns' && (
          <div className="bg-white rounded-2xl border border-warm-200 shadow-xs">
            <table className="w-full text-right text-xs">
              <thead className="bg-warm-100 font-bold text-stone-700 border-b border-warm-200 sticky top-0 z-10 shadow-xs">
                <tr>
                  <th className="py-2.5 px-3 sticky top-0 bg-warm-100 z-10 first:rounded-tr-2xl">رقم سند المردود</th>
                  <th className="py-2.5 px-3 sticky top-0 bg-warm-100 z-10">الوقت</th>
                  <th className="py-2.5 px-3 sticky top-0 bg-warm-100 z-10">الشفت</th>
                  <th className="py-2.5 px-3 sticky top-0 bg-warm-100 z-10">المبلغ المسترجع</th>
                  <th className="py-2.5 px-3 sticky top-0 bg-warm-100 z-10">الزبون</th>
                  <th className="py-2.5 px-3 sticky top-0 bg-warm-100 z-10">السبب</th>
                  <th className="py-2.5 px-3 text-center sticky top-0 bg-warm-100 z-10 last:rounded-tl-2xl">طباعة الوصل</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-warm-100">
                {sessionReturns.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="py-8 text-center text-stone-400 font-bold">
                      لا توجد مردودات مبيعات مسجلة في الوردية الحالية
                    </td>
                  </tr>
                ) : (
                  sessionReturns.map((ret) => (
                    <tr key={ret.id} className="hover:bg-warm-50/60">
                      <td className="py-2.5 px-3 font-mono font-bold text-rose-800">
                        {ret.returnNo}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-stone-500">
                        {new Date(ret.date).toLocaleTimeString('ar-IQ-u-nu-latn', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-black inline-flex items-center gap-1 ${
                          ret.shiftType === 'مسائي'
                            ? 'bg-indigo-100 text-indigo-900 border border-indigo-200'
                            : 'bg-amber-100 text-amber-900 border border-amber-200'
                        }`}>
                          {ret.shiftType === 'مسائي' ? 'مسائي' : 'صباحي'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono font-black text-rose-700 text-sm">
                        -{Number(ret.amount).toLocaleString()} {storeSettings.currency}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-stone-800">
                        {ret.customerName}
                      </td>
                      <td className="py-2.5 px-3 text-stone-600">{ret.reason}</td>
                      <td className="py-2.5 px-3 text-center">
                        <button
                          onClick={() => triggerPrint('sales_return', ret)}
                          title="طباعة وصل المردود"
                          className="p-1.5 hover:bg-brand-50 text-stone-600 hover:text-brand-800 rounded-lg transition-colors cursor-pointer"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 4: Today's Expenses */}
        {activeTab === 'today_expenses' && (
          <div className="bg-white rounded-2xl border border-warm-200 shadow-xs">
            <table className="w-full text-right text-xs">
              <thead className="bg-warm-100 font-bold text-stone-700 border-b border-warm-200 sticky top-0 z-10 shadow-xs">
                <tr>
                  <th className="py-2.5 px-3 sticky top-0 bg-warm-100 z-10 first:rounded-tr-2xl">رقم السند</th>
                  <th className="py-2.5 px-3 sticky top-0 bg-warm-100 z-10">الوقت</th>
                  <th className="py-2.5 px-3 sticky top-0 bg-warm-100 z-10">الشفت</th>
                  <th className="py-2.5 px-3 sticky top-0 bg-warm-100 z-10">المبلغ</th>
                  <th className="py-2.5 px-3 sticky top-0 bg-warm-100 z-10">التصنيف</th>
                  <th className="py-2.5 px-3 sticky top-0 bg-warm-100 z-10">البيان</th>
                  <th className="py-2.5 px-3 text-center sticky top-0 bg-warm-100 z-10 last:rounded-tl-2xl">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-warm-100">
                {sessionExpenses.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="py-8 text-center text-stone-400 font-bold">
                      لا توجد صرفيات مسجلة في اليومية الحالية
                    </td>
                  </tr>
                ) : (
                  sessionExpenses.map((exp) => (
                    <tr key={exp.id} className="hover:bg-warm-50/60">
                      <td className="py-2.5 px-3 font-mono font-bold text-brand-900">
                        {exp.voucherNo}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-stone-500">
                        {new Date(exp.date).toLocaleTimeString('ar-IQ-u-nu-latn', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-black inline-flex items-center gap-1 ${
                          exp.shiftType === 'مسائي'
                            ? 'bg-indigo-100 text-indigo-900 border border-indigo-200'
                            : 'bg-amber-100 text-amber-900 border border-amber-200'
                        }`}>
                          {exp.shiftType === 'مسائي' ? 'مسائي' : 'صباحي'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono font-black text-rose-700 text-sm">
                        {Number(exp.amount).toLocaleString()} {storeSettings.currency}
                      </td>
                      <td className="py-2.5 px-3">{exp.category}</td>
                      <td className="py-2.5 px-3 text-stone-600 max-w-xs truncate">{exp.description}</td>
                      <td className="py-2.5 px-3 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => triggerPrint('expense', exp)}
                            title="إعادة طباعة سند الصرف"
                            className="p-1.5 hover:bg-brand-50 text-stone-600 hover:text-brand-800 rounded-lg transition-colors cursor-pointer"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setExpenseToUndo(exp)}
                            title="تراجع عن سند الصرف وإعادة المبلغ للصندوق"
                            className="px-2 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 hover:border-amber-400 rounded-lg text-xs font-bold flex items-center gap-1 transition-all cursor-pointer active:scale-95 shadow-xs"
                          >
                            <RotateCcw className="w-3.5 h-3.5 text-amber-700" />
                            <span>تراجع</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 5: Comprehensive Shift History & Aggregated Reports */}
        {activeTab === 'past_zreports' && (
          !isArchiveAccessible ? (
            <div className="flex flex-col items-center justify-center p-8 sm:p-12 text-center bg-white rounded-2xl border-2 border-amber-200/80 shadow-xs space-y-4 my-6 max-w-lg mx-auto">
              <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center shadow-xs">
                <Lock className="w-7 h-7" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base sm:text-lg font-black text-stone-900">
                  أرشيف اليوميات والتقارير محمي بصلاحية المدير العام
                </h3>
                <p className="text-xs text-stone-500 leading-relaxed">
                  هذا القسم يحتوي على السجلات المالية والتقارير التراكمية، ويتطلب إدخال رمز المدير العام للمتابعة.
                </p>
              </div>
              <button
                onClick={() => setIsArchivePinModalOpen(true)}
                className="px-5 py-2.5 bg-brand-800 hover:bg-brand-900 text-white text-xs font-black rounded-xl shadow-md transition-all cursor-pointer flex items-center gap-2"
              >
                <Lock className="w-4 h-4 text-gold-400" />
                <span>إدخال رمز المدير للوصول إلى الأرشيف</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Unlocked banner if session is cashier */}
              {!isManager && isArchiveUnlocked && (
                <div className="bg-amber-50 border border-amber-300 text-amber-950 px-3.5 py-2.5 rounded-xl text-xs flex items-center justify-between shadow-xs">
                  <div className="flex items-center gap-2 font-bold">
                    <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>تم فتح أرشيف اليوميات برمز المدير العام (صلاحية مؤقتة لهذه الجلسة)</span>
                  </div>
                  <button
                    onClick={() => {
                      setIsArchiveUnlocked(false);
                      setActiveTab('summary');
                      setToastMessage('تم قفل أرشيف اليوميات بنجاح');
                      setTimeout(() => setToastMessage(''), 3500);
                    }}
                    className="bg-amber-200/80 hover:bg-amber-300 text-amber-950 font-bold px-2.5 py-1 rounded-lg text-[11px] flex items-center gap-1 cursor-pointer transition-colors shadow-xs"
                  >
                    <Lock className="w-3 h-3" />
                    <span>إعادة القفل الآن</span>
                  </button>
                </div>
              )}
            {/* Filter Toolbar */}
            <div className="bg-white p-3 sm:p-4 rounded-2xl border border-warm-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-stone-600 flex items-center gap-1.5 ml-1">
                  <Filter className="w-3.5 h-3.5 text-brand-800" />
                  <span>تصفية الفترة:</span>
                </span>
                {[
                  { id: 'all', label: 'الكل', count: archivePeriodCounts.all },
                  { id: 'today', label: 'اليوم', count: archivePeriodCounts.today },
                  { id: 'week', label: 'هذا الأسبوع', count: archivePeriodCounts.week },
                  { id: 'month', label: 'هذا الشهر', count: archivePeriodCounts.month },
                  { id: 'custom', label: 'فترة مخصصة', count: null },
                ].map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setArchiveFilter(f.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                      archiveFilter === f.id
                        ? 'bg-brand-800 text-white shadow-xs'
                        : 'bg-warm-50 text-stone-700 hover:bg-warm-100 border border-warm-200'
                    }`}
                  >
                    <span>{f.label}</span>
                    {f.count !== null && (
                      <span
                        className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full font-black ${
                          archiveFilter === f.id
                            ? 'bg-black/25 text-gold-300'
                            : 'bg-warm-200/80 text-stone-600'
                        }`}
                      >
                        {f.count}
                      </span>
                    )}
                  </button>
                ))}
              </div>

              {/* Custom Date Inputs if 'custom' is active */}
              {archiveFilter === 'custom' && (
                <div className="flex items-center gap-2 text-xs">
                  <div className="flex items-center gap-1">
                    <span className="text-stone-500 font-bold">من:</span>
                    <input
                      type="date"
                      value={customStartDate}
                      onChange={(e) => setCustomStartDate(e.target.value)}
                      className="bg-warm-50 border border-stone-300 rounded-lg px-2 py-1 text-xs font-mono font-bold"
                    />
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-stone-500 font-bold">إلى:</span>
                    <input
                      type="date"
                      value={customEndDate}
                      onChange={(e) => setCustomEndDate(e.target.value)}
                      className="bg-warm-50 border border-stone-300 rounded-lg px-2 py-1 text-xs font-mono font-bold"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Aggregated Period KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
              <div className="bg-white p-3 rounded-xl border border-warm-200 shadow-xs text-right">
                <span className="text-[11px] font-bold text-stone-500 block">إجمالي مبيعات الفترة:</span>
                <span className="text-base sm:text-lg font-mono font-black text-brand-900">
                  {aggregatedPeriodTotals.totalSales.toLocaleString()} {storeSettings.currency}
                </span>
                <span className="block text-[10px] text-stone-400 mt-0.5 font-mono">
                  {aggregatedPeriodTotals.salesCount} فاتورة
                </span>
              </div>

              <div className="bg-white p-3 rounded-xl border border-warm-200 shadow-xs text-right">
                <span className="text-[11px] font-bold text-stone-500 block">إجمالي المردودات:</span>
                <span className="text-base sm:text-lg font-mono font-black text-rose-700">
                  -{aggregatedPeriodTotals.totalReturns.toLocaleString()} {storeSettings.currency}
                </span>
              </div>

              <div className="bg-white p-3 rounded-xl border border-warm-200 shadow-xs text-right">
                <span className="text-[11px] font-bold text-stone-500 block">إجمالي العربونات:</span>
                <span className="text-base sm:text-lg font-mono font-black text-emerald-700">
                  +{aggregatedPeriodTotals.totalDeposits.toLocaleString()} {storeSettings.currency}
                </span>
              </div>

              <div className="bg-white p-3 rounded-xl border border-warm-200 shadow-xs text-right">
                <span className="text-[11px] font-bold text-stone-500 block">إجمالي الصرفيات:</span>
                <span className="text-base sm:text-lg font-mono font-black text-rose-700">
                  -{aggregatedPeriodTotals.totalExpenses.toLocaleString()} {storeSettings.currency}
                </span>
                <span className="block text-[10px] text-stone-400 mt-0.5 font-mono">
                  {aggregatedPeriodTotals.expensesCount} سند
                </span>
              </div>

              <div className="bg-brand-900 text-white p-3 rounded-xl border border-gold-500/40 shadow-xs text-right col-span-2 sm:col-span-1">
                <span className="text-[11px] font-bold text-gold-300 block">صافي النقد التراكمي:</span>
                <span className="text-base sm:text-lg font-mono font-black text-white">
                  {aggregatedPeriodTotals.netCash.toLocaleString()} {storeSettings.currency}
                </span>
                <span className="block text-[10px] text-warm-200 mt-0.5">
                  ({filteredShifts.length} وردية مغلقة)
                </span>
              </div>
            </div>

            {/* Shifts Archive Table */}
            <div className="bg-white rounded-2xl border border-warm-200 shadow-xs">
              <table className="w-full text-right text-xs">
                <thead className="bg-warm-100 font-bold text-stone-700 border-b border-warm-200 sticky top-0 z-10 shadow-xs">
                  <tr>
                    <th className="py-2.5 px-3 sticky top-0 bg-warm-100 z-10 first:rounded-tr-2xl">رقم الوردية / Z</th>
                    <th className="py-2.5 px-3 sticky top-0 bg-warm-100 z-10">وقت الإغلاق</th>
                    <th className="py-2.5 px-3 sticky top-0 bg-warm-100 z-10">المبيعات</th>
                    <th className="py-2.5 px-3 sticky top-0 bg-warm-100 z-10">المردود</th>
                    <th className="py-2.5 px-3 sticky top-0 bg-warm-100 z-10">العربون</th>
                    <th className="py-2.5 px-3 sticky top-0 bg-warm-100 z-10">الصرفيات</th>
                    <th className="py-2.5 px-3 sticky top-0 bg-warm-100 z-10">صافي الصندوق</th>
                    <th className="py-2.5 px-3 sticky top-0 bg-warm-100 z-10">المسؤول</th>
                    <th className="py-2.5 px-3 text-center sticky top-0 bg-warm-100 z-10 last:rounded-tl-2xl">الإجراءات / طباعة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-warm-100">
                  {filteredShifts.length === 0 ? (
                    <tr>
                      <td colSpan="9" className="py-10 px-4 text-center space-y-2">
                        <div className="text-stone-600 font-black text-xs">
                          لا توجد ورديات مغلقة تطابق الفترة المحددة
                          {archiveFilter === 'week' && (
                            <span className="font-mono text-stone-500 font-bold mr-1.5">
                              ({periodBounds.weekStart.toLocaleDateString('ar-IQ-u-nu-latn')} - {periodBounds.now.toLocaleDateString('ar-IQ-u-nu-latn')})
                            </span>
                          )}
                        </div>
                        {combinedShifts.length > 0 && archiveFilter !== 'all' && (
                          <div className="flex flex-col items-center gap-2">
                            <span className="text-[11px] text-stone-500">
                              يوجد {combinedShifts.length} وردية مغلقة في الأرشيف
                              {parseShiftDate(combinedShifts[0]) && (
                                <>
                                  {' '}• أحدث وردية بتاريخ:{' '}
                                  <span className="font-mono font-bold text-stone-700">
                                    {parseShiftDate(combinedShifts[0]).toLocaleDateString('ar-IQ-u-nu-latn')}
                                  </span>
                                </>
                              )}
                            </span>
                            <button
                              type="button"
                              onClick={() => setArchiveFilter('all')}
                              className="px-3.5 py-1.5 rounded-xl bg-brand-800 hover:bg-brand-900 text-white text-xs font-bold cursor-pointer transition-colors"
                            >
                              عرض جميع الورديات ({combinedShifts.length})
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ) : (
                    visibleShifts.map((rep) => {
                      const isExpanded = expandedShiftId === rep.id;
                      const hasItems = rep.itemizedItems && rep.itemizedItems.length > 0;

                      return (
                        <React.Fragment key={rep.id}>
                          <tr className="hover:bg-warm-50/60">
                            <td className="py-2.5 px-3 font-mono font-bold text-brand-900">
                              {rep.shiftNo || rep.reportNo}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-stone-600">
                              {new Date(rep.closedAt).toLocaleDateString('ar-IQ-u-nu-latn')}{' '}
                              {new Date(rep.closedAt).toLocaleTimeString('ar-IQ-u-nu-latn', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </td>
                            <td className="py-2.5 px-3 font-mono font-bold">
                              {(rep.directSales || 0).toLocaleString()} {storeSettings.currency}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-rose-700 font-bold">
                              {(rep.salesReturns || 0) > 0
                                ? `-${(rep.salesReturns || 0).toLocaleString()} ${storeSettings.currency}`
                                : '-'}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-emerald-700 font-bold">
                              +{(rep.collectedDeposits || 0).toLocaleString()} {storeSettings.currency}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-rose-700 font-bold">
                              -{(rep.dailyExpenses || 0).toLocaleString()} {storeSettings.currency}
                            </td>
                            <td className="py-2.5 px-3 font-mono font-black text-brand-900 text-sm">
                              {(rep.netCash || 0).toLocaleString()} {storeSettings.currency}
                            </td>
                            <td className="py-2.5 px-3 text-stone-700">{rep.closedBy}</td>
                            <td className="py-2.5 px-3 text-center">
                              <div className="flex items-center justify-center gap-1.5 flex-wrap">
                                <button
                                  type="button"
                                  onClick={() => setSelectedShiftForSales(rep)}
                                  title="فتح قائمة جميع مبيعات وفواتير هذه الوردية مع وقت البيع"
                                  className="px-2.5 py-1.5 bg-brand-50 hover:bg-brand-100 text-brand-800 border border-brand-200 rounded-lg transition-colors cursor-pointer flex items-center gap-1 text-[11px] font-bold active:scale-95 whitespace-nowrap"
                                >
                                  <Receipt className="w-3.5 h-3.5 text-brand-800 shrink-0" />
                                  <span>قائمة المبيعات</span>
                                  {Number(rep.salesCount) > 0 && (
                                    <span className="font-mono text-[10px] bg-brand-800 text-gold-300 px-1.5 py-0.2 rounded-full font-black">
                                      {rep.salesCount}
                                    </span>
                                  )}
                                </button>
                                {hasItems && (
                                  <button
                                    onClick={() => setExpandedShiftId(isExpanded ? null : rep.id)}
                                    title="عرض الأصناف المباعة في هذه الوردية"
                                    className="p-1.5 hover:bg-stone-100 text-stone-600 rounded-lg transition-colors cursor-pointer"
                                  >
                                    {isExpanded ? (
                                      <ChevronUp className="w-4 h-4 text-brand-800" />
                                    ) : (
                                      <ChevronDown className="w-4 h-4 text-stone-500" />
                                    )}
                                  </button>
                                )}
                                <button
                                  onClick={() => reprintShiftZReport(rep)}
                                  title="إعادة طباعة تقرير Z"
                                  className="p-1.5 hover:bg-brand-50 text-stone-600 hover:text-brand-800 rounded-lg transition-colors cursor-pointer flex items-center gap-1"
                                >
                                  <Printer className="w-4 h-4 text-brand-800" />
                                  <span className="hidden xl:inline text-[10px] font-bold">طباعة Z</span>
                                </button>

                                {/* Delete Shift Action: Manager Only */}
                                {isManager && (
                                  <button
                                    onClick={() => setShiftToDelete(rep)}
                                    title="حذف سجل اليومية بالكامل (المدير العام فقط)"
                                    className="p-1.5 hover:bg-rose-50 text-rose-600 hover:text-rose-800 rounded-lg transition-colors cursor-pointer flex items-center gap-1"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                    <span className="hidden xl:inline text-[10px] font-bold">حذف</span>
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>

                          {/* Expandable itemized sold items breakdown */}
                          {isExpanded && hasItems && (
                            <tr className="bg-amber-50/40">
                              <td colSpan="9" className="p-3">
                                <div className="border border-amber-200 rounded-xl p-3 bg-white">
                                  <div className="text-xs font-bold text-stone-800 mb-2 flex items-center gap-1.5">
                                    <FileText className="w-3.5 h-3.5 text-brand-800" />
                                    <span>الأصناف المباعة في هذه الوردية ({rep.itemizedItems.length} صنف):</span>
                                  </div>
                                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 text-[11px]">
                                    {rep.itemizedItems.map((it, idx) => (
                                      <div
                                        key={idx}
                                        className="p-2 bg-stone-50 rounded-lg border border-stone-200 flex justify-between"
                                      >
                                        <span className="font-bold text-stone-800 truncate pr-1">{it.name}</span>
                                        <span className="font-mono text-brand-900 font-bold shrink-0">
                                          ×{it.quantity} ({Number(it.total).toLocaleString()})
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>

              {filteredShifts.length > ARCHIVE_PAGE_SIZE && (
                <div className="px-4 py-3 bg-warm-50/80 border-t border-warm-200 flex flex-wrap items-center justify-between gap-2 rounded-b-2xl">
                  <span className="text-xs font-bold text-stone-600">
                    عرض <span className="font-mono font-black text-brand-900">{visibleShifts.length}</span> من أصل{' '}
                    <span className="font-mono font-black text-stone-900">{filteredShifts.length}</span> وردية مغلقة
                  </span>
                  {filteredShifts.length > visibleShifts.length ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setArchiveVisibleCount((prev) => prev + ARCHIVE_PAGE_SIZE)}
                        className="px-3.5 py-1.5 rounded-xl bg-brand-800 hover:bg-brand-900 text-white font-black text-xs flex items-center gap-1 cursor-pointer active:scale-95"
                      >
                        <ChevronDown className="w-3.5 h-3.5 text-gold-300" />
                        <span>تحميل المزيد (+{Math.min(ARCHIVE_PAGE_SIZE, filteredShifts.length - visibleShifts.length)})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => startTransition(() => setArchiveVisibleCount(filteredShifts.length))}
                        className="px-3 py-1.5 rounded-xl bg-warm-100 hover:bg-warm-200 text-stone-800 border border-warm-300 font-bold text-xs cursor-pointer active:scale-95"
                      >
                        تحميل الكل ({filteredShifts.length})
                      </button>
                    </div>
                  ) : (
                    <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-xl">
                      تم عرض جميع الورديات ✓
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        )
      )}
    </div>

      {/* 1. Dedicated Shift Reset PIN Modal (Independent from Manager PIN) */}
      <ManagerPinModal
        isOpen={isPinModalOpen}
        onClose={() => setIsPinModalOpen(false)}
        onSuccess={handleResetPinSuccess}
        title="رمز تصفير اليومية (Shift Reset PIN)"
        promptMessage="أدخل رمز تصفير اليومية المعتمد لإغلاق الوردية وتصفير الصندوق وطباعة تقرير Z"
        expectedPin={storeSettings.resetPin || '9999'}
      />

      {/* 2. Z-Report Execution & Confirmation Dialog */}
      <ZReportConfirmationModal
        isOpen={isZModalOpen}
        onClose={() => setIsZModalOpen(false)}
      />

      {/* 2b. Shift Sales Archive Inspector Modal */}
      <ShiftSalesModal
        shiftRecord={selectedShiftForSales}
        isOpen={Boolean(selectedShiftForSales)}
        onClose={() => setSelectedShiftForSales(null)}
      />

      {/* 3. Delete Shift Record Confirmation & PIN Modal (Manager Only) */}
      <DeleteShiftRecordModal
        isOpen={Boolean(shiftToDelete)}
        onClose={() => setShiftToDelete(null)}
        shiftRecord={shiftToDelete}
        onConfirmDelete={handleConfirmDeleteShift}
      />

      {/* 4. Archive Access Manager PIN Modal */}
      <ManagerPinModal
        isOpen={isArchivePinModalOpen}
        onClose={() => setIsArchivePinModalOpen(false)}
        onSuccess={() => {
          setIsArchiveUnlocked(true);
          setActiveTab('past_zreports');
          setToastMessage('تم التحقق بنجاح - تم فتح أرشيف اليوميات والتقارير');
          setTimeout(() => setToastMessage(''), 3500);
        }}
        title="أرشيف اليوميات والتقارير"
        promptMessage="يرجى إدخال رمز المدير للوصول إلى أرشيف اليوميات والتقارير"
        expectedPin={storeSettings.managerPin || '1234'}
      />

      {/* 5. Undo/Cancel Expense Modal */}
      <UndoExpenseModal
        isOpen={!!expenseToUndo}
        onClose={() => setExpenseToUndo(null)}
        expense={expenseToUndo}
        onConfirm={handleConfirmUndoExpense}
        currency={storeSettings.currency || 'د.ع'}
      />

      {/* Floating Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-stone-900 text-white px-5 py-3 rounded-2xl shadow-2xl border border-emerald-500/50 flex items-center gap-2.5 text-xs sm:text-sm font-bold animate-fade-in">
          <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
