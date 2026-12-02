import React, { useState, useEffect, useMemo } from 'react';
import { BellRing, Clock, CalendarDays, Truck, X } from 'lucide-react';
import { usePOS } from '../../context/POSContext';
import { getReservationDueStatus, formatPickupDateTime } from '../../utils/dateFormatter';

/**
 * Isolated 1-Hour Cake Pickup Reminder Banner
 * Ticks every 60s internally so POS catalog & cart never re-render.
 * Surfaces active (undelivered) cake reservations due within <= 60 minutes or overdue.
 */
export function CakePickupReminderBanner({ activeTab, onOpenReservations }) {
  const { reservations } = usePOS();
  const [tick, setTick] = useState(() => Date.now());
  const [snoozedUntil, setSnoozedUntil] = useState(0);
  const [snoozedIdsKey, setSnoozedIdsKey] = useState('');

  useEffect(() => {
    const timer = setInterval(() => {
      setTick(Date.now());
    }, 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  const dueSoonList = useMemo(() => {
    if (!Array.isArray(reservations) || reservations.length === 0) return [];

    return reservations
      .filter((r) => r && r.status !== 'تم التسليم' && r.status !== 'ملغي' && r.pickupDate)
      .map((r) => ({
        reservation: r,
        due: getReservationDueStatus(r.pickupDate, r.pickupTime, r.status),
      }))
      .filter(({ due }) => due.diffMinutes <= 60)
      .sort((a, b) => a.due.diffMinutes - b.due.diffMinutes);
  }, [reservations, tick]);

  const currentIdsKey = dueSoonList.map((x) => x.reservation.id).join(',');

  // Re-surface automatically if a new urgent reservation appears or snooze expires
  const isSnoozed = snoozedUntil > tick && snoozedIdsKey === currentIdsKey;

  if (dueSoonList.length === 0 || isSnoozed || activeTab === 'reservations') {
    return null;
  }

  const primary = dueSoonList[0];
  const primaryRes = primary.reservation;
  const isOverdue = primary.due.isOverdue;
  const extraCount = dueSoonList.length - 1;

  const handleSnooze = () => {
    setSnoozedUntil(Date.now() + 15 * 60 * 1000);
    setSnoozedIdsKey(currentIdsKey);
  };

  return (
    <div
      className={`px-3 sm:px-5 py-2 border-b flex flex-wrap items-center justify-between gap-2 shrink-0 select-none animate-fade-in ${
        isOverdue
          ? 'bg-rose-50 border-rose-200 text-rose-950'
          : 'bg-amber-50 border-amber-300/80 text-amber-950'
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
        <span
          className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 shadow-2xs ${
            isOverdue
              ? 'bg-rose-600 text-white animate-pulse'
              : 'bg-amber-500 text-white animate-pulse'
          }`}
        >
          <BellRing className="w-4 h-4" />
        </span>

        <div className="flex items-center gap-2 flex-wrap text-xs">
          <span className="font-black">
            {isOverdue ? 'تنبيه تأخر تسليم كيك:' : 'موعد تسليم كيك قريب:'}
          </span>

          <span className="font-black text-brand-900">
            {primaryRes.customerName || 'زبون'}
          </span>

          {primaryRes.manualBookingNo && (
            <span className="font-mono font-black text-[11px] px-1.5 py-0.2 rounded-md bg-white border border-amber-300 text-amber-900">
              #{primaryRes.manualBookingNo}
            </span>
          )}

          <span className="inline-flex items-center gap-1 font-mono font-bold text-[11px] text-stone-700 bg-white/90 px-2 py-0.5 rounded-lg border border-warm-200">
            <Clock className="w-3 h-3 text-brand-700 shrink-0" />
            <span>{formatPickupDateTime(primaryRes.pickupDate, primaryRes.pickupTime)}</span>
          </span>

          <span
            className={`px-2 py-0.5 rounded-full text-[10.5px] font-black ${
              isOverdue
                ? 'bg-rose-600 text-white'
                : 'bg-amber-500 text-stone-950'
            }`}
          >
            {primary.due.label}
          </span>

          {primaryRes.isDelivery && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-indigo-100 text-indigo-900 border border-indigo-200">
              <Truck className="w-3 h-3" />
              <span>توصيل</span>
            </span>
          )}

          {extraCount > 0 && (
            <span className="text-[11px] font-black text-brand-800 bg-brand-50 border border-brand-200 px-2 py-0.5 rounded-full">
              +{extraCount} {extraCount === 1 ? 'حجز آخر قريب' : 'حجوزات أخرى قريبة'}
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onOpenReservations}
          className="px-3 py-1 rounded-xl bg-brand-800 hover:bg-brand-900 text-white font-black text-[11px] flex items-center gap-1.5 shadow-xs transition-all cursor-pointer active:scale-95"
        >
          <CalendarDays className="w-3.5 h-3.5 text-gold-300" />
          <span>عرض الحجوزات</span>
        </button>

        <button
          type="button"
          onClick={handleSnooze}
          title="تأجيل التنبيه لمدة 15 دقيقة"
          className="px-2.5 py-1 rounded-xl bg-white/90 hover:bg-white text-stone-600 hover:text-stone-900 border border-warm-300 text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
        >
          <span>تأجيل 15 د</span>
          <X className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
}
