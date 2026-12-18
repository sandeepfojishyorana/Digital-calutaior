import React from 'react';
import { Delete } from 'lucide-react';

interface FinanceOutlinedInputProps {
  label: string;
  value: string;
  active: boolean;
  onFocusField: () => void;
  onChangeValue: (next: string) => void;
  suffix?: string;
}

export const FinanceOutlinedInput: React.FC<FinanceOutlinedInputProps> = ({
  label,
  value,
  active,
  onFocusField,
  onChangeValue,
  suffix,
}) => {
  const showFloatingLabel = active || value.length > 0;

  return (
    <div
      onClick={onFocusField}
      className={`relative rounded-xl px-4 min-h-[48px] sm:min-h-[56px] flex items-center justify-between gap-2 cursor-text transition-colors bg-white/85 dark:bg-slate-900/60 ${
        active
          ? 'border-2 border-blue-600 dark:border-blue-400'
          : 'border border-slate-400/70 dark:border-slate-600'
      }`}
    >
      {showFloatingLabel && (
        <span
          className={`absolute -top-2.5 left-3 px-1.5 text-[11px] sm:text-xs font-medium rounded bg-white dark:bg-slate-900 transition-colors ${
            active
              ? 'text-blue-600 dark:text-blue-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          {label}
        </span>
      )}

      <input
        type="text"
        inputMode="none"
        aria-label={label}
        value={value}
        placeholder={active ? '' : label}
        onFocus={onFocusField}
        onChange={(e) => {
          const cleaned = e.target.value.replace(/[^0-9.]/g, '');
          const parts = cleaned.split('.');
          const normalized =
            parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : cleaned;
          onChangeValue(normalized);
        }}
        className="w-full bg-transparent text-base sm:text-lg font-medium font-mono-tabular text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none caret-blue-600 dark:caret-blue-400"
      />

      {suffix && (
        <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 shrink-0 select-none">
          {suffix}
        </span>
      )}
    </div>
  );
};

interface FinanceNumericKeypadProps {
  onKey: (key: string) => void;
  onClearAll: () => void;
  onBackspace: () => void;
  onEquals: () => void;
}

export const FinanceNumericKeypad: React.FC<FinanceNumericKeypadProps> = ({
  onKey,
  onClearAll,
  onBackspace,
  onEquals,
}) => {
  const digitBtnClass =
    'min-h-[48px] sm:min-h-[60px] rounded-full bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-800/80 dark:hover:bg-slate-700/80 text-slate-900 dark:text-white text-xl sm:text-2xl font-medium font-mono-tabular flex items-center justify-center cursor-pointer active:scale-95 transition-all select-none shadow-xs';
  const actionBtnClass =
    'min-h-[48px] sm:min-h-[60px] rounded-full bg-blue-100/90 hover:bg-blue-200/80 dark:bg-blue-950/70 dark:hover:bg-blue-900/70 text-slate-900 dark:text-white text-lg sm:text-xl font-semibold flex items-center justify-center cursor-pointer active:scale-95 transition-all select-none shadow-xs';

  return (
    <div className="grid grid-cols-4 gap-2.5 sm:gap-3 pt-1.5 sm:pt-2">
      {/* Row 1 */}
      <button type="button" onClick={() => onKey('7')} className={digitBtnClass}>
        7
      </button>
      <button type="button" onClick={() => onKey('8')} className={digitBtnClass}>
        8
      </button>
      <button type="button" onClick={() => onKey('9')} className={digitBtnClass}>
        9
      </button>
      <button
        type="button"
        onClick={onClearAll}
        aria-label="Clear all"
        className={actionBtnClass}
      >
        AC
      </button>

      {/* Row 2 */}
      <button type="button" onClick={() => onKey('4')} className={digitBtnClass}>
        4
      </button>
      <button type="button" onClick={() => onKey('5')} className={digitBtnClass}>
        5
      </button>
      <button type="button" onClick={() => onKey('6')} className={digitBtnClass}>
        6
      </button>
      <button
        type="button"
        onClick={onBackspace}
        aria-label="Backspace"
        className={actionBtnClass}
      >
        <Delete className="w-6 h-6" />
      </button>

      {/* Row 3 */}
      <button type="button" onClick={() => onKey('1')} className={digitBtnClass}>
        1
      </button>
      <button type="button" onClick={() => onKey('2')} className={digitBtnClass}>
        2
      </button>
      <button type="button" onClick={() => onKey('3')} className={digitBtnClass}>
        3
      </button>
      <button
        type="button"
        onClick={onEquals}
        aria-label="Calculate"
        className="row-span-2 min-h-[106px] sm:min-h-[132px] rounded-full bg-blue-600 hover:bg-blue-700 text-white text-3xl font-bold flex items-center justify-center cursor-pointer active:scale-95 transition-all select-none shadow-lg shadow-blue-600/25"
      >
        =
      </button>

      {/* Row 4 */}
      <button type="button" onClick={() => onKey('00')} className={digitBtnClass}>
        00
      </button>
      <button type="button" onClick={() => onKey('0')} className={digitBtnClass}>
        0
      </button>
      <button type="button" onClick={() => onKey('.')} className={digitBtnClass}>
        .
      </button>
    </div>
  );
};

export function applyKeypadInput(current: string, key: string): string {
  if (key === '.') {
    if (current.includes('.')) return current;
    return current === '' ? '0.' : `${current}.`;
  }
  if (key === '00') {
    if (current === '' || current === '0') return '0';
    return `${current}00`;
  }
  if (current === '0' && key !== '.') {
    return key;
  }
  return `${current}${key}`;
}
