import React, { useState, useEffect, useRef } from 'react';
import {
  Trash2,
  Plus,
  Minus,
  ShoppingBag,
  Tag,
  X,
  Calculator,
  Printer,
  Zap,
  CheckCircle,
  Scale,
  Coins,
  SlidersHorizontal,
} from 'lucide-react';
import { usePOS } from '../../context/POSContext';
import { PaymentModal } from './PaymentModal';
import { QuantityNumpadModal } from './QuantityNumpadModal';
import {
  isWeightedProduct,
  getCartItemLineTotal,
  calculateAmountFromWeight,
} from '../../utils/productAnalyticsHelper';

// Isolated Memoized Cart Line Item to prevent full cart & app re-renders on keystrokes
const CartItemRow = React.memo(function CartItemRow({
  item,
  currency,
  isEditing,
  onOpenOverride,
  onCloseOverride,
  onSaveOverride,
  onRemove,
  onUpdateQuantity,
  onSetTotalAmount,
  onOpenNumpad,
}) {
  const isWeighted = isWeightedProduct(item.product);
  const lineTotal = getCartItemLineTotal(item);

  const [localWeight, setLocalWeight] = useState(item.quantity);
  const [localAmount, setLocalAmount] = useState(
    item.manualTotalAmount !== undefined && item.manualTotalAmount !== null
      ? item.manualTotalAmount
      : lineTotal
  );
  const [localQty, setLocalQty] = useState(item.quantity);

  const [customPriceInput, setCustomPriceInput] = useState(String(item.unitPrice));
  const [customDiscountInput, setCustomDiscountInput] = useState(
    item.discount > 0 ? String(item.discount) : ''
  );

  const debounceWeightRef = useRef(null);
  const debounceAmountRef = useRef(null);
  const debounceQtyRef = useRef(null);

  useEffect(() => {
    setLocalWeight(item.quantity);
  }, [item.quantity]);

  useEffect(() => {
    setLocalQty(item.quantity);
  }, [item.quantity]);

  useEffect(() => {
    setLocalAmount(
      item.manualTotalAmount !== undefined && item.manualTotalAmount !== null
        ? item.manualTotalAmount
        : lineTotal
    );
  }, [item.manualTotalAmount, lineTotal]);

  useEffect(() => {
    if (isEditing) {
      setCustomPriceInput(String(item.unitPrice));
      setCustomDiscountInput(item.discount > 0 ? String(item.discount) : '');
    }
  }, [isEditing, item.unitPrice, item.discount]);

  useEffect(() => {
    return () => {
      if (debounceWeightRef.current) clearTimeout(debounceWeightRef.current);
      if (debounceAmountRef.current) clearTimeout(debounceAmountRef.current);
      if (debounceQtyRef.current) clearTimeout(debounceQtyRef.current);
    };
  }, []);

  const handleWeightChange = (e) => {
    const val = e.target.value;
    setLocalWeight(val);
    if (debounceWeightRef.current) clearTimeout(debounceWeightRef.current);
    if (val === '') return;
    const num = parseFloat(val);
    if (!isNaN(num) && num > 0) {
      debounceWeightRef.current = setTimeout(() => {
        onUpdateQuantity(num);
      }, 150);
    }
  };

  const handleWeightBlur = () => {
    if (debounceWeightRef.current) clearTimeout(debounceWeightRef.current);
    const num = parseFloat(localWeight);
    if (!isNaN(num) && num > 0) {
      onUpdateQuantity(num);
    } else {
      setLocalWeight(item.quantity);
    }
  };

  const handleDecrementWeight = () => {
    if (debounceWeightRef.current) clearTimeout(debounceWeightRef.current);
    if (debounceAmountRef.current) clearTimeout(debounceAmountRef.current);

    if (item.quantity <= 0.25) {
      onRemove();
      return;
    }
    let next = Math.round((item.quantity - 0.25) * 1000) / 1000;
    if (next < 0.25) next = 0.25;
    setLocalWeight(next);
    const newTotal = calculateAmountFromWeight(next, item.unitPrice);
    setLocalAmount(newTotal);
    onUpdateQuantity(next);
  };

  const handleIncrementWeight = () => {
    if (debounceWeightRef.current) clearTimeout(debounceWeightRef.current);
    if (debounceAmountRef.current) clearTimeout(debounceAmountRef.current);

    const next = Math.round((item.quantity + 0.25) * 1000) / 1000;
    setLocalWeight(next);
    const newTotal = calculateAmountFromWeight(next, item.unitPrice);
    setLocalAmount(newTotal);
    onUpdateQuantity(next);
  };

  const handleAmountChange = (e) => {
    const val = e.target.value;
    setLocalAmount(val);
    if (debounceAmountRef.current) clearTimeout(debounceAmountRef.current);
    if (val === '') return;
    const num = parseFloat(val);
    if (!isNaN(num) && num >= 0) {
      debounceAmountRef.current = setTimeout(() => {
        onSetTotalAmount(num);
      }, 150);
    }
  };

  const handleAmountBlur = () => {
    if (debounceAmountRef.current) clearTimeout(debounceAmountRef.current);
    const num = parseFloat(localAmount);
    if (!isNaN(num) && num >= 0) {
      onSetTotalAmount(num);
    } else {
      setLocalAmount(
        item.manualTotalAmount !== undefined && item.manualTotalAmount !== null
          ? item.manualTotalAmount
          : lineTotal
      );
    }
  };

  const handleQtyChange = (e) => {
    const val = e.target.value;
    setLocalQty(val);
    if (debounceQtyRef.current) clearTimeout(debounceQtyRef.current);
    if (val === '') return;
    const num = parseFloat(val);
    if (!isNaN(num) && num > 0) {
      debounceQtyRef.current = setTimeout(() => {
        onUpdateQuantity(num);
      }, 150);
    }
  };

  const handleQtyBlur = () => {
    if (debounceQtyRef.current) clearTimeout(debounceQtyRef.current);
    const num = parseFloat(localQty);
    if (!isNaN(num) && num > 0) {
      onUpdateQuantity(num);
    } else {
      setLocalQty(item.quantity);
    }
  };

  return (
    <div className="bg-white rounded-2xl p-3 border border-warm-200/80 shadow-2xs hover:border-brand-300 transition-all text-right group">
      {/* Top: Title, Meta Badges & Remove */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="font-bold text-[13.5px] text-stone-900 truncate leading-snug">
            {item.product.name}
          </div>
          <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
            <span className="font-mono text-[11.5px] text-stone-500 font-semibold">
              {item.unitPrice.toLocaleString()} {currency}
              {isWeighted ? ' / كغم' : ''}
            </span>

            {isWeighted && (
              <span className="text-[10px] bg-amber-50 text-amber-800 border border-amber-200 px-1.5 py-0.2 rounded-md font-bold inline-flex items-center gap-0.5">
                <Scale className="w-2.5 h-2.5" />
                <span>بالوزن</span>
              </span>
            )}

            {item.isOverridden && (
              <span className="text-[10px] bg-gold-50 text-gold-600 border border-gold-200 px-1.5 py-0.2 rounded-md font-bold">
                سعر خاص
              </span>
            )}

            {item.discount > 0 && (
              <span className="text-[10px] bg-rose-50 text-rose-700 border border-rose-200 px-1.5 py-0.2 rounded-md font-bold font-mono">
                خصم -{item.discount.toLocaleString()}
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onRemove}
          className="p-1.5 text-stone-300 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
          title="إزالة الصنف من السلة"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Inline Single-order Price Override & Discount Drawer */}
      {isEditing ? (
        <div className="mt-2.5 p-3 bg-warm-50 border border-gold-300/80 rounded-xl space-y-2.5 animate-fade-in">
          <div className="text-[11px] font-bold text-brand-900 flex items-center justify-between">
            <span>تعديل سعر / خصم لهذا الطلب:</span>
            <span className="text-[10px] text-stone-500 font-mono">
              الأصلي: {item.originalPrice.toLocaleString()}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] font-bold text-stone-600 mb-1">
                السعر المباشر:
              </label>
              <input
                type="number"
                value={customPriceInput}
                onChange={(e) => setCustomPriceInput(e.target.value)}
                placeholder="السعر الجديد..."
                className="w-full bg-white border border-warm-300 rounded-xl px-2.5 py-1.5 text-xs font-mono font-bold focus:outline-none focus:border-brand-700 focus:ring-2 focus:ring-brand-800/15"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-stone-600 mb-1">
                أو خصم استقطاع (-):
              </label>
              <input
                type="number"
                value={customDiscountInput}
                onChange={(e) => setCustomDiscountInput(e.target.value)}
                placeholder="مبلغ الخصم..."
                className="w-full bg-white border border-warm-300 rounded-xl px-2.5 py-1.5 text-xs font-mono font-bold focus:outline-none focus:border-rose-600 focus:ring-2 focus:ring-rose-600/15 text-rose-700"
              />
            </div>
          </div>

          <div className="flex items-center gap-1 flex-wrap">
            <span className="text-[10px] font-bold text-stone-500 ml-1">نسبة سريعة:</span>
            {[5, 10, 15, 20, 50].map((pct) => {
              const calculatedDisc = Math.round(
                ((Number(customPriceInput || item.unitPrice) || 0) * item.quantity * pct) / 100
              );
              return (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setCustomDiscountInput(String(calculatedDisc))}
                  className="px-2 py-0.5 rounded-lg text-[10px] font-bold font-mono bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 transition-colors cursor-pointer"
                >
                  %{pct}
                </button>
              );
            })}
            {customDiscountInput !== '' && (
              <button
                type="button"
                onClick={() => setCustomDiscountInput('')}
                className="px-1.5 py-0.5 rounded text-[10px] font-semibold text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                مسح
              </button>
            )}
          </div>

          <div className="text-[11px] font-bold text-brand-900 bg-white px-3 py-1.5 rounded-xl border border-warm-200 flex items-center justify-between">
            <span>الإجمالي بعد التعديل:</span>
            <span className="font-mono text-xs font-black text-brand-800">
              {Math.max(
                0,
                Math.round(
                  ((Number(customPriceInput || item.unitPrice) || 0) * item.quantity) -
                    (Number(customDiscountInput) || 0)
                )
              ).toLocaleString()}{' '}
              {currency}
            </span>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onSaveOverride(customPriceInput, customDiscountInput)}
              className="flex-1 bg-brand-800 text-white text-xs font-bold py-2 rounded-xl hover:bg-brand-900 cursor-pointer transition-colors"
            >
              تطبيق
            </button>
            <button
              type="button"
              onClick={onCloseOverride}
              className="px-3.5 bg-warm-200 text-stone-700 text-xs font-bold rounded-xl hover:bg-warm-300 cursor-pointer transition-colors"
            >
              إلغاء
            </button>
          </div>
        </div>
      ) : isWeighted ? (
        /* Bi-directional Weight & Locked Amount Dual Card */
        <div className="mt-2.5 pt-2.5 border-t border-warm-100 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            {/* Weight Control */}
            <div className="bg-amber-50/60 rounded-xl p-1.5 border border-amber-200/90">
              <div className="flex items-center justify-between text-[10px] font-bold text-amber-900 px-1 mb-1">
                <span className="flex items-center gap-1">
                  <Scale className="w-3 h-3 text-amber-700" />
                  <span>الوزن (كغم)</span>
                </span>
                <button
                  type="button"
                  onClick={() => onOpenNumpad('weight')}
                  className="p-0.5 rounded hover:bg-amber-200/70 text-amber-800 transition-colors cursor-pointer"
                  title="لوحة أوزان سريعة"
                >
                  <Calculator className="w-3 h-3" />
                </button>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleDecrementWeight}
                  className="w-6 h-6 rounded-lg bg-white hover:bg-amber-100 border border-amber-200 flex items-center justify-center text-stone-700 transition-colors cursor-pointer shrink-0 active:scale-95"
                  title="تقليل 250 غرام"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <input
                  type="number"
                  step="0.25"
                  min="0.01"
                  value={localWeight}
                  onChange={handleWeightChange}
                  onBlur={handleWeightBlur}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleWeightBlur();
                  }}
                  onFocus={(e) => e.target.select()}
                  className="w-full text-center font-mono font-black text-xs text-stone-900 bg-white border border-amber-200 rounded-lg py-0.5 px-1 focus:outline-none focus:border-amber-500"
                />
                <button
                  type="button"
                  onClick={handleIncrementWeight}
                  className="w-6 h-6 rounded-lg bg-white hover:bg-amber-100 border border-amber-200 flex items-center justify-center text-stone-700 transition-colors cursor-pointer shrink-0 active:scale-95"
                  title="زيادة 250 غرام"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </div>

            {/* Locked IQD Amount Control */}
            <div className="bg-emerald-50/60 rounded-xl p-1.5 border border-emerald-200/90">
              <div className="flex items-center justify-between text-[10px] font-bold text-emerald-900 px-1 mb-1">
                <span className="flex items-center gap-1">
                  <Coins className="w-3 h-3 text-emerald-700" />
                  <span>المبلغ ({currency})</span>
                </span>
                <button
                  type="button"
                  onClick={() => onOpenNumpad('amount')}
                  className="p-0.5 rounded hover:bg-emerald-200/70 text-emerald-800 transition-colors cursor-pointer"
                  title="لوحة مبالغ سريعة"
                >
                  <Coins className="w-3 h-3" />
                </button>
              </div>
              <input
                type="number"
                step="250"
                min="0"
                value={localAmount}
                onChange={handleAmountChange}
                onBlur={handleAmountBlur}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAmountBlur();
                }}
                onFocus={(e) => e.target.select()}
                className="w-full text-center font-mono font-black text-xs text-stone-900 bg-white border border-emerald-200 rounded-lg py-1 px-1 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-0.5">
            <button
              type="button"
              onClick={onOpenOverride}
              className="px-2 py-1 rounded-lg text-[10.5px] font-bold text-brand-800 bg-warm-50 hover:bg-brand-50 border border-warm-200 flex items-center gap-1 transition-colors cursor-pointer"
            >
              <Tag className="w-3 h-3 text-gold-500" />
              <span>سعر / خصم</span>
            </button>

            <div className="text-left font-mono font-black text-sm text-brand-900">
              {lineTotal.toLocaleString()}{' '}
              <span className="text-[10.5px] font-arabic font-semibold text-stone-500">
                {currency}
              </span>
            </div>
          </div>
        </div>
      ) : (
        /* Standard Item Controls Row */
        <div className="mt-2.5 pt-2.5 border-t border-warm-100 flex items-center justify-between gap-1.5 flex-wrap sm:flex-nowrap">
          <div className="flex items-center gap-1 bg-warm-100/80 rounded-xl p-1 border border-warm-200/80 shrink-0">
            <button
              type="button"
              onClick={() => {
                const step = item.quantity <= 1 && item.quantity > 0.25 ? 0.25 : 1;
                const next = Math.max(0, Math.round((item.quantity - step) * 1000) / 1000);
                setLocalQty(next);
                onUpdateQuantity(next);
              }}
              className="w-7 h-7 rounded-lg bg-white hover:bg-warm-200/70 flex items-center justify-center text-stone-700 transition-colors cursor-pointer shadow-2xs active:scale-95"
              title="تقليل الكمية"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>

            <input
              type="number"
              step="any"
              min="0.01"
              value={localQty}
              onChange={handleQtyChange}
              onBlur={handleQtyBlur}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleQtyBlur();
              }}
              onFocus={(e) => e.target.select()}
              className="w-12 text-center font-mono font-black text-xs text-stone-900 bg-white border border-warm-200 rounded-lg py-1 px-0.5 focus:outline-none focus:border-brand-700"
              title="اكتب الكمية مباشرة"
            />

            <button
              type="button"
              onClick={() => {
                const step = item.quantity < 1 ? 0.25 : 1;
                const next = Math.round((item.quantity + step) * 1000) / 1000;
                setLocalQty(next);
                onUpdateQuantity(next);
              }}
              className="w-7 h-7 rounded-lg bg-white hover:bg-warm-200/70 flex items-center justify-center text-stone-700 transition-colors cursor-pointer shadow-2xs active:scale-95"
              title="زيادة الكمية"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => onOpenNumpad('weight')}
              className="w-7 h-7 rounded-lg bg-brand-50 hover:bg-brand-100 flex items-center justify-center text-brand-800 border border-brand-200/70 transition-colors cursor-pointer"
              title="لوحة الأرقام السريعة"
            >
              <Calculator className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenOverride}
            title="تعديل السعر أو إضافة خصم لهذا الصنف"
            className="px-2 py-1 rounded-lg text-[11px] font-bold text-stone-600 hover:text-brand-800 bg-warm-50 hover:bg-brand-50 border border-warm-200 flex items-center gap-1 transition-colors cursor-pointer shrink-0"
          >
            <Tag className="w-3 h-3 text-gold-500" />
            <span className="hidden sm:inline">خصم</span>
          </button>

          <div className="text-left font-mono font-black text-sm text-brand-900 shrink-0">
            {lineTotal.toLocaleString()}{' '}
            <span className="text-[10px] font-arabic font-semibold text-stone-500">
              {currency}
            </span>
          </div>
        </div>
      )}
    </div>
  );
});

