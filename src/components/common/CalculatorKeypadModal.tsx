import React, { useEffect, useState } from 'react';
import { X, Delete, Check } from 'lucide-react';
import { convertDigits, useDisplayPrefs } from '../../utils/formatPrefs';

interface CalculatorKeypadModalProps {
  isOpen: boolean;
  initialValue?: number;
  title?: string;
  currencyLabel?: string;
  allowDecimal?: boolean;
  quickAdds?: number[];
  onConfirm: (value: number) => void;
  onClose: () => void;
}

type CalcOp = '+' | '-' | '*' | '/';

function formatNumberDisplay(raw: string): string {
  if (!raw) return '0';
  const isNeg = raw.startsWith('-');
  const unsigned = isNeg ? raw.slice(1) : raw;
  const parts = unsigned.split('.');
  const intPart = parts[0] || '0';
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const suffix = parts.length > 1 ? `.${parts[1]}` : '';
  return `${isNeg ? '-' : ''}${formattedInt}${suffix}`;
}

export const CalculatorKeypadModal: React.FC<CalculatorKeypadModalProps> = ({
  isOpen,
  initialValue = 0,
  title = 'تحديد المبلغ بالليرة السورية الجديدة',
  currencyLabel = 'ل.س جديدة',
  allowDecimal = true,
  onConfirm,
  onClose
}) => {
  const { numeralStyle } = useDisplayPrefs();
  const [currentInput, setCurrentInput] = useState<string>('0');
  const [pendingValue, setPendingValue] = useState<number | null>(null);
  const [pendingOp, setPendingOp] = useState<CalcOp | null>(null);
  const [resetOnNextDigit, setResetOnNextDigit] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      const cleanInit =
        Number.isFinite(initialValue) && initialValue > 0
          ? String(Math.round(initialValue * 100) / 100)
          : '0';
      setCurrentInput(cleanInit);
      setPendingValue(null);
      setPendingOp(null);
      setResetOnNextDigit(false);
    }
  }, [isOpen, initialValue]);

  const computeExpression = (
    lhs: number | null,
    op: CalcOp | null,
    rhsStr: string
  ): number => {
    const rhs = parseFloat(rhsStr) || 0;
    if (lhs === null || !op) return Math.max(0, Math.round(rhs * 100) / 100);
    let raw = rhs;
    if (op === '+') raw = lhs + rhs;
    else if (op === '-') raw = lhs - rhs;
    else if (op === '*') raw = lhs * rhs;
    else if (op === '/') raw = rhs !== 0 ? lhs / rhs : lhs;
    return Math.max(0, Math.round(raw * 100) / 100);
  };

  const handleDigit = (digit: string) => {
    if (resetOnNextDigit) {
      setCurrentInput(digit === '00' ? '0' : digit);
      setResetOnNextDigit(false);
      return;
    }
    if (currentInput === '0') {
      setCurrentInput(digit === '00' ? '0' : digit);
      return;
    }
    if (currentInput.length >= 12) return;
    setCurrentInput((prev) => `${prev}${digit}`);
  };

  const handleDecimal = () => {
    if (!allowDecimal) return;
    if (resetOnNextDigit) {
      setCurrentInput('0.');
      setResetOnNextDigit(false);
      return;
    }
    if (!currentInput.includes('.')) {
      setCurrentInput((prev) => `${prev}.`);
    }
  };

  const handleBackspace = () => {
    if (resetOnNextDigit) {
      setCurrentInput('0');
      setResetOnNextDigit(false);
      return;
    }
    if (currentInput.length <= 1) {
      setCurrentInput('0');
    } else {
      setCurrentInput((prev) => prev.slice(0, -1));
    }
  };

  const handleClear = () => {
    setCurrentInput('0');
    setPendingValue(null);
    setPendingOp(null);
    setResetOnNextDigit(false);
  };

  const handleOperator = (op: CalcOp) => {
    if (pendingOp && pendingValue !== null && !resetOnNextDigit) {
      const computed = computeExpression(pendingValue, pendingOp, currentInput);
      setPendingValue(computed);
      setCurrentInput(String(computed));
    } else {
      setPendingValue(parseFloat(currentInput) || 0);
    }
    setPendingOp(op);
    setResetOnNextDigit(true);
  };

  const handleEquals = () => {
    if (!pendingOp || pendingValue === null) return;
    const computed = computeExpression(pendingValue, pendingOp, currentInput);
    setCurrentInput(String(computed));
    setPendingValue(null);
    setPendingOp(null);
    setResetOnNextDigit(true);
  };

  const handleConfirm = () => {
    const finalVal = computeExpression(pendingValue, pendingOp, currentInput);
    onConfirm(finalVal);
    onClose();
  };

  if (!isOpen) return null;

  const opSymbol =
    pendingOp === '+'
      ? '+'
      : pendingOp === '-'
      ? '−'
      : pendingOp === '*'
      ? '×'
      : pendingOp === '/'
      ? '÷'
      : '';

  const liveExpressionLabel =
    pendingOp && pendingValue !== null
      ? `${convertDigits(pendingValue.toLocaleString('en-US'), numeralStyle)} ${opSymbol}`
      : `المبلغ (${currencyLabel})`;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-slate-950/60 p-0 sm:p-4 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-[400px] rounded-t-[28px] sm:rounded-[28px] border-4 border-white bg-[#fffdf7] p-4 sm:p-5 shadow-2xl space-y-3"
      >
        {/* Top Header */}
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-base sm:text-lg font-black text-[#1553b8] text-right">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#f5e3b8] bg-[#fef3c7] text-slate-700 hover:brightness-95 transition active:scale-95"
          >
            <X className="h-4 w-4 stroke-[2.5]" />
          </button>
        </div>

        {/* Soft Mint/Sky Display Box */}
        <div className="rounded-2xl border border-[#cde6f5] bg-gradient-to-l from-[#e2f4ff] to-[#eefbf5] px-4 py-3 shadow-inner">
          <div className="text-right text-[11px] font-bold text-slate-500 mb-1 truncate tabular-nums">
            {liveExpressionLabel}
          </div>
          <div className="flex items-baseline justify-between gap-2" dir="rtl">
            <span className="font-display text-3xl font-black tracking-tight text-[#0f172a] tabular-nums truncate">
              {convertDigits(formatNumberDisplay(currentInput), numeralStyle)}
            </span>
            <span className="text-xs font-black text-[#0d7a7a] shrink-0">
              {currencyLabel}
            </span>
          </div>
        </div>

        {/* Row 1: 4 Operator Buttons (+, −, ×, ÷) */}
        <div className="grid grid-cols-4 gap-2" dir="rtl">
          {(
            [
              { op: '+' as CalcOp, label: '+' },
              { op: '-' as CalcOp, label: '−' },
              { op: '*' as CalcOp, label: '×' },
              { op: '/' as CalcOp, label: '÷' }
            ] as const
          ).map((item) => (
            <button
              key={item.op}
              type="button"
              onClick={() => handleOperator(item.op)}
              className={`h-11 rounded-xl border text-lg font-black transition active:scale-95 ${
                pendingOp === item.op
                  ? 'border-[#1d4ed8] bg-[#1d4ed8] text-white shadow-sm'
                  : 'border-[#bfdbfe] bg-[#eff6ff] text-[#1d4ed8] hover:bg-[#dbeafe]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Row 2: Backspace (right) | 00 (center) | مسح (left) */}
        <div className="grid grid-cols-3 gap-2.5" dir="rtl">
          <button
            type="button"
            onClick={handleBackspace}
            aria-label="حذف رقم"
            className="flex h-12 items-center justify-center rounded-xl border-2 border-[#f3dfa2] bg-[#fef9e7] text-[#92400e] hover:bg-[#fef3c7] active:scale-95 transition"
          >
            <Delete className="h-5 w-5 stroke-[2.2]" />
          </button>

          <button
            type="button"
            onClick={() => handleDigit('00')}
            className="flex h-12 items-center justify-center rounded-xl border-2 border-[#e9dec4] bg-white text-lg font-black text-slate-900 hover:bg-slate-50 active:scale-95 transition tabular-nums"
          >
            {convertDigits('00', numeralStyle)}
          </button>

          <button
            type="button"
            onClick={handleClear}
            className="flex h-12 items-center justify-center rounded-xl border-2 border-[#fecdd3] bg-[#fff1f2] text-sm font-black text-[#e11d48] hover:bg-[#ffe4e6] active:scale-95 transition"
          >
            مسح
          </button>
        </div>

        {/* Rows 3-5: 3x3 Number Pad (9 8 7 / 6 5 4 / 3 2 1 from right to left) */}
        <div className="grid grid-cols-3 gap-2.5" dir="rtl">
          {['9', '8', '7', '6', '5', '4', '3', '2', '1'].map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => handleDigit(digit)}
              className="flex h-12 items-center justify-center rounded-xl border-2 border-[#e9dec4] bg-white text-xl font-black text-slate-900 hover:bg-slate-50 active:scale-95 transition tabular-nums"
            >
              {convertDigits(digit, numeralStyle)}
            </button>
          ))}

          {/* Row 6: = (right) | . (center) | 0 (left) */}
          <button
            type="button"
            onClick={handleEquals}
            className="flex h-12 items-center justify-center rounded-xl border-b-3 border-[#0d7a7a] bg-[#14a3a3] text-xl font-black text-white hover:brightness-105 active:scale-95 transition"
          >
            =
          </button>

          <button
            type="button"
            disabled={!allowDecimal}
            onClick={handleDecimal}
            className="flex h-12 items-center justify-center rounded-xl border-2 border-[#e9dec4] bg-white text-2xl font-black text-slate-900 hover:bg-slate-50 active:scale-95 transition disabled:opacity-40"
          >
            .
          </button>

          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="flex h-12 items-center justify-center rounded-xl border-2 border-[#e9dec4] bg-white text-xl font-black text-slate-900 hover:bg-slate-50 active:scale-95 transition tabular-nums"
          >
            {convertDigits('0', numeralStyle)}
          </button>
        </div>

        {/* Row 7: إلغاء (right, 1 col) | تأكيد القيمة (left, 2 cols) */}
        <div className="grid grid-cols-3 gap-2.5 pt-1" dir="rtl">
          <button
            type="button"
            onClick={onClose}
            className="col-span-1 rounded-xl border-2 border-[#e9dec4] bg-[#fefaf0] py-3 text-xs sm:text-sm font-black text-slate-700 hover:bg-amber-50 active:scale-95 transition"
          >
            إلغاء
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="col-span-2 flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-[#3b82f6] to-[#1d4ed8] py-3 text-xs sm:text-sm font-black text-white shadow-[0_6px_16px_rgba(29,78,216,0.3)] hover:brightness-105 active:scale-95 transition"
          >
            <Check className="h-4 w-4 stroke-[3]" />
            <span>تأكيد القيمة</span>
          </button>
        </div>
      </div>
    </div>
  );
};
