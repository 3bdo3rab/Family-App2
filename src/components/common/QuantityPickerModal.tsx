import React, { useEffect, useState } from 'react';
import { Calculator, Check, Minus, Plus, X } from 'lucide-react';
import { CalculatorKeypadModal } from './CalculatorKeypadModal';
import { parseQuantityString } from '../../utils/recipeUtils';

export const COMMON_UNITS = [
  'قطعة',
  'كغ',
  'غرام',
  'لتر',
  'مل',
  'كوب',
  'ملعقة',
  'علبة',
  'سطل',
  'ربطة',
  'كيس',
  'درزينة'
];

interface QuantityPickerModalProps {
  isOpen: boolean;
  itemLabel: string;
  initialQuantity?: string;
  initialValue?: number;
  initialUnit?: string;
  units?: string[];
  onSave: (result: { quantity?: string; value?: number; unit?: string }) => void;
  onClose: () => void;
}

export const QuantityPickerModal: React.FC<QuantityPickerModalProps> = ({
  isOpen,
  itemLabel,
  initialQuantity,
  initialValue,
  initialUnit,
  units = COMMON_UNITS,
  onSave,
  onClose
}) => {
  const [qtyNum, setQtyNum] = useState<string>('1');
  const [qtyUnit, setQtyUnit] = useState<string>(units[0] || 'قطعة');
  const [showKeypad, setShowKeypad] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (initialValue !== undefined && initialValue > 0) {
      setQtyNum(String(initialValue));
      setQtyUnit(initialUnit || units[0] || 'قطعة');
    } else if (initialQuantity) {
      const parsed = parseQuantityString(initialQuantity);
      setQtyNum(String(parsed.value));
      setQtyUnit(parsed.unit || units[0] || 'قطعة');
    } else {
      setQtyNum('1');
      setQtyUnit(initialUnit || units[0] || 'قطعة');
    }
    setShowKeypad(false);
  }, [isOpen, initialQuantity, initialValue, initialUnit, units]);

  if (!isOpen) return null;

  const unitOptions = units.includes(qtyUnit) ? units : [qtyUnit, ...units];

  const stepQty = (delta: number) => {
    const cur = parseFloat(qtyNum) || 0;
    const next = Math.max(0.5, Math.round((cur + delta) * 10) / 10);
    setQtyNum(String(next));
  };

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(qtyNum);
    if (!Number.isFinite(num) || num <= 0) {
      onSave({ quantity: undefined, value: undefined, unit: undefined });
    } else {
      onSave({
        quantity: `${num} ${qtyUnit}`,
        value: num,
        unit: qtyUnit
      });
    }
    onClose();
  };

  return (
    <>
      <div
        className="fixed inset-0 z-[60] flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs animate-fade-in"
        onClick={onClose}
      >
        <form
          onSubmit={handleConfirm}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-xs rounded-[22px] border-4 border-white bg-[#fffaf0] p-4 shadow-2xl text-right space-y-3"
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-amber-200/70">
            <h4 className="font-display text-sm font-black text-slate-800 truncate">
              الكمية · {itemLabel}
            </h4>
            <button
              type="button"
              onClick={onClose}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-amber-200 bg-white text-slate-400 hover:text-slate-700"
              aria-label="إغلاق"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => stepQty(-1)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#e9dec4] bg-white text-slate-700 hover:bg-amber-50 active:scale-95 transition"
              aria-label="إنقاص"
            >
              <Minus className="h-4 w-4 stroke-[2.5]" />
            </button>

            <button
              type="button"
              onClick={() => setShowKeypad(true)}
              className="flex-1 flex items-center justify-center gap-1.5 h-10 rounded-xl border-2 border-[#e9dec4] bg-white px-2 text-base font-black text-slate-800 hover:border-blue-400 transition tabular-nums"
            >
              <span>{qtyNum || '1'}</span>
              <Calculator className="h-3.5 w-3.5 text-blue-500" />
            </button>

            <button
              type="button"
              onClick={() => stepQty(1)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#e9dec4] bg-white text-slate-700 hover:bg-amber-50 active:scale-95 transition"
              aria-label="زيادة"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
            </button>

            <select
              value={qtyUnit}
              onChange={(e) => setQtyUnit(e.target.value)}
              className="h-10 rounded-xl border-2 border-[#e9dec4] bg-white px-2 text-xs font-black text-slate-700 outline-none focus:border-blue-400"
              aria-label="الوحدة"
            >
              {unitOptions.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 pt-1">
            {initialQuantity || (initialValue && initialValue > 0) ? (
              <button
                type="button"
                onClick={() => {
                  onSave({ quantity: undefined, value: undefined, unit: undefined });
                  onClose();
                }}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-black text-slate-500 hover:text-red-500 hover:border-red-200 transition"
              >
                مسح
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="toy-btn toy-btn-secondary flex-1 py-2 text-xs justify-center"
              >
                إلغاء
              </button>
            )}
            <button
              type="submit"
              className="toy-btn toy-btn-green flex-1 py-2 text-xs justify-center"
            >
              <Check className="h-4 w-4" /> حفظ
            </button>
          </div>
        </form>
      </div>

      <CalculatorKeypadModal
        isOpen={showKeypad}
        initialValue={parseFloat(qtyNum) || 1}
        title={`كمية ${itemLabel}`}
        currencyLabel={qtyUnit}
        quickAdds={[1, 2, 5, 10]}
        onConfirm={(val) => setQtyNum(val > 0 ? String(val) : '1')}
        onClose={() => setShowKeypad(false)}
      />
    </>
  );
};
