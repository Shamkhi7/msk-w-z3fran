import React, { useState } from 'react';
import {
  ShoppingBag,
  CalendarDays,
  Receipt,
  Wallet,
  Settings,
  BarChart3,
  LogOut,
  Users,
} from 'lucide-react';
import { usePOS } from '../../context/POSContext';
import { CustomerDirectoryModal } from '../customers/CustomerDirectoryModal';

/**
 * Luxury Velvet Navigation Rail (RTL Right Anchor)
 * High-contrast, touch-friendly primary navigation with clear active state and badges.
 */
export function SidebarRail({ activeTab, setActiveTab, onOpenWelcome }) {
  const {
    storeSettings,
    reservations,
    cartSummary,
    isManager,
    urgentReservationsCount,
  } = usePOS();

  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);

  const pendingReservationsCount = reservations.filter(
    (r) => r.status === 'قيد التحضير' || r.status === 'جاهز'
  ).length;

  const navItems = [
    {
      id: 'pos',
      label: 'نقطة البيع',
      icon: ShoppingBag,
      badge: cartSummary.itemCount > 0 ? cartSummary.itemCount : null,
      badgeVariant: 'gold',
    },
    {
      id: 'reservations',
      label: 'الحجوزات',
      icon: CalendarDays,
      badge:
        urgentReservationsCount > 0
          ? `${urgentReservationsCount}!`
          : pendingReservationsCount > 0
          ? pendingReservationsCount
          : null,
      badgeVariant: urgentReservationsCount > 0 ? 'urgent' : 'rose',
    },
    {
      id: 'expenses',
      label: 'الصرفيات',
      icon: Receipt,
      badge: null,
    },
    {
      id: 'treasury',
      label: 'الصندوق',
      icon: Wallet,
      badge: null,
    },
    ...(isManager
      ? [
          {
            id: 'reports',
            label: 'الأصناف',
            icon: BarChart3,
            badge: null,
          },
          {
            id: 'settings',
            label: 'الإعدادات',
            icon: Settings,
            badge: null,
          },
        ]
      : []),
  ];

  return (
    <>
      <aside className="hidden md:flex flex-col justify-between items-center w-[78px] xl:w-[86px] shrink-0 bg-gradient-to-b from-brand-800 via-brand-800 to-brand-900 text-white border-l border-brand-950/40 shadow-rail py-3 px-1.5 select-none z-30 relative">
        {/* Top Brand Crest */}
        <div className="flex flex-col items-center gap-3 w-full">
          <button
            type="button"
            onClick={onOpenWelcome}
            title={`${storeSettings.storeNameAr || 'مسك وزعفران'} - العودة لبوابة الوردية`}
            className="group relative w-12 h-12 rounded-2xl bg-brand-950 border border-gold-500/55 flex items-center justify-center p-1.5 shadow-lg shadow-black/30 hover:border-gold-300 hover:scale-105 transition-all duration-200 cursor-pointer"
          >
            <img
              src="./logo.png"
              alt={storeSettings.storeNameAr || 'مسك وزعفران'}
              className="w-full h-full object-contain drop-shadow-sm"
            />
            <span className="absolute -bottom-1 -left-1 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-brand-800" />
          </button>

          <div className="w-8 h-[1px] bg-gradient-to-r from-transparent via-gold-400/45 to-transparent" />

          {/* Primary Navigation Stack */}
          <nav className="flex flex-col items-center gap-1.5 w-full">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`group relative w-full py-2.5 px-1 rounded-2xl flex flex-col items-center justify-center gap-1 transition-all duration-200 cursor-pointer ${
                    isActive
                      ? 'light-scope bg-warm-50 text-brand-900 shadow-md ring-1 ring-white/80'
                      : 'text-warm-100/90 hover:text-white hover:bg-brand-700/75'
                  }`}
                >
                  {/* Active Golden Pill Indicator on RTL right edge */}
                  {isActive && (
                    <span className="absolute right-0 top-1/2 -translate-y-1/2 w-[3.5px] h-7 rounded-l-full bg-gradient-to-b from-gold-400 to-gold-500 shadow-sm shadow-gold-400/60" />
                  )}

                  <div className="relative flex items-center justify-center">
                    <Icon
                      className={`w-[20px] h-[20px] transition-transform duration-200 group-hover:scale-110 ${
                        isActive ? 'text-brand-800 stroke-[2.25]' : 'text-gold-400 group-hover:text-gold-300'
                      }`}
                    />
                  </div>

                  {item.badge !== null && (
                    <span
                      className={`absolute top-1.5 left-1.5 min-w-[18px] h-[18px] px-1 rounded-full text-[9.5px] font-black font-mono flex items-center justify-center leading-none shadow-md ${
                        item.badgeVariant === 'urgent'
                          ? 'bg-rose-500 text-white animate-pulse ring-2 ring-brand-800'
                          : item.badgeVariant === 'gold'
                          ? 'bg-gold-500 text-brand-950 ring-2 ring-brand-800'
                          : 'bg-rose-600 text-white ring-2 ring-brand-800'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}

                  <span
                    className={`text-[10.5px] leading-tight text-center truncate max-w-full ${
                      isActive ? 'font-black text-brand-900' : 'font-semibold'
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Rail Actions */}
        <div className="flex flex-col items-center gap-1.5 w-full pt-2 border-t border-white/15">
          {isManager && (
            <button
              type="button"
              onClick={() => setIsCustomerModalOpen(true)}
              title="دليل وسجل الزبائن الدائمين (صلاحية المدير)"
              className="w-full py-2 px-1 rounded-2xl flex flex-col items-center justify-center gap-1 text-warm-100/90 hover:text-white hover:bg-brand-700/75 transition-all cursor-pointer"
            >
              <Users className="w-[18px] h-[18px] text-gold-400" />
              <span className="text-[10px] font-bold">الزبائن</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenWelcome}
            title="تبديل الشفت / تسجيل خروج وتسليم المنظومة لكاشير آخر"
            className="w-full py-2 px-1 rounded-2xl flex flex-col items-center justify-center gap-1 text-amber-200 hover:text-white hover:bg-amber-500/25 transition-all cursor-pointer"
          >
            <LogOut className="w-[18px] h-[18px] text-gold-300" />
            <span className="text-[10px] font-bold">تبديل</span>
          </button>
        </div>
      </aside>

      {/* Customer Directory Modal (Manager) */}
      <CustomerDirectoryModal
        isOpen={isCustomerModalOpen}
        onClose={() => setIsCustomerModalOpen(false)}
      />
    </>
  );
}
