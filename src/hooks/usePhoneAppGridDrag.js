import { useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react';

/**
 * Phone-App Style Grid Drag-and-Drop Hook (iOS / Android Home Screen feel)
 * - Works seamlessly with BOTH Mouse and Touch via unified Pointer Events
 * - Long-press (~340ms) enters Arrange/Jiggle Mode and immediately lifts the card
 * - Once in Arrange Mode, dragging begins smoothly on small pointer movement (5px)
 * - Floating lifted ghost follows cursor/finger at 60fps via direct DOM transform
 * - Smooth FLIP layout transitions make neighboring cards glide out of the way in real time
 * - Optional external drop target detection (e.g., dropping a product onto a category tab)
 */
export function usePhoneAppGridDrag({
  items,
  getId,
  onReorder,
  disabled = false,
  isArrangeMode = false,
  setIsArrangeMode,
  onEnterArrangeMode,
  scrollContainerRef = null,
  onHoverExternalTarget = null,
  onDropExternalTarget = null,
  holdDurationMs = 340,
}) {
  const [dragState, setDragState] = useState(null); // { id, item, width, height, initialX, initialY, externalTarget }
  const [hoveredExternalTarget, setHoveredExternalTarget] = useState(null);

  const itemRefs = useRef(new Map());
  const prevRectsRef = useRef(new Map());
  const ghostRef = useRef(null);

  // Latest prop refs to avoid stale closures inside window pointer listeners
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const getIdRef = useRef(getId);
  getIdRef.current = getId;
  const onReorderRef = useRef(onReorder);
  onReorderRef.current = onReorder;
  const isArrangeModeRef = useRef(isArrangeMode);
  isArrangeModeRef.current = isArrangeMode;
  const setIsArrangeModeRef = useRef(setIsArrangeMode);
  setIsArrangeModeRef.current = setIsArrangeMode;
  const onEnterArrangeModeRef = useRef(onEnterArrangeMode);
  onEnterArrangeModeRef.current = onEnterArrangeMode;
  const onHoverExternalRef = useRef(onHoverExternalTarget);
  onHoverExternalRef.current = onHoverExternalTarget;
  const onDropExternalRef = useRef(onDropExternalTarget);
  onDropExternalRef.current = onDropExternalTarget;
  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;

  // Mutable drag session state (kept in ref for 60fps pointermove without React re-renders)
  const sessionRef = useRef({
    phase: 'idle', // 'idle' | 'pending' | 'dragging'
    pointerId: null,
    item: null,
    id: null,
    el: null,
    startX: 0,
    startY: 0,
    lastClientX: 0,
    lastClientY: 0,
    offsetX: 0,
    offsetY: 0,
    width: 0,
    height: 0,
    holdTimer: null,
    lastSwapAt: 0,
    externalTarget: null,
    autoScrollRaf: null,
  });

  // Suppress click right after a drag or long-press pickup so we never accidentally add to cart
  const suppressClickUntilRef = useRef(0);

  const registerItem = useCallback((id) => {
    return (node) => {
      if (node) {
        itemRefs.current.set(id, node);
      } else {
        itemRefs.current.delete(id);
      }
    };
  }, []);

  // Snapshot all current card positions right before a reorder so FLIP can animate smoothly
  const snapshotRects = useCallback(() => {
    const map = new Map();
    itemRefs.current.forEach((el, id) => {
      if (el && el.isConnected) {
        map.set(id, el.getBoundingClientRect());
      }
    });
    prevRectsRef.current = map;
  }, []);

  // Smooth FLIP Animation whenever item order changes
  const orderKey = items.map((item) => getId(item)).join('|');
  useLayoutEffect(() => {
    const prevRects = prevRectsRef.current;
    if (!prevRects || prevRects.size === 0) return;
    prevRectsRef.current = new Map();

    const activeDragId = sessionRef.current.phase === 'dragging' ? sessionRef.current.id : null;
    const animatedEls = [];

    itemRefs.current.forEach((el, id) => {
      if (!el || !el.isConnected || id === activeDragId) return;
      const oldRect = prevRects.get(id);
      if (!oldRect) return;
      const newRect = el.getBoundingClientRect();
      const dx = oldRect.left - newRect.left;
      const dy = oldRect.top - newRect.top;

      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
        el.style.transition = 'none';
        el.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
        animatedEls.push(el);
      }
    });

    if (animatedEls.length === 0) return;

    // Force single batch reflow before enabling GPU transition back to identity
    document.body.getBoundingClientRect();

    animatedEls.forEach((el) => {
      el.style.transition = 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)';
      el.style.transform = '';
    });

    const cleanupTimer = setTimeout(() => {
      animatedEls.forEach((el) => {
        if (el && el.isConnected) {
          el.style.transition = '';
        }
      });
    }, 280);

    return () => clearTimeout(cleanupTimer);
  }, [orderKey]);

  const stopAutoScroll = useCallback(() => {
    if (sessionRef.current.autoScrollRaf) {
      cancelAnimationFrame(sessionRef.current.autoScrollRaf);
      sessionRef.current.autoScrollRaf = null;
    }
  }, []);

  const clearHoldTimer = useCallback(() => {
    if (sessionRef.current.holdTimer) {
      clearTimeout(sessionRef.current.holdTimer);
      sessionRef.current.holdTimer = null;
    }
  }, []);

  const updateGhostPosition = useCallback((clientX, clientY) => {
    const s = sessionRef.current;
    const x = clientX - s.offsetX;
    const y = clientY - s.offsetY;
    if (ghostRef.current) {
      ghostRef.current.style.transform = `translate3d(${x}px, ${y}px, 0) scale(1.05) rotate(-1.2deg)`;
    }
  }, []);

  const performHitTestAndSwap = useCallback(
    (clientX, clientY) => {
      const s = sessionRef.current;
      if (s.phase !== 'dragging') return;

      // 1. Check external drop target (e.g. Category Tabs) first
      if (onHoverExternalRef.current) {
        const extTarget = onHoverExternalRef.current(clientX, clientY, s.item);
        const prevKey = s.externalTarget?.id ?? s.externalTarget ?? null;
        const nextKey = extTarget?.id ?? extTarget ?? null;
        if (prevKey !== nextKey) {
          s.externalTarget = extTarget;
          setHoveredExternalTarget(extTarget);
        }
        if (extTarget) {
          return; // Pause intra-grid swapping while hovering an external drop target
        }
      }

      // 2. Hysteresis cooldown prevents rapid back-and-forth flicker between two adjacent cells
      const now = performance.now();
      if (now - s.lastSwapAt < 130) return;

      // 3. Find sibling card under pointer
      let targetId = null;
      itemRefs.current.forEach((el, id) => {
        if (targetId || id === s.id || !el || !el.isConnected) return;
        const rect = el.getBoundingClientRect();
        // Slight 6px inset feels cleaner and avoids edge oscillation
        const padX = Math.min(8, rect.width * 0.12);
        const padY = Math.min(8, rect.height * 0.12);
        if (
          clientX >= rect.left + padX &&
          clientX <= rect.right - padX &&
          clientY >= rect.top + padY &&
          clientY <= rect.bottom - padY
        ) {
          targetId = id;
        }
      });

      if (!targetId) return;

      const list = itemsRef.current;
      const fromIndex = list.findIndex((it) => getIdRef.current(it) === s.id);
      const toIndex = list.findIndex((it) => getIdRef.current(it) === targetId);

      if (fromIndex !== -1 && toIndex !== -1 && fromIndex !== toIndex) {
        snapshotRects();
        s.lastSwapAt = now;
        onReorderRef.current(fromIndex, toIndex);
        if (typeof navigator !== 'undefined' && navigator.vibrate) {
          try {
            navigator.vibrate(8);
          } catch {}
        }
      }
    },
    [snapshotRects]
  );

  const startAutoScrollLoop = useCallback(() => {
    stopAutoScroll();
    const step = () => {
      const s = sessionRef.current;
      if (s.phase !== 'dragging') return;
      const container = scrollContainerRef?.current;
      if (container) {
        const rect = container.getBoundingClientRect();
        const edgeThreshold = 58;
        const distTop = s.lastClientY - rect.top;
        const distBottom = rect.bottom - s.lastClientY;

        let delta = 0;
        if (distTop >= 0 && distTop < edgeThreshold) {
          delta = -Math.ceil(((edgeThreshold - distTop) / edgeThreshold) * 11);
        } else if (distBottom >= 0 && distBottom < edgeThreshold) {
          delta = Math.ceil(((edgeThreshold - distBottom) / edgeThreshold) * 11);
        }

        if (delta !== 0) {
          container.scrollTop += delta;
          performHitTestAndSwap(s.lastClientX, s.lastClientY);
        }
      }
      s.autoScrollRaf = requestAnimationFrame(step);
    };
    sessionRef.current.autoScrollRaf = requestAnimationFrame(step);
  }, [scrollContainerRef, stopAutoScroll, performHitTestAndSwap]);

  const activateDrag = useCallback(
    (enteredViaLongPress = false) => {
      const s = sessionRef.current;
      if (s.phase !== 'pending' || !s.el) return;

      clearHoldTimer();
      s.phase = 'dragging';
      s.externalTarget = null;
      suppressClickUntilRef.current = performance.now() + 600;

      const rect = s.el.getBoundingClientRect();
      s.width = rect.width;
      s.height = rect.height;
      s.offsetX = s.lastClientX - rect.left;
      s.offsetY = s.lastClientY - rect.top;

      if (enteredViaLongPress && !isArrangeModeRef.current && setIsArrangeModeRef.current) {
        setIsArrangeModeRef.current(true);
        if (onEnterArrangeModeRef.current) {
          onEnterArrangeModeRef.current();
        }
      }

      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        try {
          navigator.vibrate(enteredViaLongPress ? 24 : 12);
        } catch {}
      }

      setHoveredExternalTarget(null);
      setDragState({
        id: s.id,
        item: s.item,
        width: rect.width,
        height: rect.height,
        initialX: s.lastClientX - s.offsetX,
        initialY: s.lastClientY - s.offsetY,
      });

      document.body.style.userSelect = 'none';
      document.body.style.cursor = 'grabbing';

      startAutoScrollLoop();
    },
    [clearHoldTimer, startAutoScrollLoop]
  );

  const finishDragSession = useCallback(
    (isCancel = false) => {
      const s = sessionRef.current;
      clearHoldTimer();
      stopAutoScroll();

      const wasDragging = s.phase === 'dragging';
      const droppedItem = s.item;
      const extTarget = s.externalTarget;

      s.phase = 'idle';
      s.pointerId = null;
      s.item = null;
      s.id = null;
      s.el = null;
      s.externalTarget = null;

      document.body.style.userSelect = '';
      document.body.style.cursor = '';

      if (wasDragging) {
        suppressClickUntilRef.current = performance.now() + 300;
        setDragState(null);
        setHoveredExternalTarget(null);

        if (!isCancel && extTarget && droppedItem && onDropExternalRef.current) {
          onDropExternalRef.current(droppedItem, extTarget);
        }
      }
    },
    [clearHoldTimer, stopAutoScroll]
  );

  // Global window pointer listeners for smooth cross-boundary dragging
  useEffect(() => {
    const handlePointerMove = (e) => {
      const s = sessionRef.current;
      if (s.phase === 'idle' || e.pointerId !== s.pointerId) return;

      s.lastClientX = e.clientX;
      s.lastClientY = e.clientY;

      if (s.phase === 'pending') {
        const dist = Math.hypot(e.clientX - s.startX, e.clientY - s.startY);
        if (isArrangeModeRef.current) {
          // Already in Phone-App Arrange Mode: start dragging after 5px move
          if (dist >= 5) {
            e.preventDefault?.();
            activateDrag(false);
          }
        } else if (e.pointerType === 'mouse') {
          // Desktop mouse: dragging >= 14px immediately lifts the card (quick drag)
          // while normal clicks (< 14px) add to cart with 0ms delay
          if (dist >= 14) {
            e.preventDefault?.();
            activateDrag(false);
          }
        } else {
          // Touch/Pen: if finger moves > 8px before hold completes, user is scrolling -> cancel hold
          if (dist > 8) {
            finishDragSession(true);
          }
        }
        return;
      }

      if (s.phase === 'dragging') {
        e.preventDefault?.();
        updateGhostPosition(e.clientX, e.clientY);
        performHitTestAndSwap(e.clientX, e.clientY);
      }
    };

    const handlePointerUp = (e) => {
      const s = sessionRef.current;
      if (s.phase === 'idle' || e.pointerId !== s.pointerId) return;
      finishDragSession(false);
    };

    const handlePointerCancel = (e) => {
      const s = sessionRef.current;
      if (s.phase === 'idle' || e.pointerId !== s.pointerId) return;
      finishDragSession(true);
    };

    // Prevent touch scrolling once actively dragging
    const handleTouchMove = (e) => {
      if (sessionRef.current.phase === 'dragging') {
        e.preventDefault();
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: false });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerCancel);
    window.addEventListener('touchmove', handleTouchMove, { passive: false });

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
      window.removeEventListener('touchmove', handleTouchMove);
    };
  }, [activateDrag, finishDragSession, updateGhostPosition, performHitTestAndSwap]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      clearHoldTimer();
      stopAutoScroll();
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
    };
  }, [clearHoldTimer, stopAutoScroll]);

  const handleItemPointerDown = useCallback(
    (e, item) => {
      if (disabledRef.current) return;
      // Ignore right-click / middle-click
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      // Ignore clicks on nested interactive buttons (edit/delete)
      if (e.target.closest('[data-no-drag="true"]')) return;

      const id = getIdRef.current(item);
      const el = itemRefs.current.get(id) || e.currentTarget;
      const s = sessionRef.current;

      clearHoldTimer();
      s.phase = 'pending';
      s.pointerId = e.pointerId;
      s.item = item;
      s.id = id;
      s.el = el;
      s.startX = e.clientX;
      s.startY = e.clientY;
      s.lastClientX = e.clientX;
      s.lastClientY = e.clientY;

      if (!isArrangeModeRef.current) {
        // Long-press (~340ms) enters phone-app Arrange Mode and lifts the card immediately
        s.holdTimer = setTimeout(() => {
          activateDrag(true);
        }, holdDurationMs);
      }
    },
    [activateDrag, clearHoldTimer, holdDurationMs]
  );

  const shouldSuppressClick = useCallback(() => {
    return performance.now() < suppressClickUntilRef.current;
  }, []);

  return {
    dragState,
    hoveredExternalTarget,
    ghostRef,
    registerItem,
    handleItemPointerDown,
    shouldSuppressClick,
    isDragging: Boolean(dragState),
    draggedId: dragState?.id ?? null,
  };
}
