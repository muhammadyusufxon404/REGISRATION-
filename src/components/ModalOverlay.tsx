import React, { useEffect, useRef } from 'react';
import Portal from './Portal';

interface ModalOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
  closeOnBackdropClick?: boolean;
}

export default function ModalOverlay({
  isOpen,
  onClose,
  children,
  maxWidth = 'max-w-lg',
  closeOnBackdropClick = true
}: ModalOverlayProps) {
  const dialogRef = useRef<HTMLDivElement>(null);

  // Lock body scroll when open and restore when closed
  useEffect(() => {
    if (!isOpen) return;

    const originalOverflow = document.body.style.overflow;
    const originalPaddingRight = document.body.style.paddingRight;
    
    // Prevent layout shift from scrollbar disappearing
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }
    document.body.style.overflow = 'hidden';

    // Handle Escape key
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      document.body.style.paddingRight = originalPaddingRight;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <Portal containerId="modal-root">
      {/* Global Layering Architecture:
          - Backdrop: z-[200] covering the entire viewport
          - Dialog wrapper: z-[210] centered in viewport
      */}
      <div 
        className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs z-[200] layer-backdrop animate-fade-in"
        onClick={closeOnBackdropClick ? onClose : undefined}
        aria-hidden="true"
      />

      <div 
        className="fixed inset-0 z-[210] layer-modal overflow-y-auto flex min-h-full items-center justify-center p-3 sm:p-4 md:p-6"
        role="dialog"
        aria-modal="true"
      >
        <div 
          ref={dialogRef}
          onClick={(e) => e.stopPropagation()}
          className={`relative w-full ${maxWidth} transform transition-all animate-slide-up my-auto`}
        >
          {children}
        </div>
      </div>
    </Portal>
  );
}