export function CartDrawer() {
  const {
    cart,
    updateItemQuantity,
    setCartItemTotalAmount,
    removeFromCart,
    clearCart,
    overrideCartItemPrice,
    applyCartItemDiscount,
    cartSummary,
    storeSettings,
    carts,
    activeCartId,
    activeCart,
    switchCart,
    addNewCart,
    removeCart,
    completeSale,
    directPrintReceipt,
  } = usePOS();

  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [activeOverrideItemId, setActiveOverrideItemId] = useState(null);
  const [cartToDelete, setCartToDelete] = useState(null);
  const [numpadItem, setNumpadItem] = useState(null);
  const [toastMessage, setToastMessage] = useState('');

  const triggerToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage('');
    }, 2500);
  };

  // 1. Quick Cash Pay (Shift+Enter) - Instant without print
  const handleQuickCashPay = () => {
    if (cart.length === 0) return;
    const finalNet = cartSummary.itemsNet + (Number(activeCart?.deliveryFee) || 0);
    const sale = completeSale(
      {
        amountReceived: finalNet,
        changeDue: 0,
        paymentMethod: 'نقداً',
        customerName: 'زبون عام',
        notes: '',
        printReceipt: false,
      },
      false
    );
    if (sale) {
      triggerToast('تم تسجيل الدفع نقداً بنجاح (بدون طباعة)');
    }
  };

  // 2. Direct Print (F4) - Finalizes & thermal prints
  const handleDirectPrint = () => {
    if (cart.length === 0) return;
    const finalNet = cartSummary.itemsNet + (Number(activeCart?.deliveryFee) || 0);
    const sale = completeSale(
      {
        amountReceived: finalNet,
        changeDue: 0,
        paymentMethod: 'نقداً',
        customerName: 'زبون عام',
        notes: '',
        printReceipt: false,
      },
      false
    );
    if (sale) {
      directPrintReceipt(sale);
      triggerToast('تم إتمام الطلب وطباعة الوصل');
    }
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'F4') {
        e.preventDefault();
        if (cart.length > 0 && !isPaymentModalOpen) {
          handleDirectPrint();
        }
      }
      if (e.shiftKey && e.key === 'Enter') {
        e.preventDefault();
        if (cart.length > 0 && !isPaymentModalOpen) {
          handleQuickCashPay();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cart, isPaymentModalOpen, cartSummary.itemsNet, activeCart?.deliveryFee]);

  const handleDeleteCartClick = (cartItem) => {
    if (cartItem.items && cartItem.items.length > 0) {
      setCartToDelete(cartItem);
    } else {
      removeCart(cartItem.id);
    }
  };

  return (
    <aside className="w-full md:w-[330px] lg:w-[360px] xl:w-[400px] 2xl:w-[430px] bg-white border-r border-warm-200/90 flex flex-col h-full shadow-dock select-none relative shrink-0">
      {/* Cart-scoped Instant Feedback Toast */}
      {toastMessage && (
        <div className="absolute top-14 left-3 right-3 z-40 bg-emerald-800/95 text-white px-4 py-3 rounded-2xl shadow-elevated flex items-center justify-center gap-2 font-bold text-xs sm:text-sm animate-fade-in border border-emerald-400/40 backdrop-blur-md">
          <CheckCircle className="w-4 h-4 text-emerald-300 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Sleek Porcelain Multi-Order Tab Bar (Matches CategoryTabs & Header) */}
      <div className="bg-white/95 px-3 pt-2.5 pb-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0 border-b border-warm-200/80">
        {carts.map((c) => {
          const isActive = c.id === activeCartId;
          const itemCount = c.items ? c.items.reduce((sum, item) => sum + item.quantity, 0) : 0;
          return (
            <div
              key={c.id}
              onClick={() => switchCart(c.id)}
              className={`flex items-center gap-1.5 py-1.5 px-2.5 rounded-xl text-xs transition-all cursor-pointer whitespace-nowrap shrink-0 active:scale-[0.98] ${
                isActive
                  ? 'bg-brand-800 text-white shadow-xs font-black border border-brand-900/40'
                  : 'bg-warm-50/90 text-stone-700 hover:bg-white hover:text-brand-800 border border-warm-200/90 hover:border-brand-300 font-bold'
              }`}
            >
              <span>{c.name}</span>
              {itemCount > 0 && (
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full font-black ${
                    isActive
                      ? 'bg-black/25 text-gold-300'
                      : 'bg-warm-200/80 text-stone-600'
                  }`}
                >
                  {itemCount}
                </span>
              )}
              {(carts.length > 1 || (c.items && c.items.length > 0)) && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteCartClick(c);
                  }}
                  title={carts.length > 1 ? `حذف ${c.name}` : `تفريغ ${c.name}`}
                  className={`p-0.5 rounded-md transition-colors cursor-pointer ${
                    isActive
                      ? 'text-white/65 hover:text-white hover:bg-white/15'
                      : 'text-stone-400 hover:text-rose-600 hover:bg-rose-50'
                  }`}
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}

        {carts.length < 5 && (
          <button
            type="button"
            onClick={addNewCart}
            title="فتح فاتورة جديدة معلقة (حتى 5 فواتير)"
            className="flex items-center gap-1 py-1.5 px-2.5 rounded-xl text-xs font-bold bg-gold-50 hover:bg-gold-100 text-amber-800 border border-gold-400/75 transition-all cursor-pointer whitespace-nowrap shrink-0 active:scale-95"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>جديد</span>
          </button>
        )}
      </div>

      {/* Compact Active Cart Summary Strip */}
      <div className="px-3.5 py-2 bg-warm-50/70 border-b border-warm-200/80 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-xl bg-white border border-warm-200/90 text-brand-800 flex items-center justify-center shrink-0 shadow-2xs">
            <ShoppingBag className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h2 className="font-black text-xs text-stone-800 leading-none truncate">
                تفاصيل {activeCart?.name || 'الطلب'}
              </h2>
              {cartSummary.itemCount > 0 && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-brand-50 text-brand-800 border border-brand-200/70">
                  {cartSummary.itemCount} {cartSummary.itemCount === 1 ? 'صنف' : 'أصناف'}
                </span>
              )}
            </div>
            {cartSummary.itemCount === 0 && (
              <p className="text-[10.5px] text-stone-500 font-medium mt-0.5">
                جاهز لإضافة الأصناف
              </p>
            )}
          </div>
        </div>

        {cart.length > 0 && (
          <button
            type="button"
            onClick={clearCart}
            title="تفريغ هذه السلة بالكامل"
            className="text-rose-700 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-200/80 text-[11px] font-bold px-2.5 py-1 rounded-xl transition-colors flex items-center gap-1 cursor-pointer active:scale-95 shrink-0"
          >
            <Trash2 className="w-3 h-3" />
            <span>تفريغ</span>
          </button>
        )}
      </div>

      {/* Cart Line Items Viewport */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5 bg-warm-50/70">
        {cart.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-stone-400 p-6 text-center">
            <div className="w-16 h-16 rounded-3xl bg-white border border-warm-200 shadow-card flex items-center justify-center mb-3.5 text-warm-400">
              <ShoppingBag className="w-7 h-7" />
            </div>
            <p className="font-black text-sm text-stone-700">السلة فارغة حالياً</p>
            <p className="text-xs text-stone-500 mt-1 leading-relaxed max-w-[220px]">
              انقر على أي صنف من القائمة لإضافته فوراً إلى الفاتورة
            </p>
          </div>
        ) : (
          cart.map((item) => (
            <CartItemRow
              key={item.cartItemId}
              item={item}
              currency={storeSettings.currency}
              isEditing={activeOverrideItemId === item.cartItemId}
              onOpenOverride={() => setActiveOverrideItemId(item.cartItemId)}
              onCloseOverride={() => setActiveOverrideItemId(null)}
              onSaveOverride={(price, discount) => {
                if (price !== '') overrideCartItemPrice(item.cartItemId, price);
                if (discount !== '') applyCartItemDiscount(item.cartItemId, discount);
                else applyCartItemDiscount(item.cartItemId, 0);
                setActiveOverrideItemId(null);
              }}
              onRemove={() => removeFromCart(item.cartItemId)}
              onUpdateQuantity={(qty) => updateItemQuantity(item.cartItemId, qty)}
              onSetTotalAmount={(amt) => setCartItemTotalAmount(item.cartItemId, amt)}
              onOpenNumpad={(mode) => setNumpadItem({ ...item, initialMode: mode })}
            />
          ))
        )}
      </div>

      {/* Elevated Digital Receipt Checkout Dock */}
      <div className="p-4 bg-white border-t border-dashed border-warm-300 shadow-[0_-8px_24px_-12px_rgba(39,4,14,0.1)] space-y-3 shrink-0">
        {/* Financial Breakdown */}
        <div className="space-y-1.5 text-xs text-stone-600">
          <div className="flex justify-between items-center">
            <span>المجموع الإجمالي</span>
            <span className="font-mono font-bold text-stone-800">
              {cartSummary.subtotal.toLocaleString()} {storeSettings.currency}
            </span>
          </div>

          {cartSummary.totalDiscount > 0 && (
            <div className="flex justify-between items-center text-rose-700 font-bold">
              <span>إجمالي الخصومات</span>
              <span className="font-mono">
                -{cartSummary.totalDiscount.toLocaleString()} {storeSettings.currency}
              </span>
            </div>
          )}

          {cartSummary.depositItemsTotal > 0 && (
            <div className="flex justify-between items-center text-emerald-800 font-bold bg-emerald-50 border border-emerald-200/70 px-2.5 py-1 rounded-xl">
              <span>منها عربون حجز</span>
              <span className="font-mono">
                {cartSummary.depositItemsTotal.toLocaleString()} {storeSettings.currency}
              </span>
            </div>
          )}

          {/* Commanding Net Total Row */}
          <div className="flex justify-between items-baseline pt-2.5 mt-1 border-t border-warm-200">
            <span className="text-sm font-black text-stone-900">الصافي للدفع</span>
            <div className="text-left font-mono font-black text-2xl text-brand-800 tracking-tight">
              {cartSummary.itemsNet.toLocaleString()}{' '}
              <span className="text-xs font-arabic font-semibold text-stone-500">
                {storeSettings.currency}
              </span>
            </div>
          </div>
        </div>

        {/* 3 Tactile Checkout Action Buttons */}
        <div className="grid grid-cols-3 gap-2 pt-0.5">
          {/* 1. Quick Cash Pay (Shift+Enter) */}
          <button
            type="button"
            disabled={cart.length === 0}
            onClick={handleQuickCashPay}
            title="دفع سريع نقداً بدون طباعة (Shift+Enter)"
            className={`py-2.5 px-2 rounded-2xl font-black text-xs flex flex-col items-center justify-center gap-0.5 transition-all active:scale-[0.97] ${
              cart.length === 0
                ? 'bg-warm-100 text-stone-400 cursor-not-allowed'
                : 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-md shadow-emerald-900/20 cursor-pointer'
            }`}
          >
            <div className="flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-emerald-200 shrink-0" />
              <span className="truncate">دفع سريع</span>
            </div>
            <span className="text-[10px] font-mono opacity-80">Shift+↵</span>
          </button>

          {/* 2. Direct Print (F4) - Primary Classic Burgundy */}
          <button
            type="button"
            disabled={cart.length === 0}
            onClick={handleDirectPrint}
            title="إتمام الطلب والطباعة المباشرة (F4)"
            className={`py-2.5 px-2 rounded-2xl font-black text-xs flex flex-col items-center justify-center gap-0.5 transition-all active:scale-[0.97] ${
              cart.length === 0
                ? 'bg-warm-100 text-stone-400 cursor-not-allowed'
                : 'bg-brand-800 hover:bg-brand-900 text-white shadow-md shadow-brand-950/25 border border-gold-400/35 cursor-pointer'
            }`}
          >
            <div className="flex items-center gap-1">
              <Printer className="w-3.5 h-3.5 text-gold-300 shrink-0" />
              <span className="truncate">طباعة</span>
            </div>
            <span className="text-[10px] font-mono text-gold-200/90">F4</span>
          </button>

          {/* 3. Preview, Edit & Print */}
          <button
            type="button"
            disabled={cart.length === 0}
            onClick={() => setIsPaymentModalOpen(true)}
            title="معاينة الوصل وتعديل طريقة الدفع والخصم والملاحظات"
            className={`py-2.5 px-2 rounded-2xl font-black text-xs flex flex-col items-center justify-center gap-0.5 transition-all active:scale-[0.97] ${
              cart.length === 0
                ? 'bg-warm-100 text-stone-400 cursor-not-allowed'
                : 'bg-stone-800 hover:bg-stone-900 text-white shadow-md shadow-stone-900/20 cursor-pointer'
            }`}
          >
            <div className="flex items-center gap-1">
              <SlidersHorizontal className="w-3.5 h-3.5 text-gold-300 shrink-0" />
              <span className="truncate">تعديل ودفع</span>
            </div>
            <span className="text-[10px] opacity-75">معاينة</span>
          </button>
        </div>
      </div>

      {/* Payment Calculator & Preview Modal */}
      <PaymentModal
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        onFastSuccess={(msg) => triggerToast(msg)}
      />

      {/* Delete / Clear Suspended Cart Confirmation Modal */}
      {cartToDelete && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm select-none animate-fade-in">
          <div className="bg-white rounded-3xl shadow-elevated max-w-sm w-full p-6 text-right border border-warm-200 animate-scale-up">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center justify-center mx-auto mb-3.5">
              <Trash2 className="w-6 h-6" />
            </div>
            <h3 className="text-base font-black text-stone-900 text-center mb-1">
              إلغاء الفاتورة المعلقة
            </h3>
            <p className="text-xs text-stone-600 text-center mb-5 leading-relaxed">
              هل أنت متأكد من إلغاء وحذف{' '}
              <span className="font-black text-stone-900">{cartToDelete.name}</span> وتفريغ محتوياتها (
              {cartToDelete.items?.reduce((s, i) => s + i.quantity, 0) || 0} مواد)؟
            </p>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => {
                  removeCart(cartToDelete.id);
                  setCartToDelete(null);
                }}
                className="flex-1 py-2.5 bg-rose-700 hover:bg-rose-800 text-white font-bold rounded-xl text-xs transition-all cursor-pointer active:scale-98"
              >
                نعم، حذف الفاتورة
              </button>
              <button
                type="button"
                onClick={() => setCartToDelete(null)}
                className="flex-1 py-2.5 bg-warm-100 hover:bg-warm-200 text-stone-700 font-bold rounded-xl text-xs transition-colors cursor-pointer"
              >
                تراجع
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick-Entry Quantity Numpad / Preset Modal */}
      <QuantityNumpadModal
        isOpen={Boolean(numpadItem)}
        item={numpadItem}
        currency={storeSettings.currency}
        onClose={() => setNumpadItem(null)}
        onSave={(cartItemId, qty, lockedAmount) => {
          if (lockedAmount !== null && lockedAmount !== undefined) {
            setCartItemTotalAmount(cartItemId, lockedAmount);
          } else {
            updateItemQuantity(cartItemId, qty);
          }
          setNumpadItem(null);
        }}
      />
    </aside>
  );
}
