import React from 'react';
import ModalOverlay from './ModalOverlay';
import { AlertTriangle, Trash2, X } from 'lucide-react';

interface ConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'info';
  isLoading?: boolean;
}

export default function ConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = "Ha, tasdiqlash",
  cancelLabel = "Bekor qilish",
  variant = 'danger',
  isLoading = false
}: ConfirmModalProps) {
  const iconAndColors = {
    danger: {
      bg: 'bg-rose-50 text-rose-800 border-rose-200',
      icon: <Trash2 className="w-5 h-5 text-rose-600" />,
      btn: 'bg-rose-600 hover:bg-rose-700 text-white shadow-rose-600/20'
    },
    warning: {
      bg: 'bg-amber-50 text-amber-800 border-amber-200',
      icon: <AlertTriangle className="w-5 h-5 text-amber-600" />,
      btn: 'bg-amber-600 hover:bg-amber-700 text-white shadow-amber-600/20'
    },
    info: {
      bg: 'bg-indigo-50 text-indigo-800 border-indigo-200',
      icon: <AlertTriangle className="w-5 h-5 text-indigo-600" />,
      btn: 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-600/20'
    }
  }[variant];

  return (
    <ModalOverlay isOpen={isOpen} onClose={onClose} maxWidth="max-w-md">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden animate-slide-up">
        <div className={`p-5 border-b flex items-center justify-between ${iconAndColors.bg}`}>
          <div className="flex items-center gap-2.5">
            {iconAndColors.icon}
            <h3 className="text-base font-extrabold">{title}</h3>
          </div>
          <button
            onClick={onClose}
            disabled={isLoading}
            className="p-1 hover:bg-black/5 rounded-full transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-sm text-slate-700 leading-relaxed">
            {message}
          </p>

          <div className="pt-2 flex gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="flex-1 py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition cursor-pointer disabled:opacity-50"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              onClick={async () => {
                await onConfirm();
              }}
              disabled={isLoading}
              className={`flex-1 py-2.5 px-4 font-bold text-xs rounded-xl transition shadow-md flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 ${iconAndColors.btn}`}
            >
              {confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </ModalOverlay>
  );
}
