import React from 'react';
import { ReservationReceipt } from './ReservationReceipt';

/**
 * KitchenTicketReceipt has been deprecated and unified into the standard ReservationReceipt.
 * Renders ReservationReceipt to guarantee full backwards compatibility without broken imports.
 */
export function KitchenTicketReceipt({ reservation, storeSettings }) {
  return <ReservationReceipt reservation={reservation} storeSettings={storeSettings} />;
}
