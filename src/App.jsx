import React, { useState, useEffect } from 'react';
import { ShieldCheck, X, CheckCircle2, Sun, Moon } from 'lucide-react';
import { POSProvider, usePOS } from './context/POSContext';
import { SidebarRail } from './components/layout/SidebarRail';
import { Header } from './components/layout/Header';
import { CategoryTabs } from './components/pos/CategoryTabs';
import { ProductGrid } from './components/pos/ProductGrid';
import { CartDrawer } from './components/pos/CartDrawer';
import { AddCategoryModal } from './components/pos/AddCategoryModal';
import { AddProductModal } from './components/pos/AddProductModal';
import { ReservationsModule } from './components/reservations/ReservationsModule';
import { ExpensesModule } from './components/expenses/ExpensesModule';
import { TreasuryModule } from './components/treasury/TreasuryModule';
import { ProductReportsModule } from './components/reports/ProductReportsModule';
import { SettingsModule } from './components/settings/SettingsModule';
import { PrintPreviewModal } from './components/print/PrintPreviewModal';
import { EditSalePaymentModal } from './components/treasury/EditSalePaymentModal';
import { SalesReceipt } from './components/print/SalesReceipt';
import { SplashScreen } from './components/common/SplashScreen';
import { CakePickupReminderBanner } from './components/reservations/CakePickupReminderBanner';

