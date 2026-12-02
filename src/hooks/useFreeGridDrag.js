import { useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react';

/**
 * Resolves each item in a category to a unique (row, col) cell in a 2D grid
 * (Android Home Screen / Windows Desktop style free-placement).
 * - Preserves every item's saved `gridPos: { row, col }` whenever valid & unoccupied.
 * - Auto-places new or out-of-bounds items into the first free cell in reading order.
 */
export function resolveFreeGridLayout(items, colCount) {
  const safeCols = Math.max(1, colCount || 4);
  const occupied = new Set();
  const placements = new Map(); // id -> { row, col }
  const unplaced = [];

  // Pass 1: Place items that already have a saved valid gridPos
  for (const item of items) {
    const pos = item.gridPos;
    if (
      pos &&
      Number.isInteger(pos.row) &&
      Number.isInteger(pos.col) &&
      pos.row >= 0 &&
      pos.col >= 0 &&
      pos.col < safeCols
    ) {
      const key = `${pos.row}:${pos.col}`;
      if (!occupied.has(key)) {
        occupied.add(key);
        placements.set(item.id, { row: pos.row, col: pos.col });
        continue;
      }
    }
    unplaced.push(item);
  }

  // Pass 2: Place remaining items into the earliest open slots (row-major)
  let scanRow = 0;
  let scanCol = 0;
  for (const item of unplaced) {
    while (occupied.has(`${scanRow}:${scanCol}`)) {
      scanCol += 1;
      if (scanCol >= safeCols) {
        scanCol = 0;
        scanRow += 1;
      }
    }
    const key = `${scanRow}:${scanCol}`;
    occupied.add(key);
    placements.set(item.id, { row: scanRow, col: scanCol });
    scanCol += 1;
    if (scanCol >= safeCols) {
      scanCol = 0;
      scanRow += 1;
    }
  }

  // Build reverse lookup cellKey -> item
  const cellToItem = new Map();
  let maxRow = 0;
  for (const item of items) {
    const pos = placements.get(item.id);
    if (pos) {
      cellToItem.set(`${pos.row}:${pos.col}`, item);
      if (pos.row > maxRow) maxRow = pos.row;
    }
  }

  return { placements, cellToItem, maxRow };
}

/**
 * Android Launcher / Windows Desktop Free-Placement 2D Grid Drag Hook
 * - Drag ANY item and drop it into ANY empty cell (row, col) on the grid!
 * - Drop onto an occupied cell to cleanly swap places with that item!
 * - Drop onto a different Category Tab to move the item to that category!
 * - Works smoothly with Mouse (quick drag >= 12px OR long-press) and Touch (340ms hold).
 * - 60fps floating ghost card via direct DOM transform + FLIP glide on swap/move.
 */
export function useFreeGridDrag({
  items,
  getId,
  disabled = false,
  isArrangeMode = false,
  setIsArrangeMode,
  onEnterArrangeMode,
  onDropCell, // (draggedItem, targetRow, targetCol) => void
  scrollContainerRef = null,
  onHoverExternalTarget = null,
  onDropExternalTarget = null,
  holdDurationMs = 340,
}) {
  const [dragState, setDragState] = useState(null); // { id, item, width, height, initialX, initialY }
  const [hoveredCell, setHoveredCell] = useState(null); // { row, col } | null
  const [hoveredExternalTarget, setHoveredExternalTarget] = useState(null);

  const itemRefs = useRef(new Map());
  const cellRefs = useRef(new Map()); // "row:col" -> HTMLElement
  const prevRectsRef = useRef(new Map());
  const ghostRef = useRef(null);

  // Latest prop refs to avoid stale closures inside window listeners
  const getIdRef = useRef(getId);
  getIdRef.current = getId;
  const isArrangeModeRef = useRef(isArrangeMode);
  isArrangeModeRef.current = isArrangeMode;
  const setIsArrangeModeRef = useRef(setIsArrangeMode);
  setIsArrangeModeRef.current = setIsArrangeMode;
  const onEnterArrangeModeRef = useRef(onEnterArrangeMode);
  onEnterArrangeModeRef.current = onEnterArrangeMode;
  const onDropCellRef = useRef(onDropCell);
  onDropCellRef.current = onDropCell;
  const onHoverExternalRef = useRef(onHoverExternalTarget);
  onHoverExternalRef.current = onHoverExternalTarget;
  const onDropExternalRef = useRef(onDropExternalTarget);
  onDropExternalRef.current = onDropExternalTarget;
  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;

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
    hoveredCell: null,
    externalTarget: null,
    autoScrollRaf: null,
  });

  const suppressClickUntilRef = useRef(0);

  const registerItem = useCallback((id) => {
    return (node) => {
      if (node) itemRefs.current.set(id, node);
      else itemRefs.current.delete(id);
    };
  }, []);

  const registerCell = useCallback((row, col) => {
    const key = `${row}:${col}`;
    return (node) => {
      if (node) cellRefs.current.set(key, node);
      else cellRefs.current.delete(key);
    };
  }, []);

  const snapshotRects = useCallback(() => {
    const map = new Map();
    itemRefs.current.forEach((el, id) => {
      if (el && el.isConnected) {
        map.set(id, el.getBoundingClientRect());
      }
    });
    prevRectsRef.current = map;
  }, []);

  // FLIP glide whenever items move to new grid coordinates
  const layoutKey = items
    .map((it) => `${getId(it)}@${it.gridPos ? `${it.gridPos.row},${it.gridPos.col}` : 'auto'}`)
    .join('|');

  useLayoutEffect(() => {
    const prevRects = prevRectsRef.current;
    if (!prevRects || prevRects.size === 0) return;
    prevRectsRef.current = new Map();

    const animatedEls = [];
    itemRefs.current.forEach((el, id) => {
      if (!el || !el.isConnected) return;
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
    document.body.getBoundingClientRect();

    animatedEls.forEach((el) => {
      el.style.transition = 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)';
      el.style.transform = '';
    });

    const timer = setTimeout(() => {
      animatedEls.forEach((el) => {
        if (el && el.isConnected) {
          el.style.transition = '';
        }
      });
    }, 280);

    return () => clearTimeout(timer);
  }, [layoutKey]);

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
      ghostRef.current.style.transform = `translate3d(${x}px, ${y}px, 0) scale(1.05) rotate(-1deg)`;
    }
  }, []);

  const detectTargets = useCallback((clientX, clientY) => {
    const s = sessionRef.current;
    if (s.phase !== 'dragging') return;

    // 1. Check external category drop tabs first
    if (onHoverExternalRef.current) {
      const extTarget = onHoverExternalRef.current(clientX, clientY, s.item);
      const prevExtKey = s.externalTarget?.id ?? null;
      const nextExtKey = extTarget?.id ?? null;
      if (prevExtKey !== nextExtKey) {
        s.externalTarget = extTarget;
        setHoveredExternalTarget(extTarget);
      }
      if (extTarget) {
        if (s.hoveredCell !== null) {
          s.hoveredCell = null;
          setHoveredCell(null);
        }
        return;
      }
    }

    // 2. Hit-test 2D grid cells using exact viewport rects (100% RTL-safe!)
    // Use ghost center (feels most natural when aligning a big card into a grid cell)
    const ghostCenterX = clientX - s.offsetX + s.width / 2;
    const ghostCenterY = clientY - s.offsetY + s.height / 2;

    let matched = null;
    let fallbackClosest = null;
    let fallbackDist = Infinity;

    cellRefs.current.forEach((el, key) => {
      if (!el || !el.isConnected) return;
      const rect = el.getBoundingClientRect();
      // Exact hit under pointer first
      if (
        clientX >= rect.left &&
        clientX <= rect.right &&
        clientY >= rect.top &&
        clientY <= rect.bottom
      ) {
        const [r, c] = key.split(':').map(Number);
        matched = { row: r, col: c };
        return;
      }
      // Also track closest cell center to ghost center (within 1 cell radius) for smooth gap snapping
      if (!matched) {
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const d = Math.hypot(ghostCenterX - cx, ghostCenterY - cy);
        if (d < fallbackDist && d < Math.max(rect.width, rect.height) * 0.72) {
          fallbackDist = d;
          const [r, c] = key.split(':').map(Number);
          fallbackClosest = { row: r, col: c };
        }
      }
    });

    const nextCell = matched || fallbackClosest;
    const prevKey = s.hoveredCell ? `${s.hoveredCell.row}:${s.hoveredCell.col}` : null;
    const nextKey = nextCell ? `${nextCell.row}:${nextCell.col}` : null;

    if (prevKey !== nextKey) {
      s.hoveredCell = nextCell;
      setHoveredCell(nextCell);
    }
  }, []);

  const startAutoScrollLoop = useCallback(() => {
    stopAutoScroll();
    const step = () => {
      const s = sessionRef.current;
      if (s.phase !== 'dragging') return;
      const container = scrollContainerRef?.current;
      if (container) {
        const rect = container.getBoundingClientRect();
        const edgeThreshold = 60;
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
          detectTargets(s.lastClientX, s.lastClientY);
        }
      }
      s.autoScrollRaf = requestAnimationFrame(step);
    };
    sessionRef.current.autoScrollRaf = requestAnimationFrame(step);
  }, [scrollContainerRef, stopAutoScroll, detectTargets]);

  const activateDrag = useCallback(
    (enteredViaLongPress = false) => {
      const s = sessionRef.current;
      if (s.phase !== 'pending' || !s.el) return;

      clearHoldTimer();
      s.phase = 'dragging';
      s.externalTarget = null;
      s.hoveredCell = null;
      suppressClickUntilRef.current = performance.now() + 600;

      const rect = s.el.getBoundingClientRect();
      s.width = rect.width;
      s.height = rect.height;
      s.offsetX = s.lastClientX - rect.left;
      s.offsetY = s.lastClientY - rect.top;

      if (enteredViaLongPress && !isArrangeModeRef.current && setIsArrangeModeRef.current) {
        setIsArrangeModeRef.current(true);
        onEnterArrangeModeRef.current?.();
      }

      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        try {
          navigator.vibrate(enteredViaLongPress ? 24 : 12);
        } catch {}
      }

      setHoveredExternalTarget(null);
      setHoveredCell(null);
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
      const targetCell = s.hoveredCell;

      s.phase = 'idle';
      s.pointerId = null;
      s.item = null;
      s.id = null;
      s.el = null;
      s.externalTarget = null;
      s.hoveredCell = null;

      document.body.style.userSelect = '';
      document.body.style.cursor = '';

      if (wasDragging) {
        suppressClickUntilRef.current = performance.now() + 300;
        setDragState(null);
        setHoveredExternalTarget(null);
        setHoveredCell(null);

        if (!isCancel && droppedItem) {
          if (extTarget && onDropExternalRef.current) {
            onDropExternalRef.current(droppedItem, extTarget);
          } else if (targetCell && onDropCellRef.current) {
            snapshotRects();
            onDropCellRef.current(droppedItem, targetCell.row, targetCell.col);
            if (typeof navigator !== 'undefined' && navigator.vibrate) {
              try {
                navigator.vibrate(10);
              } catch {}
            }
          }
        }
      }
    },
    [clearHoldTimer, stopAutoScroll, snapshotRects]
  );

  useEffect(() => {
    const handlePointerMove = (e) => {
      const s = sessionRef.current;
      if (s.phase === 'idle' || e.pointerId !== s.pointerId) return;

      s.lastClientX = e.clientX;
      s.lastClientY = e.clientY;

      if (s.phase === 'pending') {
        const dist = Math.hypot(e.clientX - s.startX, e.clientY - s.startY);
        if (isArrangeModeRef.current) {
          if (dist >= 5) {
            e.preventDefault?.();
            activateDrag(false);
          }
        } else if (e.pointerType === 'mouse') {
          if (dist >= 12) {
            e.preventDefault?.();
            activateDrag(false);
          }
        } else {
          if (dist > 8) {
            finishDragSession(true);
          }
        }
        return;
      }

      if (s.phase === 'dragging') {
        e.preventDefault?.();
        updateGhostPosition(e.clientX, e.clientY);
        detectTargets(e.clientX, e.clientY);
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
  }, [activateDrag, finishDragSession, updateGhostPosition, detectTargets]);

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
      if (e.pointerType === 'mouse' && e.button !== 0) return;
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
    hoveredCell,
    hoveredExternalTarget,
    ghostRef,
    registerItem,
    registerCell,
    snapshotRects,
    handleItemPointerDown,
    shouldSuppressClick,
    isDragging: Boolean(dragState),
    draggedId: dragState?.id ?? null,
  };
}
