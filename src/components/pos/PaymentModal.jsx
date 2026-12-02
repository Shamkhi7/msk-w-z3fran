import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  CreditCard,
  Banknote,
  Clock,
  Printer,
  Calculator,
  User,
  Zap,
  Truck,
  Phone,
  Star,
  Percent,
} from 'lucide-react';
import { usePOS } from '../../context/POSContext';
import { numberToArabicWords } from '../../utils/arabicNumberToWords';
import { SalesReceipt } from '../print/SalesReceipt';

export function PaymentModal({ isOpen, onClose, onFastSuccess }) {
  const {
    cart,
    cartSummary,
    completeSale,
    storeSettings,
    activeCart,
    setCartDeliveryFee,
    activeShiftType,
    isSingleInvoiceShiftOverride,
    customersDirectory,
    isManager,
    activeCashier,
    salesHistory,
    directPrintReceipt,
  } = usePOS();

  const [deliveryFee, setDeliveryFee] = useState(0);
  const [orderDiscount, setOrderDiscount] = useState('');
  const [amountReceived, setAmountReceived] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('نقداً');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [selectedCustomerNote, setSelectedCustomerNote] = useState('');
  const [isVipCustomer, setIsVipCustomer] = useState(false);
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  const [notes, setNotes] = useState('');

  const numDeliveryFee = Math.max(0, Number(deliveryFee) || 0);
  const numOrderDiscount = Math.max(0, Number(orderDiscount) || 0);
  const effectiveTotalDiscount = cartSummary.totalDiscount + numOrderDiscount;
  const itemsNet = Math.max(0, cartSummary.subtotal - effectiveTotalDiscount);
  const netTotal = itemsNet + numDeliveryFee;

  useEffect(() => {
    if (isOpen) {
      const initialFee = Number(activeCart?.deliveryFee) || 0;
      setDeliveryFee(initialFee);
      setOrderDiscount('');
      const initialNet = cartSummary.itemsNet + initialFee;
      setAmountReceived(String(initialNet));
      setPaymentMethod('نقداً');
      setCustomerName('');
      setCustomerPhone('');
      setSelectedCustomerNote('');
      setIsVipCustomer(false);
      setShowCustomerDropdown(false);
      setNotes('');
    }
  }, [isOpen]);

  const matchedCustomers = useMemo(() => {
    const term = (customerName || customerPhone).trim().toLowerCase();
    if (!term || term.length < 2) return [];
    const list = Array.isArray(customersDirectory) ? customersDirectory : [];
    return list
      .filter((c) => c.name?.toLowerCase().includes(term) || c.phone?.includes(term))
      .slice(0, 5);
  }, [customerName, customerPhone, customersDirectory]);

  const handleSelectCustomer = (cust) => {
    setCustomerName(cust.name || '');
    setCustomerPhone(cust.phone || '');
    setSelectedCustomerNote(cust.notes || '');
    setIsVipCustomer(Boolean(cust.isVip));
    setShowCustomerDropdown(false);
  };

  const handleDeliveryFeeChange = (val) => {
    const fee = Math.max(0, Number(val) || 0);
    setDeliveryFee(fee);
    const newTotal = itemsNet + fee;
    setAmountReceived(String(newTotal));
    setCartDeliveryFee(fee);
  };

  const handleOrderDiscountChange = (val) => {
    setOrderDiscount(val);
    const disc = Math.max(0, Number(val) || 0);
    const newItemsNet = Math.max(0, cartSummary.subtotal - (cartSummary.totalDiscount + disc));
    const newTotal = newItemsNet + numDeliveryFee;
    setAmountReceived(String(newTotal));
  };

  const numReceived = Number(amountReceived) || 0;
  const changeDue = Math.max(0, numReceived - netTotal);
  const isShortage = numReceived < netTotal && paymentMethod === 'نقداً';

  const quickCashOptions = [
    { label: 'المبلغ بالضبط', val: netTotal },
    { label: '5,000', val: 5000 },
    { label: '10,000', val: 10000 },
    { label: '25,000', val: 25000 },
    { label: '50,000', val: 50000 },
    { label: '100,000', val: 100000 },
  ];

  const handleQuickCash = (val) => {
    setAmountReceived(String(val));
  };

  // Live draft sale object rendered inside the Receipt Preview
  const liveDraftSale = useMemo(() => {
    const depositAmountInCart = (cart || [])
      .filter((item) => item.product?.isDeposit || item.product?.id === 'service-deposit')
      .reduce((sum, item) => sum + Math.max(0, (Number(item.unitPrice || item.price || 0) * (Number(item.quantity) || 1)) - (Number(item.discount) || 0)), 0);

    const directSalesAmount = Math.max(0, itemsNet - depositAmountInCart);

    return {
      id: 'DRAFT-' + Date.now(),
      receiptNo: 'INV-' + new Date().getFullYear() + '-' + ((salesHistory?.length || 0) + 1001),
      sessionId: 'CURRENT',
      items: cart || [],
      subtotal: cartSummary.subtotal,
      totalDiscount: effectiveTotalDiscount,
      itemsNet,
      deliveryFee: numDeliveryFee,
      netTotal,
      depositAmount: depositAmountInCart,
      directSalesAmount,
      amountReceived: numReceived || netTotal,
      changeDue: changeDue || 0,
      paymentMethod,
      customerName: customerName.trim() || 'زبون عام',
      customerPhone: customerPhone.trim(),
      cashierName: activeCashier || storeSettings.cashierName,
      shiftType: activeShiftType || 'صباحي',
      date: new Date().toISOString(),
      notes: notes.trim(),
    };
  }, [
    cart,
    salesHistory?.length,
    cartSummary.subtotal,
    effectiveTotalDiscount,
    itemsNet,
    numDeliveryFee,
    netTotal,
    numReceived,
    changeDue,
    paymentMethod,
    customerName,
    customerPhone,
    activeCashier,
    storeSettings.cashierName,
    activeShiftType,
    notes,
  ]);

  // Submit with Thermal Receipt Printing
  const handleSubmit = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (isShortage) {
      alert('المبلغ المستلم أقل من المبلغ المطلوب للطلب!');
      return;
    }

    const sale = completeSale(
      {
        amountReceived: numReceived,
        changeDue,
        paymentMethod,
        customerName: customerName.trim() || 'زبون عام',
        customerPhone: customerPhone.trim(),
        customerNotes: selectedCustomerNote.trim(),
        isVip: isVipCustomer,
        notes: notes.trim(),
        deliveryFee: numDeliveryFee,
        orderDiscount: numOrderDiscount,
        printReceipt: false,
      },
      false
    );

    if (sale) {
      directPrintReceipt(sale);
      if (onFastSuccess) {
        onFastSuccess('تم إتمام الطلب وطباعة الوصل');
      }
    }

    onClose();
  };

  // Fast Checkout Without Printing
  const handleNoPrintCheckout = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (isShortage) {
      alert('المبلغ المستلم أقل من المبلغ المطلوب للطلب!');
      return;
    }

    completeSale(
      {
        amountReceived: numReceived,
        changeDue,
        paymentMethod,
        customerName: customerName.trim() || 'زبون عام',
        customerPhone: customerPhone.trim(),
        customerNotes: selectedCustomerNote.trim(),
        isVip: isVipCustomer,
        notes: notes.trim(),
        deliveryFee: numDeliveryFee,
        orderDiscount: numOrderDiscount,
        printReceipt: false,
      },
      false
    );

    onClose();
    if (onFastSuccess) {
      onFastSuccess('تم تسجيل البيع بنجاح (بدون طباعة)');
    }
  };

  // Keyboard shortcut listener inside Payment Modal (Shift+Enter for Fast Checkout)
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.shiftKey && e.key === 'Enter') {
        e.preventDefault();
        handleNoPrintCheckout();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isShortage, numReceived, changeDue, paymentMethod, customerName, notes, numOrderDiscount, numDeliveryFee]);

  if (!isOpen) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm animate-fade-in select-none font-arabic"
      dir="rtl"
    >
      <div className="bg-[#FAF8F5] border border-warm-300/70 rounded-3xl shadow-elevated max-w-5xl w-full overflow-hidden flex flex-col max-h-[94vh] animate-scale-up">
        {/* Luxury Modal Header */}
        <div className="bg-gradient-to-l from-brand-900 via-brand-800 to-brand-800 text-white px-5 py-4 flex items-center justify-between shrink-0 border-b border-gold-400/25">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="w-9 h-9 rounded-xl bg-white/10 border border-gold-400/35 flex items-center justify-center shrink-0">
              <Calculator className="w-5 h-5 text-gold-300" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-black text-base tracking-tight">معاينة الوصل وتأكيد الدفع</h3>
                <span className="bg-black/30 text-gold-200 text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full border border-gold-400/30">
                  80mm • 72.1mm
                </span>
                <span
                  className={`text-[10.5px] px-2.5 py-0.5 rounded-full font-bold inline-flex items-center gap-1 ${
                    activeShiftType === 'صباحي'
                      ? 'bg-amber-400/20 text-amber-200 border border-amber-400/35'
                      : 'bg-indigo-400/20 text-indigo-200 border border-indigo-400/35'
                  }`}
                >
                  <span>الشفت {activeShiftType}</span>
                  {isSingleInvoiceShiftOverride && (
                    <span className="bg-gold-400 text-brand-950 px-1.5 py-0.2 text-[9px] rounded-full font-black">
                      مؤقت
                    </span>
                  )}
                </span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-warm-200/80 hover:text-white p-2 rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
            title="إغلاق النافذة (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body: Split Studio Layout */}
        <div className="flex-1 overflow-hidden grid grid-cols-1 md:grid-cols-12 gap-4 p-4 min-h-0">
          {/* Column 1: Realistic Thermal Paper Studio Preview */}
          <div className="md:col-span-5 hidden md:flex flex-col overflow-hidden bg-stone-200/75 rounded-2xl border border-warm-300/80">
            <div className="bg-white/90 px-4 py-2.5 border-b border-warm-200 text-xs font-black text-stone-800 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Printer className="w-4 h-4 text-brand-800" />
                <span>معاينة حية للوصل</span>
              </div>
              <span className="text-[10px] font-mono font-bold text-stone-500 bg-warm-50 px-2 py-0.5 rounded-lg border border-warm-200">
                حراري 80mm
              </span>
            </div>

            <div className="p-4 overflow-y-auto flex-1 flex justify-center items-start">
              <div
                className="light-scope bg-white shadow-elevated rounded-sm border border-stone-200 p-2 min-w-[72.1mm] max-w-[72.1mm]"
                style={{ width: '72.1mm' }}
              >
                <SalesReceipt sale={liveDraftSale} storeSettings={storeSettings} />
              </div>
            </div>
          </div>

          {/* Column 2: Payment Controls Studio */}
          <form
            onSubmit={handleSubmit}
            className="md:col-span-7 flex flex-col overflow-y-auto space-y-3.5 pl-1"
          >
            {/* Hero Net Amount Card */}
            <div className="bg-white p-4 rounded-2xl border border-warm-200 shadow-card text-center space-y-1.5 shrink-0 relative overflow-hidden">
              <span className="absolute top-0 inset-x-0 h-1 bg-gradient-to-l from-gold-400 via-brand-800 to-gold-400" />
              <div className="text-xs font-bold text-stone-500">المبلغ الإجمالي المطلوب</div>
              <div className="text-3xl sm:text-4xl font-mono font-black text-brand-800 tracking-tight">
                {netTotal.toLocaleString()}{' '}
                <span className="text-sm font-arabic font-semibold text-stone-500">
                  {storeSettings.currency}
                </span>
              </div>
              <div className="flex items-center justify-center gap-2 text-xs flex-wrap">
                <span className="text-stone-600 bg-warm-50 px-2.5 py-0.5 rounded-full border border-warm-200">
                  المواد: <strong className="font-mono text-stone-900">{itemsNet.toLocaleString()}</strong>
                </span>
                {numDeliveryFee > 0 && (
                  <span className="text-amber-900 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200 font-bold">
                    + توصيل {numDeliveryFee.toLocaleString()}
                  </span>
                )}
                {numOrderDiscount > 0 && (
                  <span className="text-rose-700 bg-rose-50 px-2.5 py-0.5 rounded-full border border-rose-200 font-bold">
                    - خصم {numOrderDiscount.toLocaleString()}
                  </span>
                )}
              </div>
              <div className="text-[11px] text-stone-500 font-medium pt-0.5">
                {numberToArabicWords(netTotal, storeSettings.currency === 'د.ع' ? 'دينار عراقي' : storeSettings.currency)}
              </div>
            </div>

            {/* Payment Method Segmented Cards */}
            <div className="shrink-0">
              <label className="block text-xs font-bold text-stone-700 mb-2">
                طريقة الدفع
              </label>
              <div className="grid grid-cols-3 gap-2.5">
                {[
                  { id: 'نقداً', label: 'نقداً (كاش)', icon: Banknote },
                  { id: 'بطاقة إلكترونية', label: 'بطاقة / شبكة', icon: CreditCard },
                  { id: 'آجل / ذمم', label: 'حساب آجل', icon: Clock },
                ].map((m) => {
                  const Icon = m.icon;
                  const isSelected = paymentMethod === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setPaymentMethod(m.id);
                        if (m.id !== 'نقداً') {
                          setAmountReceived(String(netTotal));
                        }
                      }}
                      className={`py-2.5 px-3 rounded-2xl border text-xs font-bold flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-[0.98] ${
                        isSelected
                          ? 'bg-brand-800 text-white border-brand-900 shadow-card-hover'
                          : 'bg-white text-stone-700 border-warm-200 hover:border-brand-300 hover:bg-warm-50'
                      }`}
                    >
                      <Icon className={`w-4 h-4 ${isSelected ? 'text-gold-300' : 'text-stone-500'}`} />
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Delivery Fee & Invoice Discount Side-by-Side */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 shrink-0">
              <div className="bg-white p-3 rounded-2xl border border-warm-200 shadow-2xs space-y-2">
                <div className="flex items-center justify-between text-xs gap-2">
                  <div className="flex items-center gap-1.5 font-bold text-amber-900">
                    <Truck className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>أجور التوصيل</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min="0"
                      step="500"
                      placeholder="0"
                      value={deliveryFee || ''}
                      onChange={(e) => handleDeliveryFeeChange(e.target.value)}
                      onFocus={(e) => e.target.select()}
                      className="w-20 text-center font-mono font-bold text-xs bg-warm-50 border border-warm-300 rounded-xl py-1 px-1.5 focus:bg-white focus:outline-none focus:border-amber-500"
                    />
                    <span className="text-[10px] text-stone-500 font-bold">{storeSettings.currency}</span>
                  </div>
                </div>
                <div className="flex items-center gap-1 flex-wrap">
                  {[0, 1000, 2000, 3000, 5000].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => handleDeliveryFeeChange(amt)}
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold cursor-pointer transition-colors ${
                        numDeliveryFee === amt
                          ? 'bg-amber-600 text-white'
                          : 'bg-warm-50 text-stone-600 border border-warm-200 hover:bg-amber-50'
                      }`}
                    >
                      {amt === 0 ? 'بدون' : `+${amt.toLocaleString()}`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-white p-3 rounded-2xl border border-warm-200 shadow-2xs space-y-2">
                <div className="flex items-center justify-between text-xs gap-2">
                  <div className="flex items-center gap-1.5 font-bold text-rose-800">
                    <Percent className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                    <span>خصم إضافي</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min="0"
                      step="250"
                      placeholder="0"
                      value={orderDiscount}
                      onChange={(e) => handleOrderDiscountChange(e.target.value)}
                      onFocus={(e) => e.target.select()}
                      className="w-20 text-center font-mono font-bold text-xs bg-warm-50 border border-warm-300 rounded-xl py-1 px-1.5 focus:bg-white focus:outline-none focus:border-rose-500 text-rose-700"
                    />
                    <span className="text-[10px] text-stone-500 font-bold">{storeSettings.currency}</span>
                  </div>
                </div>
                <div className="flex items-center gap-1 flex-wrap">
                  {[0, 500, 1000, 2000, 5000].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => handleOrderDiscountChange(amt)}
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold cursor-pointer transition-colors ${
                        numOrderDiscount === amt
                          ? 'bg-rose-700 text-white'
                          : 'bg-warm-50 text-stone-600 border border-warm-200 hover:bg-rose-50'
                      }`}
                    >
                      {amt === 0 ? 'بدون' : `-${amt.toLocaleString()}`}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Cash Received & Change Calculator */}
            {paymentMethod === 'نقداً' && (
              <div className="space-y-3 bg-white p-3.5 rounded-2xl border border-warm-200 shadow-2xs shrink-0">
                <div className="flex items-center justify-between gap-3">
                  <label className="text-xs font-bold text-stone-700">
                    المبلغ المستلم ({storeSettings.currency}):
                  </label>
                  <input
                    type="number"
                    value={amountReceived}
                    onChange={(e) => setAmountReceived(e.target.value)}
                    step="250"
                    min="0"
                    className={`w-40 bg-warm-50 border-2 rounded-xl px-3 py-1.5 text-lg font-mono font-black text-center focus:bg-white focus:outline-none transition-colors ${
                      isShortage
                        ? 'border-rose-500 text-rose-700'
                        : 'border-warm-300 focus:border-brand-700 text-stone-900'
                    }`}
                  />
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  {quickCashOptions.map((opt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleQuickCash(opt.val)}
                      className="py-1.5 px-1 bg-warm-50 hover:bg-brand-50 border border-warm-200 hover:border-brand-400 rounded-xl text-[10.5px] font-mono font-bold text-stone-800 transition-colors text-center cursor-pointer active:scale-95"
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <div className="pt-2.5 border-t border-warm-100 flex items-center justify-between">
                  <span className="font-bold text-xs text-stone-600">الباقي للزبون</span>
                  <div
                    className={`text-lg font-mono font-black ${
                      isShortage
                        ? 'text-rose-600'
                        : changeDue > 0
                        ? 'text-emerald-700'
                        : 'text-stone-800'
                    }`}
                  >
                    {isShortage
                      ? `نقص: ${(netTotal - numReceived).toLocaleString()} ${storeSettings.currency}`
                      : `${changeDue.toLocaleString()} ${storeSettings.currency}`}
                  </div>
                </div>
              </div>
            )}

            {/* Customer Profile & Notes */}
            <div className="space-y-2.5 bg-white p-3.5 rounded-2xl border border-warm-200 shadow-2xs shrink-0">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 relative">
                <div className="relative">
                  <label className="block text-[11px] font-bold text-stone-600 mb-1">
                    اسم الزبون
                  </label>
                  <div className="relative">
                    <User className="w-3.5 h-3.5 absolute right-3 top-1/2 -translate-y-1/2 text-stone-400" />
                    <input
                      type="text"
                      value={customerName}
                      onFocus={() => setShowCustomerDropdown(true)}
                      onChange={(e) => {
                        setCustomerName(e.target.value);
                        setShowCustomerDropdown(true);
                      }}
                      placeholder="زبون عام / اسم الشخص"
                      className="w-full bg-warm-50 border border-warm-200 rounded-xl pr-9 pl-3 py-2 text-xs font-semibold focus:bg-white focus:outline-none focus:border-brand-700 focus:ring-2 focus:ring-brand-800/15"
                    />
                  </div>
                </div>

                <div className="relative">
                  <label className="block text-[11px] font-bold text-stone-600 mb-1">
                    رقم الهاتف
                  </label>
                  <div className="relative">
                    <Phone className="w-3.5 h-3.5 absolute right-3 top-1/2 -translate-y-1/2 text-stone-400" />
                    <input
                      type="tel"
                      value={customerPhone}
                      onFocus={() => setShowCustomerDropdown(true)}
                      onChange={(e) => {
                        setCustomerPhone(e.target.value);
                        setShowCustomerDropdown(true);
                      }}
                      placeholder="0770 000 0000"
                      className="w-full bg-warm-50 border border-warm-200 rounded-xl pr-9 pl-3 py-2 text-xs font-mono font-semibold focus:bg-white focus:outline-none focus:border-brand-700 focus:ring-2 focus:ring-brand-800/15"
                    />
                  </div>
                </div>

                {showCustomerDropdown && matchedCustomers.length > 0 && (
                  <div className="absolute top-full left-0 right-0 z-30 mt-1.5 bg-white border border-brand-300 rounded-2xl shadow-elevated overflow-hidden animate-fade-in">
                    <div className="px-3 py-2 bg-brand-900 text-white text-[10.5px] font-bold flex justify-between items-center">
                      <span>زبائن مسجلون في السجل</span>
                      <button
                        type="button"
                        onClick={() => setShowCustomerDropdown(false)}
                        className="text-warm-200 hover:text-white cursor-pointer"
                      >
                        إغلاق
                      </button>
                    </div>
                    <div className="divide-y divide-warm-100 max-h-40 overflow-y-auto">
                      {matchedCustomers.map((cust) => (
                        <div
                          key={cust.id}
                          onClick={() => handleSelectCustomer(cust)}
                          className="p-2.5 px-3 hover:bg-warm-50 flex items-center justify-between cursor-pointer transition-colors"
                        >
                          <div>
                            <div className="flex items-center gap-1.5 font-bold text-xs text-stone-900">
                              {cust.isVip && <Star className="w-3.5 h-3.5 text-gold-500 fill-current" />}
                              <span>{cust.name}</span>
                              {cust.phone && (
                                <span className="font-mono text-[11px] text-stone-500 font-normal">
                                  ({cust.phone})
                                </span>
                              )}
                            </div>
                            {cust.notes && (
                              <div className="text-[10.5px] text-amber-800 mt-0.5">{cust.notes}</div>
                            )}
                          </div>
                          {isManager && (
                            <div className="text-right text-[10.5px] text-emerald-700 font-mono font-bold">
                              {(cust.totalSpent || 0).toLocaleString()} {storeSettings.currency}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="ملاحظات إضافية على الفاتورة (اختياري)..."
                className="w-full bg-warm-50 border border-warm-200 rounded-xl px-3 py-2 text-xs font-semibold focus:bg-white focus:outline-none focus:border-brand-700 focus:ring-2 focus:ring-brand-800/15"
              />
            </div>
          </form>
        </div>

        {/* Modal Bottom Footer */}
        <div className="px-5 py-3.5 bg-white border-t border-warm-200 flex flex-col sm:flex-row items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={isShortage}
            onClick={handleSubmit}
            title="تأكيد الدفع وطباعة الوصل مباشرة (F4 / Enter)"
            className={`flex-1 w-full sm:w-auto font-black py-3 px-5 rounded-2xl text-xs sm:text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.99] ${
              isShortage
                ? 'bg-warm-200 text-stone-400 cursor-not-allowed'
                : 'bg-gradient-to-b from-brand-700 to-brand-900 hover:brightness-110 text-white shadow-md shadow-brand-950/25 border border-gold-400/30 cursor-pointer'
            }`}
          >
            <Printer className="w-4 h-4 text-gold-300 shrink-0" />
            <span>طباعة الوصل وتأكيد البيع</span>
          </button>

          <button
            type="button"
            disabled={isShortage}
            onClick={handleNoPrintCheckout}
            title="تسجيل البيع بدون طباعة (Shift+Enter)"
            className={`w-full sm:w-auto font-black py-3 px-5 rounded-2xl text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all active:scale-[0.99] ${
              isShortage
                ? 'bg-warm-200 text-stone-400 cursor-not-allowed'
                : 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-md shadow-emerald-900/20 cursor-pointer'
            }`}
          >
            <Zap className="w-4 h-4 text-emerald-200 shrink-0" />
            <span>دفع بدون طباعة (Shift+↵)</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-5 py-3 bg-warm-100 hover:bg-warm-200 text-stone-700 font-bold rounded-2xl transition-colors text-xs sm:text-sm cursor-pointer"
          >
            إلغاء
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
