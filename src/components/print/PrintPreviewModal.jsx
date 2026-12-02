import React, { useRef } from 'react';
import { Printer, X, Edit3 } from 'lucide-react';
import { SalesReceipt } from './SalesReceipt';
import { ReservationReceipt } from './ReservationReceipt';
import { ExpenseVoucherReceipt } from './ExpenseVoucherReceipt';
import { CombinedExpensesReceipt } from './CombinedExpensesReceipt';
import { SalesReturnReceipt } from './SalesReturnReceipt';
import { ZReportReceipt } from './ZReportReceipt';
import { XReportReceipt } from './XReportReceipt';
import { ProductMovementReceipt } from './ProductMovementReceipt';
import { ShiftHandoverReceipt } from './ShiftHandoverReceipt';
import { ElectronicSalesReceipt } from './ElectronicSalesReceipt';
import { usePOS } from '../../context/POSContext';
export function PrintPreviewModal() {
  const { printJob, closePrintJob, storeSettings, isManager, openEditSaleModal } = usePOS();
  const printAreaRef = useRef(null);

  if (!printJob.isOpen || !printJob.type) return null;

  const handlePrint = () => {
    // Ensure the DOM has painted before calling window.print
    setTimeout(() => {
      window.print();
    }, 50);
  };

  const getTitle = () => {
    switch (printJob.type) {
      case 'sale':
        return 'معاينة وصل البيع (حراري 80mm)';
      case 'reservation':
      case 'kitchen_ticket':
      case 'dual_reservation':
        return 'معاينة وصل الزبون للحجز';
      case 'expense':
        return 'معاينة سند الصرف النقدي';
      case 'combined_expenses':
        return 'معاينة سند صرفيات اليوم المجمع';
      case 'sales_return':
        return 'معاينة وصل مردود مبيعات';
      case 'zreport':
        return 'معاينة تقرير الإغلاق المالي (Z-Report)';
      case 'xreport':
        return 'معاينة مبيعات اليوم (X-Report)';
      case 'shift_handover':
        return 'معاينة وصل تسليم الوردية (ملخص الشفت)';
      case 'product_movement':
        return 'معاينة تقرير حركة ومبيعات الأصناف (حراري 80mm)';
      case 'electronic_sales':
        return 'معاينة تقرير مبيعات الدفع الإلكتروني (حراري 80mm)';
      default:
        return 'معاينة الطباعة';
    }
  };

  const renderReceiptContent = () => {
    switch (printJob.type) {
      case 'sale':
        return <SalesReceipt sale={printJob.data} storeSettings={storeSettings} />;
      case 'reservation':
      case 'kitchen_ticket':
      case 'dual_reservation':
        return <ReservationReceipt reservation={printJob.data} storeSettings={storeSettings} />;
      case 'expense':
        return <ExpenseVoucherReceipt expense={printJob.data} storeSettings={storeSettings} />;
      case 'combined_expenses':
        return (
          <CombinedExpensesReceipt
            expenses={printJob.data}
            storeSettings={storeSettings}
          />
        );
      case 'sales_return':
        return <SalesReturnReceipt returnData={printJob.data} storeSettings={storeSettings} />;
      case 'zreport':
        return <ZReportReceipt report={printJob.data} storeSettings={storeSettings} />;
      case 'xreport':
        return <XReportReceipt reportData={printJob.data} storeSettings={storeSettings} />;
      case 'shift_handover':
        return (
          <ShiftHandoverReceipt
            handoverData={printJob.data}
            storeSettings={storeSettings}
          />
        );
      case 'product_movement':
        return (
          <ProductMovementReceipt
            reportData={printJob.data}
            storeSettings={storeSettings}
          />
        );
      case 'electronic_sales':
        return (
          <ElectronicSalesReceipt
            reportData={printJob.data}
            storeSettings={storeSettings}
          />
        );
      default:
        return null;
    }
  };

  return (
    <>
      {/* 
        1. Isolated Print Portal Component
        Has .print-only so during print media:
        - body * { visibility: hidden !important; }
        - .print-only, .print-only * { visibility: visible !important; }
        - position: absolute; left: 0; top: 0; width: 72.1mm;
        On screen, it is placed off-screen or visually transparent to guarantee it is 100% rendered into DOM
      */}
      <div className="print-only pointer-events-none fixed -left-[9999px] top-0 print:static print:pointer-events-auto print:left-0 print:top-0 print:w-[72.1mm]">
        {renderReceiptContent()}
      </div>

      {/* 2. On-screen Interactive Preview Dialog (Screen Only) */}
      <div
        role="dialog"
        aria-modal="true"
        className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm select-none animate-fade-in"
      >
        <div className="bg-[#FAF8F5] border border-warm-300/70 rounded-3xl shadow-elevated max-w-md w-full overflow-hidden flex flex-col max-h-[92vh] animate-scale-up">
          {/* Header */}
          <div className="bg-gradient-to-l from-brand-900 via-brand-800 to-brand-800 text-white px-5 py-4 flex items-center justify-between border-b border-gold-400/25">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-white/10 border border-gold-400/35 flex items-center justify-center">
                <Printer className="w-4 h-4 text-gold-300" />
              </div>
              <h3 className="font-black text-sm tracking-tight">{getTitle()}</h3>
            </div>
            <button
              onClick={closePrintJob}
              className="text-warm-200/80 hover:text-white p-1.5 rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Paper Dimensions Indicator */}
          <div className="bg-white/90 px-4 py-2 border-b border-warm-200 text-[11px] text-stone-600 flex items-center justify-between">
            <span>قياس الطباعة الحراري: <strong className="text-stone-900">72.1 مم</strong></span>
            <span className="bg-brand-50 text-brand-800 border border-brand-200 text-[10px] px-2.5 py-0.5 rounded-full font-mono font-bold">
              80mm Roll
            </span>
          </div>

          {/* Thermal Receipt Visual Preview Box */}
          <div className="p-5 overflow-y-auto flex-1 bg-stone-200/80 flex justify-center items-start">
            <div
              ref={printAreaRef}
              className="light-scope bg-white shadow-elevated rounded-sm border border-stone-200 p-2 min-w-[72.1mm] max-w-[72.1mm]"
              style={{ width: '72.1mm' }}
            >
              {renderReceiptContent()}
            </div>
          </div>

          {/* Footer Controls */}
          <div className="p-4 bg-white border-t border-warm-200 flex flex-wrap items-center gap-2.5">
            {isManager && printJob.type === 'sale' && (
              <button
                type="button"
                onClick={() => openEditSaleModal(printJob.data)}
                title="تعديل الفاتورة / طريقة الدفع (صلاحية المدير العام)"
                className="bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-bold py-2.5 px-3.5 rounded-xl flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer text-xs whitespace-nowrap"
              >
                <Edit3 className="w-4 h-4 text-indigo-600" />
                <span>تعديل طريقة الدفع</span>
              </button>
            )}
            <button
              onClick={handlePrint}
              className="flex-1 bg-gradient-to-b from-brand-700 to-brand-900 hover:brightness-110 text-white font-black py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 shadow-md shadow-brand-950/25 border border-gold-400/30 transition-all active:scale-[0.98] cursor-pointer text-xs sm:text-sm"
            >
              <Printer className="w-4 h-4 text-gold-300" />
              <span>طباعة الوصل الآن</span>
            </button>
            <button
              onClick={closePrintJob}
              className="bg-warm-100 hover:bg-warm-200 text-stone-700 font-bold py-2.5 px-4 rounded-xl transition-colors text-xs cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
