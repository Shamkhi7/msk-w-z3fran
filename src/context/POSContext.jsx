import React, { createContext, useContext, useState, useMemo, useEffect, useRef } from 'react';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { useAudioBeep } from '../hooks/useAudioBeep';
import { requestPersistentStorage, initDesktopStorageSync } from '../utils/storagePersistence';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_PRODUCTS,
  DEFAULT_STORE_SETTINGS,
  INITIAL_RESERVATIONS,
  INITIAL_EXPENSES,
  INITIAL_SALES_HISTORY,
  DEFAULT_PRESET_EXPENSES,
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_RESERVATION_STAFF,
  DEFAULT_CUSTOMERS,
} from '../data/defaultData';
import { getShiftByLocalTime, getReservationDueStatus } from '../utils/dateFormatter';
import { isWeightedProduct, roundIQD, getCartItemLineTotal } from '../utils/productAnalyticsHelper';

const POSContext = createContext(null);

export function POSProvider({ children }) {
  const audio = useAudioBeep();

  // 1. Core Settings & Store Info (with default managerPin: '1234')
  const [storeSettings, setStoreSettings] = useLocalStorage('mz_settings', DEFAULT_STORE_SETTINGS);

  // 2. Catalog (Categories & Products)
  // Ensure 'cat-all' is removed even if previously cached in localStorage
  const [categories, setCategories] = useLocalStorage('mz_categories', DEFAULT_CATEGORIES);
  const cleanCategories = useMemo(() => {
    return categories.filter((c) => c.id !== 'cat-all');
  }, [categories]);

  const [products, setProducts] = useLocalStorage('mz_products', DEFAULT_PRODUCTS);
  // Persist active selected category across browser restarts
  const [activeCategory, setActiveCategory] = useLocalStorage('mz_active_category', 'cat-cakes');
  const [searchQuery, setSearchQuery] = useState('');

  // 3. Multi-Cart State (Hold Orders - up to 5 concurrent active orders)
  const [carts, setCarts] = useLocalStorage('mz_multi_carts', () => {
    try {
      const multi = window.localStorage.getItem('mz_multi_carts');
      if (multi) {
        const parsed = JSON.parse(multi);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
      const legacy = window.localStorage.getItem('mz_active_cart');
      if (legacy) {
        const parsed = JSON.parse(legacy);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return [{ id: 'cart-1', name: 'فاتورة 1', items: parsed }];
        }
      }
    } catch (e) {}
    return [{ id: 'cart-1', name: 'فاتورة 1', items: [] }];
  });

  const [activeCartId, setActiveCartId] = useLocalStorage('mz_active_cart_id', 'cart-1');

  const safeCarts = useMemo(() => {
    if (!Array.isArray(carts) || carts.length === 0) {
      return [{ id: 'cart-1', name: 'فاتورة 1', items: [] }];
    }
    return carts;
  }, [carts]);

  const activeCart = useMemo(() => {
    return safeCarts.find((c) => c.id === activeCartId) || safeCarts[0];
  }, [safeCarts, activeCartId]);

  const cart = useMemo(() => {
    return activeCart.items || [];
  }, [activeCart]);

  const updateActiveCartItems = (updater) => {
    setCarts((prevCarts) => {
      const list = Array.isArray(prevCarts) && prevCarts.length > 0 ? prevCarts : [{ id: 'cart-1', name: 'فاتورة 1', items: [] }];
      const currentActiveId = activeCart.id;
      return list.map((c) => {
        if (c.id === currentActiveId) {
          const newItems = typeof updater === 'function' ? updater(c.items || []) : updater;
          return { ...c, items: newItems };
        }
        return c;
      });
    });
  };

  // 4. Drawer Sessions & Treasury
  const [currentSession, setCurrentSession] = useLocalStorage('mz_current_session', {
    sessionId: 'SESSION-' + new Date().toISOString().split('T')[0],
    openedAt: new Date().toISOString(),
    closedAt: null,
  });

  // Permanent Sales History
  const [salesHistory, setSalesHistory] = useLocalStorage('mz_sales_history', INITIAL_SALES_HISTORY);

  // Sales Returns / Refunds History
  const [salesReturns, setSalesReturns] = useLocalStorage('mz_sales_returns', []);

  // Permanent Reservations Record
  const [reservations, setReservations] = useLocalStorage('mz_reservations', INITIAL_RESERVATIONS);

  // Permanent Expenses Archive (NEVER deleted on daily reset)
  const [expenses, setExpenses] = useLocalStorage('mz_expenses', INITIAL_EXPENSES);

  // Preset / Frequent Expenses Templates (الصرفيات المعتادة)
  const [presetExpenses, setPresetExpenses] = useLocalStorage('mz_preset_expenses', DEFAULT_PRESET_EXPENSES);

  // Dynamic Expense Categories (تصنيفات الصرفيات)
  const [expenseCategories, setExpenseCategories] = useLocalStorage('mz_expense_categories', DEFAULT_EXPENSE_CATEGORIES);

  // Preset Staff List for Reservations (قائمة موظفي وعمال الحجوزات)
  const [reservationStaffList, setReservationStaffList] = useLocalStorage('mz_reservation_staff', DEFAULT_RESERVATION_STAFF);

  // Permanent Customers Directory (سجل الزبائن الدائمين)
  const [customersDirectory, setCustomersDirectory] = useLocalStorage('mz_customers_directory', DEFAULT_CUSTOMERS);

  // Last Backup Timestamp (تاريخ آخر حفظ احتياطي)
  const [lastBackupAt, setLastBackupAt] = useLocalStorage('mz_last_backup_at', null);

  // Urgent Reservations Count (حجوزات عاجلة خلال ساعتين أو متأخرة اليوم)
  const urgentReservationsCount = useMemo(() => {
    return (reservations || []).filter((r) => {
      const status = getReservationDueStatus(r.pickupDate, r.pickupTime, r.status);
      return status.isUrgent;
    }).length;
  }, [reservations]);

  // Customer Directory Helper Methods
  const upsertCustomer = (customerData) => {
    if (!customerData) return null;
    const phone = String(customerData.phone || '').trim();
    const name = String(customerData.name || '').trim();
    if (!name && !phone) return null;

    let savedCust = null;
    setCustomersDirectory((prev) => {
      const list = Array.isArray(prev) ? prev : [];
      const existingIdx = list.findIndex(
        (c) => (phone && c.phone === phone) || (!phone && name && c.name?.toLowerCase() === name.toLowerCase())
      );

      if (existingIdx >= 0) {
        const existing = list[existingIdx];
        savedCust = {
          ...existing,
          name: name || existing.name,
          phone: phone || existing.phone,
          notes: customerData.notes !== undefined ? customerData.notes : existing.notes,
          isVip: customerData.isVip !== undefined ? customerData.isVip : existing.isVip,
          totalOrders: Number(existing.totalOrders || 0) + (customerData.addOrder ? 1 : 0),
          totalSpent: Number(existing.totalSpent || 0) + (Number(customerData.addSpend) || 0),
          lastVisit: customerData.addOrder ? new Date().toISOString() : (customerData.lastVisit || existing.lastVisit),
        };
        const updated = [...list];
        updated[existingIdx] = savedCust;
        return updated;
      } else {
        savedCust = {
          id: 'cust-' + Date.now(),
          name: name || 'زبون',
          phone: phone || '',
          notes: customerData.notes || '',
          isVip: Boolean(customerData.isVip),
          totalOrders: customerData.addOrder ? 1 : (Number(customerData.totalOrders) || 0),
          totalSpent: customerData.addOrder ? (Number(customerData.addSpend) || 0) : (Number(customerData.totalSpent) || 0),
          lastVisit: new Date().toISOString(),
        };
        return [savedCust, ...list];
      }
    });
    return savedCust;
  };

  const deleteCustomer = (customerId) => {
    setCustomersDirectory((prev) => (Array.isArray(prev) ? prev.filter((c) => c.id !== customerId) : []));
    showToast('تم حذف بيانات الزبون من السجل', 'info');
  };

  // Permanent Z-Reports Archive
  const [zReportsHistory, setZReportsHistory] = useLocalStorage('mz_zreports', []);

  // Permanent Shift History Archive (Full records & itemized breakdown)
  const [shiftHistory, setShiftHistory] = useLocalStorage('mz_shift_history', []);

  // User Roles & Cashier Profiles
  const [userRole, setUserRole] = useLocalStorage('mz_user_role', 'cashier'); // 'cashier' | 'manager'
  const [activeCashier, setActiveCashier] = useLocalStorage('mz_active_cashier', 'كاشير 1');
  const cashierProfiles = ['كاشير 1', 'كاشير 2'];

  // Dual Shift Tracking (صباحي / مسائي) - Defaults to local time detection
  const [activeShiftType, setActiveShiftType] = useLocalStorage('mz_active_shift_type', () =>
    getShiftByLocalTime(new Date(), storeSettings)
  );

  // Single-invoice manual shift override state (e.g. sell one invoice for evening during morning, then auto-revert)
  const [isSingleInvoiceShiftOverride, setIsSingleInvoiceShiftOverride] = useState(false);

  const switchShift = (targetShift) => {
    if (targetShift === activeShiftType) return;
    setActiveShiftType(targetShift);
    playSound('add');

    const scheduledShift = getShiftByLocalTime(new Date(), storeSettings);
    if (targetShift !== scheduledShift) {
      setIsSingleInvoiceShiftOverride(true);
      showToast(
        `تم تفعيل الشفت الـ ${targetShift === 'صباحي' ? 'الصباحي ☀️' : 'المسائي 🌙'} مؤقتاً (لفاتورة واحدة فقط)، وسيعود تلقائياً فور إتمام البيع`,
        'info'
      );
    } else {
      setIsSingleInvoiceShiftOverride(false);
      showToast(
        `تمت العودة إلى شفت التوقيت الفعلي (${scheduledShift === 'صباحي' ? 'الصباحي ☀️' : 'المسائي 🌙'})`,
        'success'
      );
    }
  };

  // Product Movement Statistical Cycle Reset (تصفير حركة الأصناف)
  const [productMovementResetAt, setProductMovementResetAt] = useLocalStorage('mz_product_movement_reset_at', null);

  const resetProductMovement = () => {
    const timestamp = new Date().toISOString();
    setProductMovementResetAt(timestamp);
    playSound('notification');
    return timestamp;
  };

  // 5. Independent Scale Preferences (Categories & Products Grid)
  // Categories scale persistence (50%, 75%, 100%, 125%, 150%)
  const [storedCategoriesScale, setStoredCategoriesScale] = useLocalStorage(
    'pos_categories_scale',
    () => {
      try {
        const legacy = window.localStorage.getItem('pos_grid_scale');
        if (legacy) return Number(legacy);
      } catch (e) {}
      return 100;
    }
  );

  const categoriesScale = useMemo(() => {
    const validScales = [50, 75, 100, 125, 150];
    const val = Number(storedCategoriesScale);
    return validScales.includes(val) ? val : 100;
  }, [storedCategoriesScale]);

  const setCategoriesScale = (newScale) => {
    const val = Number(newScale);
    const validScales = [50, 75, 100, 125, 150];
    const safe = validScales.includes(val) ? val : 100;
    setStoredCategoriesScale(safe);
  };

  // Products scale persistence (50%, 75%, 100%, 125%, 150%)
  const [storedProductsScale, setStoredProductsScale] = useLocalStorage(
    'pos_products_scale',
    () => {
      try {
        const legacy = window.localStorage.getItem('pos_grid_scale');
        if (legacy) return Number(legacy);
      } catch (e) {}
      return 100;
    }
  );

  const productsScale = useMemo(() => {
    const validScales = [50, 75, 100, 125, 150];
    const val = Number(storedProductsScale);
    return validScales.includes(val) ? val : 100;
  }, [storedProductsScale]);

  const setProductsScale = (newScale) => {
    const val = Number(newScale);
    const validScales = [50, 75, 100, 125, 150];
    const safe = validScales.includes(val) ? val : 100;
    setStoredProductsScale(safe);
  };

  // Backwards compatibility aliases
  const gridScale = productsScale;
  const setGridScale = setProductsScale;

  const isManager = userRole === 'manager';

  const verifyManagerPin = (pin) => {
    return String(pin || '').trim() === String(storeSettings.managerPin || '1234').trim();
  };

  const switchRole = (targetRole, pin = '') => {
    if (targetRole === 'manager') {
      if (verifyManagerPin(pin)) {
        setUserRole('manager');
        playSound('success');
        return { success: true };
      } else {
        playSound('warning');
        return { success: false, message: 'رمز مرور المدير غير صحيح' };
      }
    } else {
      setUserRole('cashier');
      playSound('add');
      return { success: true };
    }
  };

  // 4.1 Crash Recovery & Persistent Session Detection
  const [sessionRestoredNotice, setSessionRestoredNotice] = useState(null);

  useEffect(() => {
    // 1. Request persistent storage permission & sync with Desktop Disk Storage
    requestPersistentStorage();
    initDesktopStorageSync();

    // 2. Detect prior session on initial mount
    try {
      const priorTimestamp = window.localStorage.getItem('mz_last_saved_at');
      const savedShift = window.localStorage.getItem('mz_active_shift_type');
      const savedCashier = window.localStorage.getItem('mz_active_cashier');
      const rawCarts = window.localStorage.getItem('mz_multi_carts');

      let heldItemsCount = 0;
      let heldCartsCount = 0;
      if (rawCarts) {
        const parsed = JSON.parse(rawCarts);
        if (Array.isArray(parsed)) {
          heldCartsCount = parsed.length;
          heldItemsCount = parsed.reduce(
            (sum, c) => sum + (c.items ? c.items.reduce((s, i) => s + (Number(i.quantity) || 1), 0) : 0),
            0
          );
        }
      }

      if (priorTimestamp || heldItemsCount > 0 || savedShift) {
        let resolvedShift = activeShiftType || 'صباحي';
        if (savedShift) {
          try { resolvedShift = JSON.parse(savedShift); } catch (e) { resolvedShift = savedShift; }
        }
        let resolvedCashier = activeCashier || 'كاشير 1';
        if (savedCashier) {
          try { resolvedCashier = JSON.parse(savedCashier); } catch (e) { resolvedCashier = savedCashier; }
        }

        setSessionRestoredNotice({
          shift: resolvedShift,
          cashier: resolvedCashier,
          heldItemsCount,
          heldCartsCount,
        });

        const timer = setTimeout(() => {
          setSessionRestoredNotice(null);
        }, 5000);

        return () => clearTimeout(timer);
      }
    } catch (e) {
      console.warn('[Recovery] Error detecting prior session:', e);
    }
  }, []);

  // 4.2 Floating Toast Notification System
  const [toast, setToast] = useState(null);
  const showToast = (message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
    setTimeout(() => {
      setToast((cur) => (cur && cur.message === message ? null : cur));
    }, 4000);
  };

  // Dedicated Shift Change Visual Alert State
  const [shiftNotice, setShiftNotice] = useState(null);

  // Stable refs to prevent interval churn
  const storeSettingsRef = useRef(storeSettings);
  storeSettingsRef.current = storeSettings;
  const activeShiftTypeRef = useRef(activeShiftType);
  activeShiftTypeRef.current = activeShiftType;
  const isSingleInvoiceShiftOverrideRef = useRef(isSingleInvoiceShiftOverride);
  isSingleInvoiceShiftOverrideRef.current = isSingleInvoiceShiftOverride;

  // Runtime Auto Shift Switching Timer (Stable, leak-proof single timer)
  useEffect(() => {
    const checkAutoShift = () => {
      const currentSettings = storeSettingsRef.current;
      if (currentSettings.autoShiftSwitchEnabled === false) return;
      if (isSingleInvoiceShiftOverrideRef.current) return;

      const expectedShift = getShiftByLocalTime(new Date(), currentSettings);
      const currentShift = activeShiftTypeRef.current;
      if (expectedShift !== currentShift) {
        // Immediate switch even during active usage!
        setActiveShiftType(expectedShift);
        playSound('success');

        const isMorning = expectedShift === 'صباحي';
        const noticeData = {
          id: Date.now(),
          shift: expectedShift,
          shiftIcon: isMorning ? '☀️' : '🌙',
          shiftName: isMorning ? 'الوردية الصباحية' : 'الوردية المسائية',
          message: `تم تحويل وردية العمل تلقائياً إلى (${isMorning ? 'الوردية الصباحية ☀️' : 'الوردية المسائية 🌙'}) وفقاً للتوقيت المحلي`,
          time: new Date().toLocaleTimeString('ar-IQ-u-nu-latn', { hour: '2-digit', minute: '2-digit', hour12: true }),
        };

        setShiftNotice(noticeData);

        // Auto-dismiss the prominent notice after 10 seconds
        setTimeout(() => {
          setShiftNotice((curr) => (curr?.id === noticeData.id ? null : curr));
        }, 10000);
      }
    };

    // Check periodically every 10 seconds without resetting interval on every state update
    const interval = setInterval(checkAutoShift, 10000);
    checkAutoShift();
    return () => clearInterval(interval);
  }, []);

  // 5. Thermal Printing State
  const [printJob, setPrintJob] = useState({
    isOpen: false,
    type: null, // 'sale' | 'reservation' | 'expense' | 'combined_expenses' | 'sales_return' | 'zreport' | 'xreport'
    data: null,
  });
  const [directPrintSale, setDirectPrintSale] = useState(null);

  // Sound helper
  const playSound = (type) => {
    if (!storeSettings.allowSound) return;
    if (type === 'add') audio.playAddToCart();
    if (type === 'remove') audio.playRemoveItem();
    if (type === 'success') audio.playSuccess();
    if (type === 'warning') audio.playWarning();
  };

  // ==========================================
  // CATALOG CRUD
  // ==========================================
  const addCategory = (name, icon = 'Tag', color = '#800020') => {
    const newCat = {
      id: 'cat-' + Date.now(),
      name,
      icon,
      color,
    };
    setCategories((prev) => [...prev.filter((c) => c.id !== 'cat-all'), newCat]);
    return newCat;
  };

  const updateCategory = (categoryId, updatedFields) => {
    setCategories((prev) =>
      prev.map((c) => (c.id === categoryId ? { ...c, ...updatedFields } : c))
    );
  };

  const addProduct = (productData) => {
    const newProduct = {
      id: 'prod-' + Date.now(),
      name: productData.name,
      categoryId: productData.categoryId || 'cat-cakes',
      price: Number(productData.price) || 0,
      cost: Number(productData.cost) || 0,
      barcode: productData.barcode || 'MZ-' + Math.floor(1000 + Math.random() * 9000),
      isAvailable: productData.isAvailable !== false,
      isService: productData.isService || false,
      isDeposit: productData.isDeposit || false,
      description: productData.description || '',
    };
    setProducts((prev) => [newProduct, ...prev]);
    return newProduct;
  };

  const updateProduct = (id, updatedFields) => {
    setProducts((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...updatedFields } : p))
    );
  };

  const deleteProduct = (id) => {
    setProducts((prev) => prev.filter((p) => p.id !== id));
    setCarts((prevCarts) =>
      (Array.isArray(prevCarts) ? prevCarts : []).map((c) => ({
        ...c,
        items: (c.items || []).filter((item) => item.product.id !== id),
      }))
    );
  };

  const deleteCategory = (categoryId) => {
    setCategories((prev) => prev.filter((c) => c.id !== categoryId));
    setProducts((prev) => prev.filter((p) => p.categoryId !== categoryId));
    setCarts((prevCarts) =>
      (Array.isArray(prevCarts) ? prevCarts : []).map((c) => ({
        ...c,
        items: (c.items || []).filter((item) => item.product.categoryId !== categoryId),
      }))
    );
    setActiveCategory((prevActive) => {
      if (prevActive === categoryId) {
        const remaining = cleanCategories.filter((c) => c.id !== categoryId);
        return remaining.length > 0 ? remaining[0].id : '';
      }
      return prevActive;
    });
    playSound('remove');
  };

  const toggleProductAvailability = (id) => {
    setProducts((prev) =>
      prev.map((p) => (p.id === id ? { ...p, isAvailable: !p.isAvailable } : p))
    );
  };

  const reorderCategories = (newCategories) => {
    setCategories(newCategories);
    playSound('add');
  };


  const reorderProducts = (newProducts) => {
    setProducts(newProducts);
    playSound('add');
  };

  const updateProductDetails = (productId, updatedFields) => {
    setProducts((prev) =>
      prev.map((p) => (p.id === productId ? { ...p, ...updatedFields } : p))
    );
    playSound('add');
  };

  // ==========================================
  // MULTI-CART & HOLD ORDERS MANAGEMENT
  // ==========================================
  const switchCart = (cartId) => {
    setActiveCartId(cartId);
    playSound('add');
  };

  const addNewCart = () => {
    if (safeCarts.length >= 5) {
      playSound('warning');
      return null;
    }

    // Determine the next available cart number (1..5)
    const usedNumbers = safeCarts.map((c) => {
      const match = (c.name || '').match(/\d+/);
      return match ? parseInt(match[0], 10) : 0;
    });
    let nextNum = 1;
    while (usedNumbers.includes(nextNum) && nextNum <= 5) {
      nextNum++;
    }
    if (nextNum > 5) nextNum = safeCarts.length + 1;

    const newCart = {
      id: 'cart-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
      name: `فاتورة ${nextNum}`,
      items: [],
      createdAt: new Date().toISOString(),
    };

    setCarts((prev) => [...(Array.isArray(prev) ? prev : []), newCart]);
    setActiveCartId(newCart.id);
    playSound('add');
    return newCart;
  };

  const removeCart = (cartId) => {
    setCarts((prev) => {
      if (!Array.isArray(prev) || prev.length <= 1) {
        return [{ id: 'cart-1', name: 'فاتورة 1', items: [] }];
      }
      return prev.filter((c) => c.id !== cartId);
    });

    if (activeCartId === cartId) {
      const remaining = safeCarts.filter((c) => c.id !== cartId);
      if (remaining.length > 0) {
        // Shift active view to next open cart (prefer one with items)
        const cartWithItems = remaining.find((c) => c.items && c.items.length > 0);
        setActiveCartId(cartWithItems ? cartWithItems.id : remaining[0].id);
      } else {
        setActiveCartId('cart-1');
      }
    }
    playSound('remove');
  };

  // ==========================================
  // ACTIVE CART OPERATIONS & SINGLE-ORDER OVERRIDE
  // ==========================================
  const addToCart = (product, customPrice = null) => {
    playSound('add');
    updateActiveCartItems((prevCart) => {
      const existingIndex = prevCart.findIndex(
        (item) => item.product.id === product.id
      );

      const resolvedPrice =
        customPrice !== null ? Number(customPrice) : Number(product.price);

      if (existingIndex > -1 && customPrice === null) {
        const isWeighted = isWeightedProduct(product);
        const step = isWeighted ? 0.25 : 1;
        return prevCart.map((item, idx) =>
          idx === existingIndex
            ? {
                ...item,
                quantity: Math.round((item.quantity + step) * 1000) / 1000,
                manualTotalAmount: null,
              }
            : item
        );
      }

      return [
        ...prevCart,
        {
          cartItemId: 'item-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
          product,
          quantity: 1,
          originalPrice: Number(product.price),
          unitPrice: resolvedPrice,
          discount: 0,
          isOverridden: customPrice !== null && customPrice !== product.price,
          note: '',
        },
      ];
    });
  };

  const updateItemQuantity = (cartItemId, newQuantity) => {
    const rawNum = parseFloat(newQuantity);
    if (isNaN(rawNum) || rawNum <= 0) {
      removeFromCart(cartItemId);
      return;
    }
    const qty = Math.round(rawNum * 1000) / 1000;
    updateActiveCartItems((prev) =>
      prev.map((item) =>
        item.cartItemId === cartItemId
          ? { ...item, quantity: qty, manualTotalAmount: null }
          : item
      )
    );
  };

  // Bi-directional Price-to-Weight synchronizer: sets target amount and calculates deduced weight
  // Strictly locks the subtotal to the typed integer amount without reverse circular recalculation
  const setCartItemTotalAmount = (cartItemId, targetAmount) => {
    const rawAmount = parseFloat(targetAmount);
    if (isNaN(rawAmount) || rawAmount < 0) return;
    const lockedAmount = Math.round(rawAmount);
    updateActiveCartItems((prev) =>
      prev.map((item) => {
        if (item.cartItemId === cartItemId) {
          const basePrice = Number(item.unitPrice || item.originalPrice || item.product?.price || 0);
          if (basePrice <= 0) return item;
          // Derived weight: targetAmount / basePrice (rounded cleanly to 3 decimals)
          const targetNet = Math.max(0, lockedAmount + (Number(item.discount) || 0));
          const calculatedWeight = Math.round((targetNet / basePrice) * 1000) / 1000;
          return {
            ...item,
            quantity: Math.max(0.001, calculatedWeight),
            manualTotalAmount: lockedAmount,
          };
        }
        return item;
      })
    );
  };

  const removeFromCart = (cartItemId) => {
    playSound('remove');
    updateActiveCartItems((prev) => prev.filter((item) => item.cartItemId !== cartItemId));
  };

  const clearCart = () => {
    updateActiveCartItems([]);
    setCartDeliveryFee(0);
  };

  const setCartDeliveryFee = (feeAmount) => {
    const fee = Math.max(0, Number(feeAmount) || 0);
    setCarts((prevCarts) => {
      const list = Array.isArray(prevCarts) && prevCarts.length > 0 ? prevCarts : [{ id: 'cart-1', name: 'فاتورة 1', items: [] }];
      const currentActiveId = activeCart.id;
      return list.map((c) => {
        if (c.id === currentActiveId) {
          return { ...c, deliveryFee: fee };
        }
        return c;
      });
    });
  };

  const overrideCartItemPrice = (cartItemId, newPrice) => {
    const price = Number(newPrice);
    if (isNaN(price) || price < 0) return;
    updateActiveCartItems((prev) =>
      prev.map((item) => {
        if (item.cartItemId === cartItemId) {
          return {
            ...item,
            unitPrice: price,
            isOverridden: price !== item.originalPrice,
          };
        }
        return item;
      })
    );
  };

  const applyCartItemDiscount = (cartItemId, discountAmount) => {
    const disc = Number(discountAmount);
    updateActiveCartItems((prev) =>
      prev.map((item) => {
        if (item.cartItemId === cartItemId) {
          return {
            ...item,
            discount: isNaN(disc) || disc < 0 ? 0 : disc,
          };
        }
        return item;
      })
    );
  };

  // ==========================================
  // CART FINANCIAL TOTALS (WITH ISOLATED DELIVERY FEE)
  // ==========================================
  const cartSummary = useMemo(() => {
    let subtotal = 0;
    let totalDiscount = 0;
    let depositItemsTotal = 0;

    (cart || []).forEach((item) => {
      const origPrice = Number(item.originalPrice || item.unitPrice || item.price || 0);
      const uPrice = Number(item.unitPrice || item.price || origPrice);
      const qty = Number(item.quantity) || 1;
      const disc = Number(item.discount) || 0;
      const isWeighted = isWeightedProduct(item.product || item);

      let lineOriginal;
      let lineEffective;

      if (isWeighted) {
        if (item.manualTotalAmount !== undefined && item.manualTotalAmount !== null && !isNaN(item.manualTotalAmount)) {
          lineOriginal = Math.round(Number(item.manualTotalAmount));
          lineEffective = Math.max(0, lineOriginal - disc);
        } else {
          lineOriginal = roundIQD(origPrice * qty);
          lineEffective = Math.max(0, roundIQD(uPrice * qty - disc));
        }
      } else {
        lineOriginal = Math.round(origPrice * qty);
        lineEffective = Math.max(0, Math.round((uPrice * qty) - disc));
      }

      const lineDiscount = Math.max(0, lineOriginal - lineEffective);

      subtotal += lineOriginal;
      totalDiscount += lineDiscount;

      if (item.product?.isDeposit || item.product?.id === 'service-deposit') {
        depositItemsTotal += lineEffective;
      }
    });

    const itemsNet = Math.max(0, subtotal - totalDiscount);
    const deliveryFee = Math.max(0, Number(activeCart?.deliveryFee) || 0);
    const netTotal = itemsNet + deliveryFee;
    const totalQty = (cart || []).reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);

    return {
      itemCount: totalQty % 1 === 0 ? totalQty : Number(totalQty.toFixed(2)),
      linesCount: (cart || []).length,
      subtotal,
      totalDiscount,
      itemsNet,
      deliveryFee,
      netTotal,
      depositItemsTotal,
    };
  }, [cart, activeCart?.deliveryFee]);

  // ==========================================
  // COMPLETE SALE / CHECKOUT
  // ==========================================
  const completeSale = (paymentData = {}, shouldPrint = true) => {
    if (!cart || cart.length === 0) return null;

    const receiptNo = 'INV-' + new Date().getFullYear() + '-' + (salesHistory.length + 1001);
    const resolvedDeliveryFee = paymentData.deliveryFee !== undefined
      ? Math.max(0, Number(paymentData.deliveryFee) || 0)
      : Math.max(0, Number(activeCart?.deliveryFee) || 0);

    const depositAmountInCart = (cart || [])
      .filter((item) => item.product?.isDeposit || item.product?.id === 'service-deposit')
      .reduce((sum, item) => sum + Math.max(0, (Number(item.unitPrice || item.price || 0) * (Number(item.quantity) || 1)) - (Number(item.discount) || 0)), 0);

    const extraDiscount = Math.max(0, Number(paymentData.orderDiscount) || 0);
    const effectiveTotalDiscount = cartSummary.totalDiscount + extraDiscount;
    const itemsNet = Math.max(0, cartSummary.subtotal - effectiveTotalDiscount);
    // Direct shop sales amount EXCLUDES delivery fee!
    const directSalesAmount = Math.max(0, itemsNet - depositAmountInCart);
    const finalNetTotal = itemsNet + resolvedDeliveryFee;

    const newSale = {
      id: 'SALE-' + Date.now(),
      receiptNo,
      sessionId: currentSession.sessionId,
      items: [...cart],
      subtotal: cartSummary.subtotal,
      totalDiscount: effectiveTotalDiscount,
      itemsNet: itemsNet,
      deliveryFee: resolvedDeliveryFee,
      netTotal: finalNetTotal,
      depositAmount: depositAmountInCart,
      directSalesAmount: directSalesAmount,
      amountReceived: Number(paymentData.amountReceived) || finalNetTotal,
      changeDue: Number(paymentData.changeDue) || 0,
      paymentMethod: paymentData.paymentMethod || 'نقداً',
      customerName: paymentData.customerName || 'زبون عام',
      customerPhone: paymentData.customerPhone || '',
      cashierName: activeCashier || storeSettings.cashierName,
      shiftType: activeShiftType || 'صباحي',
      date: new Date().toISOString(),
      notes: paymentData.notes || '',
    };

    setSalesHistory((prev) => [newSale, ...prev]);

    // Auto-update or register customer in Customers Directory
    if ((paymentData.customerName && paymentData.customerName.trim() !== 'زبون عام') || paymentData.customerPhone) {
      upsertCustomer({
        name: paymentData.customerName,
        phone: paymentData.customerPhone,
        notes: paymentData.customerNotes,
        isVip: paymentData.isVip,
        addOrder: true,
        addSpend: finalNetTotal,
      });
    }

    // Close or reset the paid cart and shift active view
    const completedCartId = activeCart.id;
    setCarts((prevCarts) => {
      if (!Array.isArray(prevCarts) || prevCarts.length <= 1) {
        return [{ id: prevCarts?.[0]?.id || 'cart-1', name: 'فاتورة 1', items: [], deliveryFee: 0 }];
      }
      return prevCarts.filter((c) => c.id !== completedCartId);
    });

    // Shift to next open order or an empty 'فاتورة 1'
    if (safeCarts.length > 1) {
      const remainingOtherCarts = safeCarts.filter((c) => c.id !== completedCartId);
      if (remainingOtherCarts.length > 0) {
        const cartWithItems = remainingOtherCarts.find((c) => c.items && c.items.length > 0);
        setActiveCartId(cartWithItems ? cartWithItems.id : remainingOtherCarts[0].id);
      } else {
        setActiveCartId('cart-1');
      }
    } else {
      setActiveCartId(safeCarts[0]?.id || 'cart-1');
    }

    playSound('success');

    // Automatic Single-Invoice Shift Reversion:
    // If the sale was made under an overridden shift, revert back immediately to the scheduled local time shift!
    const scheduledShift = getShiftByLocalTime(new Date(), storeSettings);
    if (activeShiftType !== scheduledShift || isSingleInvoiceShiftOverride) {
      const soldShift = activeShiftType;
      setActiveShiftType(scheduledShift);
      setIsSingleInvoiceShiftOverride(false);
      showToast(
        `تم تسجيل الفاتورة على الشفت الـ ${soldShift === 'صباحي' ? 'الصباحي ☀️' : 'المسائي 🌙'}، وتمت إعادة الوردية تلقائياً إلى الـ ${scheduledShift === 'صباحي' ? 'الصباحي ☀️' : 'المسائي 🌙'}`,
        'info'
      );
    }

    // Only trigger thermal receipt printing if not bypassed
    const doPrint = paymentData.printReceipt !== undefined ? Boolean(paymentData.printReceipt) : Boolean(shouldPrint);
    if (doPrint) {
      triggerPrint('sale', newSale);
    }
    return newSale;
  };

  // ==========================================
  // MANAGER SALES INVOICE EDITING & PAYMENT METHOD SWITCH
  // ==========================================
  const [saleToEdit, setSaleToEdit] = useState(null);

  const openEditSaleModal = (sale) => {
    if (!isManager) {
      playSound('warning');
      showToast('عذراً، تعديل فواتير المبيعات متاح للمدير العام فقط', 'error');
      return;
    }
    setSaleToEdit(sale);
  };

  const closeEditSaleModal = () => {
    setSaleToEdit(null);
  };

  const updateSalePaymentMethod = (saleId, newPaymentMethod, editNote = '') => {
    if (!isManager) {
      playSound('warning');
      showToast('عذراً، تعديل فواتير المبيعات متاح للمدير العام فقط', 'error');
      return { success: false, message: 'صلاحية المدير العام مطلوبة' };
    }

    let updatedSale = null;

    setSalesHistory((prev) => {
      const list = Array.isArray(prev) ? prev : [];
      const idx = list.findIndex((s) => s.id === saleId);
      if (idx === -1) return list;

      const currentSale = list[idx];
      const oldMethod = currentSale.paymentMethod || 'نقداً';

      const isNewElectronic =
        String(newPaymentMethod).includes('بطاقة') ||
        String(newPaymentMethod).includes('إلكتروني') ||
        String(newPaymentMethod).includes('card') ||
        String(newPaymentMethod).includes('qi');

      const auditEntry = {
        id: 'AUD-' + Date.now(),
        action: 'UPDATE_PAYMENT_METHOD',
        from: oldMethod,
        to: newPaymentMethod,
        by: 'المدير العام',
        note: editNote.trim() || 'تصحيح خطأ إدخال كاشير',
        timestamp: new Date().toISOString(),
      };

      updatedSale = {
        ...currentSale,
        paymentMethod: newPaymentMethod,
        previousMethod: oldMethod,
        previousPaymentMethod: oldMethod,
        amountReceived: isNewElectronic ? currentSale.netTotal : (currentSale.amountReceived || currentSale.netTotal),
        changeDue: isNewElectronic ? 0 : (currentSale.changeDue || 0),
        editedBy: 'manager',
        editNote: editNote.trim() || 'تصحيح خطأ إدخال كاشير',
        updatedAt: new Date().toISOString(),
        editedAt: new Date().toISOString(),
        auditLog: [...(currentSale.auditLog || []), auditEntry],
      };

      const newList = [...list];
      newList[idx] = updatedSale;
      return newList;
    });

    if (updatedSale) {
      // If print preview modal is currently displaying this sale, update it dynamically in place
      setPrintJob((prevJob) => {
        if (prevJob.isOpen && prevJob.type === 'sale' && prevJob.data?.id === saleId) {
          return {
            ...prevJob,
            data: updatedSale,
          };
        }
        return prevJob;
      });

      playSound('success');
      showToast(
        `تم تعديل طريقة دفع الفاتورة (${updatedSale.receiptNo}) بنجاح وتحديث قيود الخزينة فوراً`,
        'success'
      );
      closeEditSaleModal();
      return { success: true, sale: updatedSale };
    }

    return { success: false, message: 'الفاتورة غير موجودة' };
  };

  // ==========================================
  // SALES RETURN / REFUND MODULE
  // ==========================================
  const addSalesReturn = (returnData) => {
    const returnNo = 'RET-' + new Date().getFullYear() + '-' + (salesReturns.length + 1001);
    const amount = Number(returnData.amount) || 0;

    const newReturn = {
      id: 'RET-' + Date.now(),
      returnNo,
      sessionId: currentSession.sessionId,
      amount: amount,
      customerName: returnData.customerName || 'زبون عام',
      originalReceiptNo: returnData.originalReceiptNo || '',
      reason: returnData.reason || 'إرجاع صنف ومسترجع نقدي',
      items: returnData.items || [],
      cashierName: activeCashier || storeSettings.cashierName,
      shiftType: activeShiftType || 'صباحي',
      date: new Date().toISOString(),
    };

    setSalesReturns((prev) => [newReturn, ...prev]);
    playSound('remove');

    // Trigger Print Return Receipt
    triggerPrint('sales_return', newReturn);
    return newReturn;
  };

  // ==========================================
  // RESERVATIONS MODULE
  // ==========================================
  const addReservation = (reservationData, ringUpDepositToDrawer = true, printOption = 'reservation') => {
    const receiptNumber = 'RES-' + new Date().getFullYear() + '-' + (reservations.length + 1001);
    const deposit = Number(reservationData.depositPaid) || 0;
    const total = Number(reservationData.totalCost) || 0;
    const remaining = Math.max(0, total - deposit);
    const hasMold = reservationData.hasMold !== false && (reservationData.cakeSize || reservationData.hasMold);
    const hasSlices =
      reservationData.hasSlices === true ||
      reservationData.reservationType === 'cake_slices' ||
      (reservationData.sliceTiers && reservationData.sliceTiers.length > 0);

    const newReservation = {
      id: 'RES-' + Date.now(),
      receiptNumber,
      manualBookingNo: (reservationData.manualBookingNo || '').trim(),
      customerName: reservationData.customerName,
      phone: reservationData.phone,
      workerName: (reservationData.workerName || '').trim(),
      pickupDate: reservationData.pickupDate,
      pickupTime: reservationData.pickupTime || '18:00',
      sessionId: currentSession.sessionId,
      hasMold,
      hasSlices,
      reservationType: hasMold && hasSlices ? 'combined' : (hasSlices ? 'cake_slices' : 'whole_cake'),
      // Multi-Mold Support
      cakeMolds: reservationData.cakeMolds || (hasMold ? [{
        cakeSize: reservationData.cakeSize || '2',
        moldPrice: Number(reservationData.moldPrice) || 0,
        cakeDesign: reservationData.cakeDesign || '',
        cakeFlavor: reservationData.cakeFlavor || '',
        writtenText: reservationData.writtenText || '',
      }] : []),
      cakeMoldsCount: reservationData.cakeMoldsCount || (hasMold ? 1 : 0),
      // Section A: Whole cake specific fallback
      cakeSize: hasMold ? (reservationData.cakeSize || '2') : null,
      moldPrice: hasMold ? (Number(reservationData.moldPrice) || 0) : 0,
      cakeDesign: hasMold ? (reservationData.cakeDesign || '') : '',
      cakeFlavor: hasMold ? (reservationData.cakeFlavor || '') : '',
      writtenText: hasMold ? (reservationData.writtenText || '') : '',
      // Section B: Cake slices specific
      sliceTiers: hasSlices ? (reservationData.sliceTiers || []) : [],
      hasPackaging: hasSlices ? Boolean(reservationData.hasPackaging) : false,
      packagingFeePerPiece: hasSlices ? (reservationData.packagingFeePerPiece || 250) : 0,
      packagingTotal: hasSlices ? (reservationData.packagingTotal || 0) : 0,
      totalPieces: hasSlices ? (reservationData.totalPieces || 0) : 0,
      slicesTotal: hasSlices ? (reservationData.slicesTotal || 0) : 0,
      slicesFlavor: hasSlices ? (reservationData.slicesFlavor || '') : '',
      // Delivery Information
      isDelivery: Boolean(reservationData.isDelivery),
      deliveryAddress: reservationData.deliveryAddress || '',
      deliveryPhone: reservationData.deliveryPhone || '',
      deliveryNotes: reservationData.deliveryNotes || '',
      deliveryFee: Number(reservationData.deliveryFee) || 0,
      // Deposit Payment Method
      depositPaymentMethod: reservationData.depositPaymentMethod || 'نقداً',
      // Consolidated Financials
      totalCost: total,
      depositPaid: deposit,
      remainingBalance: remaining,
      status: 'قيد التحضير',
      notes: reservationData.notes || '',
      createdAt: new Date().toISOString(),
      depositSessionId: currentSession.sessionId,
      shiftType: activeShiftType || 'صباحي',
    };

    setReservations((prev) => [newReservation, ...prev]);

    if (ringUpDepositToDrawer && deposit > 0) {
      let typeLabel = '';
      const mCount = newReservation.cakeMolds?.length || (hasMold ? 1 : 0);
      if (hasMold && hasSlices) {
        typeLabel = mCount > 1
          ? `${mCount} قوالب + ${newReservation.totalPieces} قطعة`
          : `قالب قياس ${newReservation.cakeSize} + ${newReservation.totalPieces} قطعة`;
      } else if (hasMold) {
        typeLabel = mCount > 1
          ? `${mCount} قوالب كيك`
          : `قالب كيك قياس ${newReservation.cakeSize}`;
      } else {
        typeLabel = `${newReservation.totalPieces} قطعة كيك`;
      }

      const depositLabel = `عربون حجز (${reservationData.customerName} - ${typeLabel})`;

      const depositSale = {
        id: 'SALE-DEP-' + Date.now(),
        receiptNo: 'DEP-' + receiptNumber,
        sessionId: currentSession.sessionId,
        items: [
          {
            cartItemId: 'item-res-dep-' + Date.now(),
            product: {
              id: 'service-deposit',
              name: depositLabel,
              isDeposit: true,
            },
            quantity: 1,
            originalPrice: deposit,
            unitPrice: deposit,
            discount: 0,
            isOverridden: true,
          }
        ],
        subtotal: deposit,
        totalDiscount: 0,
        netTotal: deposit,
        depositAmount: deposit,
        directSalesAmount: 0,
        amountReceived: deposit,
        changeDue: 0,
        paymentMethod: reservationData.depositPaymentMethod || 'نقداً',
        customerName: reservationData.customerName,
        cashierName: activeCashier || storeSettings.cashierName,
        shiftType: activeShiftType || 'صباحي',
        date: new Date().toISOString(),
        reservationId: newReservation.id,
        notes: `عربون حجز رقم ${receiptNumber} (${reservationData.depositPaymentMethod || 'نقداً'})`,
      };
      setSalesHistory((prev) => [depositSale, ...prev]);
    }

    // Auto-save customer in Customer Directory
    if (reservationData.customerName || reservationData.phone) {
      upsertCustomer({
        name: reservationData.customerName,
        phone: reservationData.phone,
        addOrder: true,
        addSpend: deposit,
      });
    }

    playSound('success');
    if (printOption === 'reservation' || printOption === 'customer') {
      triggerPrint('reservation', newReservation);
    }
    return newReservation;
  };

  const updateReservationStatus = (id, newStatus) => {
    setReservations((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: newStatus } : r))
    );
  };

  const deliverReservationAndCollectBalance = (reservation, remainingPaymentMethod = 'نقداً') => {
    if (reservation.remainingBalance > 0) {
      const hasMold = reservation.hasMold !== false && (reservation.cakeSize || reservation.hasMold);
      const hasSlices =
        reservation.hasSlices === true ||
        reservation.reservationType === 'cake_slices' ||
        (reservation.sliceTiers && reservation.sliceTiers.length > 0);

      let typeLabel = '';
      const mCount = reservation.cakeMolds?.length || (hasMold ? 1 : 0);
      if (hasMold && hasSlices) {
        typeLabel = mCount > 1
          ? `${mCount} قوالب + ${reservation.totalPieces} قطعة`
          : `قالب قياس ${reservation.cakeSize} + ${reservation.totalPieces} قطعة`;
      } else if (hasMold) {
        typeLabel = mCount > 1
          ? `${mCount} قوالب كيك`
          : `قالب كيك قياس ${reservation.cakeSize}`;
      } else {
        typeLabel = `${reservation.totalPieces} قطعة كيك`;
      }

      const remainingLabel = `متبقي حجز (${reservation.customerName} - ${typeLabel} - ${reservation.receiptNumber})`;

      const remainingSale = {
        id: 'SALE-REM-' + Date.now(),
        receiptNo: 'REM-' + reservation.receiptNumber,
        sessionId: currentSession.sessionId,
        items: [
          {
            cartItemId: 'item-res-rem-' + Date.now(),
            product: {
              id: 'service-remaining',
              name: remainingLabel,
              isDeposit: false,
            },
            quantity: 1,
            originalPrice: reservation.remainingBalance,
            unitPrice: reservation.remainingBalance,
            discount: 0,
            isOverridden: true,
          }
        ],
        subtotal: reservation.remainingBalance,
        totalDiscount: 0,
        netTotal: reservation.remainingBalance,
        depositAmount: 0,
        directSalesAmount: reservation.remainingBalance,
        amountReceived: reservation.remainingBalance,
        changeDue: 0,
        paymentMethod: remainingPaymentMethod || 'نقداً',
        customerName: reservation.customerName,
        cashierName: activeCashier || storeSettings.cashierName,
        shiftType: activeShiftType || 'صباحي',
        date: new Date().toISOString(),
        reservationId: reservation.id,
        notes: `تسليم طلب كيك واستلام المتبقي للحجز ${reservation.receiptNumber} (${remainingPaymentMethod || 'نقداً'})`,
      };
      setSalesHistory((prev) => [remainingSale, ...prev]);
      triggerPrint('sale', remainingSale);
    }

    setReservations((prev) =>
      prev.map((r) =>
        r.id === reservation.id
          ? {
              ...r,
              status: 'تم التسليم',
              depositPaid: r.totalCost,
              remainingBalance: 0,
              remainingPaymentMethod,
            }
          : r
      )
    );

    if (reservation.customerName || reservation.phone) {
      upsertCustomer({
        name: reservation.customerName,
        phone: reservation.phone,
        addSpend: reservation.remainingBalance || 0,
      });
    }

    playSound('success');
  };

  const updateReservation = (id, updatedData) => {
    const existing = reservations.find((r) => r.id === id);
    if (!existing) return null;

    const deposit = Number(updatedData.depositPaid) || 0;
    const total = Number(updatedData.totalCost) || 0;
    const remaining = Math.max(0, total - deposit);
    const hasMold =
      updatedData.hasMold !== false &&
      (updatedData.cakeSize || updatedData.hasMold || (updatedData.cakeMolds && updatedData.cakeMolds.length > 0));
    const hasSlices =
      updatedData.hasSlices === true ||
      updatedData.reservationType === 'cake_slices' ||
      (updatedData.sliceTiers && updatedData.sliceTiers.length > 0);

    const updatedReservation = {
      ...existing,
      manualBookingNo: (updatedData.manualBookingNo !== undefined ? updatedData.manualBookingNo : existing.manualBookingNo || '').trim(),
      customerName: updatedData.customerName || existing.customerName,
      phone: updatedData.phone || existing.phone,
      workerName: (updatedData.workerName !== undefined ? updatedData.workerName : (existing.workerName || '')).trim(),
      pickupDate: updatedData.pickupDate || existing.pickupDate,
      pickupTime: updatedData.pickupTime || existing.pickupTime || '18:00',
      hasMold,
      hasSlices,
      reservationType: hasMold && hasSlices ? 'combined' : (hasSlices ? 'cake_slices' : 'whole_cake'),
      // Multi-Mold Support
      cakeMolds: updatedData.cakeMolds || existing.cakeMolds || [],
      cakeMoldsCount: updatedData.cakeMolds?.length || (hasMold ? 1 : 0),
      // Backward-compat fields
      cakeSize: hasMold ? (updatedData.cakeSize || updatedData.cakeMolds?.[0]?.cakeSize || existing.cakeSize || '2') : null,
      moldPrice: hasMold ? (Number(updatedData.moldPrice) || 0) : 0,
      cakeDesign: hasMold ? (updatedData.cakeDesign || '') : '',
      cakeFlavor: hasMold ? (updatedData.cakeFlavor || '') : '',
      writtenText: hasMold ? (updatedData.writtenText || '') : '',
      // Slices fields
      sliceTiers: hasSlices ? (updatedData.sliceTiers || []) : [],
      hasPackaging: hasSlices ? Boolean(updatedData.hasPackaging) : false,
      packagingFeePerPiece: hasSlices ? (updatedData.packagingFeePerPiece || 250) : 0,
      packagingTotal: hasSlices ? (updatedData.packagingTotal || 0) : 0,
      totalPieces: hasSlices ? (updatedData.totalPieces || 0) : 0,
      slicesTotal: hasSlices ? (updatedData.slicesTotal || 0) : 0,
      slicesFlavor: hasSlices ? (updatedData.slicesFlavor || '') : '',
      // Delivery Information
      isDelivery: updatedData.isDelivery !== undefined ? Boolean(updatedData.isDelivery) : Boolean(existing.isDelivery),
      deliveryAddress: updatedData.deliveryAddress !== undefined ? updatedData.deliveryAddress : (existing.deliveryAddress || ''),
      deliveryPhone: updatedData.deliveryPhone !== undefined ? updatedData.deliveryPhone : (existing.deliveryPhone || ''),
      deliveryNotes: updatedData.deliveryNotes !== undefined ? updatedData.deliveryNotes : (existing.deliveryNotes || ''),
      deliveryFee: updatedData.deliveryFee !== undefined ? Number(updatedData.deliveryFee) : (existing.deliveryFee || 0),
      // Deposit Payment Method
      depositPaymentMethod: updatedData.depositPaymentMethod || existing.depositPaymentMethod || 'نقداً',
      // Consolidated Financials
      totalCost: total,
      depositPaid: deposit,
      remainingBalance: remaining,
      notes: updatedData.notes !== undefined ? updatedData.notes : (existing.notes || ''),
      updatedAt: new Date().toISOString(),
    };

    // Sync deposit in salesHistory if created in current active session
    const isCurrentSession =
      existing.sessionId === currentSession.sessionId ||
      existing.depositSessionId === currentSession.sessionId;

    if (isCurrentSession) {
      const existingDepositSale = salesHistory.find(
        (s) => s.reservationId === id || s.receiptNo === 'DEP-' + existing.receiptNumber
      );

      if (deposit > 0) {
        if (existingDepositSale) {
          setSalesHistory((prev) =>
            prev.map((s) => {
              if (s.reservationId === id || s.receiptNo === 'DEP-' + existing.receiptNumber) {
                return {
                  ...s,
                  customerName: updatedReservation.customerName,
                  paymentMethod: updatedReservation.depositPaymentMethod,
                  subtotal: deposit,
                  netTotal: deposit,
                  depositAmount: deposit,
                  amountReceived: deposit,
                  notes: `عربون حجز رقم ${existing.receiptNumber} (${updatedReservation.depositPaymentMethod})`,
                  items: (s.items || []).map((it) => ({
                    ...it,
                    product: {
                      ...it.product,
                      name: `عربون حجز (${updatedReservation.customerName})`,
                    },
                    originalPrice: deposit,
                    unitPrice: deposit,
                  })),
                };
              }
              return s;
            })
          );
        } else {
          // If previously had no deposit transaction, add one
          const depositSale = {
            id: 'SALE-DEP-' + Date.now(),
            receiptNo: 'DEP-' + existing.receiptNumber,
            sessionId: currentSession.sessionId,
            items: [
              {
                cartItemId: 'item-res-dep-' + Date.now(),
                product: {
                  id: 'service-deposit',
                  name: `عربون حجز (${updatedReservation.customerName})`,
                  isDeposit: true,
                },
                quantity: 1,
                originalPrice: deposit,
                unitPrice: deposit,
                discount: 0,
                isOverridden: true,
              }
            ],
            subtotal: deposit,
            totalDiscount: 0,
            netTotal: deposit,
            depositAmount: deposit,
            directSalesAmount: 0,
            amountReceived: deposit,
            changeDue: 0,
            paymentMethod: updatedReservation.depositPaymentMethod || 'نقداً',
            customerName: updatedReservation.customerName,
            cashierName: activeCashier || storeSettings.cashierName,
            shiftType: activeShiftType || 'صباحي',
            date: new Date().toISOString(),
            reservationId: existing.id,
            notes: `عربون حجز رقم ${existing.receiptNumber} (${updatedReservation.depositPaymentMethod || 'نقداً'})`,
          };
          setSalesHistory((prev) => [depositSale, ...prev]);
        }
      } else if (deposit === 0 && existingDepositSale) {
        // Deposit reduced to zero: remove deposit transaction
        setSalesHistory((prev) =>
          prev.filter((s) => s.reservationId !== id && s.receiptNo !== 'DEP-' + existing.receiptNumber)
        );
      }
    }

    setReservations((prev) => prev.map((r) => (r.id === id ? updatedReservation : r)));
    playSound('success');
    return updatedReservation;
  };

  const deleteReservation = (id) => {
    const res = reservations.find((r) => r.id === id);
    if (!res) return null;

    const isCurrentSession =
      res.sessionId === currentSession.sessionId ||
      res.depositSessionId === currentSession.sessionId;

    if (isCurrentSession) {
      // Rollback deposit / remaining collections from current session drawer
      setSalesHistory((prev) =>
        prev.filter(
          (s) =>
            s.reservationId !== id &&
            s.receiptNo !== 'DEP-' + res.receiptNumber &&
            s.receiptNo !== 'REM-' + res.receiptNumber
        )
      );
    }

    setReservations((prev) => prev.filter((r) => r.id !== id));
    playSound('remove');
    return {
      isCurrentSession,
      depositPaid: Number(res.depositPaid) || 0,
      customerName: res.customerName,
      receiptNumber: res.receiptNumber,
    };
  };

  // ==========================================
  // EXPENSES MODULE (PERMANENT ARCHIVE)
  // ==========================================
  const addExpense = (expenseData) => {
    const voucherNo = 'V-' + String(expenses.length + 1).padStart(3, '0');
    const newExpense = {
      id: 'EXP-' + Date.now(),
      voucherNo,
      sessionId: currentSession.sessionId,
      amount: Number(expenseData.amount) || 0,
      category: expenseData.category || 'مواد أولية',
      recipient: expenseData.recipient || '',
      description: expenseData.description || '',
      date: expenseData.date || new Date().toISOString(),
      recordedBy: activeCashier || storeSettings.cashierName,
      shiftType: expenseData.shiftType || activeShiftType || 'صباحي',
    };

    setExpenses((prev) => [newExpense, ...prev]);
    playSound('remove');

    triggerPrint('expense', newExpense);
    return newExpense;
  };

  const updateExpense = (id, updatedFields) => {
    setExpenses((prev) =>
      prev.map((exp) => (exp.id === id ? { ...exp, ...updatedFields } : exp))
    );
  };

  const deleteExpense = (id) => {
    setExpenses((prev) => prev.filter((exp) => exp.id !== id));
    playSound('remove');
    showToast('تم إلغاء سند الصرف وإعادة المبلغ للصندوق بنجاح', 'success');
  };

  const undoExpense = (id) => {
    setExpenses((prev) => prev.filter((exp) => exp.id !== id));
    playSound('remove');
    showToast('تم إلغاء سند الصرف وإعادة المبلغ للصندوق بنجاح', 'success');
  };

  // Combined expenses thermal printing helper
  const printCombinedExpenses = () => {
    const sessionExpenses = expenses.filter(
      (e) => e.sessionId === currentSession.sessionId
    );
    if (sessionExpenses.length === 0) {
      alert('لا توجد صرفيات مسجلة في الوردية الحالية للطباعة');
      return;
    }
    triggerPrint('combined_expenses', sessionExpenses);
  };

  // ==========================================
  // PRESET / FREQUENT EXPENSES MANAGEMENT
  // ==========================================
  const addPresetExpense = (presetData) => {
    const title = (presetData.title || '').trim();
    if (!title) return null;

    const newPreset = {
      id: 'pre-' + Date.now(),
      title,
      category: presetData.category || 'نسريات ومصاريف يومية',
      defaultAmount: Number(presetData.defaultAmount) || 0,
    };

    setPresetExpenses((prev) => [newPreset, ...(Array.isArray(prev) ? prev : [])]);
    playSound('add');
    showToast(`تمت إضافة الصرفية المعتادة "${title}" بنجاح`, 'success');
    return newPreset;
  };

  const updatePresetExpense = (id, updatedFields) => {
    setPresetExpenses((prev) =>
      (Array.isArray(prev) ? prev : []).map((item) =>
        item.id === id
          ? {
              ...item,
              ...updatedFields,
              title: updatedFields.title !== undefined ? updatedFields.title.trim() : item.title,
              defaultAmount:
                updatedFields.defaultAmount !== undefined
                  ? Number(updatedFields.defaultAmount) || 0
                  : item.defaultAmount,
            }
          : item
      )
    );
    playSound('add');
    showToast('تم تحديث الصرفية المعتادة بنجاح', 'success');
  };

  const deletePresetExpense = (id) => {
    setPresetExpenses((prev) => (Array.isArray(prev) ? prev : []).filter((item) => item.id !== id));
    playSound('remove');
    showToast('تم حذف الصرفية المعتادة بنجاح', 'info');
  };

  const resetPresetExpenses = () => {
    setPresetExpenses(DEFAULT_PRESET_EXPENSES);
    playSound('notification');
    showToast('تمت استعادة الصرفيات المعتادة الافتراضية بنجاح', 'success');
  };

  // ==========================================
  // EXPENSE CATEGORIES MANAGEMENT (MANAGER ONLY)
  // ==========================================
  const addExpenseCategory = (categoryName) => {
    const trimmed = (categoryName || '').trim();
    if (!trimmed) {
      showToast('يرجى كتابة اسم التصنيف الجديد', 'warning');
      return false;
    }
    const exists = (expenseCategories || []).some(
      (c) => c.toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) {
      showToast(`التصنيف "${trimmed}" موجود مسبقاً`, 'warning');
      return false;
    }
    setExpenseCategories((prev) => [...(Array.isArray(prev) ? prev : []), trimmed]);
    playSound('add');
    showToast(`تمت إضافة التصنيف "${trimmed}" بنجاح`, 'success');
    return true;
  };

  const updateExpenseCategory = (oldName, newName) => {
    const trimmedNew = (newName || '').trim();
    if (!trimmedNew) {
      showToast('يرجى كتابة الاسم الجديد للتصنيف', 'warning');
      return false;
    }
    if (oldName === trimmedNew) return true;

    const exists = (expenseCategories || []).some(
      (c) => c.toLowerCase() === trimmedNew.toLowerCase() && c.toLowerCase() !== oldName.toLowerCase()
    );
    if (exists) {
      showToast(`التصنيف "${trimmedNew}" موجود مسبقاً`, 'warning');
      return false;
    }

    setExpenseCategories((prev) =>
      (Array.isArray(prev) ? prev : []).map((c) => (c === oldName ? trimmedNew : c))
    );

    // Cascade update to expenses records
    setExpenses((prev) =>
      (Array.isArray(prev) ? prev : []).map((exp) =>
        exp.category === oldName ? { ...exp, category: trimmedNew } : exp
      )
    );

    // Cascade update to preset expenses
    setPresetExpenses((prev) =>
      (Array.isArray(prev) ? prev : []).map((preset) =>
        preset.category === oldName ? { ...preset, category: trimmedNew } : preset
      )
    );

    playSound('add');
    showToast(`تم تحديث التصنيف إلى "${trimmedNew}" وتحديث السجلات المرتبطة`, 'success');
    return true;
  };

  const deleteExpenseCategory = (name) => {
    if (!name) return;
    setExpenseCategories((prev) =>
      (Array.isArray(prev) ? prev : []).filter((c) => c !== name)
    );
    playSound('remove');
    showToast(`تم حذف التصنيف "${name}" بنجاح`, 'info');
  };

  const resetExpenseCategories = () => {
    setExpenseCategories(DEFAULT_EXPENSE_CATEGORIES);
    playSound('notification');
    showToast('تمت استعادة تصنيفات الصرفيات الافتراضية بنجاح', 'success');
  };

  // ==========================================
  // RESERVATION STAFF / WORKERS MANAGEMENT
  // ==========================================
  const addReservationStaff = (staffName) => {
    const trimmed = (staffName || '').trim();
    if (!trimmed) {
      showToast('يرجى كتابة اسم الموظف', 'warning');
      return false;
    }
    const exists = (reservationStaffList || []).some(
      (s) => s.toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) {
      showToast(`الموظف "${trimmed}" موجود مسبقاً في القائمة`, 'warning');
      return false;
    }
    setReservationStaffList((prev) => [...(Array.isArray(prev) ? prev : []), trimmed]);
    playSound('add');
    showToast(`تمت إضافة الموظف "${trimmed}" إلى القائمة`, 'success');
    return true;
  };

  const updateReservationStaff = (oldName, newName) => {
    const trimmedNew = (newName || '').trim();
    if (!trimmedNew) {
      showToast('يرجى كتابة الاسم الجديد للموظف', 'warning');
      return false;
    }
    if (oldName === trimmedNew) return true;

    const exists = (reservationStaffList || []).some(
      (s) => s.toLowerCase() === trimmedNew.toLowerCase() && s.toLowerCase() !== oldName.toLowerCase()
    );
    if (exists) {
      showToast(`الموظف "${trimmedNew}" موجود مسبقاً في القائمة`, 'warning');
      return false;
    }

    setReservationStaffList((prev) =>
      (Array.isArray(prev) ? prev : []).map((s) => (s === oldName ? trimmedNew : s))
    );

    // Update workerName in existing reservations
    setReservations((prev) =>
      (Array.isArray(prev) ? prev : []).map((r) =>
        r.workerName === oldName ? { ...r, workerName: trimmedNew } : r
      )
    );

    playSound('add');
    showToast(`تم تحديث اسم الموظف إلى "${trimmedNew}"`, 'success');
    return true;
  };

  const deleteReservationStaff = (name) => {
    if (!name) return;
    setReservationStaffList((prev) =>
      (Array.isArray(prev) ? prev : []).filter((s) => s !== name)
    );
    playSound('remove');
    showToast(`تم حذف الموظف "${name}" من القائمة`, 'info');
  };

  const resetReservationStaff = () => {
    setReservationStaffList(DEFAULT_RESERVATION_STAFF);
    playSound('notification');
    showToast('تمت استعادة قائمة الموظفين الافتراضية بنجاح', 'success');
  };

  // ==========================================
  // DYNAMIC DAILY TREASURY METRICS WITH DUAL SHIFT
  // ==========================================
  const computeFinancials = (salesList, returnsList, expensesList) => {
    // Direct shop sales of products strictly EXCLUDES delivery fees
    const directSales = (salesList || []).reduce(
      (sum, s) => sum + (s.directSalesAmount !== undefined ? s.directSalesAmount : Math.max(0, (s.netTotal || 0) - (s.deliveryFee || 0))),
      0
    );
    const totalDeliveryFees = (salesList || []).reduce(
      (sum, s) => sum + (Number(s.deliveryFee) || 0),
      0
    );
    const salesReturnsTotal = (returnsList || []).reduce(
      (sum, r) => sum + Number(r.amount),
      0
    );
    const netDirectSales = Math.max(0, directSales - salesReturnsTotal);
    const collectedDeposits = (salesList || []).reduce(
      (sum, s) => sum + (s.depositAmount || 0),
      0
    );
    const dailyExpenses = (expensesList || []).reduce(
      (sum, e) => sum + Number(e.amount),
      0
    );
    // Electronic payments (Cards / Qi / Master) segregated from cash drawer
    const isElectronic = (m) => {
      if (!m) return false;
      const s = String(m).toLowerCase();
      return s.includes('بطاقة') || s.includes('إلكتروني') || s.includes('card') || s.includes('qi') || s.includes('master') || s.includes('شبكة');
    };

    const electronicDirectSales = (salesList || [])
      .filter((s) => isElectronic(s.paymentMethod))
      .reduce((sum, s) => sum + (s.directSalesAmount !== undefined ? s.directSalesAmount : Math.max(0, (s.netTotal || 0) - (s.deliveryFee || 0))), 0);

    const electronicDeposits = (salesList || [])
      .filter((s) => isElectronic(s.paymentMethod))
      .reduce((sum, s) => sum + (s.depositAmount || 0), 0);

    const electronicPaymentsTotal = electronicDirectSales + electronicDeposits;

    // Cash amounts specifically received in physical cash (excluding cards and credit/receivables)
    const cashDirectSales = (salesList || [])
      .filter((s) => !isElectronic(s.paymentMethod) && s.paymentMethod !== 'آجل / ذمم')
      .reduce((sum, s) => sum + (s.directSalesAmount !== undefined ? s.directSalesAmount : Math.max(0, (s.netTotal || 0) - (s.deliveryFee || 0))), 0);

    const cashDeposits = (salesList || [])
      .filter((s) => !isElectronic(s.paymentMethod) && s.paymentMethod !== 'آجل / ذمم')
      .reduce((sum, s) => sum + (s.depositAmount || 0), 0);

    // Net physical cash in drawer is strictly: (Cash Direct Sales - Cash Returns + Cash Deposits) - Daily Expenses
    // Electronic payments and delivery fees are completely segregated from drawer cash!
    const netCash = (cashDirectSales - salesReturnsTotal + cashDeposits) - dailyExpenses;

    const cashierName =
      salesList?.[0]?.cashierName ||
      expensesList?.[0]?.recordedBy ||
      returnsList?.[0]?.cashierName ||
      activeCashier ||
      storeSettings.cashierName;

    return {
      directSales,
      totalDeliveryFees,
      salesReturnsTotal,
      netDirectSales,
      collectedDeposits,
      dailyExpenses,
      electronicDirectSales,
      electronicDeposits,
      electronicPaymentsTotal,
      cashDirectSales,
      cashDeposits,
      netCash,
      salesCount: (salesList || []).length,
      expensesCount: (expensesList || []).length,
      returnsCount: (returnsList || []).length,
      cashierName,
      sessionSales: salesList || [],
      sessionExpenses: expensesList || [],
      sessionReturns: returnsList || [],
    };
  };

  const dailyTreasury = useMemo(() => {
    const activeSessionId = currentSession.sessionId;

    // Filter transactions strictly for today's active session
    const sessionSales = salesHistory.filter(
      (s) => s.sessionId === activeSessionId
    );
    const sessionReturns = salesReturns.filter(
      (r) => r.sessionId === activeSessionId
    );
    const sessionExpenses = expenses.filter(
      (e) => e.sessionId === activeSessionId
    );

    // Cumulative totals for the whole business day
    const overall = computeFinancials(sessionSales, sessionReturns, sessionExpenses);

    // Morning Shift ("صباحي")
    const morningSales = sessionSales.filter((s) => (s.shiftType || 'صباحي') === 'صباحي');
    const morningReturns = sessionReturns.filter((r) => (r.shiftType || 'صباحي') === 'صباحي');
    const morningExpenses = sessionExpenses.filter((e) => (e.shiftType || 'صباحي') === 'صباحي');
    const morningMetrics = computeFinancials(morningSales, morningReturns, morningExpenses);

    // Evening Shift ("مسائي")
    const eveningSales = sessionSales.filter((s) => s.shiftType === 'مسائي');
    const eveningReturns = sessionReturns.filter((r) => r.shiftType === 'مسائي');
    const eveningExpenses = sessionExpenses.filter((e) => e.shiftType === 'مسائي');
    const eveningMetrics = computeFinancials(eveningSales, eveningReturns, eveningExpenses);

    return {
      ...overall,
      morningMetrics,
      eveningMetrics,
    };
  }, [salesHistory, salesReturns, expenses, currentSession, activeCashier, storeSettings]);

  // ==========================================
  // ITEM SALES AGGREGATION & SHIFT ACTIONS
  // ==========================================
  const getItemizedSales = (salesList) => {
    const itemMap = {};
    (salesList || []).forEach((sale) => {
      (sale.items || []).forEach((item) => {
        const key = item.product?.id || item.product?.name || item.name || 'item';
        const name = item.product?.name || item.name || 'منتج';
        const qty = Number(item.quantity) || 1;
        const effectivePrice = Number(item.unitPrice) || Number(item.price) || 0;
        const lineTotal = Math.max(0, (effectivePrice * qty) - (Number(item.discount) || 0));
        if (!itemMap[key]) {
          itemMap[key] = {
            id: key,
            name,
            quantity: 0,
            total: 0,
          };
        }
        itemMap[key].quantity += qty;
        itemMap[key].total += lineTotal;
      });
    });
    return Object.values(itemMap);
  };

  // Quick Action (X-Report): Shift Sales Preview without clearing counters
  const printXReport = () => {
    const itemized = getItemizedSales(dailyTreasury.sessionSales);
    const xReportData = {
      cashierName: activeCashier || storeSettings.cashierName,
      isManager: isManager,
      sessionId: currentSession.sessionId,
      openedAt: currentSession.openedAt,
      currentTime: new Date().toISOString(),
      directSales: dailyTreasury.directSales,
      totalDeliveryFees: dailyTreasury.totalDeliveryFees,
      salesReturns: dailyTreasury.salesReturnsTotal,
      collectedDeposits: dailyTreasury.collectedDeposits,
      dailyExpenses: dailyTreasury.dailyExpenses,
      electronicPaymentsTotal: dailyTreasury.electronicPaymentsTotal || 0,
      netCash: dailyTreasury.netCash,
      salesCount: dailyTreasury.salesCount,
      expensesCount: dailyTreasury.expensesCount,
      returnsCount: dailyTreasury.returnsCount,
      itemizedItems: itemized,
    };
    triggerPrint('xreport', xReportData);
  };

  // Shift Handover Receipt Print (72.1mm)
  const printShiftHandover = (shiftTypeToPrint = activeShiftType) => {
    const isMorning = shiftTypeToPrint === 'صباحي';
    const metrics = isMorning ? dailyTreasury.morningMetrics : dailyTreasury.eveningMetrics;
    const itemized = getItemizedSales(metrics.sessionSales);

    const handoverData = {
      shiftType: shiftTypeToPrint,
      cashierName: metrics.cashierName || activeCashier || storeSettings.cashierName,
      sessionId: currentSession.sessionId,
      openedAt: currentSession.openedAt,
      handoverTime: new Date().toISOString(),
      directSales: metrics.directSales,
      totalDeliveryFees: metrics.totalDeliveryFees,
      salesReturns: metrics.salesReturnsTotal,
      netDirectSales: metrics.netDirectSales,
      collectedDeposits: metrics.collectedDeposits,
      dailyExpenses: metrics.dailyExpenses,
      electronicPaymentsTotal: metrics.electronicPaymentsTotal || 0,
      netCash: metrics.netCash,
      salesCount: metrics.salesCount,
      expensesCount: metrics.expensesCount,
      returnsCount: metrics.returnsCount,
      itemizedItems: itemized,
    };

    triggerPrint('shift_handover', handoverData);
    playSound('success');
  };

  // Reprint past shift Z-Report
  const reprintShiftZReport = (shift) => {
    triggerPrint('zreport', {
      reportNo: shift.shiftNo || shift.reportNo || shift.id,
      sessionId: shift.sessionId,
      openedAt: shift.openedAt,
      closedAt: shift.closedAt,
      closedBy: shift.closedBy,
      directSales: shift.directSales,
      totalDeliveryFees: shift.totalDeliveryFees || 0,
      salesReturns: shift.salesReturns,
      collectedDeposits: shift.collectedDeposits,
      dailyExpenses: shift.dailyExpenses,
      electronicPaymentsTotal: shift.electronicPaymentsTotal || 0,
      netCash: shift.netCash,
      salesCount: shift.salesCount,
      expensesCount: shift.expensesCount,
      morningShift: shift.morningShift,
      eveningShift: shift.eveningShift,
      notes: shift.notes,
    });
  };

  // ==========================================
  // END-OF-DAY RESET & Z-REPORT
  // ==========================================
  const closeDayAndResetDrawer = (closingNotes = '') => {
    const closingTime = new Date().toISOString();
    const itemized = getItemizedSales(dailyTreasury.sessionSales);
    const cashier = activeCashier || storeSettings.cashierName;

    const zReport = {
      id: 'Z-' + Date.now(),
      reportNo: 'Z-' + new Date().toISOString().split('T')[0] + '-' + (zReportsHistory.length + 1),
      sessionId: currentSession.sessionId,
      openedAt: currentSession.openedAt,
      closedAt: closingTime,
      closedBy: cashier,
      directSales: dailyTreasury.directSales,
      totalDeliveryFees: dailyTreasury.totalDeliveryFees,
      salesReturns: dailyTreasury.salesReturnsTotal,
      collectedDeposits: dailyTreasury.collectedDeposits,
      dailyExpenses: dailyTreasury.dailyExpenses,
      electronicPaymentsTotal: dailyTreasury.electronicPaymentsTotal || 0,
      netCash: dailyTreasury.netCash,
      salesCount: dailyTreasury.salesCount,
      expensesCount: dailyTreasury.expensesCount,
      returnsCount: dailyTreasury.returnsCount,
      morningShift: dailyTreasury.morningMetrics,
      eveningShift: dailyTreasury.eveningMetrics,
      notes: closingNotes,
    };

    const shiftRecord = {
      id: 'SHIFT-' + Date.now(),
      shiftNo: zReport.reportNo,
      sessionId: currentSession.sessionId,
      openedAt: currentSession.openedAt,
      closedAt: closingTime,
      closedBy: cashier,
      directSales: dailyTreasury.directSales,
      totalDeliveryFees: dailyTreasury.totalDeliveryFees,
      salesReturns: dailyTreasury.salesReturnsTotal,
      netDirectSales: dailyTreasury.netDirectSales,
      collectedDeposits: dailyTreasury.collectedDeposits,
      dailyExpenses: dailyTreasury.dailyExpenses,
      electronicPaymentsTotal: dailyTreasury.electronicPaymentsTotal || 0,
      netCash: dailyTreasury.netCash,
      salesCount: dailyTreasury.salesCount,
      expensesCount: dailyTreasury.expensesCount,
      returnsCount: dailyTreasury.returnsCount,
      morningShift: dailyTreasury.morningMetrics,
      eveningShift: dailyTreasury.eveningMetrics,
      notes: closingNotes,
      itemizedItems: itemized,
    };

    const nextZReportsHistory = [zReport, ...zReportsHistory];
    const nextShiftHistory = [shiftRecord, ...shiftHistory];

    setZReportsHistory(nextZReportsHistory);
    setShiftHistory(nextShiftHistory);

    // Automatically trigger printing of the Daily Z-Report
    triggerPrint('zreport', zReport);

    // Reset today's active session
    const newSessionId = 'SESSION-' + Date.now();
    const nextSession = {
      sessionId: newSessionId,
      openedAt: new Date().toISOString(),
      closedAt: null,
    };
    setCurrentSession(nextSession);

    // Automatic Crash-Proof JSON Backup on every Z-Report close
    try {
      const backupNow = new Date();
      const pad = (n) => String(n).padStart(2, '0');
      const localDatePart = `${backupNow.getFullYear()}-${pad(backupNow.getMonth() + 1)}-${pad(backupNow.getDate())}`;
      const localTimePart = `${pad(backupNow.getHours())}-${pad(backupNow.getMinutes())}`;
      const autoFileName = `Meska_Zafran_ZBackup_${localDatePart}_${localTimePart}.json`;
      const autoBackupPayload = {
        version: '1.3',
        exportedAt: closingTime,
        autoBackupReason: `Z-Report ${zReport.reportNo}`,
        storeSettings,
        categories: cleanCategories,
        products,
        salesHistory,
        salesReturns,
        reservations,
        expenses,
        customersDirectory: customersDirectory || [],
        lastBackupAt: closingTime,
        zReportsHistory: nextZReportsHistory,
        shiftHistory: nextShiftHistory,
        userRole,
        activeCashier,
        currentSession: nextSession,
        productMovementResetAt,
        multiCarts: carts,
        activeShiftType,
      };
      setLastBackupAt(closingTime);

      if (
        typeof window !== 'undefined' &&
        window.electronAPI &&
        typeof window.electronAPI.saveAutoBackup === 'function'
      ) {
        window.electronAPI
          .saveAutoBackup(autoBackupPayload, autoFileName)
          .then((res) => {
            if (res && res.success) {
              showToast('تم إغلاق اليومية وحفظ نسخة احتياطية تلقائية في مجلد المستندات ✓', 'success');
            }
          })
          .catch((err) => console.warn('Auto backup failed:', err));
      } else if (typeof window !== 'undefined' && typeof document !== 'undefined') {
        // Web mode: trigger non-blocking automatic backup download slightly after Z-Report preview opens
        setTimeout(() => {
          try {
            const blob = new Blob([JSON.stringify(autoBackupPayload, null, 2)], {
              type: 'application/json',
            });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = autoFileName;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 2000);
            showToast('تم إغلاق اليومية وتنزيل نسخة احتياطية تلقائية ✓', 'success');
          } catch (e) {
            console.warn('Web auto backup download skipped:', e);
          }
        }, 450);
      }
    } catch (backupErr) {
      console.warn('Auto backup preparation failed:', backupErr);
    }

    playSound('success');
    return zReport;
  };

  // ==========================================
  // DELETE ARCHIVED SHIFT RECORD (MANAGER ONLY)
  // ==========================================
  const deleteShiftRecord = (shiftId, shiftNo, sessionId) => {
    setShiftHistory((prev) =>
      prev.filter((s) => s.id !== shiftId && (shiftNo ? s.shiftNo !== shiftNo : true))
    );

    setZReportsHistory((prev) =>
      prev.filter(
        (z) =>
          z.id !== shiftId &&
          (shiftNo ? z.reportNo !== shiftNo : true) &&
          (sessionId ? z.sessionId !== sessionId : true)
      )
    );

    // Clean up archived transactions tied to this closed session
    if (sessionId && sessionId !== currentSession.sessionId) {
      setSalesHistory((prev) => prev.filter((s) => s.sessionId !== sessionId));
      setSalesReturns((prev) => prev.filter((r) => r.sessionId !== sessionId));
      setExpenses((prev) => prev.filter((e) => e.sessionId !== sessionId));
    }

    playSound('remove');
  };

  // ==========================================
  // MANAGER & RESET PIN MANAGEMENT
  // ==========================================
  const verifyResetPin = (pin) => {
    return String(pin || '').trim() === String(storeSettings.resetPin || '9999').trim();
  };

  const updateManagerPin = (currentPin, newPin) => {
    const storedPin = storeSettings.managerPin || '1234';
    if (currentPin !== storedPin) {
      return { success: false, message: 'رمز المدير الحالي غير صحيح' };
    }
    if (!newPin || newPin.length < 4) {
      return { success: false, message: 'يجب أن يتكون الرمز الجديد من 4 أرقام على الأقل' };
    }
    setStoreSettings((prev) => ({
      ...prev,
      managerPin: String(newPin),
    }));
    return { success: true, message: 'تم تحديث رمز تأكيد المدير بنجاح' };
  };

  const updateResetPin = (currentManagerPin, newResetPin) => {
    const storedManagerPin = storeSettings.managerPin || '1234';
    if (String(currentManagerPin || '').trim() !== String(storedManagerPin).trim()) {
      return { success: false, message: 'رمز مرور المدير الحالي غير صحيح للتحقق من الصلاحية' };
    }
    if (!newResetPin || newResetPin.length < 4) {
      return { success: false, message: 'يجب أن يتكون رمز تصفير اليومية من 4 أرقام على الأقل' };
    }
    setStoreSettings((prev) => ({
      ...prev,
      resetPin: String(newResetPin),
    }));
    return { success: true, message: 'تم تحديث رمز تصفير اليومية المستقل بنجاح' };
  };

  // ==========================================
  // PRINT TRIGGER HELPER
  // ==========================================
  const triggerPrint = (type, data) => {
    setPrintJob({
      isOpen: true,
      type,
      data,
    });
  };

  const closePrintJob = () => {
    setPrintJob({
      isOpen: false,
      type: null,
      data: null,
    });
  };

  const directPrintReceipt = (sale) => {
    if (!sale) return;
    setDirectPrintSale(sale);
    setTimeout(() => {
      if (typeof window !== 'undefined' && window.electronAPI && typeof window.electronAPI.printSilent === 'function') {
        window.electronAPI.printSilent().finally(() => {
          setTimeout(() => setDirectPrintSale(null), 600);
        });
      } else {
        window.print();
        setTimeout(() => setDirectPrintSale(null), 600);
      }
    }, 80);
  };

  // ==========================================
  // BACKUP & RESTORE
  // ==========================================
  const exportSystemData = async () => {
    const timestamp = new Date().toISOString();
    setLastBackupAt(timestamp);

    const backup = {
      version: '1.3',
      exportedAt: timestamp,
      storeSettings,
      categories: cleanCategories,
      products,
      salesHistory,
      salesReturns,
      reservations,
      expenses,
      customersDirectory: customersDirectory || [],
      lastBackupAt: timestamp,
      zReportsHistory,
      shiftHistory,
      userRole,
      activeCashier,
      currentSession,
      productMovementResetAt,
      multiCarts: carts,
      activeShiftType,
    };

    // If running in Desktop App, use native Windows Save Dialog
    if (typeof window !== 'undefined' && window.electronAPI && typeof window.electronAPI.exportBackup === 'function') {
      try {
        const res = await window.electronAPI.exportBackup(backup);
        if (res && res.success) {
          playSound('success');
          return { success: true, filePath: res.filePath };
        } else if (res && res.canceled) {
          return { canceled: true };
        }
      } catch (e) {
        console.warn('Desktop backup save failed, falling back to browser download:', e);
      }
    }

    // Web Browser Fallback: standard automatic download
    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Meska_Zafran_Backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    playSound('success');
    return { success: true };
  };

  const importSystemData = async (jsonData) => {
    try {
      if (jsonData.storeSettings) setStoreSettings(jsonData.storeSettings);
      if (jsonData.categories) setCategories(jsonData.categories.filter((c) => c.id !== 'cat-all'));
      if (jsonData.products) setProducts(jsonData.products);
      if (jsonData.salesHistory) setSalesHistory(jsonData.salesHistory);
      if (jsonData.salesReturns) setSalesReturns(jsonData.salesReturns);
      if (jsonData.reservations) setReservations(jsonData.reservations);
      if (jsonData.expenses) setExpenses(jsonData.expenses);
      if (jsonData.customersDirectory) setCustomersDirectory(jsonData.customersDirectory);
      if (jsonData.lastBackupAt) setLastBackupAt(jsonData.lastBackupAt);
      if (jsonData.zReportsHistory) setZReportsHistory(jsonData.zReportsHistory);
      if (jsonData.shiftHistory) setShiftHistory(jsonData.shiftHistory);
      if (jsonData.userRole) setUserRole(jsonData.userRole);
      if (jsonData.activeCashier) setActiveCashier(jsonData.activeCashier);
      if (jsonData.currentSession) setCurrentSession(jsonData.currentSession);
      if (jsonData.productMovementResetAt !== undefined) setProductMovementResetAt(jsonData.productMovementResetAt);
      if (jsonData.multiCarts) setCarts(jsonData.multiCarts);
      if (jsonData.activeShiftType) setActiveShiftType(jsonData.activeShiftType);

      // If running in Desktop App, mirror all imported data directly to atomic disk database
      if (typeof window !== 'undefined' && window.electronAPI && typeof window.electronAPI.saveBatchToDisk === 'function') {
        const batch = {
          mz_settings: jsonData.storeSettings,
          mz_categories: jsonData.categories,
          mz_products: jsonData.products,
          mz_sales_history: jsonData.salesHistory,
          mz_sales_returns: jsonData.salesReturns,
          mz_reservations: jsonData.reservations,
          mz_expenses: jsonData.expenses,
          mz_customers_directory: jsonData.customersDirectory,
          mz_last_backup_at: jsonData.lastBackupAt,
          mz_zreports: jsonData.zReportsHistory,
          mz_shift_history: jsonData.shiftHistory,
          mz_user_role: jsonData.userRole,
          mz_active_cashier: jsonData.activeCashier,
          mz_current_session: jsonData.currentSession,
          mz_product_movement_reset_at: jsonData.productMovementResetAt,
          mz_multi_carts: jsonData.multiCarts,
          mz_active_shift_type: jsonData.activeShiftType,
        };
        await window.electronAPI.saveBatchToDisk(batch);
      }

      playSound('success');
      return true;
    } catch (err) {
      console.error('Import failed', err);
      return false;
    }
  };

  const resetToFactoryDefaults = () => {
    setCategories(DEFAULT_CATEGORIES);
    setProducts(DEFAULT_PRODUCTS);
    setStoreSettings(DEFAULT_STORE_SETTINGS);
    setReservations(INITIAL_RESERVATIONS);
    setExpenses(INITIAL_EXPENSES);
    setPresetExpenses(DEFAULT_PRESET_EXPENSES);
    setExpenseCategories(DEFAULT_EXPENSE_CATEGORIES);
    setReservationStaffList(DEFAULT_RESERVATION_STAFF);
    setSalesHistory([]);
    setSalesReturns([]);
    setShiftHistory([]);
    setUserRole('cashier');
    setActiveCashier('كاشير 1');
    setCarts([{ id: 'cart-1', name: 'فاتورة 1', items: [] }]);
    setActiveCartId('cart-1');
    setProductMovementResetAt(null);
    setCurrentSession({
      sessionId: 'SESSION-' + Date.now(),
      openedAt: new Date().toISOString(),
      closedAt: null,
    });
    playSound('warning');
  };

  // ==========================================
  // CONTEXT VALUE
  // ==========================================
  const value = {
    // Boutique Brand & Global Data
    storeSettings,
    setStoreSettings,
    updateManagerPin,
    userRole,
    setUserRole,
    isManager,
    switchRole,
    activeCashier,
    setActiveCashier,
    cashierProfiles,

    // Product & Category Management
    categories,
    cleanCategories,
    addCategory,
    updateCategory,
    deleteCategory,
    reorderCategories,
    products,
    activeCategory,
    setActiveCategory,
    searchQuery,
    setSearchQuery,
    categoriesScale,
    setCategoriesScale,
    productsScale,
    setProductsScale,
    gridScale,
    setGridScale,
    addProduct,
    updateProduct,
    deleteProduct,
    reorderProducts,
    updateProductDetails,
    toggleProductAvailability,

    // Multi-Cart & Hold Orders
    carts: safeCarts,
    activeCartId,
    activeCart,
    switchCart,
    addNewCart,
    removeCart,

    // Active Cart Operations (Backwards-compatible)
    cart,
    addToCart,
    updateItemQuantity,
    setCartItemTotalAmount,
    removeFromCart,
    clearCart,
    setCartDeliveryFee,
    overrideCartItemPrice,
    applyCartItemDiscount,
    cartSummary,

    // Sales & Checkout
    completeSale,
    salesHistory,
    saleToEdit,
    openEditSaleModal,
    closeEditSaleModal,
    updateSalePaymentMethod,

    // Sales Returns
    salesReturns,
    addSalesReturn,

    // Reservations
    reservations,
    addReservation,
    updateReservation,
    updateReservationStatus,
    deliverReservationAndCollectBalance,
    deleteReservation,
    reservationStaffList,
    addReservationStaff,
    updateReservationStaff,
    deleteReservationStaff,
    resetReservationStaff,

    // Expenses
    expenses,
    addExpense,
    updateExpense,
    deleteExpense,
    undoExpense,
    printCombinedExpenses,

    // Preset / Frequent Expenses (الصرفيات المعتادة)
    presetExpenses,
    addPresetExpense,
    updatePresetExpense,
    deletePresetExpense,
    resetPresetExpenses,

    // Dynamic Expense Categories (تصنيفات الصرفيات)
    expenseCategories,
    addExpenseCategory,
    updateExpenseCategory,
    deleteExpenseCategory,
    resetExpenseCategories,

    // Treasury, Shifts & Z-Report
    currentSession,
    dailyTreasury,
    activeShiftType,
    setActiveShiftType,
    switchShift,
    printShiftHandover,
    closeDayAndResetDrawer,
    zReportsHistory,
    shiftHistory,
    setShiftHistory,
    printXReport,
    reprintShiftZReport,
    deleteShiftRecord,

    // Printing
    printJob,
    triggerPrint,
    closePrintJob,
    directPrintSale,
    setDirectPrintSale,
    directPrintReceipt,

    // Security PIN Management
    verifyManagerPin,
    verifyResetPin,
    updateResetPin,

    // Product Movement Statistical Cycle
    productMovementResetAt,
    resetProductMovement,

    // System Utilities
    playSound,
    exportSystemData,
    importSystemData,
    resetToFactoryDefaults,

    // Crash Recovery & Real-Time Persistence
    sessionRestoredNotice,
    setSessionRestoredNotice,

    // Toast Notifications & Shift Change Notice
    toast,
    setToast,
    showToast,
    shiftNotice,
    setShiftNotice,
    isSingleInvoiceShiftOverride,
    setIsSingleInvoiceShiftOverride,

    // Customers Directory (سجل الزبائن الدائمين)
    customersDirectory,
    setCustomersDirectory,
    upsertCustomer,
    deleteCustomer,

    // Backup & Urgency Monitoring
    lastBackupAt,
    setLastBackupAt,
    urgentReservationsCount,
  };

  return <POSContext.Provider value={value}>{children}</POSContext.Provider>;
}

export function usePOS() {
  const context = useContext(POSContext);
  if (!context) {
    throw new Error('usePOS must be used within a POSProvider');
  }
  return context;
}
