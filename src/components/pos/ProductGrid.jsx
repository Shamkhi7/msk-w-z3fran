import React, { useState, useRef, useMemo, useCallback, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Search,
  Plus,
  MoreVertical,
  RotateCcw,
  ArrowDownLeft,
  ArrowUpRight,
  ZoomIn,
  Scale,
  X,
  PackageOpen,
  GripVertical,
  Check,
  Sparkles,
  ArrowRightLeft,
  LayoutGrid,
} from 'lucide-react';
import { usePOS } from '../../context/POSContext';
import { ProductEditModal } from './ProductEditModal';
import { ServiceItemModal } from './ServiceItemModal';
import { SalesReturnModal } from './SalesReturnModal';
import { ManagerPinModal } from '../treasury/ManagerPinModal';
import { isWeightedProduct } from '../../utils/productAnalyticsHelper';
import { resolveFreeGridLayout, useFreeGridDrag } from '../../hooks/useFreeGridDrag';

export const ProductGrid = React.memo(function ProductGrid({
  onOpenAddProduct,
  isArrangeMode = false,
  setIsArrangeMode,
  onDropTargetCategoryChange,
}) {
  const {
    products,
    cart,
    activeCategory,
    searchQuery,
    setSearchQuery,
    addToCart,
    reorderProducts,
    updateProduct,
    storeSettings,
    isManager,
    productsScale,
    setProductsScale,
    showToast,
  } = usePOS();

  const [editingProduct, setEditingProduct] = useState(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [serviceModalType, setServiceModalType] = useState(null); // 'deposit' | 'remaining' | null
  const [isReturnModalOpen, setIsReturnModalOpen] = useState(false);
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);
  const [viewportSize, setViewportSize] = useState({ width: 940, height: 580 });

  const scrollContainerRef = useRef(null);
  const productScaleRatio = (productsScale || 100) / 100;

  // Measure available grid viewport so 2D snap cells adapt cleanly to screen & zoom scale
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const updateSize = () => {
      const style = window.getComputedStyle(el);
      const padX = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
      const padY = (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0);
      setViewportSize({
        width: Math.max(260, el.clientWidth - padX),
        height: Math.max(240, el.clientHeight - padY),
      });
    };
    updateSize();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateSize);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  // Map active cart quantities per product for instant visual badge on catalog cards
  const cartQtyMap = useMemo(() => {
    const map = {};
    (cart || []).forEach((item) => {
      const pid = item.product?.id;
      if (pid) {
        map[pid] = Math.round(((map[pid] || 0) + (Number(item.quantity) || 0)) * 1000) / 1000;
      }
    });
    return map;
  }, [cart]);

  // Dynamic Scale Configuration for 2D Grid Cells & Product Cards
  const gridConfig = useMemo(() => {
    switch (productsScale) {
      case 50:
        return {
          minCardWidthPx: 118,
          cardHeightPx: 98,
          gapPx: 8,
          cardMinWidth: '115px',
          cardMinHeight: '98px',
          padding: 'p-2',
          gap: 'gap-2',
          titleSize: 'text-[11px] leading-snug',
          priceSize: 'text-xs font-mono font-bold',
          barcodeSize: 'text-[8.5px]',
          currencySize: 'text-[9px]',
          badgeSize: 'text-[8.5px] px-1.5 py-0.2',
          moreIconSize: 'w-3 h-3',
        };
      case 75:
        return {
          minCardWidthPx: 144,
          cardHeightPx: 126,
          gapPx: 10,
          cardMinWidth: '140px',
          cardMinHeight: '126px',
          padding: 'p-2.5',
          gap: 'gap-2.5',
          titleSize: 'text-xs sm:text-[13px] leading-snug',
          priceSize: 'text-sm font-mono font-black',
          barcodeSize: 'text-[9.5px]',
          currencySize: 'text-[10px]',
          badgeSize: 'text-[9px] px-1.5 py-0.5',
          moreIconSize: 'w-3.5 h-3.5',
        };
      case 125:
        return {
          minCardWidthPx: 208,
          cardHeightPx: 184,
          gapPx: 14,
          cardMinWidth: '205px',
          cardMinHeight: '184px',
          padding: 'p-3.5',
          gap: 'gap-3.5',
          titleSize: 'text-base sm:text-lg leading-snug',
          priceSize: 'text-lg sm:text-xl font-mono font-black',
          barcodeSize: 'text-[11px]',
          currencySize: 'text-xs',
          badgeSize: 'text-xs px-2.5 py-0.5',
          moreIconSize: 'w-5 h-5',
        };
      case 150:
        return {
          minCardWidthPx: 248,
          cardHeightPx: 214,
          gapPx: 16,
          cardMinWidth: '245px',
          cardMinHeight: '214px',
          padding: 'p-4',
          gap: 'gap-4',
          titleSize: 'text-lg sm:text-xl font-black leading-normal',
          priceSize: 'text-xl sm:text-2xl font-mono font-black',
          barcodeSize: 'text-xs',
          currencySize: 'text-sm',
          badgeSize: 'text-xs px-3 py-1',
          moreIconSize: 'w-5 h-5',
        };
      case 100:
      default:
        return {
          minCardWidthPx: 170,
          cardHeightPx: 154,
          gapPx: 12,
          cardMinWidth: '168px',
          cardMinHeight: '154px',
          padding: 'p-3',
          gap: 'gap-3',
          titleSize: 'text-[13.5px] sm:text-[14.5px] leading-snug',
          priceSize: 'text-[15px] sm:text-base font-mono font-black',
          barcodeSize: 'text-[10px]',
          currencySize: 'text-[11px]',
          badgeSize: 'text-[10px] px-2 py-0.5',
          moreIconSize: 'w-4 h-4',
        };
    }
  }, [productsScale]);

  const colCount = useMemo(() => {
    return Math.max(
      2,
      Math.floor((viewportSize.width + gridConfig.gapPx) / (gridConfig.minCardWidthPx + gridConfig.gapPx))
    );
  }, [viewportSize.width, gridConfig.gapPx, gridConfig.minCardWidthPx]);

  const visibleRowCount = useMemo(() => {
    return Math.max(
      3,
      Math.floor((viewportSize.height + gridConfig.gapPx) / (gridConfig.cardHeightPx + gridConfig.gapPx))
    );
  }, [viewportSize.height, gridConfig.gapPx, gridConfig.cardHeightPx]);

  // All products in active category (unfiltered) for 2D free-grid placement
  const categoryProducts = useMemo(
    () => products.filter((p) => p.categoryId === activeCategory),
    [products, activeCategory]
  );

  const isSearchActive = Boolean(searchQuery.trim());

  // Filtered products when searching
  const searchResults = useMemo(() => {
    if (!isSearchActive) return categoryProducts;
    const q = searchQuery.toLowerCase();
    return categoryProducts.filter(
      (p) => p.name.toLowerCase().includes(q) || (p.barcode && p.barcode.toLowerCase().includes(q))
    );
  }, [categoryProducts, searchQuery, isSearchActive]);

  // Resolve 2D Android/Windows desktop coordinates for every product in activeCategory
  const { placements, cellToItem, maxRow } = useMemo(
    () => resolveFreeGridLayout(categoryProducts, colCount),
    [categoryProducts, colCount]
  );

  // Drop handler: snap card into ANY empty (row, col) cell OR cleanly swap with an occupied cell!
  const handleDropCell = useCallback(
    (draggedProduct, targetRow, targetCol) => {
      const sourcePos = placements.get(draggedProduct.id);
      if (!sourcePos) return;
      if (sourcePos.row === targetRow && sourcePos.col === targetCol) return;

      const occupant = cellToItem.get(`${targetRow}:${targetCol}`);

      // Materialize every product in activeCategory so unaffected cards stay frozen in their exact cells
      const nextPositions = new Map();
      categoryProducts.forEach((p) => {
        const pos = placements.get(p.id);
        if (pos) nextPositions.set(p.id, { row: pos.row, col: pos.col });
      });

      nextPositions.set(draggedProduct.id, { row: targetRow, col: targetCol });
      if (occupant && occupant.id !== draggedProduct.id) {
        nextPositions.set(occupant.id, { row: sourcePos.row, col: sourcePos.col });
      }

      // Sort active category products by visual reading order (row, col) and persist gridPos
      const updatedCatProducts = categoryProducts
        .map((p) => ({
          ...p,
          gridPos: nextPositions.get(p.id) || p.gridPos || null,
        }))
        .sort((a, b) => {
          const pa = a.gridPos || { row: 999, col: 999 };
          const pb = b.gridPos || { row: 999, col: 999 };
          return pa.row !== pb.row ? pa.row - pb.row : pa.col - pb.col;
        });

      let catCounter = 0;
      const nextGlobal = products.map((p) => {
        if (p.categoryId === activeCategory) {
          const replacement = updatedCatProducts[catCounter];
          catCounter += 1;
          return replacement;
        }
        return p;
      });

      reorderProducts(nextGlobal);
    },
    [placements, cellToItem, categoryProducts, products, activeCategory, reorderProducts]
  );

  // Detect hovering a dragged product over another Category Tab pill to move it between categories
  const handleHoverExternalCategory = useCallback((clientX, clientY, draggedProduct) => {
    if (!draggedProduct) return null;
    const targets = document.querySelectorAll('[data-category-drop-id]');
    for (const el of targets) {
      const catId = el.getAttribute('data-category-drop-id');
      if (!catId || catId === draggedProduct.categoryId) continue;
      const rect = el.getBoundingClientRect();
      if (
        clientX >= rect.left &&
        clientX <= rect.right &&
        clientY >= rect.top &&
        clientY <= rect.bottom
      ) {
        return { id: catId, name: el.getAttribute('data-category-drop-name') || '' };
      }
    }
    return null;
  }, []);

  const handleDropOnCategory = useCallback(
    (draggedProduct, targetCat) => {
      if (!draggedProduct || !targetCat?.id || targetCat.id === draggedProduct.categoryId) return;
      updateProduct(draggedProduct.id, {
        categoryId: targetCat.id,
        category: targetCat.id,
        gridPos: null, // Place into first free slot of destination category
      });
      showToast(`تم نقل "${draggedProduct.name}" إلى قسم "${targetCat.name}" بنجاح`);
    },
    [updateProduct, showToast]
  );

  const {
    dragState,
    hoveredCell,
    hoveredExternalTarget,
    ghostRef,
    registerItem,
    registerCell,
    snapshotRects,
    handleItemPointerDown,
    shouldSuppressClick,
    isDragging,
    draggedId,
  } = useFreeGridDrag({
    items: categoryProducts,
    getId: (p) => p.id,
    disabled: !isManager || isSearchActive,
    isArrangeMode: isManager && isArrangeMode,
    setIsArrangeMode,
    onEnterArrangeMode: () => {
      setSearchQuery('');
    },
    onDropCell: handleDropCell,
    scrollContainerRef,
    onHoverExternalTarget: handleHoverExternalCategory,
    onDropExternalTarget: handleDropOnCategory,
  });

  // Notify parent App -> CategoryTabs whenever a dragged product hovers over another category tab
  useEffect(() => {
    onDropTargetCategoryChange?.(hoveredExternalTarget?.id ?? null);
  }, [hoveredExternalTarget, onDropTargetCategoryChange]);

  // Windows Desktop / Android "Auto-Arrange / Tidy Up" action: pack all cards neatly with zero gaps
  const handleAutoTidyGrid = useCallback(() => {
    snapshotRects();
    const tidied = categoryProducts.map((p, idx) => ({
      ...p,
      gridPos: {
        row: Math.floor(idx / colCount),
        col: idx % colCount,
      },
    }));

    let catCounter = 0;
    const nextGlobal = products.map((p) => {
      if (p.categoryId === activeCategory) {
        const replacement = tidied[catCounter];
        catCounter += 1;
        return replacement;
      }
      return p;
    });

    reorderProducts(nextGlobal);
    showToast('تم تنظيم الأصناف تلقائياً بدون فراغات');
  }, [snapshotRects, categoryProducts, colCount, products, activeCategory, reorderProducts, showToast]);

  // Total 2D rows: fills viewport cleanly + adds an extra drop row below bottom-most card while manager is dragging/arranging
  const showSnapGrid = isManager && (isDragging || isArrangeMode);
  const totalRows = Math.max(
    visibleRowCount,
    maxRow + 1 + (showSnapGrid ? 1 : 0)
  );

  const handleProductClick = (product) => {
    if (shouldSuppressClick() || isArrangeMode) return;
    if (!product.isAvailable) return;
    if (product.id === 'service-deposit') {
      setServiceModalType('deposit');
      return;
    }
    if (product.id === 'service-remaining') {
      setServiceModalType('remaining');
      return;
    }
    addToCart(product);
  };

  const handleAddProductClick = () => {
    if (isManager) {
      onOpenAddProduct();
    } else {
      setPendingAction({ type: 'add' });
      setIsPinModalOpen(true);
    }
  };

  const handleEditProductClick = (product) => {
    if (isManager) {
      setEditingProduct(product);
      setIsEditModalOpen(true);
    } else {
      setPendingAction({ type: 'edit', product });
      setIsPinModalOpen(true);
    }
  };

  const handleContextMenu = (e, product) => {
    e.preventDefault();
    if (!isManager) return;
    handleEditProductClick(product);
  };

  // Reusable Product Card Renderer (used in both 2D Free Grid and Search Results)
  const renderProductCardBody = (product, idx, isSwapTarget = false) => {
    const isService = product.isService;
    const isAvailable = product.isAvailable;
    const isWeighted = isWeightedProduct(product) || product.unit === 'kg';
    const inCartQty = cartQtyMap[product.id] || 0;

    return (
      <div
        style={{ minHeight: `${gridConfig.cardHeightPx}px` }}
        className={`relative h-full group ${gridConfig.padding} rounded-2xl border transition-all duration-200 select-none flex flex-col justify-between text-right overflow-hidden ${
          isSwapTarget
            ? 'scale-[0.97] ring-2 ring-gold-400 border-gold-500 bg-gold-50/60 shadow-elevated z-10'
            : showSnapGrid
            ? `cursor-grab active:cursor-grabbing ring-1 ring-brand-300/80 shadow-card bg-white border-brand-200 ${
                idx % 2 === 0 ? 'animate-app-jiggle-a' : 'animate-app-jiggle-b'
              }`
            : !isAvailable
            ? 'opacity-50 bg-stone-100 border-stone-200 cursor-not-allowed'
            : inCartQty > 0
            ? 'cursor-pointer bg-white border-brand-700/70 ring-2 ring-brand-800/15 shadow-card-hover active:scale-[0.98]'
            : isService
            ? 'cursor-pointer bg-gradient-to-b from-emerald-50/70 to-white border-emerald-200 hover:border-emerald-500 hover:shadow-card-hover active:scale-[0.98]'
            : 'cursor-pointer bg-white border-warm-200/80 shadow-card hover:shadow-card-hover hover:border-brand-300 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98]'
        }`}
      >
        {/* Top Subtle Signature Accent Strip */}
        <span
          className="absolute top-0 inset-x-0 h-[3px] transition-opacity"
          style={{
            backgroundColor: isSwapTarget
              ? '#EAB308'
              : product.color ||
                (showSnapGrid ? '#800020' : isService ? '#059669' : inCartQty > 0 ? '#800020' : 'transparent'),
            opacity: product.color || isService || inCartQty > 0 || showSnapGrid || isSwapTarget ? 0.9 : 0,
          }}
        />

        {/* Top Meta Row */}
        <div className="flex items-center justify-between gap-1.5 mb-1">
          <div className="flex items-center gap-1.5 min-w-0">
            {showSnapGrid && !isSwapTarget && (
              <span className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-brand-50 text-brand-800 border border-brand-200 shrink-0">
                <GripVertical className="w-3.5 h-3.5" />
              </span>
            )}
            {product.barcode && (
              <span
                className={`font-mono ${gridConfig.barcodeSize} text-stone-400 bg-warm-50 px-1.5 py-0.5 rounded-md border border-warm-200/70 font-semibold truncate`}
              >
                {product.barcode}
              </span>
            )}
            {isWeighted && (
              <span
                className={`${gridConfig.badgeSize} rounded-md bg-amber-50 text-amber-800 font-bold border border-amber-200 inline-flex items-center gap-0.5 shrink-0`}
              >
                <Scale className="w-2.5 h-2.5" />
                <span>كغم</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {isSwapTarget ? (
              <span className="px-2 py-0.5 rounded-full bg-gold-400 text-brand-950 font-black text-[10px] shadow-xs inline-flex items-center gap-1">
                <ArrowRightLeft className="w-3 h-3" />
                <span>تبديل</span>
              </span>
            ) : (
              <>
                {inCartQty > 0 && !isArrangeMode && (
                  <span className="px-2 py-0.5 rounded-full bg-brand-800 text-gold-300 font-mono font-black text-[10.5px] shadow-xs animate-scale-up">
                    {isWeighted ? `${inCartQty} كغم` : `×${inCartQty}`}
                  </span>
                )}

                {isManager && (
                  <button
                    type="button"
                    data-no-drag="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleEditProductClick(product);
                    }}
                    title="تعديل الصنف (صلاحية المدير)"
                    className="p-1 rounded-lg text-stone-400 hover:text-brand-800 hover:bg-warm-100 transition-colors cursor-pointer"
                  >
                    <MoreVertical className={gridConfig.moreIconSize} />
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Product Name & Description */}
        <div className="my-auto py-0.5">
          <h4 className={`font-black ${gridConfig.titleSize} text-stone-900 group-hover:text-brand-900 transition-colors line-clamp-2`}>
            {product.name}
          </h4>
          {product.description && productsScale > 50 && (
            <p className="text-[11px] text-stone-500 line-clamp-2 mt-1 leading-snug font-normal">
              {product.description}
            </p>
          )}
        </div>

        {/* Bottom Row: Clean Price & Status */}
        <div className="pt-2 mt-1.5 border-t border-warm-100 flex items-center justify-between gap-1.5">
          <div className="min-w-0">
            <div className={`font-mono font-black ${gridConfig.priceSize} text-brand-800 leading-tight`}>
              {product.price.toLocaleString()}{' '}
              <span className={`${gridConfig.currencySize} font-arabic font-semibold text-stone-500`}>
                {storeSettings.currency}
                {isWeighted ? ' /كغم' : ''}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {isSwapTarget ? (
              <span className="text-[10px] font-black px-2 py-0.5 rounded-lg bg-brand-800 text-gold-300">
                إفلات للتبديل
              </span>
            ) : isArrangeMode ? (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-brand-50 text-brand-800 border border-brand-200">
                اسحب لأي مربع
              </span>
            ) : !isAvailable ? (
              <span className={`${gridConfig.badgeSize} rounded-lg bg-rose-50 text-rose-700 border border-rose-200 font-bold`}>
                غير متاح
              </span>
            ) : isService ? (
              <span className={`${gridConfig.badgeSize} rounded-lg bg-emerald-100 text-emerald-800 font-bold`}>
                خدمة
              </span>
            ) : null}
          </div>
        </div>
      </div>
    );
  };

  // Prebuild 2D matrix slots (row-major) for Android/Windows free-placement grid
  const gridCells = useMemo(() => {
    const cells = [];
    for (let r = 0; r < totalRows; r += 1) {
      for (let c = 0; c < colCount; c += 1) {
        cells.push({ row: r, col: c, key: `${r}:${c}` });
      }
    }
    return cells;
  }, [totalRows, colCount]);

  return (
    <div className="flex flex-col h-full overflow-hidden bg-[#FAF8F5] select-none">
      {/* Refined Search & Service Toolbar */}
      <div className="px-3 sm:px-4 py-2.5 border-b border-warm-200/80 bg-white/75 backdrop-blur-sm flex flex-wrap items-center gap-2 shrink-0">
        {/* Search Input with F2 Hint */}
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث بالاسم أو الباركود داخل القسم..."
            className="w-full pl-12 pr-10 py-2 bg-warm-50 border border-warm-200 rounded-xl text-xs font-semibold text-stone-800 placeholder:text-stone-400 focus:bg-white focus:outline-none focus:border-brand-700 focus:ring-2 focus:ring-brand-800/15 transition-all"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-warm-100 cursor-pointer transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono font-bold text-stone-400 bg-white border border-warm-200 rounded-md absolute left-2.5 top-1/2 -translate-y-1/2">
              F2
            </kbd>
          )}
        </div>

        {/* Quick Service & Manager Add Chips */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {isManager && (
            <button
              type="button"
              onClick={handleAddProductClick}
              title="إضافة صنف جديد لهذا القسم (صلاحية المدير)"
              className="px-3 py-2 rounded-xl text-xs font-bold bg-brand-50 hover:bg-brand-100 text-brand-800 border border-brand-200 flex items-center gap-1.5 transition-all cursor-pointer active:scale-95"
            >
              <Plus className="w-3.5 h-3.5 text-brand-800 stroke-[2.5]" />
              <span>صنف جديد</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setServiceModalType('deposit')}
            title="تسجيل عربون حجز كيك في الفاتورة"
            className="px-3 py-2 rounded-xl text-xs font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200/90 flex items-center gap-1.5 transition-all cursor-pointer active:scale-95"
          >
            <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600" />
            <span>عربون حجز</span>
          </button>

          <button
            type="button"
            onClick={() => setServiceModalType('remaining')}
            title="تسجيل متبقي حجز كيك في الفاتورة"
            className="px-3 py-2 rounded-xl text-xs font-bold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200/90 flex items-center gap-1.5 transition-all cursor-pointer active:scale-95"
          >
            <ArrowUpRight className="w-3.5 h-3.5 text-amber-600" />
            <span>متبقي حجز</span>
          </button>

          <button
            type="button"
            onClick={() => setIsReturnModalOpen(true)}
            title="تسجيل مردود ومسترجع مبيعات نقدي"
            className="px-3 py-2 rounded-xl text-xs font-bold bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200/90 flex items-center gap-1.5 transition-all cursor-pointer active:scale-95"
          >
            <RotateCcw className="w-3.5 h-3.5 text-rose-600" />
            <span>مردود</span>
          </button>

          {/* Scale Control */}
          <div className="flex items-center gap-1.5 bg-warm-100/90 hover:bg-warm-200/70 border border-warm-200 rounded-xl px-2.5 py-2 transition-colors">
            <ZoomIn className="w-3.5 h-3.5 text-brand-700 shrink-0" />
            <select
              id="product-grid-scale-select"
              value={productsScale}
              onChange={(e) => setProductsScale(Number(e.target.value))}
              className="bg-transparent font-bold text-brand-900 text-xs focus:outline-none cursor-pointer"
              title="حجم عرض بطاقات المنتجات"
            >
              <option value={50}>50%</option>
              <option value={75}>75%</option>
              <option value={100}>100%</option>
              <option value={125}>125%</option>
              <option value={150}>150%</option>
            </select>
          </div>
        </div>
      </div>

      {/* Android / Windows Free-Grid Arrange Mode Banner (Manager Only) */}
      {isManager && isArrangeMode && (
        <div className="px-3 sm:px-4 py-2 bg-brand-800 text-white border-b border-brand-900 flex flex-wrap items-center justify-between gap-2 animate-fade-in shrink-0">
          <div className="flex items-center gap-2 text-xs font-bold">
            <span className="w-6 h-6 rounded-lg bg-gold-400/20 border border-gold-400/50 text-gold-300 flex items-center justify-center shrink-0">
              <Sparkles className="w-3.5 h-3.5" />
            </span>
            <span>
              وضع الترتيب الحر — اسحب أي صنف وأفلته في أي مربع فارغ بالشبكة، أو فوق صنف آخر للتبديل، أو فوق قسم لنقله
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleAutoTidyGrid}
              title="ترتيب جميع أصناف هذا القسم تلقائياً بدون فراغات"
              className="px-3 py-1 rounded-xl bg-white/15 hover:bg-white/25 text-warm-50 border border-white/25 font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer active:scale-95"
            >
              <LayoutGrid className="w-3.5 h-3.5 text-gold-300" />
              <span>ترتيب تلقائي</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsArrangeMode?.(false);
                showToast('تم حفظ ترتيب الشبكة بنجاح');
              }}
              className="px-3.5 py-1 rounded-xl bg-gold-400 hover:bg-gold-300 text-brand-950 font-black text-xs flex items-center gap-1.5 shadow-sm transition-all cursor-pointer active:scale-95"
            >
              <Check className="w-3.5 h-3.5 stroke-[2.75]" />
              <span>حفظ الترتيب (تم)</span>
            </button>
          </div>
        </div>
      )}

      {/* Product Catalog Viewport */}
      <div ref={scrollContainerRef} className="flex-1 p-3 sm:p-4 overflow-y-auto">
        {categoryProducts.length === 0 ? (
          /* Empty Category State */
          <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-stone-400 p-8 text-center">
            <div className="w-16 h-16 rounded-3xl bg-white border border-warm-200 shadow-card flex items-center justify-center mb-3.5 text-warm-400">
              <PackageOpen className="w-8 h-8" />
            </div>
            <p className="font-black text-sm text-stone-700">
              لا توجد منتجات مضافة في هذا القسم بعد
            </p>
            <p className="text-xs text-stone-500 mt-1">
              يمكن للمدير إضافة أصناف جديدة مباشرة إلى هذا القسم أو سحب صنف من قسم آخر وإفلاته هنا
            </p>
            {isManager && (
              <button
                type="button"
                onClick={handleAddProductClick}
                className="mt-4 px-5 py-2.5 bg-brand-800 hover:bg-brand-900 text-white rounded-xl text-xs font-bold shadow-md cursor-pointer transition-all active:scale-95"
              >
                + إضافة أول منتج في هذا القسم
              </button>
            )}
          </div>
        ) : isSearchActive ? (
          /* Compact Packed Search Results View */
          searchResults.length === 0 ? (
            <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-stone-400 p-8 text-center">
              <div className="w-16 h-16 rounded-3xl bg-white border border-warm-200 shadow-card flex items-center justify-center mb-3.5 text-warm-400">
                <PackageOpen className="w-8 h-8" />
              </div>
              <p className="font-black text-sm text-stone-700">
                لا توجد نتائج مطابقة للبحث في هذا القسم
              </p>
              <p className="text-xs text-stone-500 mt-1">
                جرّب البحث بكلمة أخرى أو تصفية الباركود
              </p>
            </div>
          ) : (
            <div
              className={`grid ${gridConfig.gap}`}
              style={{
                '--product-grid-scale': productScaleRatio,
                '--pos-scale': productScaleRatio,
                gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))`,
                gridAutoRows: `minmax(${gridConfig.cardHeightPx}px, auto)`,
              }}
            >
              {searchResults.map((product, idx) => (
                <div
                  key={product.id}
                  data-product-card-id={product.id}
                  onClick={() => handleProductClick(product)}
                  onContextMenu={(e) => handleContextMenu(e, product)}
                  className="relative h-full"
                >
                  {renderProductCardBody(product, idx, false)}
                </div>
              ))}
            </div>
          )
        ) : (
          /* 2D Free-Placement Android / Windows Desktop Snap Grid */
          <div
            data-free-grid="true"
            data-grid-cols={colCount}
            data-grid-rows={totalRows}
            className={`grid ${gridConfig.gap}`}
            style={{
              '--product-grid-scale': productScaleRatio,
              '--pos-scale': productScaleRatio,
              gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))`,
              gridAutoRows: `minmax(${gridConfig.cardHeightPx}px, auto)`,
            }}
          >
            {gridCells.map((cell, cellIdx) => {
              const occupant = cellToItem.get(cell.key);
              const isHoveredTarget =
                hoveredCell && hoveredCell.row === cell.row && hoveredCell.col === cell.col;
              const isOriginCell = occupant && draggedId === occupant.id;
              const isSwapTarget = Boolean(
                isDragging && occupant && !isOriginCell && isHoveredTarget
              );

              return (
                <div
                  key={cell.key}
                  ref={registerCell(cell.row, cell.col)}
                  data-grid-cell={cell.key}
                  data-grid-row={cell.row}
                  data-grid-col={cell.col}
                  className="relative w-full h-full"
                >
                  {occupant ? (
                    <div
                      ref={registerItem(occupant.id)}
                      data-product-card-id={occupant.id}
                      data-card-row={cell.row}
                      data-card-col={cell.col}
                      onPointerDown={(e) => handleItemPointerDown(e, occupant)}
                      onClick={() => handleProductClick(occupant)}
                      onContextMenu={(e) => handleContextMenu(e, occupant)}
                      className={`relative w-full h-full ${isArrangeMode ? 'touch-none' : ''}`}
                    >
                      {isOriginCell ? (
                        /* Origin Vacated Pocket while dragging */
                        <div
                          className={`w-full h-full rounded-2xl border-2 border-dashed flex flex-col items-center justify-center gap-1 transition-all duration-150 ${
                            isHoveredTarget
                              ? 'border-brand-700 bg-brand-50/70 text-brand-800'
                              : 'border-brand-300/70 bg-brand-50/35 text-brand-700/55'
                          }`}
                        >
                          <GripVertical className="w-5 h-5 opacity-60" />
                          <span className="text-[11px] font-bold">
                            {isHoveredTarget ? 'إعادة للمكان' : 'الموقع الأصلي'}
                          </span>
                        </div>
                      ) : (
                        renderProductCardBody(occupant, cellIdx, isSwapTarget)
                      )}
                    </div>
                  ) : (
                    /* Empty 2D Grid Cell — becomes interactive snap slot during drag or Arrange Mode */
                    <div
                      className={`w-full h-full rounded-2xl transition-all duration-150 flex flex-col items-center justify-center gap-1 ${
                        isHoveredTarget && isDragging
                          ? 'border-2 border-dashed border-brand-700 bg-brand-50/75 text-brand-800 shadow-inner scale-[0.98]'
                          : showSnapGrid
                          ? 'free-grid-empty-slot border border-dashed border-warm-300/80 bg-warm-100/35 text-stone-400/70'
                          : 'border border-transparent bg-transparent pointer-events-none'
                      }`}
                    >
                      {isHoveredTarget && isDragging ? (
                        <>
                          <span className="w-7 h-7 rounded-xl bg-brand-800 text-gold-300 flex items-center justify-center shadow-xs animate-scale-up">
                            <Plus className="w-4 h-4 stroke-[2.75]" />
                          </span>
                          <span className="text-[11px] font-black">إفلات هنا</span>
                        </>
                      ) : showSnapGrid ? (
                        <span className="w-1.5 h-1.5 rounded-full bg-warm-400/60" />
                      ) : null}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Floating Lifted Ghost Product Card (Portal tracking pointer at 60fps) */}
        {dragState &&
          createPortal(
            <div
              ref={ghostRef}
              dir="rtl"
              className="fixed top-0 left-0 z-[95] pointer-events-none select-none font-arabic will-change-transform"
              style={{
                width: `${dragState.width}px`,
                minHeight: `${dragState.height}px`,
                transform: `translate3d(${dragState.initialX}px, ${dragState.initialY}px, 0) scale(1.05) rotate(-1deg)`,
              }}
            >
              {/* Cross-Category Drop Helper Pill */}
              {hoveredExternalTarget && (
                <div className="absolute -top-9 right-1/2 translate-x-1/2 whitespace-nowrap px-3 py-1 rounded-full bg-gold-400 text-brand-950 font-black text-xs shadow-lg border border-brand-900/20 flex items-center gap-1.5 animate-scale-up">
                  <ArrowRightLeft className="w-3.5 h-3.5" />
                  <span>نقل إلى: {hoveredExternalTarget.name}</span>
                </div>
              )}

              {(() => {
                const ghostProduct = dragState.item;
                const ghostWeighted = isWeightedProduct(ghostProduct) || ghostProduct.unit === 'kg';
                return (
                  <div
                    className={`w-full h-full ${gridConfig.padding} rounded-2xl bg-white border-2 flex flex-col justify-between text-right overflow-hidden relative shadow-[0_24px_48px_-12px_rgba(56,0,14,0.38)] ${
                      hoveredExternalTarget
                        ? 'border-gold-400 ring-2 ring-gold-400/70'
                        : 'border-brand-800 ring-2 ring-brand-800/30'
                    }`}
                  >
                    <span
                      className="absolute top-0 inset-x-0 h-[4px]"
                      style={{ backgroundColor: ghostProduct.color || '#800020' }}
                    />
                    <div className="flex items-center justify-between gap-1.5 mb-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-brand-800 text-gold-300 shrink-0">
                          <GripVertical className="w-3.5 h-3.5" />
                        </span>
                        {ghostProduct.barcode && (
                          <span
                            className={`font-mono ${gridConfig.barcodeSize} text-stone-500 bg-warm-50 px-1.5 py-0.5 rounded-md border border-warm-200 font-semibold truncate`}
                          >
                            {ghostProduct.barcode}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="my-auto py-1">
                      <h4 className={`font-black ${gridConfig.titleSize} text-brand-900 line-clamp-2`}>
                        {ghostProduct.name}
                      </h4>
                    </div>
                    <div className="pt-2 border-t border-warm-100 flex items-center justify-between">
                      <div className={`font-mono font-black ${gridConfig.priceSize} text-brand-800 leading-none`}>
                        {ghostProduct.price.toLocaleString()}{' '}
                        <span className={`${gridConfig.currencySize} font-arabic font-semibold text-stone-500`}>
                          {storeSettings.currency}
                          {ghostWeighted ? ' /كغم' : ''}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>,
            document.body
          )}
      </div>

      {/* Inline Product Editor Modal */}
      <ProductEditModal
        product={editingProduct}
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false);
          setEditingProduct(null);
        }}
      />

      {/* Service Item Quick Modal */}
      <ServiceItemModal
        serviceType={serviceModalType}
        isOpen={!!serviceModalType}
        onClose={() => setServiceModalType(null)}
      />

      {/* Sales Return Modal */}
      <SalesReturnModal
        isOpen={isReturnModalOpen}
        onClose={() => setIsReturnModalOpen(false)}
      />

      {/* Manager PIN Protection Modal */}
      <ManagerPinModal
        isOpen={isPinModalOpen}
        onClose={() => {
          setIsPinModalOpen(false);
          setPendingAction(null);
        }}
        onSuccess={() => {
          setIsPinModalOpen(false);
          if (pendingAction?.type === 'add') {
            onOpenAddProduct();
          } else if (pendingAction?.type === 'edit') {
            setEditingProduct(pendingAction.product);
            setIsEditModalOpen(true);
          }
          setPendingAction(null);
        }}
        title="صلاحيات المدير - إدارة المنتجات"
        promptMessage="أدخل رمز تأكيد المدير للتمكن من إضافة أو تعديل المنتجات والأسعار"
      />
    </div>
  );
});