function POSApp() {
  const {
    activeCategory,
    isManager,
    sessionRestoredNotice,
    setSessionRestoredNotice,
    toast,
    setToast,
    shiftNotice,
    setShiftNotice,
    directPrintSale,
    storeSettings,
  } = usePOS();
  const [activeTab, setActiveTab] = useState('pos'); // 'pos' | 'reservations' | 'expenses' | 'reports' | 'treasury' | 'settings'
  const [isWelcomeDismissed, setIsWelcomeDismissed] = useState(false);

  // Phone-App Drag & Drop Arrange Mode (shared between CategoryTabs & ProductGrid)
  const [isArrangeMode, setIsArrangeMode] = useState(false);
  const [dropTargetCategoryId, setDropTargetCategoryId] = useState(null);

  // Modals
  const [isAddCategoryOpen, setIsAddCategoryOpen] = useState(false);
  const [isAddProductOpen, setIsAddProductOpen] = useState(false);

  // Safeguard: Cashiers cannot remain on manager-only tabs or Arrange Mode
  useEffect(() => {
    if (!isManager && (activeTab === 'reports' || activeTab === 'settings')) {
      setActiveTab('pos');
    }
    if (!isManager || activeTab !== 'pos') {
      setIsArrangeMode(false);
      setDropTargetCategoryId(null);
    }
  }, [isManager, activeTab]);

  // Keyboard Shortcuts for Cashier Speed
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isArrangeMode) {
        e.preventDefault();
        setIsArrangeMode(false);
        setDropTargetCategoryId(null);
      } else if (e.key === 'F1') {
        e.preventDefault();
        setActiveTab('pos');
      } else if (e.key === 'F2') {
        e.preventDefault();
        const searchInput = document.querySelector('input[type="text"]');
        if (searchInput) searchInput.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isArrangeMode]);

  return (
    <div
      id="app-screen-root"
      className="h-screen max-h-screen flex flex-row bg-[#FAF8F5] text-stone-800 font-arabic select-none overflow-hidden"
    >
      {/* Right Velvet Navigation Rail (RTL Anchor) */}
      <SidebarRail
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenWelcome={() => setIsWelcomeDismissed(false)}
      />

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col h-full overflow-hidden">
        {/* Clean Porcelain Top Utility Bar */}
        <Header
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          onOpenWelcome={() => setIsWelcomeDismissed(false)}
        />

        {/* 1-Hour Upcoming Cake Pickup Reminder Strip */}
        {isWelcomeDismissed && (
          <CakePickupReminderBanner
            activeTab={activeTab}
            onOpenReservations={() => setActiveTab('reservations')}
          />
        )}

        {/* Main Workspace Area */}
        <main className="flex-1 flex overflow-hidden min-h-0">
          {activeTab === 'pos' && (
            <div className="flex-1 flex flex-col md:flex-row overflow-hidden h-full w-full">
              {/* Products & Categories Section */}
              <section className="flex-1 min-w-0 flex flex-col overflow-hidden h-full">
                <CategoryTabs
                  onOpenAddCategory={() => setIsAddCategoryOpen(true)}
                  isArrangeMode={isManager && isArrangeMode}
                  setIsArrangeMode={setIsArrangeMode}
                  dropTargetCategoryId={isManager ? dropTargetCategoryId : null}
                />
                <div className="flex-1 overflow-hidden min-h-0">
                  <ProductGrid
                    onOpenAddProduct={() => setIsAddProductOpen(true)}
                    isArrangeMode={isManager && isArrangeMode}
                    setIsArrangeMode={setIsArrangeMode}
                    onDropTargetCategoryChange={setDropTargetCategoryId}
                  />
                </div>
              </section>

              {/* Artisan Digital Receipt & Cart Dock */}
              <CartDrawer />
            </div>
          )}

          {activeTab === 'reservations' && (
            <div className="flex-1 overflow-hidden min-w-0">
              <ReservationsModule />
            </div>
          )}

          {activeTab === 'expenses' && (
            <div className="flex-1 overflow-hidden min-w-0">
              <ExpensesModule />
            </div>
          )}

          {activeTab === 'reports' && (
            <div className="flex-1 overflow-hidden min-w-0">
              <ProductReportsModule />
            </div>
          )}

          {activeTab === 'treasury' && (
            <div className="flex-1 overflow-hidden min-w-0">
              <TreasuryModule />
            </div>
          )}

          {activeTab === 'settings' && isManager && (
            <div className="flex-1 overflow-hidden min-w-0">
              <SettingsModule />
            </div>
          )}
        </main>
      </div>

      {/* Welcome / Splash Screen Gateway on initial launch */}
      {!isWelcomeDismissed && (
        <SplashScreen
          onStart={() => {
            setIsWelcomeDismissed(true);
            setActiveTab('pos');
          }}
        />
      )}

      {/* Modals & Dialogs */}
      <AddCategoryModal
        isOpen={isAddCategoryOpen}
        onClose={() => setIsAddCategoryOpen(false)}
      />

      <AddProductModal
        isOpen={isAddProductOpen}
        onClose={() => setIsAddProductOpen(false)}
        defaultCategoryId={activeCategory}
      />

      {/* Dedicated Thermal Print Preview Modal & Print Mount Point */}
      <PrintPreviewModal />

      {/* Manager-Only Sales Invoice Editing Modal */}
      <EditSalePaymentModal />

      {/* Native Direct Thermal Print Portal (For Buttons 1 & 2) */}
      {directPrintSale && (
        <div className="print-only pointer-events-none fixed -left-[9999px] top-0 print:static print:pointer-events-auto print:left-0 print:top-0 print:w-[72.1mm]">
          <SalesReceipt sale={directPrintSale} storeSettings={storeSettings} />
        </div>
      )}

      {/* Subtle Crash Recovery & Prior Session Restoration Toast (Shown after entering POS) */}
      {sessionRestoredNotice && isWelcomeDismissed && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 select-none animate-slide-up">
          <div className="bg-brand-950/95 text-white border border-gold-400/50 rounded-2xl shadow-elevated px-4 py-3 flex items-center gap-3 backdrop-blur-md">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0 border border-emerald-400/30">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="text-right">
              <div className="text-xs sm:text-sm font-black text-gold-200 flex items-center gap-1.5">
                <span>تمت استعادة جلسة العمل السابقة بنجاح</span>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse inline-block" />
              </div>
              <div className="text-[11px] text-warm-200/80 mt-0.5 font-mono">
                الشفت: <span className="font-bold text-white">{sessionRestoredNotice.shift}</span> • الكاشير:{' '}
                <span className="font-bold text-white">{sessionRestoredNotice.cashier}</span>
                {sessionRestoredNotice.heldItemsCount > 0 && (
                  <span className="text-gold-300 mr-2 font-bold">
                    (استرجاع {sessionRestoredNotice.heldItemsCount} مادة في السلة)
                  </span>
                )}
              </div>
            </div>
            <button
              onClick={() => setSessionRestoredNotice(null)}
              className="text-warm-300 hover:text-white p-1.5 rounded-xl hover:bg-white/10 transition-colors mr-1 cursor-pointer"
              title="إغلاق التنبيه"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Dedicated Prominent Auto Shift Switch Alert */}
      {shiftNotice && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-70 animate-slide-up pointer-events-auto select-none max-w-lg w-[92vw] sm:w-full">
          <div
            className={`relative p-4 rounded-3xl shadow-elevated border flex items-center gap-3.5 bg-white transition-all ${
              shiftNotice.shift === 'صباحي'
                ? 'border-amber-300 ring-4 ring-amber-400/15'
                : 'border-indigo-300 ring-4 ring-indigo-400/15'
            }`}
          >
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                shiftNotice.shift === 'صباحي'
                  ? 'bg-amber-100 border border-amber-200 text-amber-700'
                  : 'bg-indigo-100 border border-indigo-200 text-indigo-700'
              }`}
            >
              {shiftNotice.shift === 'صباحي' ? <Sun className="w-6 h-6" /> : <Moon className="w-6 h-6" />}
            </div>

            <div className="flex-1 text-right min-w-0 pr-1 pl-8">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-black text-sm text-stone-900">
                  تم تبديل الشفت تلقائياً
                </span>
                <span
                  className={`text-[11px] font-black px-2.5 py-0.5 rounded-full border ${
                    shiftNotice.shift === 'صباحي'
                      ? 'bg-amber-100 text-amber-900 border-amber-300'
                      : 'bg-indigo-100 text-indigo-900 border-indigo-300'
                  }`}
                >
                  {shiftNotice.shiftName}
                </span>
                <span className="text-xs font-mono text-stone-500 font-bold mr-auto">
                  {shiftNotice.time}
                </span>
              </div>

              <p className="text-xs mt-1 text-stone-700 leading-relaxed font-semibold">
                {shiftNotice.message}
              </p>

              <div className="text-[11px] text-stone-600 font-medium mt-2 flex items-center gap-2 bg-warm-50 px-2.5 py-1 rounded-xl border border-warm-200">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                <span>العمل مستمر دون انقطاع؛ تُسجل الفواتير الجديدة على هذا الشفت.</span>
              </div>
            </div>

            <button
              onClick={() => setShiftNotice(null)}
              className="absolute left-3 top-3 text-stone-400 hover:text-stone-900 p-1.5 rounded-xl hover:bg-warm-100 transition-colors cursor-pointer"
              title="إغلاق التنبيه"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Floating System Notification Toast */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 animate-slide-up pointer-events-auto select-none">
          <div
            className={`px-4 py-3 rounded-2xl shadow-elevated border flex items-center gap-3 backdrop-blur-md font-bold text-sm ${
              toast.type === 'error'
                ? 'bg-rose-950/95 text-rose-100 border-rose-500/70'
                : toast.type === 'warning'
                ? 'bg-amber-950/95 text-amber-100 border-amber-500/70'
                : 'bg-brand-950/95 text-emerald-100 border-gold-400/50'
            }`}
          >
            <div
              className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${
                toast.type === 'error'
                  ? 'bg-rose-500/20 text-rose-300'
                  : toast.type === 'warning'
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'bg-emerald-500/20 text-emerald-300'
              }`}
            >
              {toast.type === 'error' ? (
                <X className="w-4 h-4" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
            </div>
            <span className="text-white text-xs sm:text-sm font-semibold">{toast.message}</span>
            <button
              onClick={() => setToast(null)}
              className="text-white/60 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors mr-1 cursor-pointer"
              title="إغلاق التنبيه"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <POSProvider>
      <POSApp />
    </POSProvider>
  );
}
