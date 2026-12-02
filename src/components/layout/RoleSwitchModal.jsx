import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Shield,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Lock,
  Unlock,
  X,
  Sun,
  Moon,
  AlertCircle,
  FileText,
} from 'lucide-react';
import { usePOS } from '../../context/POSContext';

export function RoleSwitchModal({ isOpen, onClose }) {
  const {
    userRole,
    activeCashier,
    setActiveCashier,
    cashierProfiles,
    switchRole,
    isManager,
    activeShiftType,
    switchShift,
    printShiftHandover,
  } = usePOS();

  const [pin, setPin] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [pendingShiftSwitch, setPendingShiftSwitch] = useState(null); // 'صباحي' | 'مسائي' | null

  if (!isOpen) return null;

  const handleCashierSelect = (name) => {
    setActiveCashier(name);
  };

  const handleShiftClick = (targetShift) => {
    if (targetShift === activeShiftType) return;
    setPendingShiftSwitch(targetShift);
  };

  const handleConfirmShiftSwitch = () => {
    if (pendingShiftSwitch) {
      switchShift(pendingShiftSwitch);
      setPendingShiftSwitch(null);
    }
  };

  const handleManagerLogin = (e) => {
    e.preventDefault();
    setErrorMsg('');
    const res = switchRole('manager', pin);
    if (res.success) {
      setPin('');
      onClose();
    } else {
      setErrorMsg(res.message || 'رمز المرور غير صحيح');
      setPin('');
    }
  };

  const handleLockToCashier = () => {
    switchRole('cashier');
    onClose();
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm select-none animate-fade-in font-arabic"
      dir="rtl"
    >
      <div className="bg-[#FAF8F5] border border-warm-300/70 rounded-3xl shadow-elevated max-w-md w-full overflow-hidden flex flex-col relative animate-scale-up">
        {/* Header */}
        <div className="bg-gradient-to-l from-brand-900 via-brand-800 to-brand-800 text-white px-5 py-4 flex items-center justify-between border-b border-gold-400/25">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-white/10 border border-gold-400/35 flex items-center justify-center">
              {isManager ? (
                <ShieldCheck className="w-4 h-4 text-emerald-300" />
              ) : (
                <Shield className="w-4 h-4 text-gold-300" />
              )}
            </div>
            <h3 className="font-black text-sm tracking-tight">
              {isManager ? 'إدارة الورديات والصلاحيات' : 'تبديل الشفت والمستخدم'}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="text-warm-200/80 hover:text-white p-1.5 rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-4">
          {/* Shift Selection Card */}
          <div className="bg-white border border-warm-200 rounded-2xl p-3.5 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between">
              <label className="text-xs font-black text-stone-800">
                وردية العمل النشطة (الشفت)
              </label>
              <button
                type="button"
                onClick={() => printShiftHandover(activeShiftType)}
                title="طباعة وصل ملخص تسليم عهدة الشفت الحالي (72.1mm)"
                className="text-[11px] font-bold text-brand-800 hover:text-brand-900 flex items-center gap-1 bg-brand-50 hover:bg-brand-100 border border-brand-200 px-2.5 py-1 rounded-xl transition-colors cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>ملخص الشفت</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => handleShiftClick('صباحي')}
                className={`p-3 rounded-2xl border flex items-center justify-between text-xs sm:text-sm font-black transition-all cursor-pointer active:scale-[0.98] ${
                  activeShiftType === 'صباحي'
                    ? 'border-amber-400 bg-amber-50 text-amber-950 shadow-xs ring-2 ring-amber-400/25'
                    : 'border-warm-200 bg-warm-50/70 text-stone-600 hover:border-amber-300'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Sun className={`w-4 h-4 ${activeShiftType === 'صباحي' ? 'text-amber-600' : 'text-amber-500'}`} />
                  <span>الصباحي</span>
                </div>
                {activeShiftType === 'صباحي' && (
                  <span className="text-[10px] bg-amber-500 text-white px-2 py-0.5 rounded-full font-bold">
                    نشط
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleShiftClick('مسائي')}
                className={`p-3 rounded-2xl border flex items-center justify-between text-xs sm:text-sm font-black transition-all cursor-pointer active:scale-[0.98] ${
                  activeShiftType === 'مسائي'
                    ? 'border-indigo-500 bg-indigo-600 text-white shadow-xs ring-2 ring-indigo-500/25'
                    : 'border-warm-200 bg-warm-50/70 text-stone-600 hover:border-indigo-300'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Moon className={`w-4 h-4 ${activeShiftType === 'مسائي' ? 'text-indigo-200' : 'text-indigo-600'}`} />
                  <span>المسائي</span>
                </div>
                {activeShiftType === 'مسائي' && (
                  <span className="text-[10px] bg-white/20 text-white px-2 py-0.5 rounded-full font-bold">
                    نشط
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Active Cashier Selection */}
          <div className="bg-white border border-warm-200 rounded-2xl p-3.5 space-y-2.5 shadow-2xs">
            <label className="block text-xs font-black text-stone-800">
              حساب الكاشير النشط
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {cashierProfiles.map((cashier) => (
                <button
                  key={cashier}
                  type="button"
                  onClick={() => handleCashierSelect(cashier)}
                  className={`p-3 rounded-2xl border flex items-center justify-between text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                    activeCashier === cashier
                      ? 'border-brand-700 bg-brand-50 text-brand-900 shadow-2xs'
                      : 'border-warm-200 bg-warm-50/60 text-stone-600 hover:border-warm-300'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <UserCheck className={`w-4 h-4 ${activeCashier === cashier ? 'text-brand-700' : 'text-stone-400'}`} />
                    <span>{cashier}</span>
                  </div>
                  {activeCashier === cashier && (
                    <span className="w-2 h-2 rounded-full bg-brand-700" />
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Manager Elevation Section */}
          <div className="bg-white border border-warm-200 rounded-2xl p-3.5 shadow-2xs">
            {isManager ? (
              <div className="space-y-3">
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-2.5">
                  <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                  <div className="text-xs text-emerald-900">
                    <span className="font-black block text-sm">وضع المدير العام مفعل</span>
                    <span className="text-[11px] text-emerald-800">
                      تمتلك كافة صلاحيات التعديل والتقارير وإعدادات الوصولات.
                    </span>
                  </div>
                </div>

                <button
                  onClick={handleLockToCashier}
                  type="button"
                  className="w-full bg-warm-100 hover:bg-warm-200 text-stone-800 font-bold py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer text-xs"
                >
                  <Lock className="w-4 h-4 text-stone-600" />
                  <span>قفل والرجوع لوضع الكاشير</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-stone-800">
                    الدخول إلى وضع المدير العام
                  </span>
                  <span className="text-[10.5px] text-stone-400 font-mono">الافتراضي: 1234</span>
                </div>

                <form onSubmit={handleManagerLogin} className="space-y-2.5">
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={8}
                    placeholder="أدخل رمز المدير (PIN)..."
                    value={pin}
                    onChange={(e) => {
                      setPin(e.target.value);
                      if (errorMsg) setErrorMsg('');
                    }}
                    className="w-full text-center tracking-widest text-lg font-mono font-bold bg-warm-50 border border-warm-300 rounded-xl px-4 py-2 focus:bg-white focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-800/15"
                  />

                  {errorMsg && (
                    <div className="text-xs text-rose-600 font-bold flex items-center justify-center gap-1 animate-shake">
                      <ShieldAlert className="w-4 h-4 shrink-0" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={!pin}
                    className="w-full bg-brand-800 hover:bg-brand-900 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm text-xs"
                  >
                    <Unlock className="w-4 h-4 text-gold-300" />
                    <span>تأكيد ودخول وضع المدير</span>
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="bg-white px-5 py-3 border-t border-warm-200 text-left">
          <button
            onClick={onClose}
            className="text-xs font-bold text-stone-600 hover:text-stone-900 px-4 py-2 rounded-xl hover:bg-warm-100 transition-colors cursor-pointer"
          >
            إغلاق
          </button>
        </div>

        {/* Shift Switch Confirmation Dialog */}
        {pendingShiftSwitch && (
          <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm animate-fade-in">
            <div className="bg-white border border-warm-200 rounded-3xl shadow-elevated max-w-sm w-full p-6 text-center space-y-4 animate-scale-up">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-black text-base text-stone-900">تأكيد تغيير الشفت</h4>
                <p className="text-xs text-stone-700 mt-2 font-bold leading-relaxed">
                  هل أنت متأكد من التحويل إلى ({pendingShiftSwitch === 'مسائي' ? 'الشفت المسائي' : 'الشفت الصباحي'})؟
                </p>
                <p className="text-[11px] text-stone-500 mt-1">
                  سيتم ربط المبيعات والمردودات والصرفيات القادمة بهذا الشفت دون تصفير اليومية.
                </p>
              </div>
              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleConfirmShiftSwitch}
                  className="flex-1 bg-brand-800 hover:bg-brand-900 text-white font-black py-2.5 px-4 rounded-xl text-xs transition-all cursor-pointer shadow-sm active:scale-98"
                >
                  تأكيد التحويل
                </button>
                <button
                  type="button"
                  onClick={() => setPendingShiftSwitch(null)}
                  className="px-5 bg-warm-100 hover:bg-warm-200 text-stone-700 font-bold rounded-xl text-xs transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
