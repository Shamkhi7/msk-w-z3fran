import React, { useState, useEffect, useRef } from 'react';
import {
  Store,
  ArrowLeft,
  Sun,
  Moon,
  User,
  ShieldCheck,
  Check,
  Delete,
  Printer,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  Sparkles,
  Lock,
} from 'lucide-react';
import { usePOS } from '../../context/POSContext';
import { getShiftByLocalTime } from '../../utils/dateFormatter';

export function SplashScreen({ onStart }) {
  const {
    activeCashier,
    setActiveCashier,
    activeShiftType,
    setActiveShiftType,
    switchRole,
    storeSettings,
    playSound,
    showToast,
    printShiftHandover,
  } = usePOS();

  const [selectedUser, setSelectedUser] = useState(null);
  const [pin, setPin] = useState('');
  const [isPinVerified, setIsPinVerified] = useState(false);
  const [pinError, setPinError] = useState('');
  const [selectedShift, setSelectedShift] = useState(() => getShiftByLocalTime(new Date(), storeSettings));

  const pinInputRef = useRef(null);
  const managerPin = String(storeSettings.managerPin || '1234').trim();

  const handleSelectUser = (userName) => {
    setSelectedUser(userName);
    setPin('');
    setPinError('');
    if (userName === 'المدير العام') {
      setIsPinVerified(false);
      setTimeout(() => {
        if (pinInputRef.current) pinInputRef.current.focus();
      }, 100);
    } else {
      setIsPinVerified(true);
    }
  };

  const handleSelectShift = (shift) => {
    setSelectedShift(shift);
  };

  const handleNumpadPress = (num) => {
    if (isPinVerified || pin.length >= 6) return;
    const nextPin = pin + num;
    setPin(nextPin);
    setPinError('');
    validatePin(nextPin);
  };

  const handleBackspace = () => {
    if (isPinVerified) return;
    const nextPin = pin.slice(0, -1);
    setPin(nextPin);
    setPinError('');
    setIsPinVerified(false);
  };

  const handleClearPin = () => {
    setPin('');
    setPinError('');
    setIsPinVerified(false);
  };

  const validatePin = (inputPin) => {
    if (inputPin.length === managerPin.length) {
      if (inputPin === managerPin) {
        setIsPinVerified(true);
        setPinError('');
        playSound('success');
      } else {
        setIsPinVerified(false);
        setPinError('رمز المدير غير صحيح، يرجى المحاولة مجدداً');
        playSound('warning');
      }
    }
  };

  const handlePinInputChange = (e) => {
    const val = e.target.value.replace(/\D/g, '');
    if (val.length <= 6) {
      setPin(val);
      setPinError('');
      validatePin(val);
    }
  };

  const isFormComplete = Boolean(
    selectedUser &&
    selectedShift &&
    (selectedUser !== 'المدير العام' || isPinVerified)
  );

  const handleConfirmAndStart = () => {
    if (!isFormComplete) return;

    if (selectedUser === 'المدير العام') {
      switchRole('manager', pin);
      setActiveCashier('المدير العام');
    } else {
      switchRole('cashier');
      setActiveCashier(selectedUser);
    }

    setActiveShiftType(selectedShift);
    playSound('success');
    showToast(
      `تم فتح الوردية بنجاح: ${selectedUser} • ${
        selectedShift === 'صباحي' ? 'الوردية الصباحية' : 'الوردية المسائية'
      }`
    );

    onStart();
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Enter') {
        if (isFormComplete) {
          e.preventDefault();
          handleConfirmAndStart();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFormComplete, selectedUser, selectedShift, pin]);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-between p-4 sm:p-6 bg-gradient-to-b from-[#320107] via-[#1f0004] to-[#120002] text-white select-none overflow-y-auto font-arabic"
      dir="rtl"
    >
      {/* Layered Ambient Burgundy & Gold Glows */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-40 right-1/4 w-[520px] h-[520px] rounded-full bg-brand-800/35 blur-[120px]" />
        <div className="absolute -bottom-40 left-1/4 w-[540px] h-[540px] rounded-full bg-gold-500/15 blur-[130px]" />
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage: 'radial-gradient(#FACC15 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />
      </div>

      {/* Top Status Strip */}
      <header className="w-full flex items-center justify-between z-10 max-w-2xl px-1">
        <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.06] border border-gold-400/25 text-xs font-bold text-gold-100 backdrop-blur-md">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>بوابة تسجيل الدخول وفتح الوردية</span>
        </div>

        {activeCashier && activeShiftType && (
          <div className="hidden sm:flex items-center gap-2 text-[11px] text-warm-200/80 bg-white/[0.05] border border-white/10 px-3.5 py-1.5 rounded-full backdrop-blur-md">
            <span className="text-warm-300/70">الجلسة السابقة:</span>
            <span className="font-bold text-gold-300">{activeCashier}</span>
            <span className="w-1 h-1 rounded-full bg-white/30" />
            <span className="inline-flex items-center gap-1 font-bold text-amber-200">
              {activeShiftType === 'صباحي' ? (
                <Sun className="w-3 h-3 text-amber-300" />
              ) : (
                <Moon className="w-3 h-3 text-indigo-300" />
              )}
              {activeShiftType}
            </span>
          </div>
        )}
      </header>

      {/* Main Luxury Gateway Card */}
      <main className="w-full max-w-2xl bg-gradient-to-b from-brand-950/95 via-[#26000A]/95 to-[#1A0006]/95 border border-gold-500/30 rounded-[28px] p-5 sm:p-7 shadow-[0_32px_80px_-20px_rgba(0,0,0,0.85)] backdrop-blur-xl z-10 my-auto space-y-6 animate-scale-up">
        {/* Boutique Brand Crest */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pb-5 border-b border-white/10 text-center sm:text-right">
          <div className="relative w-16 h-16 rounded-2xl bg-gradient-to-br from-brand-800 to-brand-950 border border-gold-400/50 p-2 flex items-center justify-center shadow-lg shadow-black/40 shrink-0">
            <img
              src="./logo.png"
              alt={storeSettings.storeNameAr || 'مسك وزعفران'}
              className="w-full h-full object-contain drop-shadow-md"
            />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 text-[10px] font-bold tracking-widest uppercase text-gold-300/90 mb-0.5">
              <Sparkles className="w-3 h-3" />
              <span>{storeSettings.storeNameEn || 'MESKA & ZAFRAN'}</span>
            </div>
            <h1 className="text-2xl sm:text-[26px] font-black text-white tracking-tight leading-tight">
              {storeSettings.storeNameAr || 'مسك وزعفران'}
            </h1>
            <p className="text-xs text-warm-200/70 font-medium mt-0.5">
              اختر حساب المستخدم والوردية النشطة لبدء نقطة البيع
            </p>
          </div>
        </div>

        {/* STEP 1: Select User / Role */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full bg-gradient-to-br from-gold-300 to-gold-500 text-brand-950 text-xs font-black flex items-center justify-center shadow-sm">
                1
              </span>
              <h2 className="text-xs sm:text-sm font-black text-warm-50">
                تحديد المستخدم أو الصلاحية
              </h2>
            </div>
            {selectedUser && (
              <span className="text-[11px] font-bold text-gold-300 bg-gold-500/15 px-2.5 py-0.5 rounded-full border border-gold-400/30">
                {selectedUser}
              </span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            {[
              { id: 'كاشير 1', title: 'كاشير 1', sub: 'نقطة بيع رئيسية', icon: User, accent: 'gold' },
              { id: 'كاشير 2', title: 'كاشير 2', sub: 'نقطة بيع مساندة', icon: User, accent: 'gold' },
              { id: 'المدير العام', title: 'المدير العام', sub: 'صلاحيات كاملة', icon: ShieldCheck, accent: 'emerald', locked: true },
            ].map((u) => {
              const Icon = u.icon;
              const isSelected = selectedUser === u.id;
              const isEmerald = u.accent === 'emerald';
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => handleSelectUser(u.id)}
                  className={`p-3.5 rounded-2xl border transition-all duration-200 flex flex-col items-center justify-center gap-2 cursor-pointer text-center relative active:scale-[0.98] ${
                    isSelected
                      ? isEmerald
                        ? 'bg-gradient-to-b from-emerald-900/50 to-emerald-950/60 border-emerald-400/80 shadow-lg shadow-emerald-950/50 ring-1 ring-emerald-400/40'
                        : 'bg-gradient-to-b from-brand-700/60 to-brand-900/70 border-gold-400/80 shadow-lg shadow-gold-500/10 ring-1 ring-gold-400/40'
                      : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/10 hover:border-white/20 text-warm-200'
                  }`}
                >
                  {isSelected && (!u.locked || isPinVerified) && (
                    <div
                      className={`absolute top-2 left-2 w-5 h-5 rounded-full flex items-center justify-center ${
                        isEmerald ? 'bg-emerald-400 text-stone-950' : 'bg-gold-400 text-brand-950'
                      }`}
                    >
                      <Check className="w-3 h-3 stroke-[3]" />
                    </div>
                  )}

                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
                      isSelected
                        ? isEmerald
                          ? 'bg-emerald-400 text-stone-950 shadow-md'
                          : 'bg-gradient-to-br from-gold-300 to-gold-500 text-brand-950 shadow-md'
                        : 'bg-white/[0.08] text-warm-200'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>

                  <div>
                    <div className={`text-xs sm:text-sm font-black ${isSelected ? 'text-white' : 'text-warm-100'}`}>
                      {u.title}
                    </div>
                    <div className={`text-[10px] mt-0.5 flex items-center justify-center gap-1 ${isEmerald ? 'text-emerald-300/90' : 'text-warm-300/65'}`}>
                      {u.locked && <Lock className="w-2.5 h-2.5" />}
                      <span>{u.sub}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Manager PIN Box & Tactile Numpad */}
          {selectedUser === 'المدير العام' && (
            <div className="p-4 bg-black/35 border border-emerald-400/35 rounded-2xl space-y-3 animate-fade-in">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-200 flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-emerald-400" />
                  <span>رمز المرور السري للمدير (PIN):</span>
                </span>
                {isPinVerified ? (
                  <span className="text-[11px] font-bold text-emerald-300 flex items-center gap-1 bg-emerald-500/15 px-2.5 py-0.5 rounded-full border border-emerald-400/30">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>تم التحقق</span>
                  </span>
                ) : (
                  <span className="text-[10.5px] text-warm-300/60 font-mono">
                    الافتراضي: 1234
                  </span>
                )}
              </div>

              {/* PIN Dots */}
              <div className="flex items-center justify-center gap-3 py-1">
                {[0, 1, 2, 3].map((idx) => {
                  const isFilled = pin.length > idx;
                  return (
                    <div
                      key={idx}
                      className={`w-3.5 h-3.5 rounded-full border-2 transition-all duration-150 ${
                        isPinVerified
                          ? 'bg-emerald-400 border-emerald-300 scale-110 shadow-sm shadow-emerald-400/50'
                          : isFilled
                          ? 'bg-gold-400 border-gold-300 scale-110 shadow-sm shadow-gold-400/40'
                          : 'bg-white/10 border-white/25'
                      }`}
                    />
                  );
                })}

                <input
                  ref={pinInputRef}
                  type="password"
                  value={pin}
                  onChange={handlePinInputChange}
                  maxLength={6}
                  className="absolute opacity-0 pointer-events-none"
                  autoFocus
                />
              </div>

              {pinError && (
                <div className="text-center text-xs font-bold text-rose-300 flex items-center justify-center gap-1.5 animate-shake">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>{pinError}</span>
                </div>
              )}

              {!isPinVerified && (
                <div className="grid grid-cols-3 gap-2 max-w-[250px] mx-auto pt-1">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => handleNumpadPress(String(num))}
                      className="py-2.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.16] active:bg-gold-400 active:text-brand-950 text-white font-mono font-bold text-base transition-all cursor-pointer border border-white/10 active:scale-95"
                    >
                      {num}
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={handleClearPin}
                    className="py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 font-bold text-xs transition-all cursor-pointer border border-rose-400/25 active:scale-95"
                  >
                    مسح
                  </button>

                  <button
                    type="button"
                    onClick={() => handleNumpadPress('0')}
                    className="py-2.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.16] active:bg-gold-400 active:text-brand-950 text-white font-mono font-bold text-base transition-all cursor-pointer border border-white/10 active:scale-95"
                  >
                    0
                  </button>

                  <button
                    type="button"
                    onClick={handleBackspace}
                    className="py-2.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.16] text-warm-200 font-bold text-xs transition-all cursor-pointer border border-white/10 flex items-center justify-center active:scale-95"
                    title="حذف آخر رقم"
                  >
                    <Delete className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* STEP 2: Select Active Shift */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full bg-gradient-to-br from-gold-300 to-gold-500 text-brand-950 text-xs font-black flex items-center justify-center shadow-sm">
                2
              </span>
              <h2 className="text-xs sm:text-sm font-black text-warm-50">
                تحديد وردية العمل (الشفت)
              </h2>
            </div>
            {selectedShift && (
              <span className="text-[11px] font-bold text-gold-300 bg-gold-500/15 px-2.5 py-0.5 rounded-full border border-gold-400/30">
                {selectedShift === 'صباحي' ? 'الوردية الصباحية' : 'الوردية المسائية'}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleSelectShift('صباحي')}
              className={`p-3.5 rounded-2xl border transition-all duration-200 flex items-center gap-3 cursor-pointer text-right active:scale-[0.98] ${
                selectedShift === 'صباحي'
                  ? 'bg-gradient-to-l from-amber-500/20 via-amber-500/10 to-transparent border-amber-400/75 shadow-lg shadow-amber-950/30 ring-1 ring-amber-400/30'
                  : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/10 hover:border-white/20 text-warm-200'
              }`}
            >
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                  selectedShift === 'صباحي'
                    ? 'bg-amber-400 text-stone-950 shadow-md'
                    : 'bg-white/[0.08] text-amber-300'
                }`}
              >
                <Sun className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className={`text-xs sm:text-sm font-black ${selectedShift === 'صباحي' ? 'text-amber-200' : 'text-warm-100'}`}>
                  الوردية الصباحية
                </div>
                <div className="text-[10.5px] text-warm-300/65 mt-0.5">الفترة الصباحية والظهر</div>
              </div>
              {selectedShift === 'صباحي' && (
                <div className="w-5 h-5 rounded-full bg-amber-400 text-stone-950 flex items-center justify-center shrink-0">
                  <Check className="w-3 h-3 stroke-[3]" />
                </div>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleSelectShift('مسائي')}
              className={`p-3.5 rounded-2xl border transition-all duration-200 flex items-center gap-3 cursor-pointer text-right active:scale-[0.98] ${
                selectedShift === 'مسائي'
                  ? 'bg-gradient-to-l from-indigo-500/25 via-indigo-500/10 to-transparent border-indigo-400/75 shadow-lg shadow-indigo-950/40 ring-1 ring-indigo-400/30'
                  : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/10 hover:border-white/20 text-warm-200'
              }`}
            >
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                  selectedShift === 'مسائي'
                    ? 'bg-indigo-400 text-stone-950 shadow-md'
                    : 'bg-white/[0.08] text-indigo-300'
                }`}
              >
                <Moon className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className={`text-xs sm:text-sm font-black ${selectedShift === 'مسائي' ? 'text-indigo-200' : 'text-warm-100'}`}>
                  الوردية المسائية
                </div>
                <div className="text-[10.5px] text-warm-300/65 mt-0.5">فترة المساء والإغلاق</div>
              </div>
              {selectedShift === 'مسائي' && (
                <div className="w-5 h-5 rounded-full bg-indigo-400 text-stone-950 flex items-center justify-center shrink-0">
                  <Check className="w-3 h-3 stroke-[3]" />
                </div>
              )}
            </button>
          </div>
        </div>

        {/* Footer Actions & Metallic Saffron CTA */}
        <div className="pt-2 space-y-3">
          <div className="flex items-center justify-between text-xs flex-wrap gap-2">
            <button
              type="button"
              onClick={() => printShiftHandover()}
              className="text-[11px] font-semibold text-warm-300/80 hover:text-gold-300 flex items-center gap-1.5 transition-colors cursor-pointer"
              title="طباعة وصل استلام وتسليم الوردية السابقة حرارياً"
            >
              <Printer className="w-3.5 h-3.5 text-gold-400" />
              <span>طباعة وصل تسليم الوردية السابقة (Handover)</span>
            </button>

            {!isFormComplete && (
              <span className="text-[10.5px] text-gold-300/80 font-semibold">
                يرجى اختيار المستخدم والوردية للمتابعة
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={handleConfirmAndStart}
            disabled={!isFormComplete}
            className={`w-full py-4 px-6 rounded-2xl font-black text-sm sm:text-base flex items-center justify-center gap-2.5 transition-all duration-200 ${
              isFormComplete
                ? 'bg-gradient-to-l from-gold-500 via-gold-400 to-gold-300 hover:brightness-105 text-brand-950 shadow-xl shadow-gold-500/20 active:scale-[0.99] cursor-pointer'
                : 'bg-white/[0.07] text-white/35 border border-white/10 cursor-not-allowed'
            }`}
          >
            <Store className="w-5 h-5" />
            <span>
              {isFormComplete
                ? `بدء العمل وفتح الوردية (${selectedUser} • ${selectedShift === 'صباحي' ? 'صباحي' : 'مسائي'})`
                : 'بدء العمل وفتح الوردية'}
            </span>
            <ArrowLeft className="w-4 h-4" />
          </button>
        </div>
      </main>

      {/* Subtle Signature */}
      <footer className="w-full text-center py-2 z-10">
        <div className="text-[11px] text-warm-300/45 font-medium tracking-wide">
          مسك وزعفران • نظام نقاط البيع المحاسبي المتقدم
        </div>
      </footer>
    </div>
  );
}
