import React, { useState, useEffect } from 'react';
import { X, Lock, KeyRound, AlertCircle, Check, Delete } from 'lucide-react';
import { usePOS } from '../../context/POSContext';

export function ManagerPinModal({
  isOpen,
  onClose,
  onSuccess,
  title = 'رمز تأكيد المدير',
  promptMessage = 'أدخل رمز تأكيد المدير للمتابعة',
  expectedPin = null,
}) {
  const { storeSettings } = usePOS();
  const [pin, setPin] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const targetPin =
    expectedPin !== null && expectedPin !== undefined
      ? String(expectedPin).trim()
      : String(storeSettings.managerPin || '1234').trim();

  useEffect(() => {
    if (isOpen) {
      setPin('');
      setErrorMsg('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleKeyPress = (num) => {
    if (pin.length < 8) {
      setPin((prev) => prev + num);
      setErrorMsg('');
    }
  };

  const handleBackspace = () => {
    setPin((prev) => prev.slice(0, -1));
    setErrorMsg('');
  };

  const handleClear = () => {
    setPin('');
    setErrorMsg('');
  };

  const handleVerify = (e) => {
    if (e) e.preventDefault();
    if (pin === targetPin) {
      onSuccess();
      onClose();
    } else {
      setErrorMsg('رمز الأمان غير صحيح، يرجى المحاولة مجدداً');
      setPin('');
    }
  };

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in select-none">
      <div className="bg-[#FAF8F5] border border-warm-300/70 rounded-3xl shadow-elevated max-w-xs w-full overflow-hidden flex flex-col animate-scale-up">
        {/* Header */}
        <div className="bg-gradient-to-l from-brand-900 via-brand-800 to-brand-800 text-white px-5 py-3.5 flex items-center justify-between border-b border-gold-400/25">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-xl bg-white/10 border border-gold-400/35 flex items-center justify-center">
              <Lock className="w-3.5 h-3.5 text-gold-300" />
            </div>
            <h3 className="font-black text-sm">{title}</h3>
          </div>
          <button
            onClick={onClose}
            className="text-warm-200/80 hover:text-white p-1.5 rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 text-center space-y-3.5">
          <div className="text-xs font-bold text-stone-600 leading-relaxed">
            {promptMessage}
          </div>

          {/* PIN Dots */}
          <div className="flex justify-center items-center gap-2.5 py-1">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className={`w-3.5 h-3.5 rounded-full border-2 transition-all duration-150 ${
                  pin.length > idx
                    ? 'bg-brand-800 border-brand-800 scale-110 shadow-xs'
                    : 'bg-white border-warm-300'
                }`}
              />
            ))}
          </div>

          <form onSubmit={handleVerify}>
            <input
              type="password"
              value={pin}
              onChange={(e) => {
                setPin(e.target.value);
                setErrorMsg('');
              }}
              autoFocus
              className="w-full text-center text-lg font-mono tracking-widest bg-white border border-warm-300 rounded-xl py-2 focus:outline-none focus:border-brand-700 focus:ring-2 focus:ring-brand-800/15"
              placeholder="••••"
            />
          </form>

          {errorMsg && (
            <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs font-bold flex items-center justify-center gap-1.5 animate-shake">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Tactile Keypad */}
          <div className="grid grid-cols-3 gap-2 pt-1">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => handleKeyPress(num)}
                className="py-3 bg-white hover:bg-warm-50 active:bg-brand-800 active:text-white text-stone-900 font-mono font-black text-base rounded-2xl border border-warm-200 shadow-2xs transition-all cursor-pointer active:scale-95"
              >
                {num}
              </button>
            ))}

            <button
              type="button"
              onClick={handleClear}
              className="py-3 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold rounded-2xl border border-rose-200/70 transition-colors cursor-pointer active:scale-95"
            >
              مسح
            </button>

            <button
              type="button"
              onClick={() => handleKeyPress('0')}
              className="py-3 bg-white hover:bg-warm-50 active:bg-brand-800 active:text-white text-stone-900 font-mono font-black text-base rounded-2xl border border-warm-200 shadow-2xs transition-all cursor-pointer active:scale-95"
            >
              0
            </button>

            <button
              type="button"
              onClick={handleBackspace}
              className="py-3 bg-warm-100 hover:bg-warm-200 text-stone-700 flex items-center justify-center rounded-2xl border border-warm-200 transition-colors cursor-pointer active:scale-95"
            >
              <Delete className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleVerify}
            className="w-full bg-gradient-to-b from-brand-700 to-brand-900 hover:brightness-110 text-white font-black py-3 rounded-2xl text-sm flex items-center justify-center gap-2 shadow-md shadow-brand-950/25 border border-gold-400/30 transition-all cursor-pointer active:scale-[0.98]"
          >
            <Check className="w-4 h-4 text-gold-300" />
            <span>تأكيد الرمز</span>
          </button>
        </div>
      </div>
    </div>
  );
}
