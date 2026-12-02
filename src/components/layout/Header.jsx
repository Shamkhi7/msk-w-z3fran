import React, { useState, useEffect } from 'react';
import {
  ShoppingBag,
  CalendarDays,
  Receipt,
  Wallet,
  Settings,
  Clock,
  Maximize,
  Minimize,
  ShieldCheck,
  UserCheck,
  BarChart3,
  Sun,
  Moon,
  Sparkles,
  LogOut,
  Users,
} from 'lucide-react';
import { usePOS } from '../../context/POSContext';
import { RoleSwitchModal } from './RoleSwitchModal';
import { CustomerDirectoryModal } from '../customers/CustomerDirectoryModal';

/**
 * Role-Conditional Live Date & Time Widget (Cashier Only)
 * Isolated component so 1-second ticks never re-render POS catalog or cart.
 */
function CashierLiveDateTime() {
  const [currentTime, setCurrentTime] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const hours = currentTime.getHours();
  const minutes = currentTime.getMinutes().toString().padStart(2, '0');
  const isPM = hours >= 12;
  const h12 = hours % 12 || 12;
  const ampm = isPM ? 'م' : 'ص';
  const timeStr = `${h12}:${minutes} ${ampm}`;

  const year = currentTime.getFullYear();
  const month = (currentTime.getMonth() + 1).toString().padStart(2, '0');
  const day = currentTime.getDate().toString().padStart(2, '0');
  const dateStr = `${year}/${month}/${day}`;

  return (
    <div
      className="hidden md:flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-warm-100/90 border border-warm-300/70 text-xs shadow-2xs shrink-0 select-none animate-fade-in"
      title={`الوقت والتاريخ المباشر: ${timeStr} | ${dateStr}`}
    >
      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
      <Clock className="w-3.5 h-3.5 text-gold-600 shrink-0" />
      <span className="font-mono font-bold text-brand-900 text-[13px]">{timeStr}</span>
      <span className="w-[1px] h-3.5 bg-warm-300" />
      <span className="font-mono font-semibold text-stone-600 text-[12px]">{dateStr}</span>
    </div>
  );
}

const TAB_META = {
  pos: { title: 'نقطة البيع المباشر', subtitle: 'إصدار الفواتير السريعة والطلبات المتعددة', icon: ShoppingBag },
  reservations: { title: 'سجل حجوزات الكيك', subtitle: 'إدارة طلبيات الكيك المخصصة ومواعيد التسليم', icon: CalendarDays },
  expenses: { title: 'سجل الصرفيات اليومية', subtitle: 'توثيق سندات الصرف والمصروفات التشغيلية', icon: Receipt },
  treasury: { title: 'خزينة الصندوق والإغلاق', subtitle: 'مطابقة النقد والورديات وتقارير X / Z', icon: Wallet },
  reports: { title: 'التقارير وحركة الأصناف', subtitle: 'تحليل المبيعات وساعات الذروة والدفع الإلكتروني', icon: BarChart3 },
  settings: { title: 'إعدادات المنظومة والطباعة', subtitle: 'تخصيص الوصولات الحرارية 80mm والأمان والهوية', icon: Settings },
};

