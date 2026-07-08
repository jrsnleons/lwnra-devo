"use client";

import React, { useState, useEffect, useRef } from 'react';
import { X } from 'lucide-react';

interface SwipeableDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  hasPeekState?: boolean;
  children: React.ReactNode;
  className?: string;
  wrapperClassName?: string;
  showCloseButton?: boolean;
}

export default function SwipeableDrawer({
  isOpen,
  onClose,
  hasPeekState = false,
  children,
  className = "",
  wrapperClassName = "lg:hidden",
  showCloseButton = true,
}: SwipeableDrawerProps) {
  const [isMounted, setIsMounted] = useState(false);
  const [isAnimatingIn, setIsAnimatingIn] = useState(false);
  const [snapState, setSnapState] = useState<'closed' | 'peek' | 'expanded'>('closed');

  const drawerRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);

  const dragStartY = useRef(0);
  const dragStartX = useRef(0);
  const dragStartTranslateY = useRef(0);
  const dragStartScrollTop = useRef(0);
  const isDragging = useRef(false);
  const isDirectionLocked = useRef<'vertical' | 'horizontal' | null>(null);

  const totalHeight = useRef(350); // Default fallback
  const peekHeight = useRef(200);  // Default fallback
  const currentTranslateY = useRef(0);

  // Render reads these (not the refs) so the inline transform stays a pure
  // function of state. The refs above are the source of truth for imperative
  // (drag/snap) updates; this state mirrors them for paint after measurement.
  const [measured, setMeasured] = useState({ total: 350, peek: 200 });

  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Helper to find the nearest scrollable parent
  const getScrollParent = (node: HTMLElement | null): HTMLElement | null => {
    if (!node || node === drawerRef.current) return null;
    const style = window.getComputedStyle(node);
    const overflowY = style.overflowY;
    const isScrollable = overflowY === 'auto' || overflowY === 'scroll';
    if (isScrollable && node.scrollHeight > node.clientHeight) {
      return node;
    }
    return getScrollParent(node.parentElement);
  };

  // Mount/Unmount effect with timing
  useEffect(() => {
    if (isOpen) {
      if (closeTimer.current) clearTimeout(closeTimer.current);
      setIsMounted(true);
      setSnapState(hasPeekState ? 'peek' : 'expanded');
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setIsAnimatingIn(true);
        });
      });
    } else {
      setIsAnimatingIn(false);
      setSnapState('closed');
      closeTimer.current = setTimeout(() => {
        setIsMounted(false);
      }, 300);
    }
    return () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
    };
  }, [isOpen, hasPeekState]);

  // Prevent background scrolling on mobile when open
  useEffect(() => {
    if (isOpen && window.innerWidth < 1024) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  // ResizeObserver to dynamically update height references
  useEffect(() => {
    if (!drawerRef.current || !isMounted) return;

    const updateHeights = () => {
      if (!drawerRef.current) return;
      const height = drawerRef.current.offsetHeight;
      if (height > 0) {
        totalHeight.current = height;
        if (hasPeekState) {
          peekHeight.current = Math.min(height, window.innerHeight * 0.55);
        } else {
          peekHeight.current = height;
        }
        setMeasured({ total: totalHeight.current, peek: peekHeight.current });

        // Apply position update if not dragging
        if (!isDragging.current) {
          const expandedY = 0;
          const peekY = totalHeight.current - peekHeight.current;
          const closedY = totalHeight.current;
          
          let targetY = closedY;
          if (isOpen) {
            targetY = snapState === 'expanded' ? expandedY : peekY;
          }
          currentTranslateY.current = targetY;
          drawerRef.current.style.transform = `translateY(${targetY}px)`;
        }
      }
    };

    updateHeights();
    const resizeObserver = new ResizeObserver(updateHeights);
    resizeObserver.observe(drawerRef.current);
    window.addEventListener('resize', updateHeights);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', updateHeights);
    };
  }, [isMounted, isOpen, snapState, hasPeekState]);

  // Smooth snapping logic
  const snapToState = (state: 'closed' | 'peek' | 'expanded') => {
    setSnapState(state);
    
    const expandedY = 0;
    const peekY = totalHeight.current - peekHeight.current;
    const closedY = totalHeight.current;

    let targetY = closedY;
    if (state === 'expanded') targetY = expandedY;
    else if (state === 'peek') targetY = peekY;

    currentTranslateY.current = targetY;

    if (drawerRef.current) {
      drawerRef.current.style.transition = 'transform 0.35s cubic-bezier(0.32, 0.72, 0, 1)';
      drawerRef.current.style.transform = `translateY(${targetY}px)`;
    }

    if (backdropRef.current) {
      backdropRef.current.style.transition = 'opacity 0.35s ease, backdrop-filter 0.35s ease';
      backdropRef.current.style.opacity = state === 'closed' ? '0' : '0.5';
      backdropRef.current.style.backdropFilter = state === 'closed' ? 'blur(0px)' : 'blur(4px)';
    }

    if (state === 'closed') {
      onClose();
    }
  };

  // Pointer event handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const targetEl = e.target as HTMLElement;
    
    // Don't intercept inputs, textareas, selects, or buttons inside the drawer (like color selectors/switches)
    if (['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(targetEl.tagName) || targetEl.closest('button')) {
      return;
    }

    const isHandle = targetEl.closest('.drag-handle');
    const scrollParent = getScrollParent(targetEl);

    // Record initial coordinates
    dragStartY.current = e.clientY;
    dragStartX.current = e.clientX;
    dragStartTranslateY.current = currentTranslateY.current;
    dragStartScrollTop.current = scrollParent ? scrollParent.scrollTop : 0;
    
    isDragging.current = true;
    isDirectionLocked.current = null;

    // Capture the pointer
    const target = e.currentTarget as HTMLElement;
    target.setPointerCapture(e.pointerId);

    // Disable transition for instantaneous tracking
    if (drawerRef.current) drawerRef.current.style.transition = 'none';
    if (backdropRef.current) backdropRef.current.style.transition = 'none';
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging.current) return;

    const deltaY = e.clientY - dragStartY.current;
    const deltaX = e.clientX - dragStartX.current;

    // Lock direction to avoid diagonal issues
    if (!isDirectionLocked.current) {
      if (Math.abs(deltaY) > 5 || Math.abs(deltaX) > 5) {
        isDirectionLocked.current = Math.abs(deltaY) > Math.abs(deltaX) ? 'vertical' : 'horizontal';
      }
      return;
    }

    if (isDirectionLocked.current === 'horizontal') {
      return;
    }

    // Scroll container awareness
    const targetEl = e.target as HTMLElement;
    const scrollParent = getScrollParent(targetEl);
    
    if (scrollParent) {
      const scrollTop = scrollParent.scrollTop;
      
      // If we are at the top of scrollable content and drag down, we drag the sheet down
      const isDraggingDownAtTop = deltaY > 0 && scrollTop <= 0;
      
      // If the sheet is in peek state, any drag up should expand the sheet first
      const isDraggingUpInPeek = deltaY < 0 && snapState === 'peek';

      if (!isDraggingDownAtTop && !isDraggingUpInPeek) {
        // Let normal scrolling happen, don't update translation
        return;
      }
      
      // Stop browser default touch actions to prevent native scroll bounce/refresh
      if (e.cancelable) {
        e.preventDefault();
      }
    }

    let nextY = dragStartTranslateY.current + deltaY;

    // Resistance/Elastic boundary clamping
    const minTranslateY = -25;
    const maxTranslateY = totalHeight.current;
    
    if (nextY < minTranslateY) {
      nextY = minTranslateY + (nextY - minTranslateY) * 0.25;
    }
    if (nextY > maxTranslateY) {
      nextY = maxTranslateY;
    }

    currentTranslateY.current = nextY;

    // Direct DOM styling for buttery smooth interaction
    if (drawerRef.current) {
      drawerRef.current.style.transform = `translateY(${nextY}px)`;
    }

    if (backdropRef.current) {
      const progress = 1 - (nextY / totalHeight.current);
      backdropRef.current.style.opacity = Math.max(0, Math.min(0.5, progress * 0.5)).toString();
      backdropRef.current.style.backdropFilter = `blur(${Math.max(0, Math.min(4, progress * 4))}px)`;
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging.current) return;
    isDragging.current = false;

    // Release pointer capture
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch (_) {}

    const deltaY = e.clientY - dragStartY.current;
    const velocity = deltaY; // Quick distance-based proxy for swipe velocity

    const expandedY = 0;
    const peekY = totalHeight.current - peekHeight.current;
    const closedY = totalHeight.current;

    let finalState: 'closed' | 'peek' | 'expanded' = snapState;

    const threshold = 60;

    // Gesture determination
    if (Math.abs(deltaY) > threshold) {
      if (deltaY > 0) {
        // Dragged down
        if (dragStartTranslateY.current === expandedY && hasPeekState) {
          finalState = 'peek';
        } else {
          finalState = 'closed';
        }
      } else {
        // Dragged up
        finalState = 'expanded';
      }
    } else {
      // Snap to the closest position
      const currentY = currentTranslateY.current;
      const dExpand = Math.abs(currentY - expandedY);
      const dPeek = hasPeekState ? Math.abs(currentY - peekY) : Infinity;
      const dClosed = Math.abs(currentY - closedY);

      const minDist = Math.min(dExpand, dPeek, dClosed);
      if (minDist === dExpand) finalState = 'expanded';
      else if (minDist === dPeek) finalState = 'peek';
      else finalState = 'closed';
    }

    snapToState(finalState);
  };

  const handleBackdropClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    snapToState('closed');
  };

  if (!isMounted) return null;

  const showOverlay = isAnimatingIn;
  const expandedY = 0;
  const peekY = measured.total - measured.peek;
  const closedY = measured.total;
  const initialY = isOpen
    ? (snapState === 'expanded' ? expandedY : peekY)
    : closedY;

  return (
    <div className={`fixed inset-0 z-50 flex items-end justify-center pointer-events-none ${wrapperClassName}`}>
      {/* Backdrop overlay */}
      <div
        ref={backdropRef}
        className="fixed inset-0 bg-black/50 backdrop-blur-[4px] pointer-events-auto transition-opacity duration-300 ease-out animate-fade-in"
        style={{
          opacity: showOverlay ? 0.5 : 0,
          backdropFilter: showOverlay ? 'blur(4px)' : 'blur(0px)',
        }}
        onClick={handleBackdropClick}
      />

      {/* Swipeable Drawer Card */}
      <div
        ref={drawerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`relative w-full max-w-md bg-[#faf8f4] dark:bg-[#161411] border-t border-[#e8e3da] dark:border-[#2a2520] rounded-t-xl shadow-2xl flex flex-col pointer-events-auto overflow-hidden touch-none max-h-[92vh] ${className}`}
        style={{
          transform: `translateY(${initialY}px)`,
          transition: 'transform 0.35s cubic-bezier(0.32, 0.72, 0, 1)',
        }}
      >
        {/* Dedicated Drag Handle Row to prevent overlap with titles/buttons */}
        <div className="w-full flex justify-center pt-3.5 pb-2 shrink-0 cursor-grab active:cursor-grabbing drag-handle select-none">
          <div className="w-12 h-1.5 rounded-full bg-gray-300 dark:bg-gray-700 transition-colors hover:bg-gray-400 dark:hover:bg-gray-600" />
        </div>

        {/* Scrollable Container Area */}
        <div className="flex-1 overflow-y-auto scroll-content-area select-text relative pb-8">
          {showCloseButton && (
            <button
              onClick={() => snapToState('closed')}
              className="absolute top-1 right-5 p-1.5 hover:bg-[#c9a96e]/10 text-[#8a7f72] hover:text-[#c9a96e] rounded-sm transition-colors cursor-pointer z-10"
              title="Close Drawer"
            >
              <X size={15} />
            </button>
          )}
          {children}
        </div>
      </div>
    </div>
  );
}
