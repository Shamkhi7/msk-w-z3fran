import React, { useState, useMemo, useEffect, useRef, useDeferredValue, useCallback, startTransition } from 'react';
import {
  Receipt,
  Plus,
  Search,
  Calendar,
  Printer,
  Edit,
  Trash2,
  Lock,
  RotateCcw,
  Sliders,
  FolderPlus,
  ChevronDown,
  ArrowUp,
} from 'lucide-react';
import { usePOS } from '../../context/POSContext';
import { ExpenseFormModal } from './ExpenseFormModal';
import { UndoExpenseModal } from './UndoExpenseModal';
import { ManagerPinModal } from '../treasury/ManagerPinModal';
import { ManagePresetExpensesModal } from './ManagePresetExpensesModal';
import { ManageExpenseCategoriesModal } from './ManageExpenseCategoriesModal';

const PAGE_SIZE = 30;

// Cached Intl formatters (dramatically faster than calling toLocaleDateString per row)
const arDateFormatter = new Intl.DateTimeFormat('ar-IQ-u-nu-latn');
const arTimeFormatter = new Intl.DateTimeFormat('ar-IQ-u-nu-latn', {
  hour: '2-digit',
  minute: '2-digit',
});

function getIsoDatePrefix(dateValue) {
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// Memoized row so clicking "Load More (+30)" never re-renders already mounted rows
const ExpenseRow = React.memo(function ExpenseRow({
  exp,
  currency,
  isManager,
  isCurrentSession,
  onPrint,
  onEdit,
  onDelete,
  onUndo,
}) {
  const dateObj = new Date(exp.date);
  const isValidDate = !Number.isNaN(dateObj.getTime());

  return (
    <tr className="hover:bg-warm-50/70 transition-colors">
      <td className="py-3.5 px-4 font-mono font-black text-brand-900 whitespace-nowrap">
        {exp.voucherNo}
      </td>
      <td className="py-3.5 px-4 whitespace-nowrap text-stone-600 font-mono">
        {isValidDate ? arDateFormatter.format(dateObj) : '—'}{' '}
        {isValidDate && (
          <span className="text-[10.5px] text-stone-400 mr-1">
            {arTimeFormatter.format(dateObj)}
          </span>
        )}
      </td>
      <td className="py-3.5 px-4 whitespace-nowrap">
        <span
          className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold inline-flex items-center ${
            exp.shiftType === 'مسائي'
              ? 'bg-indigo-50 text-indigo-800 border border-indigo-200'
              : 'bg-amber-50 text-amber-800 border border-amber-200'
          }`}
        >
          {exp.shiftType === 'مسائي' ? 'مسائي' : 'صباحي'}
        </span>
      </td>
      <td className="py-3.5 px-4 whitespace-nowrap font-mono font-black text-rose-700 text-sm">
        {Number(exp.amount).toLocaleString()} {currency}
      </td>
      <td className="py-3.5 px-4 whitespace-nowrap">
        <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-warm-50 text-stone-700 border border-warm-200">
          {exp.category}
        </span>
      </td>
      <td className="py-3.5 px-4 text-stone-700 max-w-xs truncate font-medium" title={exp.description}>
        {exp.description}
      </td>
      <td className="py-3.5 px-4 text-center whitespace-nowrap">
        <div className="flex items-center justify-center gap-1.5">
          <button
            onClick={() => onPrint(exp)}
            title="طباعة سند صرف حراري"
            className="p-1.5 text-stone-500 hover:text-brand-800 hover:bg-brand-50 rounded-xl transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
          </button>

          {isManager ? (
            <>
              <button
                onClick={() => onEdit(exp)}
                title="تعديل وتصحيح السند (صلاحية المدير)"
                className="p-1.5 text-stone-600 hover:text-amber-700 hover:bg-amber-50 rounded-lg transition-colors cursor-pointer"
              >
                <Edit className="w-4 h-4" />
              </button>

              <button
                onClick={() => onDelete(exp)}
                title="إلغاء وحذف السند وإعادة المبلغ للصندوق (صلاحية المدير)"
                className="p-1.5 text-stone-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          ) : isCurrentSession ? (
            <button
              onClick={() => onUndo(exp)}
              title="تراجع عن سند الصرف وإعادة المبلغ تلقائياً للصندوق"
              className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 hover:border-amber-400 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer active:scale-95 shadow-xs"
            >
              <RotateCcw className="w-3.5 h-3.5 text-amber-700" />
              <span>تراجع</span>
            </button>
          ) : (
            <span
              className="text-[10px] text-stone-400 font-semibold px-2 py-0.5 bg-stone-100 rounded-md flex items-center gap-1 border border-stone-200"
              title="هذا السند يتبع وردية سابقة مغلقة، لا يمكن التراجع عنه أو حذفه إلا من قبل المدير العام"
            >
              <Lock className="w-3 h-3 text-stone-400" />
              <span>محمي</span>
            </span>
          )}
        </div>
      </td>
    </tr>
  );
});

export function ExpensesModule() {
  const {
    expenses,
    deleteExpense,
    undoExpense,
    triggerPrint,
    printCombinedExpenses,
    storeSettings,
    currentSession,
    isManager,
    expenseCategories,
  } = usePOS();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [expenseToUndo, setExpenseToUndo] = useState(null);
  const [isManagePresetsOpen, setIsManagePresetsOpen] = useState(false);
  const [isManageCategoriesOpen, setIsManageCategoriesOpen] = useState(false);
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [pinPromptTarget, setPinPromptTarget] = useState('presets'); // 'presets' | 'categories' | 'reveal_total'
  const [isTotalRevealed, setIsTotalRevealed] = useState(false);

  const handleOpenManagePresets = () => {
    if (isManager) {
      setIsManagePresetsOpen(true);
    } else {
      setPinPromptTarget('presets');
      setIsPinModalOpen(true);
    }
  };

  const handleOpenManageCategories = () => {
    if (isManager) {
      setIsManageCategoriesOpen(true);
    } else {
      setPinPromptTarget('categories');
      setIsPinModalOpen(true);
    }
  };

  const handlePinSuccess = () => {
    if (pinPromptTarget === 'categories') {
      setIsManageCategoriesOpen(true);
    } else if (pinPromptTarget === 'reveal_total') {
      setIsTotalRevealed(true);
    } else {
      setIsManagePresetsOpen(true);
    }
  };

  // View Scope, Filters & Progressive Pagination (30 items per batch)
  const [viewScope, setViewScope] = useState('today'); // 'today' | 'all'
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [shiftFilter, setShiftFilter] = useState('ALL'); // 'ALL' | 'صباحي' | 'مسائي'
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const tableScrollRef = useRef(null);

  const todayStr = useMemo(() => getIsoDatePrefix(new Date()), []);

  const safeCategories = useMemo(
    () =>
      expenseCategories && expenseCategories.length > 0
        ? expenseCategories
        : [
            'مواد أولية',
            'نسريات ومصاريف يومية',
            'رواتب وأجور',
            'صيانة ومعدات',
            'فواتير وكهرباء وماء',
            'أخرى',
          ],
    [expenseCategories]
  );

  // Reset pagination to 30 whenever scope or filters change
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
    if (tableScrollRef.current) {
      tableScrollRef.current.scrollTop = 0;
    }
  }, [viewScope, deferredSearchQuery, selectedCategory, shiftFilter, startDate, endDate]);

  // Memoized Filtering Logic (instantaneous even on thousands of archived expenses)
  const filteredExpenses = useMemo(() => {
    const query = deferredSearchQuery.trim().toLowerCase();
    return (expenses || []).filter((item) => {
      const itemDate = getIsoDatePrefix(item.date);
      const isCurrentSessionOrToday =
        item.sessionId === currentSession.sessionId || itemDate === todayStr;

      if (viewScope === 'today' && !isCurrentSessionOrToday) {
        return false;
      }

      if (selectedCategory !== 'ALL' && item.category !== selectedCategory) {
        return false;
      }

      if (shiftFilter !== 'ALL' && (item.shiftType || 'صباحي') !== shiftFilter) {
        return false;
      }

      if (startDate && itemDate < startDate) {
        return false;
      }

      if (endDate && itemDate > endDate) {
        return false;
      }

      if (query) {
        const matchesDesc = item.description && item.description.toLowerCase().includes(query);
        const matchesVoucher = item.voucherNo && item.voucherNo.toLowerCase().includes(query);
        const matchesCat = item.category && item.category.toLowerCase().includes(query);
        if (!matchesDesc && !matchesVoucher && !matchesCat) return false;
      }

      return true;
    });
  }, [
    expenses,
    currentSession.sessionId,
    todayStr,
    viewScope,
    deferredSearchQuery,
    selectedCategory,
    shiftFilter,
    startDate,
    endDate,
  ]);

  // Slice ONLY the currently loaded batch (30, 60, 90...) for crisp DOM rendering
  const visibleExpenses = useMemo(
    () => filteredExpenses.slice(0, visibleCount),
    [filteredExpenses, visibleCount]
  );

  const remainingCount = Math.max(0, filteredExpenses.length - visibleExpenses.length);

  // Full filtered total (always accurate across all matching expenses, not just current page)
  const totalFilteredAmount = useMemo(
    () => filteredExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0),
    [filteredExpenses]
  );

  // Session expenses count
  const todaySessionExpensesCount = useMemo(
    () =>
      (expenses || []).filter(
        (e) => e.sessionId === currentSession.sessionId || getIsoDatePrefix(e.date) === todayStr
      ).length,
    [expenses, currentSession.sessionId, todayStr]
  );

  const handlePrintExpense = useCallback(
    (exp) => {
      triggerPrint('expense', exp);
    },
    [triggerPrint]
  );

  const handleEdit = useCallback(
    (exp) => {
      if (!isManager) {
        alert('عذراً، تعديل وتصحيح سندات الصرف محصور بصلاحية حساب المدير العام فقط.');
        return;
      }
      setEditingExpense(exp);
      setIsFormOpen(true);
    },
    [isManager]
  );

  const handleConfirmUndo = () => {
    if (!expenseToUndo) return;
    undoExpense(expenseToUndo.id);
    setExpenseToUndo(null);
  };

  const handleDelete = useCallback(
    (exp) => {
      if (!isManager) {
        alert('عذراً، حذف سندات الصرف محصور بصلاحية حساب المدير العام فقط.');
        return;
      }
      setExpenseToUndo(exp);
    },
    [isManager]
  );

  const handleUndoPrompt = useCallback((exp) => {
    setExpenseToUndo(exp);
  }, []);

  return (
    <div className="flex flex-col h-full bg-[#FAF8F5] overflow-hidden select-none">
      {/* Executive Action & Scope Bar */}
      <div className="px-4 py-3 bg-white/95 border-b border-warm-200/90 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        {/* Segmented Scope Switcher */}
        <div className="flex items-center gap-1 bg-warm-100/90 p-1 rounded-2xl border border-warm-200">
          <button
            onClick={() => setViewScope('today')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              viewScope === 'today'
                ? 'bg-brand-800 text-white shadow-xs font-black'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>صرفيات اليوم ({todaySessionExpensesCount})</span>
          </button>
          <button
            onClick={() => setViewScope('all')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              viewScope === 'all'
                ? 'bg-brand-800 text-white shadow-xs font-black'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>الأرشيف الكامل ({expenses.length})</span>
          </button>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={printCombinedExpenses}
            title="طباعة جميع صرفيات اليوم في وصل واحد"
            className="bg-stone-800 hover:bg-stone-900 text-white font-bold px-3.5 py-2 rounded-xl text-xs flex items-center gap-1.5 shadow-xs transition-all cursor-pointer active:scale-95"
          >
            <Printer className="w-3.5 h-3.5 text-gold-300" />
            <span>طباعة صرفيات اليوم ({todaySessionExpensesCount})</span>
          </button>

          <button
            onClick={handleOpenManagePresets}
            className="bg-warm-50 hover:bg-warm-100 text-stone-700 border border-warm-200 font-bold px-3 py-2 rounded-xl text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Sliders className="w-3.5 h-3.5 text-brand-700" />
            <span>المعتادة</span>
          </button>

          <button
            onClick={handleOpenManageCategories}
            className="bg-warm-50 hover:bg-warm-100 text-stone-700 border border-warm-200 font-bold px-3 py-2 rounded-xl text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <FolderPlus className="w-3.5 h-3.5 text-brand-700" />
            <span>التصنيفات</span>
          </button>

          <button
            onClick={() => {
              setEditingExpense(null);
              setIsFormOpen(true);
            }}
            className="bg-gradient-to-b from-brand-700 to-brand-900 hover:brightness-110 text-white font-black px-4 py-2 rounded-xl text-xs sm:text-sm flex items-center gap-1.5 shadow-md shadow-brand-950/20 border border-gold-400/30 transition-all cursor-pointer active:scale-95"
          >
            <Plus className="w-4 h-4 text-gold-300" />
            <span>سند صرف جديد</span>
          </button>
        </div>
      </div>

      {/* Elevated Bento Summary KPIs */}
      <div className="px-4 pt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 shrink-0">
        <div className="bg-white p-4 rounded-2xl border border-warm-200/80 shadow-card flex items-center justify-between">
          <div>
            <div className="text-[11px] text-stone-500 font-bold">إجمالي الصرفيات المعروضة</div>
            <div className="text-2xl font-mono font-black text-rose-700 mt-1">
              {(isManager || isTotalRevealed) ? (
                <>
                  {totalFilteredAmount.toLocaleString()}{' '}
                  <span className="text-xs font-arabic font-semibold text-stone-500">
                    {storeSettings.currency}
                  </span>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setPinPromptTarget('reveal_total');
                    setIsPinModalOpen(true);
                  }}
                  title="المجموع محمي للمدير - اضغط لفتح القفل"
                  className="inline-flex items-center gap-1.5 text-stone-400 hover:text-stone-700 font-mono tracking-widest text-lg cursor-pointer transition-colors"
                >
                  <span>••••••• {storeSettings.currency}</span>
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                </button>
              )}
            </div>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-rose-50 border border-rose-200/70 text-rose-700 flex items-center justify-center font-mono font-black text-sm">
            {filteredExpenses.length}
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-warm-200/80 shadow-card flex items-center justify-between">
          <div>
            <div className="text-[11px] text-stone-500 font-bold">سندات الوردية النشطة</div>
            <div className="text-2xl font-mono font-black text-stone-900 mt-1">
              {todaySessionExpensesCount}{' '}
              <span className="text-xs font-arabic font-semibold text-stone-500">سند صرف</span>
            </div>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-brand-50 border border-brand-200/70 text-brand-800 flex items-center justify-center">
            <Receipt className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-warm-200/80 shadow-card flex items-center justify-between">
          <div>
            <div className="text-[11px] text-stone-500 font-bold">حالة الأرشيف الدائم</div>
            <div className="text-xs font-bold text-emerald-700 mt-1.5 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>محفوظ دائمًا لا يُحذف عند التصفير</span>
            </div>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200/70 text-emerald-800 font-black text-xs">
            محمي
          </div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="px-4 py-3 flex flex-wrap items-center gap-2 shrink-0">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث بالبيان، التصنيف، أو رقم السند..."
            className="w-full pl-3 pr-10 py-2 bg-white border border-warm-200 rounded-xl text-xs font-semibold text-stone-800 focus:outline-none focus:border-brand-700 focus:ring-2 focus:ring-brand-800/15 shadow-2xs"
          />
        </div>

        <select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className="bg-white border border-warm-200 rounded-xl px-3 py-2 text-xs font-bold text-stone-700 focus:outline-none focus:border-brand-700 cursor-pointer shadow-2xs"
        >
          <option value="ALL">جميع التصنيفات</option>
          {safeCategories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <div className="flex items-center bg-white p-1 rounded-xl border border-warm-200 shadow-2xs">
          {[
            { id: 'ALL', label: 'الكل' },
            { id: 'صباحي', label: 'الصباحي' },
            { id: 'مسائي', label: 'المسائي' },
          ].map((s) => (
            <button
              key={s.id}
              onClick={() => setShiftFilter(s.id)}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                shiftFilter === s.id
                  ? 'bg-brand-800 text-white shadow-2xs font-black'
                  : 'text-stone-600 hover:text-brand-900 hover:bg-warm-50'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 bg-white border border-warm-200 rounded-xl px-3 py-1.5 shadow-2xs">
          <span className="text-[10.5px] font-bold text-stone-500">من</span>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="text-xs border-0 focus:outline-none font-mono bg-transparent"
          />
          <span className="text-[10.5px] font-bold text-stone-500">إلى</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="text-xs border-0 focus:outline-none font-mono bg-transparent"
          />
        </div>

        {(searchQuery || selectedCategory !== 'ALL' || shiftFilter !== 'ALL' || startDate || endDate) && (
          <button
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('ALL');
              setShiftFilter('ALL');
              setStartDate('');
              setEndDate('');
            }}
            className="text-xs text-brand-800 font-bold hover:underline px-2 cursor-pointer"
          >
            مسح الفلاتر
          </button>
        )}
      </div>

      {/* Modern Data Table with 30-item Progressive Loading */}
      <div ref={tableScrollRef} className="flex-1 px-4 pb-4 overflow-y-auto">
        <div className="bg-white border border-warm-200/80 rounded-2xl shadow-card overflow-hidden">
          <table className="w-full text-right text-xs">
            <thead className="bg-warm-50 text-stone-600 font-black border-b border-warm-200 sticky top-0 z-10">
              <tr>
                <th className="py-3.5 px-4">رقم السند</th>
                <th className="py-3.5 px-4">التاريخ والوقت</th>
                <th className="py-3.5 px-4">الشفت</th>
                <th className="py-3.5 px-4">المبلغ</th>
                <th className="py-3.5 px-4">التصنيف</th>
                <th className="py-3.5 px-4">بيان الصرف</th>
                <th className="py-3.5 px-4 text-center">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-warm-100">
              {visibleExpenses.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-stone-400 font-bold">
                    {viewScope === 'today'
                      ? 'لا توجد صرفيات مسجلة في الوردية النشطة حتى الآن'
                      : 'لا توجد سندات صرف مطابقة للفلاتر'}
                  </td>
                </tr>
              ) : (
                visibleExpenses.map((exp) => (
                  <ExpenseRow
                    key={exp.id}
                    exp={exp}
                    currency={storeSettings.currency}
                    isManager={isManager}
                    isCurrentSession={exp.sessionId === currentSession.sessionId}
                    onPrint={handlePrintExpense}
                    onEdit={handleEdit}
                    onDelete={handleDelete}
                    onUndo={handleUndoPrompt}
                  />
                ))
              )}
            </tbody>
          </table>

          {/* Progressive Pagination Footer (30 per batch + Load More) */}
          {filteredExpenses.length > 0 && (
            <div className="px-4 py-3 bg-warm-50/80 border-t border-warm-200/80 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="text-xs font-bold text-stone-600">
                  عرض{' '}
                  <span className="font-mono font-black text-brand-900">
                    {visibleExpenses.length.toLocaleString()}
                  </span>{' '}
                  من أصل{' '}
                  <span className="font-mono font-black text-stone-900">
                    {filteredExpenses.length.toLocaleString()}
                  </span>{' '}
                  سند صرف
                </span>

                {filteredExpenses.length > PAGE_SIZE && (
                  <div className="hidden sm:block w-28 h-1.5 bg-warm-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-brand-800 rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.min(100, Math.round((visibleExpenses.length / filteredExpenses.length) * 100))}%`,
                      }}
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {visibleExpenses.length > PAGE_SIZE && (
                  <button
                    type="button"
                    onClick={() => {
                      if (tableScrollRef.current) {
                        tableScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
                      }
                    }}
                    className="px-3 py-1.5 rounded-xl bg-white hover:bg-warm-100 text-stone-600 border border-warm-200 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                    <span>للأعلى</span>
                  </button>
                )}

                {remainingCount > 0 ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                      className="px-4 py-1.5 rounded-xl bg-brand-800 hover:bg-brand-900 text-white font-black text-xs flex items-center gap-1.5 shadow-xs transition-all cursor-pointer active:scale-95"
                    >
                      <ChevronDown className="w-4 h-4 text-gold-300" />
                      <span>
                        تحميل المزيد (+{Math.min(PAGE_SIZE, remainingCount)})
                      </span>
                    </button>

                    {remainingCount > PAGE_SIZE && (
                      <button
                        type="button"
                        onClick={() => setVisibleCount((prev) => prev + 100)}
                        className="px-3 py-1.5 rounded-xl bg-white hover:bg-brand-50 text-brand-800 border border-brand-200 font-bold text-xs transition-all cursor-pointer active:scale-95"
                      >
                        +{Math.min(100, remainingCount)} سند
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        startTransition(() => {
                          setVisibleCount(filteredExpenses.length);
                        });
                      }}
                      className="px-3 py-1.5 rounded-xl bg-warm-100 hover:bg-warm-200 text-stone-800 border border-warm-300 font-bold text-xs transition-all cursor-pointer active:scale-95"
                    >
                      تحميل الكل ({filteredExpenses.length.toLocaleString()})
                    </button>
                  </>
                ) : (
                  filteredExpenses.length > PAGE_SIZE && (
                    <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-xl">
                      تم عرض جميع السندات ✓
                    </span>
                  )
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <ExpenseFormModal
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setEditingExpense(null);
        }}
        initialData={editingExpense}
      />

      <UndoExpenseModal
        isOpen={!!expenseToUndo}
        onClose={() => setExpenseToUndo(null)}
        expense={expenseToUndo}
        onConfirm={handleConfirmUndo}
        currency={storeSettings.currency || 'د.ع'}
      />

      {/* Manager Preset Expenses Configuration Modal */}
      <ManagePresetExpensesModal
        isOpen={isManagePresetsOpen}
        onClose={() => setIsManagePresetsOpen(false)}
      />

      {/* Manager Expense Categories Modal */}
      <ManageExpenseCategoriesModal
        isOpen={isManageCategoriesOpen}
        onClose={() => setIsManageCategoriesOpen(false)}
      />

      {/* PIN Verification Modal for Cashier */}
      <ManagerPinModal
        isOpen={isPinModalOpen}
        onClose={() => setIsPinModalOpen(false)}
        onSuccess={handlePinSuccess}
        title="صلاحية المدير العام"
        promptMessage={
          pinPromptTarget === 'categories'
            ? 'يرجى إدخال رمز المدير للوصول إلى إدارة تصنيفات الصرفيات'
            : 'يرجى إدخال رمز المدير للوصول إلى إدارة وتخصيص الصرفيات المعتادة'
        }
      />
    </div>
  );
}