export function Header({ activeTab, setActiveTab, onOpenWelcome }) {
  const {
    storeSettings,
    reservations,
    cartSummary,
    activeCashier,
    isManager,
    activeShiftType,
    switchShift,
    isSingleInvoiceShiftOverride,
    urgentReservationsCount,
  } = usePOS();

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [isDark, setIsDark] = useState(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  );

  // Sync fullscreen state with both Electron desktop app and web browser
  useEffect(() => {
    if (typeof window !== 'undefined' && window.electronAPI && typeof window.electronAPI.onFullscreenChange === 'function') {
      const unsub = window.electronAPI.onFullscreenChange((isFs) => setIsFullscreen(isFs));
      return () => {
        if (typeof unsub === 'function') unsub();
      };
    } else {
      const handleFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
      document.addEventListener('fullscreenchange', handleFsChange);
      return () => document.removeEventListener('fullscreenchange', handleFsChange);
    }
  }, []);

  const toggleFullscreen = () => {
    if (typeof window !== 'undefined' && window.electronAPI && typeof window.electronAPI.toggleFullscreen === 'function') {
      window.electronAPI.toggleFullscreen();
      return;
    }
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else if (document.exitFullscreen) {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    if (next) {
      document.documentElement.classList.add('dark');
      try { localStorage.setItem('mz_pos_theme', 'dark'); } catch {}
    } else {
      document.documentElement.classList.remove('dark');
      try { localStorage.setItem('mz_pos_theme', 'light'); } catch {}
    }
  };

  const pendingReservationsCount = reservations.filter(
    (r) => r.status === 'قيد التحضير' || r.status === 'جاهز'
  ).length;

  const mobileNavItems = [
    { id: 'pos', label: 'البيع', icon: ShoppingBag, badge: cartSummary.itemCount || null },
    { id: 'reservations', label: 'الحجوزات', icon: CalendarDays, badge: urgentReservationsCount || pendingReservationsCount || null },
    { id: 'expenses', label: 'الصرفيات', icon: Receipt, badge: null },
    { id: 'treasury', label: 'الصندوق', icon: Wallet, badge: null },
    ...(isManager
      ? [
          { id: 'reports', label: 'الأصناف', icon: BarChart3, badge: null },
          { id: 'settings', label: 'الإعدادات', icon: Settings, badge: null },
        ]
      : []),
  ];

  const currentMeta = TAB_META[activeTab] || TAB_META.pos;
  const ActiveIcon = currentMeta.icon;

  return (
    <>
      <header className="atelier-glass border-b border-warm-200/90 sticky top-0 z-20 select-none shrink-0">
      <div className="w-full px-3 sm:px-5 h-[56px] flex items-center justify-between gap-2 sm:gap-4">
        {/* Right Side: Active View Identity (Desktop) & Brand Title */}
        <div className="flex items-center gap-3 min-w-0">
          {/* Mobile Brand Logo (when rail is hidden) */}
          <button
            type="button"
            onClick={onOpenWelcome}
            className="md:hidden w-9 h-9 rounded-xl bg-brand-900 border border-gold-400/50 p-1 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <img src="./logo.png" alt="مسك وزعفران" className="w-full h-full object-contain" />
          </button>

          <div className="hidden md:flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-brand-50 border border-brand-200/70 text-brand-800 flex items-center justify-center shrink-0 shadow-2xs">
              <ActiveIcon className="w-[18px] h-[18px]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-black text-sm lg:text-[15px] text-stone-900 tracking-tight leading-none truncate">
                  {currentMeta.title}
                </h1>
                <span className="hidden xl:inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-gold-50 text-amber-800 border border-gold-400/70">
                  <Sparkles className="w-2.5 h-2.5 text-gold-600" />
                  {storeSettings.storeNameAr || 'مسك وزعفران'}
                </span>
              </div>
              <p className="text-[11px] text-stone-500 font-medium truncate mt-0.5 hidden lg:block">
                {currentMeta.subtitle}
              </p>
            </div>
          </div>

          {/* Mobile Compact Nav */}
          <nav className="flex md:hidden items-center gap-1 overflow-x-auto no-scrollbar">
            {mobileNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`px-2 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer transition-all ${
                    isActive
                      ? 'bg-brand-800 text-white shadow-xs'
                      : 'text-stone-600 hover:bg-warm-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Center-Left: Role-Conditional Live Date & Time Widget (Cashier Only) */}
        <div className="flex items-center justify-center">
          {!isManager && <CashierLiveDateTime />}
        </div>

        {/* Left Side: Profile & Shift Control Cluster + Utilities */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Unified Cashier / Manager & Shift Control Capsule */}
          <div className="flex items-center p-1 rounded-2xl bg-warm-100/90 border border-warm-300/70 shadow-2xs gap-1">
            <button
              type="button"
              onClick={() => setIsRoleModalOpen(true)}
              title="إدارة وردية العمل (الشفت) وتبديل الكاشير أو وضع المدير"
              className={`px-2.5 py-1 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                isManager
                  ? 'bg-emerald-700 text-white shadow-xs hover:bg-emerald-800'
                  : 'bg-white text-brand-900 border border-warm-200/80 shadow-2xs hover:bg-brand-50'
              }`}
            >
              {isManager ? (
                <>
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-200 shrink-0" />
                  <span className="whitespace-nowrap font-black">المدير العام</span>
                </>
              ) : (
                <>
                  <UserCheck className="w-3.5 h-3.5 text-brand-700 shrink-0" />
                  <span className="max-w-[85px] truncate whitespace-nowrap font-bold">
                    {activeCashier || 'كاشير'}
                  </span>
                </>
              )}
            </button>

            {/* Quick Single-Invoice Shift Toggle Pill */}
            <button
              type="button"
              onClick={() => switchShift(activeShiftType === 'صباحي' ? 'مسائي' : 'صباحي')}
              title="نقر سريع: تبديل الشفت مؤقتاً (لفاتورة واحدة فقط ثم العودة تلقائياً)"
              className={`px-2.5 py-1 rounded-xl text-[11px] font-black flex items-center gap-1.5 transition-all cursor-pointer active:scale-95 ${
                activeShiftType === 'صباحي'
                  ? 'bg-amber-100/90 text-amber-900 border border-amber-300/80 hover:bg-amber-200/80'
                  : 'bg-indigo-100/90 text-indigo-900 border border-indigo-300/80 hover:bg-indigo-200/80'
              } ${isSingleInvoiceShiftOverride ? 'ring-2 ring-gold-500 animate-pulse' : ''}`}
            >
              {activeShiftType === 'صباحي' ? (
                <Sun className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              )}
              <span className="whitespace-nowrap">{activeShiftType}</span>
              {isSingleInvoiceShiftOverride && (
                <span className="text-[9px] bg-gold-500 text-white px-1.5 py-0.2 rounded-full font-black">
                  مؤقت
                </span>
              )}
            </button>
          </div>

          {/* Mobile-only Customer & Exit buttons */}
          {isManager && (
            <button
              type="button"
              onClick={() => setIsCustomerModalOpen(true)}
              title="سجل الزبائن"
              className="md:hidden w-8 h-8 rounded-xl bg-warm-100 hover:bg-warm-200 border border-warm-300/70 flex items-center justify-center text-stone-700 cursor-pointer"
            >
              <Users className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onOpenWelcome}
            title="تبديل الشفت / خروج"
            className="md:hidden w-8 h-8 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300/70 flex items-center justify-center text-amber-800 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>

          {/* Theme Mode Toggle (Porcelain Light / Velvet Dark) */}
          <button
            type="button"
            onClick={toggleTheme}
            title={isDark ? 'التبديل للوضع النهاري الفاخر (Porcelain)' : 'التبديل للوضع الليلي المخملي (Velvet Dark)'}
            className="w-9 h-9 rounded-xl bg-warm-100/90 hover:bg-warm-200 border border-warm-300/70 flex items-center justify-center text-stone-700 hover:text-brand-800 transition-all cursor-pointer shrink-0 active:scale-95"
          >
            {isDark ? (
              <Sun className="w-4 h-4 text-gold-400" />
            ) : (
              <Moon className="w-4 h-4 text-brand-800" />
            )}
          </button>

          {/* Fullscreen Toggle */}
          <button
            type="button"
            onClick={toggleFullscreen}
            title={isFullscreen ? 'تصغير الشاشة (F11)' : 'ملء الشاشة بالكامل (F11)'}
            className="w-9 h-9 rounded-xl bg-warm-100/90 hover:bg-warm-200 border border-warm-300/70 flex items-center justify-center text-stone-700 hover:text-brand-800 transition-all cursor-pointer shrink-0 active:scale-95"
          >
            {isFullscreen ? (
              <Minimize className="w-4 h-4" />
            ) : (
              <Maximize className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>
      </header>

      {/* Role & Shift Switching Modal (Rendered outside backdrop-filter header) */}
      <RoleSwitchModal
        isOpen={isRoleModalOpen}
        onClose={() => setIsRoleModalOpen(false)}
      />

      {/* Mobile Customer Directory Modal */}
      <CustomerDirectoryModal
        isOpen={isCustomerModalOpen}
        onClose={() => setIsCustomerModalOpen(false)}
      />
    </>
  );
}
