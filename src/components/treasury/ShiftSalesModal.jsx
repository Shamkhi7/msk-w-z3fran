import React, { useState, useMemo, useEffect, useDeferredValue, startTransition } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Receipt,
  Clock,
  Search,
  Printer,
  Banknote,
  CreditCard,
  ChevronDown,
  ChevronUp,
  Sun,
  Moon,
  Truck,
  User,
  ShoppingBag,
  Edit3,
  FileText,
} from 'lucide-react';
import { usePOS } from '../../context/POSContext';

const PAGE_SIZE = 30;

const arDateFormatter = new Intl.DateTimeFormat('ar-IQ-u-nu-latn', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const arTimeFormatter = new Intl.DateTimeFormat('ar-IQ-u-nu-latn', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: true,
});

function isCardPayment(method) {
  const m = String(method || '').toLowerCase();
  return m.includes('بطاقة') || m.includes('إلكتروني') || m.includes('card') || m.includes('qi');
}

export function ShiftSalesModal({ shiftRecord, isOpen, onClose }) {
  const { salesHistory, storeSettings, triggerPrint, isManager, openEditSaleModal } = usePOS();

  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearch = useDeferredValue(searchQuery);
  const [paymentFilter, setPaymentFilter] = useState('ALL'); // 'ALL' | 'cash' | 'card'
  const [shiftPeriodFilter, setShiftPeriodFilter] = useState('ALL'); // 'ALL' | 'صباحي' | 'مسائي'
  const [expandedSaleId, setExpandedSaleId] = useState(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  // Reset modal filters & close on Esc
  useEffect(() => {
    if (isOpen) {
      setSearchQuery('');
      setPaymentFilter('ALL');
      setShiftPeriodFilter('ALL');
      setExpandedSaleId(null);
      setVisibleCount(PAGE_SIZE);
    }
  }, [isOpen, shiftRecord?.id]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [deferredSearch, paymentFilter, shiftPeriodFilter]);

  // Match all sales belonging to this archived shift (by sessionId, with timestamp fallback)
  const shiftSales = useMemo(() => {
    if (!shiftRecord || !Array.isArray(salesHistory)) return [];

    let matched = [];
    if (shiftRecord.sessionId) {
      matched = salesHistory.filter((s) => s.sessionId === shiftRecord.sessionId);
    }

    // Fallback by openedAt..closedAt range if older archived shift had no sessionId match
    if (matched.length === 0 && shiftRecord.openedAt && shiftRecord.closedAt) {
      const startMs = new Date(shiftRecord.openedAt).getTime();
      const endMs = new Date(shiftRecord.closedAt).getTime();
      if (!Number.isNaN(startMs) && !Number.isNaN(endMs)) {
        matched = salesHistory.filter((s) => {
          const t = new Date(s.date).getTime();
          return !Number.isNaN(t) && t >= startMs && t <= endMs;
        });
      }
    }

    // Sort newest first by exact sale timestamp
    return [...matched].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [shiftRecord, salesHistory]);

  // Summary metrics across all matched sales of this shift
  const shiftStats = useMemo(() => {
    let totalAmount = 0;
    let cashAmount = 0;
    let cardAmount = 0;
    let cashCount = 0;
    let cardCount = 0;

    shiftSales.forEach((s) => {
      const net = Number(s.netTotal || 0);
      totalAmount += net;
      if (isCardPayment(s.paymentMethod)) {
        cardAmount += net;
        cardCount += 1;
      } else {
        cashAmount += net;
        cashCount += 1;
      }
    });

    return {
      totalCount: shiftSales.length,
      totalAmount,
      cashAmount,
      cardAmount,
      cashCount,
      cardCount,
    };
  }, [shiftSales]);

  // Apply search & filter pills
  const filteredSales = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return shiftSales.filter((sale) => {
      if (paymentFilter === 'cash' && isCardPayment(sale.paymentMethod)) return false;
      if (paymentFilter === 'card' && !isCardPayment(sale.paymentMethod)) return false;

      if (shiftPeriodFilter !== 'ALL' && (sale.shiftType || 'صباحي') !== shiftPeriodFilter) {
        return false;
      }

      if (q) {
        const matchesNo = sale.receiptNo && String(sale.receiptNo).toLowerCase().includes(q);
        const matchesCustomer = sale.customerName && String(sale.customerName).toLowerCase().includes(q);
        const matchesCashier = sale.cashierName && String(sale.cashierName).toLowerCase().includes(q);
        const matchesItem = (sale.items || []).some(
          (it) => it.product?.name && it.product.name.toLowerCase().includes(q)
        );
        if (!matchesNo && !matchesCustomer && !matchesCashier && !matchesItem) return false;
      }

      return true;
    });
  }, [shiftSales, deferredSearch, paymentFilter, shiftPeriodFilter]);

  const visibleSales = useMemo(
    () => filteredSales.slice(0, visibleCount),
    [filteredSales, visibleCount]
  );

  const remainingCount = Math.max(0, filteredSales.length - visibleSales.length);

  if (!isOpen || !shiftRecord) return null;

  const closedDateObj = shiftRecord.closedAt ? new Date(shiftRecord.closedAt) : null;
  const openedDateObj = shiftRecord.openedAt ? new Date(shiftRecord.openedAt) : null;
  const currency = storeSettings?.currency || 'د.ع';

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      dir="rtl"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-sm animate-fade-in select-none font-arabic"
    >
      <div className="bg-[#FAF8F5] border border-warm-300/80 rounded-3xl shadow-elevated max-w-5xl w-full overflow-hidden flex flex-col max-h-[92vh] animate-scale-up">
        {/* Modal Header */}
        <div className="bg-gradient-to-l from-brand-900 via-brand-800 to-brand-800 text-white px-5 py-4 flex items-center justify-between gap-3 border-b border-gold-400/25 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white/10 border border-gold-400/40 flex items-center justify-center shrink-0">
              <Receipt className="w-5 h-5 text-gold-300" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-black text-base tracking-tight text-white">
                  قائمة مبيعات الوردية
                </h3>
                <span className="font-mono font-bold text-[11px] bg-black/25 text-gold-300 border border-gold-400/35 px-2.5 py-0.5 rounded-full">
                  {shiftRecord.shiftNo || shiftRecord.reportNo}
                </span>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-warm-200/90 mt-0.5 flex-wrap font-mono">
                {openedDateObj && !Number.isNaN(openedDateObj.getTime()) && (
                  <span>
                    الفتح: {arDateFormatter.format(openedDateObj)} • {arTimeFormatter.format(openedDateObj)}
                  </span>
                )}
                {closedDateObj && !Number.isNaN(closedDateObj.getTime()) && (
                  <span>
                    الإغلاق: {arDateFormatter.format(closedDateObj)} • {arTimeFormatter.format(closedDateObj)}
                  </span>
                )}
                {shiftRecord.closedBy && (
                  <span className="font-arabic font-bold text-gold-200">
                    المسؤول: {shiftRecord.closedBy}
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            title="إغلاق (Esc)"
            className="text-warm-200/80 hover:text-white p-2 rounded-xl hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Summary KPI Strip */}
        <div className="px-4 sm:px-5 pt-4 pb-2 grid grid-cols-2 sm:grid-cols-4 gap-2.5 shrink-0">
          <div className="bg-white rounded-2xl p-3 border border-warm-200 shadow-2xs">
            <span className="text-[11px] font-bold text-stone-500 block">عدد الفواتير</span>
            <div className="text-lg font-mono font-black text-stone-900 mt-0.5">
              {shiftStats.totalCount.toLocaleString()}{' '}
              <span className="text-[11px] font-arabic font-semibold text-stone-500">فاتورة</span>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-3 border border-warm-200 shadow-2xs">
            <span className="text-[11px] font-bold text-stone-500 block">إجمالي مبيعات الوردية</span>
            <div className="text-lg font-mono font-black text-brand-900 mt-0.5">
              {shiftStats.totalAmount.toLocaleString()}{' '}
              <span className="text-[11px] font-arabic font-semibold text-stone-500">{currency}</span>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-3 border border-emerald-200/80 shadow-2xs">
            <span className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
              <Banknote className="w-3.5 h-3.5" />
              <span>مبيعات الكاش ({shiftStats.cashCount})</span>
            </span>
            <div className="text-lg font-mono font-black text-emerald-800 mt-0.5">
              {shiftStats.cashAmount.toLocaleString()}{' '}
              <span className="text-[11px] font-arabic font-semibold text-stone-500">{currency}</span>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-3 border border-indigo-200/80 shadow-2xs">
            <span className="text-[11px] font-bold text-indigo-700 flex items-center gap-1">
              <CreditCard className="w-3.5 h-3.5" />
              <span>الدفع الإلكتروني ({shiftStats.cardCount})</span>
            </span>
            <div className="text-lg font-mono font-black text-indigo-800 mt-0.5">
              {shiftStats.cardAmount.toLocaleString()}{' '}
              <span className="text-[11px] font-arabic font-semibold text-stone-500">{currency}</span>
            </div>
          </div>
        </div>

        {/* Search & Filter Bar */}
        <div className="px-4 sm:px-5 py-2.5 flex flex-wrap items-center gap-2 shrink-0">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث برقم الفاتورة، اسم الصنف، الكاشير، أو الزبون..."
              className="w-full pl-3 pr-10 py-2 bg-white border border-warm-200 rounded-xl text-xs font-semibold text-stone-800 placeholder:text-stone-400 focus:outline-none focus:border-brand-700 focus:ring-2 focus:ring-brand-800/15 shadow-2xs"
            />
          </div>

          {/* Payment Method Filter */}
          <div className="flex items-center bg-white p-1 rounded-xl border border-warm-200 shadow-2xs">
            {[
              { id: 'ALL', label: 'الكل' },
              { id: 'cash', label: 'نقداً' },
              { id: 'card', label: 'بطاقة' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPaymentFilter(opt.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  paymentFilter === opt.id
                    ? 'bg-brand-800 text-white shadow-2xs font-black'
                    : 'text-stone-600 hover:text-brand-900 hover:bg-warm-50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Morning / Evening Filter */}
          <div className="flex items-center bg-white p-1 rounded-xl border border-warm-200 shadow-2xs">
            {[
              { id: 'ALL', label: 'كل الشفتات' },
              { id: 'صباحي', label: 'صباحي' },
              { id: 'مسائي', label: 'مسائي' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setShiftPeriodFilter(opt.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  shiftPeriodFilter === opt.id
                    ? 'bg-brand-800 text-white shadow-2xs font-black'
                    : 'text-stone-600 hover:text-brand-900 hover:bg-warm-50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Sales List Table */}
        <div className="flex-1 px-4 sm:px-5 pb-4 overflow-y-auto min-h-0">
          <div className="bg-white rounded-2xl border border-warm-200 shadow-card overflow-hidden">
            {visibleSales.length === 0 ? (
              <div className="p-8 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-warm-100 text-stone-400 flex items-center justify-center mx-auto">
                  <ShoppingBag className="w-6 h-6" />
                </div>
                <p className="text-sm font-black text-stone-700">
                  {shiftSales.length === 0
                    ? 'لا توجد فواتير فردية محفوظة لهذه الوردية في سجل المبيعات'
                    : 'لا توجد فواتير مطابقة لخيارات البحث أو الفلترة'}
                </p>
                {shiftSales.length === 0 && shiftRecord.itemizedItems && shiftRecord.itemizedItems.length > 0 && (
                  <div className="mt-4 text-right bg-warm-50 border border-warm-200 rounded-2xl p-4">
                    <div className="text-xs font-black text-brand-900 mb-2.5 flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-brand-800" />
                      <span>ملخص الأصناف المباعة في هذه الوردية ({shiftRecord.itemizedItems.length} صنف):</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                      {shiftRecord.itemizedItems.map((it, idx) => (
                        <div
                          key={idx}
                          className="p-2.5 bg-white rounded-xl border border-warm-200 flex items-center justify-between gap-2"
                        >
                          <span className="font-bold text-stone-800 truncate">{it.name}</span>
                          <span className="font-mono font-black text-brand-900 shrink-0">
                            ×{it.quantity} ({Number(it.total || 0).toLocaleString()})
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-warm-50 text-stone-600 font-black border-b border-warm-200 sticky top-0 z-10">
                      <tr>
                        <th className="py-3 px-3.5 whitespace-nowrap">رقم الفاتورة</th>
                        <th className="py-3 px-3.5 whitespace-nowrap">وقت البيع</th>
                        <th className="py-3 px-3.5">الأصناف المباعة</th>
                        <th className="py-3 px-3.5 whitespace-nowrap">طريقة الدفع</th>
                        <th className="py-3 px-3.5 whitespace-nowrap">الكاشير / الشفت</th>
                        <th className="py-3 px-3.5 whitespace-nowrap">المجموع</th>
                        <th className="py-3 px-3.5 text-center whitespace-nowrap">إجراءات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-warm-100">
                      {visibleSales.map((sale) => {
                        const saleDate = new Date(sale.date);
                        const validDate = !Number.isNaN(saleDate.getTime());
                        const isCard = isCardPayment(sale.paymentMethod);
                        const isExpanded = expandedSaleId === sale.id;
                        const itemsList = sale.items || [];
                        const firstSummary = itemsList
                          .slice(0, 2)
                          .map((it) => `${it.product?.name || 'صنف'} ×${it.quantity}`)
                          .join(' • ');
                        const extraItemsCount = Math.max(0, itemsList.length - 2);
                        const hasRealCustomer =
                          sale.customerName &&
                          !['زبون عام', 'زبون كاش مباشر', 'زبون مباشر'].includes(sale.customerName.trim());

                        return (
                          <React.Fragment key={sale.id}>
                            <tr
                              onClick={() => setExpandedSaleId(isExpanded ? null : sale.id)}
                              className={`transition-colors cursor-pointer ${
                                isExpanded ? 'bg-brand-50/40' : 'hover:bg-warm-50/70'
                              }`}
                            >
                              <td className="py-3 px-3.5 font-mono font-black text-brand-900 whitespace-nowrap">
                                <div className="flex items-center gap-1.5">
                                  {isExpanded ? (
                                    <ChevronUp className="w-3.5 h-3.5 text-brand-800 shrink-0" />
                                  ) : (
                                    <ChevronDown className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                                  )}
                                  <span>{sale.receiptNo}</span>
                                </div>
                              </td>

                              <td className="py-3 px-3.5 whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-warm-50 border border-warm-200 font-mono font-black text-stone-900 text-[11.5px]">
                                  <Clock className="w-3.5 h-3.5 text-brand-700 shrink-0" />
                                  <span>{validDate ? arTimeFormatter.format(saleDate) : '—'}</span>
                                </div>
                                {validDate && (
                                  <div className="text-[10px] font-mono text-stone-400 mt-0.5 pr-1">
                                    {arDateFormatter.format(saleDate)}
                                  </div>
                                )}
                              </td>

                              <td className="py-3 px-3.5 max-w-[260px]">
                                <div className="font-bold text-stone-800 truncate" title={firstSummary}>
                                  {firstSummary || '—'}
                                </div>
                                <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                  <span className="text-[10px] font-mono font-bold text-stone-500">
                                    {itemsList.length} {itemsList.length === 1 ? 'صنف' : 'أصناف'}
                                  </span>
                                  {extraItemsCount > 0 && (
                                    <span className="text-[10px] font-bold text-brand-700 bg-brand-50 px-1.5 py-0.2 rounded">
                                      +{extraItemsCount} أخرى
                                    </span>
                                  )}
                                  {Number(sale.deliveryFee) > 0 && (
                                    <span className="text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.2 rounded inline-flex items-center gap-0.5">
                                      <Truck className="w-2.5 h-2.5" />
                                      توصيل
                                    </span>
                                  )}
                                </div>
                              </td>

                              <td className="py-3 px-3.5 whitespace-nowrap">
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold inline-flex items-center gap-1 border ${
                                    isCard
                                      ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                                      : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  }`}
                                >
                                  {isCard ? (
                                    <CreditCard className="w-3 h-3" />
                                  ) : (
                                    <Banknote className="w-3 h-3" />
                                  )}
                                  <span>{isCard ? 'بطاقة' : 'نقداً'}</span>
                                </span>
                              </td>

                              <td className="py-3 px-3.5 whitespace-nowrap">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-bold text-stone-700">
                                    {sale.cashierName || 'كاشير'}
                                  </span>
                                  <span
                                    className={`px-1.5 py-0.2 rounded text-[10px] font-bold inline-flex items-center gap-0.5 ${
                                      sale.shiftType === 'مسائي'
                                        ? 'bg-indigo-50 text-indigo-700'
                                        : 'bg-amber-50 text-amber-700'
                                    }`}
                                  >
                                    {sale.shiftType === 'مسائي' ? (
                                      <Moon className="w-2.5 h-2.5" />
                                    ) : (
                                      <Sun className="w-2.5 h-2.5" />
                                    )}
                                    {sale.shiftType || 'صباحي'}
                                  </span>
                                </div>
                                {hasRealCustomer && (
                                  <div className="text-[10.5px] text-stone-500 mt-0.5 flex items-center gap-1">
                                    <User className="w-2.5 h-2.5" />
                                    <span>{sale.customerName}</span>
                                  </div>
                                )}
                              </td>

                              <td className="py-3 px-3.5 font-mono font-black text-brand-900 text-sm whitespace-nowrap">
                                {Number(sale.netTotal || 0).toLocaleString()} {currency}
                              </td>

                              <td
                                className="py-3 px-3.5 text-center whitespace-nowrap"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <div className="flex items-center justify-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => triggerPrint('sale', sale)}
                                    title="معاينة وإعادة طباعة الفاتورة"
                                    className="p-1.5 rounded-lg text-stone-600 hover:text-brand-800 hover:bg-brand-50 transition-colors cursor-pointer"
                                  >
                                    <Printer className="w-4 h-4" />
                                  </button>
                                  {isManager && (
                                    <button
                                      type="button"
                                      onClick={() => openEditSaleModal(sale)}
                                      title="تعديل طريقة الدفع (صلاحية المدير)"
                                      className="p-1.5 rounded-lg text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 transition-colors cursor-pointer"
                                    >
                                      <Edit3 className="w-4 h-4" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>

                            {/* Expandable Full Invoice Items Detail */}
                            {isExpanded && (
                              <tr className="bg-warm-50/75">
                                <td colSpan="7" className="px-4 py-3">
                                  <div className="bg-white rounded-xl border border-warm-200 p-3 space-y-2">
                                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-warm-100 text-[11px]">
                                      <span className="font-black text-brand-900">
                                        تفاصيل أصناف الفاتورة {sale.receiptNo}
                                      </span>
                                      <div className="flex items-center gap-3 font-mono text-stone-600">
                                        {Number(sale.totalDiscount) > 0 && (
                                          <span className="text-rose-700 font-bold">
                                            الخصم: -{Number(sale.totalDiscount).toLocaleString()} {currency}
                                          </span>
                                        )}
                                        {Number(sale.deliveryFee) > 0 && (
                                          <span className="text-amber-800 font-bold">
                                            التوصيل: +{Number(sale.deliveryFee).toLocaleString()} {currency}
                                          </span>
                                        )}
                                        {sale.notes && (
                                          <span className="font-arabic text-stone-700 font-semibold">
                                            ملاحظة: {sale.notes}
                                          </span>
                                        )}
                                      </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                      {itemsList.map((it, idx) => {
                                        const lineTotal =
                                          it.manualTotalAmount !== undefined && it.manualTotalAmount !== null
                                            ? Number(it.manualTotalAmount)
                                            : Number(it.unitPrice || 0) * Number(it.quantity || 1) -
                                              Number(it.discount || 0);
                                        return (
                                          <div
                                            key={idx}
                                            className="p-2 rounded-lg bg-warm-50 border border-warm-200/80 flex items-center justify-between gap-2 text-[11px]"
                                          >
                                            <div className="min-w-0">
                                              <div className="font-bold text-stone-900 truncate">
                                                {it.product?.name || 'صنف'}
                                              </div>
                                              <div className="font-mono text-[10px] text-stone-500">
                                                {it.quantity} × {Number(it.unitPrice || 0).toLocaleString()} {currency}
                                              </div>
                                            </div>
                                            <span className="font-mono font-black text-brand-900 shrink-0">
                                              {lineTotal.toLocaleString()} {currency}
                                            </span>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Pagination Footer (30 per batch + Load More + Load All) */}
                {filteredSales.length > PAGE_SIZE && (
                  <div className="px-4 py-2.5 bg-warm-50/80 border-t border-warm-200 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-stone-600">
                      عرض{' '}
                      <span className="font-mono font-black text-brand-900">
                        {visibleSales.length.toLocaleString()}
                      </span>{' '}
                      من أصل{' '}
                      <span className="font-mono font-black text-stone-900">
                        {filteredSales.length.toLocaleString()}
                      </span>{' '}
                      فاتورة
                    </span>

                    {remainingCount > 0 ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                          className="px-3.5 py-1.5 rounded-xl bg-brand-800 hover:bg-brand-900 text-white font-black text-xs flex items-center gap-1 cursor-pointer active:scale-95"
                        >
                          <ChevronDown className="w-3.5 h-3.5 text-gold-300" />
                          <span>تحميل المزيد (+{Math.min(PAGE_SIZE, remainingCount)})</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            startTransition(() => setVisibleCount(filteredSales.length));
                          }}
                          className="px-3 py-1.5 rounded-xl bg-white hover:bg-warm-100 text-stone-800 border border-warm-300 font-bold text-xs cursor-pointer active:scale-95"
                        >
                          تحميل الكل ({filteredSales.length.toLocaleString()})
                        </button>
                      </div>
                    ) : (
                      <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-xl">
                        تم عرض جميع فواتير الوردية ✓
                      </span>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-white border-t border-warm-200 flex items-center justify-between gap-3 shrink-0">
          <span className="text-[11px] text-stone-500 font-semibold">
            انقر على أي فاتورة لعرض تفاصيل أصنافها بالكامل، أو اضغط أيقونة الطباعة لمعاينة الوصل
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-warm-100 hover:bg-warm-200 text-stone-800 font-bold text-xs transition-colors cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
