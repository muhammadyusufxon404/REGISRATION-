import React, { useState, useRef, useEffect, useCallback } from 'react';
import Portal from './Portal';

export interface DropdownPosition {
  top?: number;
  bottom?: number;
  left: number;
  width?: number;
  isFlippedUp: boolean;
}

interface PortalDropdownProps {
  isOpen: boolean;
  onClose: () => void;
  triggerRef: React.RefObject<HTMLElement | null>;
  children: React.ReactNode;
  align?: 'left' | 'right' | 'auto';
  minWidth?: number;
  maxHeight?: number;
  className?: string;
}

/**
 * PortalDropdown renders a floating menu via React Portal into document.body.
 * Features:
 * - Rendered in `dropdown-root` via Portal to completely bypass parent stacking context
 * - Layer: z-[100] layer-dropdown (above cards z-10, sticky headers z-20, navigation z-30)
 * - Auto-flip upward if viewport bottom doesn't have sufficient space
 * - Viewport overflow boundary collision prevention
 * - Dismisses on click outside or Escape
 */
export default function PortalDropdown({
  isOpen,
  onClose,
  triggerRef,
  children,
  align = 'auto',
  minWidth = 180,
  maxHeight = 320,
  className = ''
}: PortalDropdownProps) {
  const [position, setPosition] = useState<DropdownPosition | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const calculatePosition = useCallback(() => {
    if (!triggerRef.current) return;

    const rect = triggerRef.current.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;
    const spaceBelow = viewportHeight - rect.bottom;
    const spaceAbove = rect.top;

    // Determine vertical placement: flip up if not enough space below and more above
    const isFlippedUp = spaceBelow < maxHeight && spaceAbove > spaceBelow;

    // Determine horizontal placement
    let left = rect.left;
    const triggerWidth = rect.width;
    const menuWidth = Math.max(minWidth, triggerWidth);

    if (align === 'right' || (align === 'auto' && left + menuWidth > viewportWidth - 16)) {
      left = Math.max(16, rect.right - menuWidth);
    } else {
      left = Math.max(16, Math.min(left, viewportWidth - menuWidth - 16));
    }

    if (isFlippedUp) {
      setPosition({
        bottom: viewportHeight - rect.top + 6,
        left,
        width: triggerWidth > minWidth ? triggerWidth : undefined,
        isFlippedUp: true
      });
    } else {
      setPosition({
        top: rect.bottom + 6,
        left,
        width: triggerWidth > minWidth ? triggerWidth : undefined,
        isFlippedUp: false
      });
    }
  }, [triggerRef, maxHeight, minWidth, align]);

  // Recalculate on open, scroll, or resize
  useEffect(() => {
    if (!isOpen) {
      setPosition(null);
      return;
    }

    calculatePosition();

    const handleScrollOrResize = () => {
      calculatePosition();
    };

    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);

    return () => {
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [isOpen, calculatePosition]);

  // Handle click outside and Escape
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        menuRef.current && 
        !menuRef.current.contains(target) &&
        triggerRef.current && 
        !triggerRef.current.contains(target)
      ) {
        onClose();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose, triggerRef]);

  if (!isOpen || !position) return null;

  return (
    <Portal containerId="dropdown-root">
      <div
        ref={menuRef}
        style={{
          position: 'fixed',
          top: position.top !== undefined ? `${position.top}px` : undefined,
          bottom: position.bottom !== undefined ? `${position.bottom}px` : undefined,
          left: `${position.left}px`,
          width: position.width ? `${position.width}px` : undefined,
          minWidth: `${minWidth}px`,
          maxHeight: `${maxHeight}px`,
        }}
        className={`z-[100] layer-dropdown bg-white rounded-2xl border border-slate-200 shadow-xl overflow-y-auto animate-fade-in ${
          position.isFlippedUp ? 'origin-bottom' : 'origin-top'
        } ${className}`}
        role="menu"
      >
        {children}
      </div>
    </Portal>
  );
}
