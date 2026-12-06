import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';

export interface ConfirmDeleteOptions {
  title?: string;
  itemName?: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
}

interface PendingConfirm {
  options: ConfirmDeleteOptions;
  resolve: (confirmed: boolean) => void;
}

type Listener = (pending: PendingConfirm | null) => void;

const listeners = new Set<Listener>();
let activeConfirm: PendingConfirm | null = null;

function notifyListeners() {
  listeners.forEach((fn) => fn(activeConfirm));
}

/**
 * Opens a light, friendly delete confirmation dialog and resolves to true/false.
 */
export function confirmDelete(options: ConfirmDeleteOptions = {}): Promise<boolean> {
  // If another dialog was somehow open, cancel it cleanly first
  if (activeConfirm) {
    activeConfirm.resolve(false);
    activeConfirm = null;
  }

  return new Promise<boolean>((resolve) => {
    activeConfirm = { options, resolve };
    notifyListeners();
  });
}

function settleConfirm(result: boolean) {
  if (!activeConfirm) return;
  const resolver = activeConfirm.resolve;
  activeConfirm = null;
  notifyListeners();
  resolver(result);
}

export const ConfirmDialogHost: React.FC = () => {
  const [pending, setPending] = useState<PendingConfirm | null>(activeConfirm);

  useEffect(() => {
    listeners.add(setPending);
    return () => {
      listeners.delete(setPending);
    };
  }, []);

  useEffect(() => {
    if (!pending) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        settleConfirm(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pending]);

  if (!pending) return null;

  const {
    title = 'متأكد من الحذف؟',
    itemName,
    message = 'سيتم إزالة هذا العنصر من القائمة.',
    confirmLabel = 'نعم، حذف',
    cancelLabel = 'تراجع'
  } = pending.options;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/35 p-4 backdrop-blur-[2px] animate-fade-in"
      onClick={() => settleConfirm(false)}
      role="dialog"
      aria-modal="true"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[320px] rounded-[26px] border-3 border-white bg-[#fffdf8] p-5 text-center shadow-[0_18px_45px_rgba(36,48,68,0.22)] space-y-3"
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-100 bg-rose-50 text-rose-500 shadow-2xs">
          <Trash2 className="h-5 w-5" />
        </div>

        <div className="space-y-1.5">
          <h3 className="font-display text-base font-black text-slate-800">{title}</h3>
          {itemName && (
            <div className="mx-auto inline-block max-w-full truncate rounded-xl border border-amber-200/80 bg-amber-50/70 px-3 py-1 text-xs font-black text-[#1553b8]">
              «{itemName}»
            </div>
          )}
          <p className="text-xs font-bold text-slate-500 leading-relaxed">{message}</p>
        </div>

        <div className="flex items-center gap-2 pt-1.5">
          <button
            type="button"
            onClick={() => settleConfirm(false)}
            className="flex-1 rounded-xl border-2 border-[#e9dec4] bg-white py-2.5 text-xs font-black text-slate-700 hover:bg-amber-50 active:scale-95 transition"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={() => settleConfirm(true)}
            className="flex-1 rounded-xl bg-gradient-to-b from-rose-500 to-rose-600 py-2.5 text-xs font-black text-white shadow-[0_3px_0_#be123c] hover:brightness-105 active:translate-y-0.5 active:shadow-none transition"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
