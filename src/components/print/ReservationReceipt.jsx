import React from 'react';
import { numberToArabicWords } from '../../utils/arabicNumberToWords';
import { formatPickupDateTime } from '../../utils/dateFormatter';
import { ReceiptBrandingFooter } from './ReceiptBrandingFooter';
import { getReservationReceiptTypography } from '../../utils/receiptTypographyHelper';

export function ReservationReceipt({ reservation, storeSettings }) {
  if (!reservation) return null;

  const typo = getReservationReceiptTypography(storeSettings);
  const resCfg = typo.config;
  const formattedSchedule = formatPickupDateTime(reservation.pickupDate, reservation.pickupTime);

  const cakeMolds = (reservation.cakeMolds && reservation.cakeMolds.length > 0)
    ? reservation.cakeMolds
    : ((reservation.hasMold !== false && (reservation.cakeSize || reservation.hasMold))
        ? [{
            cakeSize: reservation.cakeSize,
            moldPrice: reservation.moldPrice,
            cakeFlavor: reservation.cakeFlavor,
            cakeDesign: reservation.cakeDesign,
            writtenText: reservation.writtenText,
          }]
        : []);
  const hasMold = cakeMolds.length > 0;

  const hasSlices =
    reservation.hasSlices === true ||
    reservation.reservationType === 'cake_slices' ||
    (reservation.sliceTiers && reservation.sliceTiers.length > 0);

  let headerTitle = 'وصل حجز قالب كيك';
  if (cakeMolds.length > 1 && hasSlices) {
    headerTitle = `وصل حجز طلبية مجمعة (${cakeMolds.length} قوالب + قطع)`;
  } else if (cakeMolds.length > 1) {
    headerTitle = `وصل حجز (${cakeMolds.length}) قوالب كيك`;
  } else if (hasMold && hasSlices) {
    headerTitle = 'وصل حجز طلبية مجمعة (قالب + قطع)';
  } else if (hasSlices) {
    headerTitle = 'وصل حجز قطع كيك';
  }

  const itemsSubtotal = Number(reservation.totalCost || 0);
  const deliveryFee = reservation.isDelivery ? Number(reservation.deliveryFee || 0) : 0;
  const totalDue = itemsSubtotal + deliveryFee;
  const depositPaid = Number(reservation.depositPaid || 0);
  const remainingDue = Math.max(0, totalDue - depositPaid);

  const headerAlignClass = resCfg.storeHeaderAlign === 'right' ? 'text-right' : 'text-center';

  // Display cake size as "رقم X" instead of "قياس X"
  const formatCakeNumber = (sizeVal) => {
    const raw = String(sizeVal || '').trim();
    if (!raw) return '';
    if (/^قياس\s*/.test(raw)) return raw.replace(/^قياس\s*/, 'رقم ');
    if (/^رقم\s*/.test(raw)) return raw;
    return `رقم ${raw}`;
  };

  return (
    <div className="receipt-container text-black bg-white select-none font-bold" style={typo.containerStyle}>
      {/* Header */}
      <div className={`pb-2 ${typo.dividerClass} ${headerAlignClass}`}>
        {resCfg.showLogo !== false && storeSettings?.logo && (
          <div className="flex justify-center mb-1">
            <img
              src={storeSettings.logo}
              alt="Store Logo"
              style={{
                filter: typo.logoFilter,
                maxHeight: `${resCfg.logoSize || 48}px`,
              }}
              className="max-w-[120px] object-contain"
            />
          </div>
        )}
        <div
          style={{
            fontSize: `${resCfg.storeHeaderSize || typo.sizes.title}px`,
            fontWeight: resCfg.storeHeaderBold !== false ? typo.blackWeightCss : typo.weightCss,
          }}
          className="text-black leading-tight"
        >
          {storeSettings.storeNameAr}
        </div>

        {resCfg.showStoreNameEn !== false && storeSettings.storeNameEn && (
          <div style={{ fontSize: `${typo.sizes.sub}px`, fontWeight: typo.weightCss }} className="text-black">
            {storeSettings.storeNameEn}
          </div>
        )}

        <div
          style={{
            fontSize: `${resCfg.pickupBannerSize ? Math.min(resCfg.pickupBannerSize, 15) : typo.sizes.body}px`,
            fontWeight: typo.blackWeightCss,
          }}
          className="border-b-2 border-black px-2 pb-0.5 mt-1 inline-block text-black"
        >
          {resCfg.ticketTitle || headerTitle}
        </div>

        {resCfg.showPhones !== false && (storeSettings.phone || storeSettings.phone2) && (
          <div style={{ fontSize: `${typo.sizes.small}px` }} dir="ltr" className="mt-1 font-mono font-bold text-black">
            {storeSettings.phone} {storeSettings.phone2 ? `• ${storeSettings.phone2}` : ''}
          </div>
        )}

        {resCfg.showAddress !== false && storeSettings.address && (
          <div
            style={{
              fontSize: `${Math.max(11, typo.sizes.small + 1)}px`,
              fontWeight: typo.blackWeightCss,
            }}
            className="text-black font-black mt-0.5"
          >
            {storeSettings.address}
          </div>
        )}
      </div>

      {/* Booking Details */}
      <div style={{ fontSize: `${typo.sizes.sub}px` }} className={`py-2 ${typo.dividerClass} space-y-1 text-black`}>
        {/* HERO FRAME 1 OF 3: Booking # + Pickup Schedule */}
        {(reservation.manualBookingNo || resCfg.showPickupDateTime !== false) && (
          <div className="border-2 border-black p-1.5 text-center my-1 bg-white space-y-1">
            {reservation.manualBookingNo && (
              <div className={resCfg.showPickupDateTime !== false ? 'pb-1 border-b border-dashed border-black' : ''}>
                <span style={{ fontSize: `${typo.sizes.small}px` }} className="font-bold block">
                  {resCfg.manualTicketLabel || 'رقم الحجز اليدوي:'}
                </span>
                <div
                  className="font-mono text-black leading-none mt-0.5"
                  style={{
                    fontSize: `${resCfg.manualTicketSize || 22}px`,
                    fontWeight: resCfg.manualTicketBold !== false ? typo.blackWeightCss : typo.weightCss,
                  }}
                >
                  #{reservation.manualBookingNo}
                </div>
              </div>
            )}
            {resCfg.showPickupDateTime !== false && (
              <div>
                <div style={{ fontSize: `${typo.sizes.small}px` }} className="font-black text-black">
                  {resCfg.pickupHeaderLabel || 'تاريخ ووقت الاستلام:'}
                </div>
                <div
                  className="text-black mt-0.5 leading-tight"
                  style={{
                    fontSize: `${resCfg.pickupBannerSize || 17}px`,
                    fontWeight: resCfg.pickupBannerBold !== false ? typo.blackWeightCss : typo.weightCss,
                  }}
                  dir="rtl"
                >
                  {formattedSchedule}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Prominent Order Type Strip (Delivery vs In-Store Pickup) */}
        {reservation.isDelivery ? (
          <div className="border-y-2 border-black py-1.5 my-1 space-y-0.5">
            <div
              className="text-center font-black tracking-wide"
              style={{ fontSize: `${typo.sizes.body}px`, fontWeight: typo.blackWeightCss }}
            >
              ★ طلب توصيل خارجي (دليفري) ★
            </div>
            {resCfg.showDeliveryAddress !== false && reservation.deliveryAddress && (
              <div className="flex justify-between gap-2" style={{ fontSize: `${typo.sizes.small}px` }}>
                <span className="font-black shrink-0">عنوان التوصيل:</span>
                <span className="font-bold text-left break-words">{reservation.deliveryAddress}</span>
              </div>
            )}
            {resCfg.showDeliveryAddress !== false && reservation.deliveryPhone && reservation.deliveryPhone !== reservation.phone && (
              <div className="flex justify-between" style={{ fontSize: `${typo.sizes.small}px` }}>
                <span className="font-black">هاتف التوصيل:</span>
                <span dir="ltr" className="font-mono font-bold">{reservation.deliveryPhone}</span>
              </div>
            )}
            {resCfg.showDeliveryAddress !== false && reservation.deliveryNotes && (
              <div className="flex justify-between gap-2" style={{ fontSize: `${typo.sizes.small}px` }}>
                <span className="font-black shrink-0">ملاحظات التوصيل:</span>
                <span className="font-bold text-left break-words">{reservation.deliveryNotes}</span>
              </div>
            )}
            {deliveryFee > 0 && (
              <div className="flex justify-between" style={{ fontSize: `${typo.sizes.small}px` }}>
                <span className="font-black">أجور التوصيل:</span>
                <span className="font-mono font-black">+{deliveryFee.toLocaleString()} {storeSettings.currency}</span>
              </div>
            )}
          </div>
        ) : (
          <div className="flex justify-between items-center py-0.5 border-b border-dashed border-black">
            <span className="font-black">نوع الاستلام:</span>
            <span className="font-black">استلام من المحل</span>
          </div>
        )}

        <div className="flex justify-between items-baseline">
          <span className="font-black">{resCfg.systemTicketLabel || 'رقم الحجز بالنظام:'}</span>
          <span className="font-mono font-black" style={{ fontSize: `${resCfg.customerNameSize || typo.sizes.crucial}px` }}>
            {reservation.receiptNumber}
          </span>
        </div>
        <div className="flex justify-between items-baseline">
          <span className="font-black">{resCfg.customerLabel || 'اسم الزبون:'}</span>
          <span
            style={{
              fontSize: `${resCfg.customerNameSize || typo.sizes.customerName}px`,
              fontWeight: resCfg.customerNameBold !== false ? typo.blackWeightCss : typo.weightCss,
            }}
          >
            {reservation.customerName}
          </span>
        </div>
        {resCfg.showCustomerPhone !== false && reservation.phone && (
          <div className="flex justify-between items-baseline">
            <span className="font-black">{resCfg.phoneLabel || 'رقم الهاتف:'}</span>
            <span
              dir="ltr"
              className="font-mono font-black"
              style={{
                fontSize: `${resCfg.customerPhoneSize || typo.sizes.customerPhone}px`,
                fontWeight: resCfg.customerPhoneBold !== false ? typo.blackWeightCss : typo.weightCss,
              }}
            >
              {reservation.phone}
            </span>
          </div>
        )}
        {resCfg.showWorkerName !== false && reservation.workerName && (
          <div className="flex justify-between">
            <span className="font-black">{resCfg.workerLabel || 'الموظف المسجل:'}</span>
            <span className="font-bold">{reservation.workerName}</span>
          </div>
        )}
      </div>

      {/* SECTION 1: CAKE MOLDS SPECIFICATIONS (IF INCLUDED) */}
      {hasMold && (
        <div style={{ fontSize: `${typo.sizes.sub}px` }} className={`py-2 ${typo.dividerClass} space-y-2 text-black`}>
          {cakeMolds.map((mold, idx) => {
            const displayMoldPrice =
              Number(mold.moldPrice) > 0
                ? Number(mold.moldPrice)
                : cakeMolds.length === 1 && !hasSlices && itemsSubtotal > 0
                ? itemsSubtotal
                : 0;
            return (
            <div key={mold.id || idx} className="space-y-1 pb-1.5 border-b border-dashed border-black last:border-b-0 last:pb-0">
              {/* Mold Price directly ABOVE the specifications header */}
              {displayMoldPrice > 0 && (
                <div
                  className="flex justify-between items-baseline pb-0.5"
                  style={{ fontSize: `${(resCfg.specsSize || 12) + 1}px`, fontWeight: typo.blackWeightCss }}
                >
                  <span>{cakeMolds.length > 1 ? `سعر قالب (${idx + 1}):` : 'سعر القالب:'}</span>
                  <span className="font-mono font-black whitespace-nowrap">
                    {displayMoldPrice.toLocaleString()} {storeSettings.currency}
                  </span>
                </div>
              )}

              {/* Clean Underlined Section Header with "رقم X" */}
              <div
                className="flex justify-between items-center text-black border-b-2 border-black pb-0.5"
                style={{
                  fontSize: `${(resCfg.specsSize || 12) + 2}px`,
                  fontWeight: typo.blackWeightCss,
                }}
              >
                <span>
                  {cakeMolds.length > 1 ? `مواصفات قالب (${idx + 1}):` : 'مواصفات قالب الكيك:'}
                </span>
                <span>{formatCakeNumber(mold.cakeSize)}</span>
              </div>

              {/* Design / Specifications directly below the cake number (no "تفاصيل الشكل والتصميم" label) */}
              {mold.cakeDesign && resCfg.showDesign !== false && (
                <div
                  className="text-black break-words pt-0.5 leading-snug"
                  style={{
                    fontSize: `${resCfg.specsSize || 12}px`,
                    fontWeight: resCfg.specsBold !== false ? typo.blackWeightCss : typo.weightCss,
                  }}
                >
                  {mold.cakeDesign}
                </div>
              )}

              {mold.cakeFlavor && resCfg.showFlavor !== false && (
                <div className="pt-0.5" style={{ fontSize: `${resCfg.specsSize || 12}px` }}>
                  <span className="font-black">{resCfg.flavorLabel || 'نكهة وحشوة القالب:'} </span>
                  <span style={{ fontWeight: resCfg.specsBold !== false ? typo.blackWeightCss : typo.weightCss }}>
                    {mold.cakeFlavor}
                  </span>
                </div>
              )}

              {/* HERO FRAME 2 OF 3: Cake Inscription */}
              {mold.writtenText && resCfg.showWrittenText !== false && (
                <div className="border-2 border-black p-1.5 text-center my-1 bg-white">
                  <span style={{ fontSize: `${typo.sizes.small}px` }} className="font-black block">
                    {resCfg.inscriptionLabel || 'العبارة المطلوبة على القالب:'}
                  </span>
                  <div
                    className="mt-0.5 text-black font-serif break-words"
                    style={{
                      fontSize: `${resCfg.inscriptionSize || 16}px`,
                      fontWeight: resCfg.inscriptionBold !== false ? typo.blackWeightCss : typo.weightCss,
                    }}
                  >
                    "{mold.writtenText}"
                  </div>
                </div>
              )}
            </div>
            );
          })}
        </div>
      )}

      {/* SECTION 2: CAKE SLICES & PACKAGING SPECIFICATIONS (IF INCLUDED) */}
      {hasSlices && (
        <div style={{ fontSize: `${typo.sizes.sub}px` }} className={`py-2 ${typo.dividerClass} space-y-1 text-black`}>
          <div
            className="flex justify-between items-center text-black border-b-2 border-black pb-0.5 font-black"
            style={{ fontSize: `${(resCfg.specsSize || 12) + 2}px` }}
          >
            <span>تفاصيل القطع الإضافية والتعليب:</span>
            <span>{reservation.totalPieces} قطعة</span>
          </div>

          {/* Slices Table */}
          <div className="border border-black my-1">
            <div
              className="flex justify-between bg-white border-b border-black px-1.5 py-0.5 font-black"
              style={{ fontSize: `${typo.sizes.small}px` }}
            >
              <span>الفئة والكمية</span>
              <span>المجموع</span>
            </div>
            {reservation.sliceTiers && reservation.sliceTiers.length > 0 ? (
              reservation.sliceTiers.map((tier, idx) => (
                <div
                  key={idx}
                  className="flex justify-between px-1.5 py-0.5 border-b border-stone-300 last:border-b-0"
                  style={{ fontSize: `${resCfg.specsSize || 12}px` }}
                >
                  <span>
                    فئة {Number(tier.tierPrice).toLocaleString()} د.ع × {tier.quantity} قطعة
                  </span>
                  <span className="font-mono font-bold">
                    {Number(tier.subtotal || (tier.quantity * tier.tierPrice)).toLocaleString()} {storeSettings.currency}
                  </span>
                </div>
              ))
            ) : (
              <div className="px-1.5 py-0.5" style={{ fontSize: `${typo.sizes.small}px` }}>
                قطع متنوعة ({reservation.totalPieces} قطعة)
              </div>
            )}
          </div>

          {/* Packaging Fee Line Item (if enabled) */}
          {reservation.hasPackaging && (
            <div
              className="flex justify-between items-center border border-black p-1 bg-stone-50"
              style={{ fontSize: `${typo.sizes.sub}px` }}
            >
              <span className="font-black">أجور تعليب ({reservation.totalPieces} قطعة × 250 د.ع):</span>
              <span className="font-mono font-black">
                {Number(reservation.packagingTotal || 0).toLocaleString()} {storeSettings.currency}
              </span>
            </div>
          )}

          {reservation.slicesFlavor && resCfg.showFlavor !== false && (
            <div style={{ fontSize: `${resCfg.specsSize || 12}px` }}>
              <span className="font-black">{resCfg.flavorLabel || 'تشكيلة ونكهات القطع:'} </span>
              <span style={{ fontWeight: resCfg.specsBold !== false ? typo.blackWeightCss : typo.weightCss }}>
                {reservation.slicesFlavor}
              </span>
            </div>
          )}
        </div>
      )}

      {/* General Notes */}
      {reservation.notes && resCfg.showChefNotes !== false && (
        <div style={{ fontSize: `${typo.sizes.sub}px` }} className={`py-1.5 ${typo.dividerClass} text-black`}>
          <span style={{ fontSize: `${typo.sizes.small}px` }} className="font-black block">ملاحظات إضافية:</span>
          <div
            className="pr-1 break-words"
            style={{
              fontSize: `${resCfg.specsSize || 12}px`,
              fontWeight: resCfg.specsBold !== false ? typo.blackWeightCss : typo.weightCss,
            }}
          >
            {reservation.notes}
          </div>
        </div>
      )}

      {/* FINAL SECTION: FINANCIALS & BALANCE (NO SECTION TITLE) */}
      <div
        style={{ fontSize: `${typo.sizes.body}px` }}
        className={`py-2 ${typo.dividerClass} space-y-1 text-black`}
      >
        <div className="flex justify-between">
          <span>مجموع المواد:</span>
          <span className="font-mono font-bold">{itemsSubtotal.toLocaleString()} {storeSettings.currency}</span>
        </div>
        {deliveryFee > 0 && (
          <div className="flex justify-between">
            <span>أجور التوصيل:</span>
            <span className="font-mono font-bold">+{deliveryFee.toLocaleString()} {storeSettings.currency}</span>
          </div>
        )}
        <div className="flex justify-between font-black border-t border-dashed border-black pt-0.5">
          <span>المبلغ الكلي:</span>
          <span className="font-mono font-bold">{totalDue.toLocaleString()} {storeSettings.currency}</span>
        </div>

        {/* HERO FRAME 3 OF 3: Deposit Paid & Remaining Balance */}
        <div className="border-2 border-black p-1.5 mt-1 bg-white space-y-1">
          <div
            className={`flex justify-between items-center ${
              resCfg.highlightDeposit ? 'bg-stone-100 px-1 py-0.5 rounded-xs' : ''
            }`}
            style={{
              fontSize: `${resCfg.depositSize || 15}px`,
            }}
          >
            <span className="font-black">
              العربون المدفوع{reservation.depositPaymentMethod === 'بطاقة' ? ' (بطاقة)' : ' (نقداً)'}:
            </span>
            <span className="font-mono font-bold whitespace-nowrap">{depositPaid.toLocaleString()} {storeSettings.currency}</span>
          </div>

          <div
            className={`flex justify-between items-baseline pt-1 border-t border-dashed border-black font-black ${
              resCfg.highlightRemaining ? 'bg-stone-100 px-1 py-0.5 rounded-xs' : ''
            }`}
            style={{
              fontSize: `${resCfg.remainingBalanceSize || 18}px`,
              fontWeight: typo.blackWeightCss,
            }}
          >
            <span>المتبقي عند الاستلام:</span>
            <span
              className="font-mono whitespace-nowrap"
              style={{ fontSize: `${resCfg.remainingBalanceSize || 18}px`, fontWeight: typo.blackWeightCss }}
            >
              {remainingDue.toLocaleString()} {storeSettings.currency}
            </span>
          </div>
        </div>
        <div style={{ fontSize: `${typo.sizes.small}px` }} className="font-bold italic leading-snug pt-0.5">
          {numberToArabicWords(remainingDue, storeSettings.currency === 'د.ع' ? 'دينار عراقي' : storeSettings.currency)}
        </div>
      </div>

      {/* Footer Terms / Policy Disclaimer */}
      {resCfg.policyDisclaimer && (
        <div
          style={{ fontSize: `${resCfg.footerSize || 10}px` }}
          className="pt-2 text-center font-bold leading-tight text-black whitespace-pre-line"
        >
          {resCfg.policyDisclaimer}
        </div>
      )}

      {/* Universal Footer Branding */}
      {resCfg.showBrandCredits !== false && <ReceiptBrandingFooter />}
    </div>
  );
}
