import React, { useState, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Plus,
  Trash2,
  Cake,
  Layers,
  Coffee,
  Candy,
  Croissant,
  CupSoda,
  PartyPopper,
  Receipt,
  Tag,
  Palette,
  ZoomIn,
  GripVertical,
  Check,
  ArrowRightLeft,
} from 'lucide-react';
import { usePOS } from '../../context/POSContext';
import { ManagerPinModal } from '../treasury/ManagerPinModal';
import { MenuCustomizationModal } from '../settings/MenuCustomizationModal';
import { usePhoneAppGridDrag } from '../../hooks/usePhoneAppGridDrag';

const iconMap = {
  Cake,
  Layers,
  Coffee,
  Candy,
  Croissant,
  CupSoda,
  PartyPopper,
  Receipt,
  Tag,
};

export const CategoryTabs = React.memo(function CategoryTabs({
  onOpenAddCategory,
  isArrangeMode = false,
  setIsArrangeMode,
  dropTargetCategoryId = null,
}) {
  const {
    categories,
    activeCategory,
    setActiveCategory,
    products,
    isManager,
    deleteCategory,
    reorderCategories,
    categoriesScale,
    setCategoriesScale,
    setSearchQuery,
    showToast,
  } = usePOS();
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [categoryToDelete, setCategoryToDelete] = useState(null);
  const [isCustomizationOpen, setIsCustomizationOpen] = useState(false);

  const handleReorderCategories = useCallback(
    (fromIndex, toIndex) => {
      const updated = [...categories];
      const [moved] = updated.splice(fromIndex, 1);
      updated.splice(toIndex, 0, moved);
      reorderCategories(updated);
    },
    [categories, reorderCategories]
  );

  const {
    dragState,
    ghostRef,
    registerItem,
    handleItemPointerDown,
    shouldSuppressClick,
    draggedId,
  } = usePhoneAppGridDrag({
    items: categories,
    getId: (cat) => cat.id,
    onReorder: handleReorderCategories,
    disabled: !isManager,
    isArrangeMode: isManager && isArrangeMode,
    setIsArrangeMode,
    onEnterArrangeMode: () => {
      setSearchQuery('');
    },
  });

  const handleToggleArrangeMode = () => {
    if (!isManager) return;
    if (isArrangeMode) {
      setIsArrangeMode?.(false);
      showToast('تم حفظ ترتيب الأصناف والأقسام بنجاح');
    } else {
      setSearchQuery('');
      setIsArrangeMode?.(true);
    }
  };

  const categoryScaleConfig = useMemo(() => {
    switch (categoriesScale) {
      case 50:
        return {
          gridCols: 'grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10 2xl:grid-cols-12',
          gap: 'gap-1.5',
          padding: 'py-1 px-2',
          minHeight: '30px',
          fontSize: 'text-[10.5px]',
          iconSize: 'w-3 h-3',
          badgeSize: 'text-[9px] px-1.5 py-0',
          deleteIconSize: 'w-2.5 h-2.5',
        };
      case 75:
        return {
          gridCols: 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-8',
          gap: 'gap-1.5',
          padding: 'py-1.5 px-2.5',
          minHeight: '36px',
          fontSize: 'text-xs',
          iconSize: 'w-3.5 h-3.5',
          badgeSize: 'text-[10px] px-1.5',
          deleteIconSize: 'w-3 h-3',
        };
      case 125:
        return {
          gridCols: 'grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5',
          gap: 'gap-2.5',
          padding: 'py-2.5 px-3.5',
          minHeight: '48px',
          fontSize: 'text-sm sm:text-[15px]',
          iconSize: 'w-4 h-4',
          badgeSize: 'text-xs px-2 py-0.5',
          deleteIconSize: 'w-3.5 h-3.5',
        };
      case 150:
        return {
          gridCols: 'grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-4',
          gap: 'gap-3',
          padding: 'py-3 px-4',
          minHeight: '56px',
          fontSize: 'text-base sm:text-lg',
          iconSize: 'w-5 h-5',
          badgeSize: 'text-xs px-2.5 py-0.5',
          deleteIconSize: 'w-4 h-4',
        };
      case 100:
      default:
        return {
          gridCols: 'grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-4',
          gap: 'gap-2',
          padding: 'py-2 px-2.5',
          minHeight: '44px',
          fontSize: 'text-[11.5px] xl:text-xs',
          iconSize: 'w-3.5 h-3.5',
          badgeSize: 'text-[10px] px-1.5 py-0.2',
          deleteIconSize: 'w-3 h-3',
        };
    }
  }, [categoriesScale]);

  const getProductCount = (catId) => {
    return products.filter((p) => p.categoryId === catId && p.isAvailable).length;
  };

  const handleAddCategoryClick = () => {
    if (isManager) {
      onOpenAddCategory();
    } else {
      setIsPinModalOpen(true);
    }
  };

  const confirmDeleteCategory = () => {
    if (categoryToDelete) {
      deleteCategory(categoryToDelete.id);
      setCategoryToDelete(null);
    }
  };

  return (
    <>
      {/* Sleek Porcelain Category Ribbon */}
      <div
        className="bg-white/95 border-b border-warm-200/90 px-3 sm:px-4 py-2.5 select-none shrink-0"
        style={{
          '--category-scale': (categoriesScale || 100) / 100,
        }}
      >
        {/* Top Row: Section Label & Manager/Scale Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-black text-stone-800 tracking-tight">
              أقسام القائمة
            </span>
            <span className="text-[10.5px] font-mono font-bold bg-warm-100 text-stone-600 px-2 py-0.5 rounded-full border border-warm-200">
              {categories.length}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            {/* Phone-App Arrange Mode Toggle Button (Manager Only) */}
            {isManager && (
              <button
                type="button"
                onClick={handleToggleArrangeMode}
                title={
                  isArrangeMode
                    ? 'حفظ الترتيب والخروج من وضع الترتيب (Esc)'
                    : 'ترتيب الأصناف والأقسام بالسحب والإفلات (صلاحية المدير)'
                }
                className={`py-1 px-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer active:scale-95 border ${
                  isArrangeMode
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-500 shadow-md shadow-emerald-900/20 font-black'
                    : 'bg-warm-50 hover:bg-brand-50 text-stone-700 hover:text-brand-800 border-warm-200 hover:border-brand-300'
                }`}
              >
                {isArrangeMode ? (
                  <>
                    <Check className="w-3.5 h-3.5 stroke-[2.75] shrink-0" />
                    <span>تم الترتيب</span>
                  </>
                ) : (
                  <>
                    <GripVertical className="w-3.5 h-3.5 text-brand-700 shrink-0" />
                    <span>ترتيب</span>
                  </>
                )}
              </button>
            )}

            {/* Compact Scale Selector */}
            <div className="flex items-center gap-1.5 bg-warm-50 hover:bg-warm-100 border border-warm-200 rounded-xl px-2.5 py-1 transition-colors">
              <ZoomIn className="w-3.5 h-3.5 text-brand-700 shrink-0" />
              <label
                htmlFor="category-scale-select"
                className="text-[11px] font-semibold text-stone-500 shrink-0 cursor-pointer hidden sm:inline"
              >
                حجم الأقسام:
              </label>
              <select
                id="category-scale-select"
                value={categoriesScale}
                onChange={(e) => setCategoriesScale(Number(e.target.value))}
                className="bg-transparent font-bold text-brand-900 text-xs focus:outline-none cursor-pointer"
                title="تغيير حجم عرض أزرار الأقسام"
              >
                <option value={50}>50%</option>
                <option value={75}>75%</option>
                <option value={100}>100%</option>
                <option value={125}>125%</option>
                <option value={150}>150%</option>
              </select>
            </div>

            {isManager && (
              <button
                type="button"
                onClick={handleAddCategoryClick}
                title="إضافة قسم جديد للقائمة (صلاحية المدير)"
                className="py-1 px-2.5 rounded-xl text-xs font-bold flex items-center gap-1 bg-gold-50 hover:bg-gold-100 text-amber-800 border border-gold-400/80 transition-all cursor-pointer active:scale-95"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                <span>قسم جديد</span>
              </button>
            )}

            {isManager && (
              <button
                type="button"
                onClick={() => setIsCustomizationOpen(true)}
                title="تنسيق وترتيب الأقسام والمنتجات وتخصيص الألوان"
                className="py-1 px-2.5 rounded-xl text-xs font-bold flex items-center gap-1 bg-brand-50 hover:bg-brand-100 text-brand-800 border border-brand-200 transition-all cursor-pointer active:scale-95"
              >
                <Palette className="w-3.5 h-3.5 shrink-0" />
                <span>تنسيق القائمة</span>
              </button>
            )}
          </div>
        </div>

        {/* Categories Grid */}
        <div className={`grid ${categoryScaleConfig.gridCols} ${categoryScaleConfig.gap}`}>
          {categories.map((cat, idx) => {
            const IconComponent = iconMap[cat.icon] || Tag;
            const isActive = activeCategory === cat.id;
            const count = getProductCount(cat.id);
            const accentColor = cat.color || '#800020';
            const isBeingDragged = draggedId === cat.id;
            const isProductDropTarget = dropTargetCategoryId === cat.id;

            return (
              <div
                key={cat.id}
                ref={registerItem(cat.id)}
                data-category-drop-id={cat.id}
                data-category-drop-name={cat.name}
                onPointerDown={(e) => handleItemPointerDown(e, cat)}
                onClick={() => {
                  if (shouldSuppressClick()) return;
                  setActiveCategory(cat.id);
                }}
                style={{ minHeight: categoryScaleConfig.minHeight }}
                className={`relative w-full ${isArrangeMode ? 'touch-none' : ''}`}
              >
                {isBeingDragged ? (
                  /* Vacated Phone-App Drop Pocket */
                  <div
                    className="w-full h-full rounded-2xl border-2 border-dashed border-brand-400/75 bg-brand-50/45 flex items-center justify-center"
                    style={{ minHeight: categoryScaleConfig.minHeight }}
                  >
                    <span className="text-[10px] font-bold text-brand-700/60">إفلات هنا</span>
                  </div>
                ) : (
                  <div
                    className={`relative h-full ${categoryScaleConfig.padding} rounded-2xl ${categoryScaleConfig.fontSize} font-bold flex items-center justify-between gap-1.5 transition-all duration-200 w-full text-right group overflow-hidden ${
                      isArrangeMode || dragState
                        ? `cursor-grab active:cursor-grabbing ${
                            !isProductDropTarget
                              ? idx % 2 === 0
                                ? 'animate-app-jiggle-a'
                                : 'animate-app-jiggle-b'
                              : ''
                          }`
                        : 'cursor-pointer active:scale-[0.98]'
                    } ${
                      isProductDropTarget
                        ? 'scale-[1.05] ring-2 ring-gold-400 border-2 border-gold-400 bg-brand-800 text-white shadow-elevated z-20 font-black'
                        : isActive
                        ? 'text-white shadow-card-hover font-black'
                        : 'bg-warm-50/90 text-stone-700 hover:bg-white hover:shadow-xs border border-warm-200/90 hover:border-warm-300'
                    }`}
                    style={{
                      minHeight: categoryScaleConfig.minHeight,
                      ...(isActive && !isProductDropTarget
                        ? {
                            backgroundColor: accentColor,
                            boxShadow: `0 6px 18px -6px ${accentColor}99`,
                          }
                        : {}),
                    }}
                  >
                    {/* Subtle accent indicator bar for inactive tabs */}
                    {!isActive && !isProductDropTarget && (
                      <span
                        className="absolute right-0 top-2 bottom-2 w-[3.5px] rounded-l-full opacity-80 group-hover:opacity-100 transition-opacity"
                        style={{ backgroundColor: accentColor }}
                      />
                    )}

                    <div className="flex items-center gap-1.5 min-w-0 pr-1">
                      {isArrangeMode && !isProductDropTarget && (
                        <GripVertical
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isActive ? 'text-gold-300/90' : 'text-stone-400'
                          }`}
                        />
                      )}
                      <div
                        className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 transition-colors ${
                          isProductDropTarget
                            ? 'bg-gold-400 text-brand-950'
                            : isActive
                            ? 'bg-white/15 text-gold-200'
                            : 'bg-white text-stone-600 shadow-2xs'
                        }`}
                      >
                        {isProductDropTarget ? (
                          <ArrowRightLeft className="w-3.5 h-3.5" />
                        ) : (
                          <IconComponent
                            className={categoryScaleConfig.iconSize}
                            style={!isActive ? { color: accentColor } : undefined}
                          />
                        )}
                      </div>
                      <span className="leading-tight line-clamp-2">{cat.name}</span>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      {isProductDropTarget ? (
                        <span className="text-[9.5px] font-black bg-gold-400 text-brand-950 px-1.5 py-0.5 rounded-full whitespace-nowrap">
                          نقل هنا
                        </span>
                      ) : (
                        <>
                          <span
                            className={`${categoryScaleConfig.badgeSize} font-mono font-bold rounded-full ${
                              isActive
                                ? 'bg-black/25 text-gold-200'
                                : 'bg-warm-200/75 text-stone-600'
                            }`}
                          >
                            {count}
                          </span>

                          {isManager && !isArrangeMode && (
                            <button
                              type="button"
                              data-no-drag="true"
                              onClick={(e) => {
                                e.stopPropagation();
                                setCategoryToDelete(cat);
                              }}
                              title={`حذف قسم ${cat.name}`}
                              className={`p-0.5 rounded-md transition-colors cursor-pointer ${
                                isActive
                                  ? 'text-white/60 hover:text-white hover:bg-black/25'
                                  : 'text-stone-400 hover:text-rose-600 hover:bg-rose-50'
                              }`}
                            >
                              <Trash2 className={categoryScaleConfig.deleteIconSize} />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Floating Lifted Ghost Category Pill (Portal at 60fps) */}
      {dragState &&
        createPortal(
          <div
            ref={ghostRef}
            dir="rtl"
            className="fixed top-0 left-0 z-[95] pointer-events-none select-none font-arabic will-change-transform"
            style={{
              width: `${dragState.width}px`,
              height: `${dragState.height}px`,
              transform: `translate3d(${dragState.initialX}px, ${dragState.initialY}px, 0) scale(1.05) rotate(-1.2deg)`,
            }}
          >
            {(() => {
              const ghostCat = dragState.item;
              const GhostIcon = iconMap[ghostCat.icon] || Tag;
              const ghostAccent = ghostCat.color || '#800020';
              return (
                <div
                  className="w-full h-full px-3 py-2 rounded-2xl text-white font-black text-xs flex items-center justify-between gap-2 ring-2 ring-gold-400 shadow-[0_20px_40px_-10px_rgba(56,0,14,0.45)]"
                  style={{ backgroundColor: ghostAccent }}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <GripVertical className="w-3.5 h-3.5 text-gold-300 shrink-0" />
                    <div className="w-5 h-5 rounded-md bg-white/15 text-gold-200 flex items-center justify-center shrink-0">
                      <GhostIcon className="w-3.5 h-3.5" />
                    </div>
                    <span className="truncate">{ghostCat.name}</span>
                  </div>
                  <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded-full bg-black/25 text-gold-200 shrink-0">
                    {getProductCount(ghostCat.id)}
                  </span>
                </div>
              );
            })()}
          </div>,
          document.body
        )}

      {/* Category Deletion Confirmation Modal (Manager) */}
      {categoryToDelete && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm select-none animate-fade-in">
          <div className="bg-white rounded-3xl shadow-elevated max-w-sm w-full p-6 text-right border border-warm-200 animate-scale-up">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center justify-center mx-auto mb-3.5">
              <Trash2 className="w-6 h-6" />
            </div>
            <h3 className="text-base font-black text-stone-900 text-center mb-1">
              تأكيد حذف القسم
            </h3>
            <p className="text-xs font-bold text-rose-700 text-center mb-3">
              هل أنت متأكد من حذف هذا القسم مع جميع منتجاته؟
            </p>
            <div className="text-xs text-stone-600 text-center mb-5 leading-relaxed bg-warm-50 p-3 rounded-2xl border border-warm-200">
              القسم: <span className="font-black text-stone-900">{categoryToDelete.name}</span>
              <br />
              عدد المنتجات المتأثرة:{' '}
              <span className="font-mono font-black text-rose-700">{getProductCount(categoryToDelete.id)}</span> صنف
            </div>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={confirmDeleteCategory}
                className="flex-1 py-2.5 bg-rose-700 hover:bg-rose-800 text-white font-bold rounded-xl text-xs transition-all cursor-pointer active:scale-98"
              >
                نعم، حذف القسم
              </button>
              <button
                type="button"
                onClick={() => setCategoryToDelete(null)}
                className="flex-1 py-2.5 bg-warm-100 hover:bg-warm-200 text-stone-700 font-bold rounded-xl text-xs transition-colors cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Manager PIN Protection Modal */}
      <ManagerPinModal
        isOpen={isPinModalOpen}
        onClose={() => setIsPinModalOpen(false)}
        onSuccess={() => {
          setIsPinModalOpen(false);
          onOpenAddCategory();
        }}
        title="صلاحيات المدير - إضافة قسم"
        promptMessage="أدخل رمز تأكيد المدير لإضافة قسم جديد إلى قائمة المنتجات"
      />

      {/* Menu Customization Modal */}
      <MenuCustomizationModal
        isOpen={isCustomizationOpen}
        onClose={() => setIsCustomizationOpen(false)}
      />
    </>
  );
});
