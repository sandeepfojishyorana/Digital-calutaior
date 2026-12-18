import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Copy,
  Delete,
  History as HistoryIcon,
  Maximize2,
  Minimize2,
  MoreVertical,
  RotateCcw,
  Settings as SettingsIcon,
  Share2,
  FlaskConical,
  QrCode,
} from 'lucide-react';
import {
  evaluateExpression,
  formatExpressionDisplay,
  formatNumber,
} from '../engines/mathEngine';
import {
  createCalculationRecord,
  saveCalculation,
} from '../engines/historyDb';
import { playKeyFeedback } from '../engines/settingsManager';
import {
  AngleUnit,
  AppSettings,
  CalculationRecord,
  TabId,
} from '../types/calculator';

interface CalculatorViewProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  scientificOpen: boolean;
  onToggleScientific: (open?: boolean) => void;
  memory: number | null;
  onUpdateMemory: (val: number | null) => void;
  recentHistory: CalculationRecord[];
  onHistoryChanged: () => void;
  onNavigate: (tab: TabId) => void;
  onNotify: (msg: string, type?: 'info' | 'error' | 'success') => void;
  loadedExpression?: { expr: string; nonce: number } | null;
  isRainbowActive?: boolean;
}

const OPERATORS = new Set(['+', '-', '×', '÷', '^']);

export const CalculatorView: React.FC<CalculatorViewProps> = ({
  settings,
  onUpdateSettings,
  scientificOpen,
  onToggleScientific,
  memory,
  onUpdateMemory,
  recentHistory,
  onHistoryChanged,
  onNavigate,
  onNotify,
  loadedExpression,
  isRainbowActive = false,
}) => {
  const [expression, setExpression] = useState<string>('0');
  const [justEvaluated, setJustEvaluated] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [expandedCard, setExpandedCard] = useState<boolean>(false);
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const displayScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (loadedExpression && loadedExpression.expr) {
      setExpression(loadedExpression.expr);
      setJustEvaluated(false);
      setErrorMsg(null);
    }
  }, [loadedExpression]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (displayScrollRef.current) {
      displayScrollRef.current.scrollLeft = displayScrollRef.current.scrollWidth;
    }
  }, [expression]);

  // Live preview evaluation while typing
  const liveEval = useMemo(() => {
    const trimmed = expression.trim();
    if (!trimmed || trimmed === '0') return null;
    // Skip preview if expression is a bare single number
    if (/^-?\d+(\.\d*)?$/.test(trimmed.replace(/,/g, ''))) return null;
    const res = evaluateExpression(
      trimmed,
      settings.angleUnit,
      settings.decimalPrecision,
      settings.numberGrouping
    );
    return res.ok ? res : null;
  }, [expression, settings.angleUnit, settings.decimalPrecision, settings.numberGrouping]);

  const handleClear = useCallback(() => {
    playKeyFeedback(settings);
    setExpression('0');
    setJustEvaluated(false);
    setErrorMsg(null);
  }, [settings]);

  const handleBackspace = useCallback(() => {
    playKeyFeedback(settings);
    setErrorMsg(null);
    if (justEvaluated) {
      setJustEvaluated(false);
    }
    setExpression((prev) => {
      if (prev.length <= 1) return '0';
      // Remove multi-char function tokens cleanly if at end
      const suffixes = [
        'sin⁻¹(',
        'cos⁻¹(',
        'tan⁻¹(',
        'sinh(',
        'cosh(',
        'tanh(',
        'sin(',
        'cos(',
        'tan(',
        'cbrt(',
        'sqrt(',
        'abs(',
        'log(',
        'ln(',
        '10^(',
        'e^(',
        ' mod ',
      ];
      for (const s of suffixes) {
        if (prev.endsWith(s)) {
          const cut = prev.slice(0, prev.length - s.length);
          return cut || '0';
        }
      }
      const next = prev.slice(0, -1);
      return next || '0';
    });
  }, [justEvaluated, settings]);

  const appendText = useCallback(
    (token: string, isOperator = false) => {
      playKeyFeedback(settings);
      setErrorMsg(null);

      setExpression((prev) => {
        if (justEvaluated) {
          setJustEvaluated(false);
          if (isOperator || token === '%' || token === '!' || token === '^2' || token === '^3') {
            return prev + token;
          }
          if (token === '00' || token === '000') return '0';
          return token === '.' ? '0.' : token;
        }

        if (prev === '0') {
          if (token === '00' || token === '000' || token === '0') return '0';
          if (token === '.') return '0.';
          if (isOperator && token !== '-') return '0' + token;
          return token;
        }

        // Prevent duplicate consecutive operators (+, -, ×, ÷, ^)
        const lastChar = prev.slice(-1);
        if (isOperator && OPERATORS.has(lastChar) && OPERATORS.has(token)) {
          return prev.slice(0, -1) + token;
        }

        // Prevent multiple decimals in the same numeric segment
        if (token === '.') {
          const segments = prev.split(/[^0-9.]/);
          const currentNum = segments[segments.length - 1] || '';
          if (currentNum.includes('.')) return prev;
          if (currentNum === '') return prev + '0.';
        }

        return prev + token;
      });
    },
    [justEvaluated, settings]
  );

  const handleToggleSign = useCallback(() => {
    playKeyFeedback(settings);
    setErrorMsg(null);
    setExpression((prev) => {
      if (prev === '0') return prev;
      // Match trailing number (possibly wrapped as (-number))
      const wrappedMatch = prev.match(/\(-([0-9.]+)\)$/);
      if (wrappedMatch) {
        return prev.slice(0, prev.length - wrappedMatch[0].length) + wrappedMatch[1];
      }
      const numMatch = prev.match(/(-?[0-9.]+)$/);
      if (numMatch) {
        const rawNum = numMatch[1];
        const prefix = prev.slice(0, prev.length - rawNum.length);
        if (rawNum.startsWith('-')) {
          return prefix + rawNum.slice(1);
        }
        return prefix ? `${prefix}(-${rawNum})` : `-${rawNum}`;
      }
      if (prev.startsWith('-(') && prev.endsWith(')')) {
        return prev.slice(2, -1);
      }
      return `-(${prev})`;
    });
  }, [settings]);

  const handleSmartParen = useCallback(() => {
    playKeyFeedback(settings);
    setErrorMsg(null);
    setExpression((prev) => {
      if (justEvaluated) {
        setJustEvaluated(false);
        return '(';
      }
      if (prev === '0') return '(';
      const openCount = (prev.match(/\(/g) || []).length;
      const closeCount = (prev.match(/\)/g) || []).length;
      const last = prev.slice(-1);
      if (openCount > closeCount && (/[0-9)πe!%]/.test(last))) {
        return prev + ')';
      }
      return prev + '(';
    });
  }, [justEvaluated, settings]);

  const handleEquals = useCallback(async () => {
    playKeyFeedback(settings, true);
    const trimmed = expression.trim();
    if (!trimmed) return;

    // Auto-close any open parentheses if user hits = cleanly? Better validate strictly OR auto-balance only?
    // Section 15 says: "Invalid parentheses -> Show understandable error messages."
    // So we evaluate strictly and show clear error messages!
    const res = evaluateExpression(
      trimmed,
      settings.angleUnit,
      settings.decimalPrecision,
      settings.numberGrouping
    );

    if (!res.ok) {
      setErrorMsg(res.error || 'Invalid expression');
      return;
    }

    setErrorMsg(null);
    const rawStr = res.raw;
    setExpression(rawStr);
    setJustEvaluated(true);

    // Save to IndexedDB if expression actually computed something (not a bare unchanged number)
    const normalizedInput = trimmed.replace(/,/g, '');
    if (normalizedInput !== rawStr) {
      const calcType = scientificOpen ? 'scientific' : 'basic';
      const record = createCalculationRecord(trimmed, res.formatted, rawStr, calcType);
      await saveCalculation(record);
      onHistoryChanged();
    }
  }, [expression, onHistoryChanged, scientificOpen, settings]);

  // Memory functions
  const getCurrentNumericValue = (): number | null => {
    if (liveEval) return liveEval.value;
    const res = evaluateExpression(
      expression,
      settings.angleUnit,
      settings.decimalPrecision,
      settings.numberGrouping
    );
    return res.ok ? res.value : null;
  };

  const handleMemory = (op: 'MC' | 'MR' | 'M+' | 'M-' | 'MS') => {
    playKeyFeedback(settings);
    if (op === 'MC') {
      onUpdateMemory(null);
      onNotify('Memory cleared', 'info');
      return;
    }
    if (op === 'MR') {
      if (memory === null) {
        onNotify('Memory is empty', 'info');
        return;
      }
      const memStr = String(memory);
      setExpression((prev) => {
        if (justEvaluated || prev === '0') {
          setJustEvaluated(false);
          return memStr;
        }
        return prev + memStr;
      });
      return;
    }
    const current = getCurrentNumericValue();
    if (current === null) {
      onNotify('Enter a valid number before updating memory', 'error');
      return;
    }
    if (op === 'MS') {
      onUpdateMemory(current);
      onNotify(`Stored ${formatNumber(current, { precision: settings.decimalPrecision, grouping: settings.numberGrouping })} in memory`, 'success');
    } else if (op === 'M+') {
      const next = (memory ?? 0) + current;
      onUpdateMemory(next);
      onNotify(`Memory: ${formatNumber(next, { precision: settings.decimalPrecision, grouping: settings.numberGrouping })}`, 'success');
    } else if (op === 'M-') {
      const next = (memory ?? 0) - current;
      onUpdateMemory(next);
      onNotify(`Memory: ${formatNumber(next, { precision: settings.decimalPrecision, grouping: settings.numberGrouping })}`, 'success');
    }
  };

  // Keyboard support
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        appendText(e.key);
      } else if (e.key === '.') {
        e.preventDefault();
        appendText('.');
      } else if (e.key === '+') {
        e.preventDefault();
        appendText('+', true);
      } else if (e.key === '-') {
        e.preventDefault();
        appendText('-', true);
      } else if (e.key === '*') {
        e.preventDefault();
        appendText('×', true);
      } else if (e.key === '/') {
        e.preventDefault();
        appendText('÷', true);
      } else if (e.key === '^') {
        e.preventDefault();
        appendText('^', true);
      } else if (e.key === '%') {
        e.preventDefault();
        appendText('%');
      } else if (e.key === '(' || e.key === ')') {
        e.preventDefault();
        appendText(e.key);
      } else if (e.key === '!') {
        e.preventDefault();
        appendText('!');
      } else if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        void handleEquals();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Escape' || e.key === 'Delete') {
        e.preventDefault();
        handleClear();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [appendText, handleBackspace, handleClear, handleEquals]);

  const copyToClipboard = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(`${label} copied`, 'success');
    } catch {
      onNotify('Clipboard unavailable', 'error');
    }
    setMenuOpen(false);
  };

  const shareCalculation = async () => {
    const val = liveEval ? liveEval.formatted : expression;
    const payload = `${expression} = ${val}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'All Calculator', text: payload });
      } catch {
        // cancelled
      }
    } else {
      await copyToClipboard(payload, 'Calculation');
    }
    setMenuOpen(false);
  };

  const toggleAngleUnit = () => {
    playKeyFeedback(settings);
    const next: AngleUnit = settings.angleUnit === 'DEG' ? 'RAD' : 'DEG';
    onUpdateSettings({ angleUnit: next });
  };

  const displayFormattedExpr = useMemo(
    () => formatExpressionDisplay(expression, settings.numberGrouping),
    [expression, settings.numberGrouping]
  );

  const scientificKeys = [
    { label: settings.angleUnit, action: toggleAngleUnit, accent: true },
    { label: 'sin', action: () => appendText('sin(') },
    { label: 'cos', action: () => appendText('cos(') },
    { label: 'tan', action: () => appendText('tan(') },
    { label: 'sin⁻¹', action: () => appendText('sin⁻¹(') },
    { label: 'cos⁻¹', action: () => appendText('cos⁻¹(') },
    { label: 'tan⁻¹', action: () => appendText('tan⁻¹(') },
    { label: 'sinh', action: () => appendText('sinh(') },
    { label: 'cosh', action: () => appendText('cosh(') },
    { label: 'tanh', action: () => appendText('tanh(') },
    { label: 'log', action: () => appendText('log(') },
    { label: 'ln', action: () => appendText('ln(') },
    { label: '√', action: () => appendText('√(') },
    { label: '∛', action: () => appendText('∛(') },
    { label: 'x²', action: () => appendText('^2') },
    { label: 'x³', action: () => appendText('^3') },
    { label: 'xʸ', action: () => appendText('^', true) },
    { label: '10ˣ', action: () => appendText('10^(') },
    { label: 'eˣ', action: () => appendText('e^(') },
    { label: '1/x', action: () => appendText('inv(') },
    { label: '|x|', action: () => appendText('abs(') },
    { label: 'x!', action: () => appendText('!') },
    { label: 'mod', action: () => appendText(' mod ') },
    { label: 'π', action: () => appendText('π') },
    { label: 'e', action: () => appendText('e') },
  ];

  // Dynamic Glassmorphism styling when 3D Rainbow Background is active
  const chassisClass = isRainbowActive ? 'rainbow-glass-chassis' : 'neu-surface';
  const displayClass = isRainbowActive ? 'rainbow-glass-display' : 'neu-inset';
  const numKeyClass = isRainbowActive ? 'rainbow-glass-key' : 'neu-key';
  const secKeyClass = isRainbowActive ? 'rainbow-glass-secondary' : 'neu-key-secondary';
  const opKeyClass = isRainbowActive
    ? 'rainbow-glass-operator'
    : 'neu-key-secondary font-semibold text-orange-600 dark:text-orange-400';
  const eqKeyClass = isRainbowActive ? 'rainbow-glass-equals' : 'neu-key-orange';
  const sciPanelClass = isRainbowActive ? 'rainbow-glass-display' : 'neu-inset';
  const sciKeyClass = isRainbowActive ? 'rainbow-glass-key' : 'neu-key';

  return (
    <div className="h-full min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* Primary 3D Neumorphic / Glassmorphic Calculator Chassis */}
      <section
        aria-label="Calculator"
        className={`${chassisClass} rounded-3xl h-full min-h-0 flex flex-col overflow-y-auto transition-all duration-200 ${
          scientificOpen ? 'p-2 sm:p-4' : 'p-3 sm:p-5'
        } ${expandedCard ? 'lg:col-span-12' : 'lg:col-span-7 xl:col-span-7'}`}
      >
        {/* Top Calculator Toolbar */}
        <div
          className={`flex items-center justify-between gap-2 border-b border-slate-200/70 dark:border-white/5 shrink-0 ${
            scientificOpen ? 'pb-1.5 sm:pb-2' : 'pb-2 sm:pb-3'
          }`}
        >
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                playKeyFeedback(settings);
                setExpandedCard((v) => !v);
              }}
              aria-label={expandedCard ? 'Collapse calculator width' : 'Expand calculator width'}
              title={expandedCard ? 'Collapse' : 'Expand'}
              className={`${
                scientificOpen ? 'min-h-[34px] min-w-[34px]' : 'min-h-[38px] min-w-[38px]'
              } rounded-full ${secKeyClass} flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer`}
            >
              {expandedCard ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => {
                playKeyFeedback(settings);
                onToggleScientific();
              }}
              className={`${
                scientificOpen ? 'min-h-[34px] px-3' : 'min-h-[38px] px-3.5'
              } rounded-full flex items-center gap-1.5 text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                scientificOpen
                  ? 'bg-orange-500 text-white shadow-md shadow-orange-500/25'
                  : `${secKeyClass} text-slate-700 dark:text-slate-200`
              }`}
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span>Scientific</span>
            </button>

            <button
              type="button"
              onClick={toggleAngleUnit}
              className={`${
                scientificOpen ? 'min-h-[34px] px-2.5' : 'min-h-[38px] px-3'
              } rounded-full ${secKeyClass} text-xs font-semibold text-orange-600 dark:text-orange-400 cursor-pointer`}
              title="Toggle Degrees / Radians"
            >
              {settings.angleUnit}
            </button>
          </div>

          <div className="flex items-center gap-1.5 relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => {
                playKeyFeedback(settings);
                onNavigate('history');
              }}
              aria-label="View full calculation history"
              title="History"
              className={`${
                scientificOpen ? 'min-h-[34px] min-w-[34px]' : 'min-h-[38px] min-w-[38px]'
              } rounded-full ${secKeyClass} flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer`}
            >
              <HistoryIcon className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                playKeyFeedback(settings);
                setMenuOpen((v) => !v);
              }}
              aria-label="Calculator options menu"
              aria-expanded={menuOpen}
              className={`${
                scientificOpen ? 'min-h-[34px] min-w-[34px]' : 'min-h-[38px] min-w-[38px]'
              } rounded-full ${secKeyClass} flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer`}
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 top-11 w-52 neu-card rounded-2xl p-1.5 z-30 shadow-xl">
                <button
                  type="button"
                  onClick={() => copyToClipboard(expression, 'Expression')}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm text-left rounded-xl hover:bg-slate-200/60 dark:hover:bg-white/5 text-slate-800 dark:text-slate-100 cursor-pointer"
                >
                  <Copy className="w-4 h-4 text-slate-500" />
                  <span>Copy Expression</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    copyToClipboard(liveEval ? liveEval.formatted : displayFormattedExpr, 'Result')
                  }
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm text-left rounded-xl hover:bg-slate-200/60 dark:hover:bg-white/5 text-slate-800 dark:text-slate-100 cursor-pointer"
                >
                  <Copy className="w-4 h-4 text-orange-500" />
                  <span>Copy Result</span>
                </button>
                <button
                  type="button"
                  onClick={shareCalculation}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm text-left rounded-xl hover:bg-slate-200/60 dark:hover:bg-white/5 text-slate-800 dark:text-slate-100 cursor-pointer"
                >
                  <Share2 className="w-4 h-4 text-slate-500" />
                  <span>Share Calculation</span>
                </button>
                <div className="my-1 border-t border-slate-200/80 dark:border-white/10" />
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onNavigate('settings');
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm text-left rounded-xl hover:bg-slate-200/60 dark:hover:bg-white/5 text-slate-800 dark:text-slate-100 cursor-pointer"
                >
                  <SettingsIcon className="w-4 h-4 text-slate-500" />
                  <span>Calculator Settings</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Display Screen */}
        <div
          className={`${displayClass} rounded-2xl flex flex-col justify-end shrink-0 transition-all duration-200 ${
            scientificOpen
              ? 'px-3 py-1.5 sm:px-4 sm:py-2.5 my-1 sm:my-2 min-h-[64px] sm:min-h-[82px]'
              : 'px-4 py-3 sm:px-6 sm:py-4 my-2 sm:my-3 min-h-[100px] sm:min-h-[130px]'
          }`}
        >
          <div
            className={`flex items-center justify-between text-slate-500 dark:text-slate-400 ${
              scientificOpen ? 'text-[10px] sm:text-xs mb-0.5' : 'text-xs mb-1.5'
            }`}
          >
            <span>
              {scientificOpen ? 'Scientific' : 'Standard'} · {settings.angleUnit}
              {memory !== null
                ? ` · M = ${formatNumber(memory, { precision: 4, grouping: settings.numberGrouping })}`
                : ''}
            </span>
            {justEvaluated && (
              <span className="text-orange-600 dark:text-orange-400 font-medium">Solved</span>
            )}
          </div>

          <div
            ref={displayScrollRef}
            className="w-full overflow-x-auto text-right whitespace-nowrap pb-0.5"
          >
            <span
              data-testid="calc-display"
              className={`font-mono-tabular font-bold tracking-tight text-slate-900 dark:text-white transition-all ${
                scientificOpen
                  ? displayFormattedExpr.length > 16
                    ? 'text-base sm:text-xl'
                    : displayFormattedExpr.length > 10
                    ? 'text-lg sm:text-2xl'
                    : 'text-2xl sm:text-3xl'
                  : displayFormattedExpr.length > 16
                  ? 'text-2xl sm:text-3xl'
                  : displayFormattedExpr.length > 10
                  ? 'text-3xl sm:text-4xl'
                  : 'text-4xl sm:text-5xl'
              }`}
            >
              {displayFormattedExpr}
            </span>
          </div>

          <div className={`${scientificOpen ? 'mt-0.5 min-h-[18px]' : 'mt-1.5 min-h-[24px]'} text-right`}>
            {errorMsg ? (
              <span
                role="alert"
                className={`${scientificOpen ? 'text-xs' : 'text-sm'} font-medium text-red-600 dark:text-red-400`}
              >
                {errorMsg}
              </span>
            ) : liveEval ? (
              <span
                data-testid="calc-live-preview"
                className={`font-mono-tabular font-medium text-slate-500 dark:text-slate-400 ${
                  scientificOpen ? 'text-xs sm:text-sm' : 'text-base sm:text-xl'
                }`}
              >
                = {liveEval.formatted}
              </span>
            ) : (
              <span
                className={`${
                  scientificOpen ? 'text-[11px]' : 'text-xs sm:text-sm'
                } text-slate-400 dark:text-slate-600`}
              >
                Type expression or use keypad
              </span>
            )}
          </div>
        </div>

        {/* Memory Bar (MC, MR, M+, M-, MS) */}
        <div
          className={`grid grid-cols-5 shrink-0 ${
            scientificOpen ? 'gap-1.5 mb-1.5' : 'gap-2 mb-2.5 sm:mb-3'
          }`}
        >
          {(['MC', 'MR', 'M+', 'M-', 'MS'] as const).map((memBtn) => {
            const disabled = (memBtn === 'MC' || memBtn === 'MR') && memory === null;
            return (
              <button
                key={memBtn}
                type="button"
                onClick={() => handleMemory(memBtn)}
                className={`${
                  scientificOpen ? 'min-h-[24px] text-[10px] sm:text-xs rounded-lg' : 'min-h-[34px] text-xs rounded-xl'
                } font-semibold tracking-wide transition-all cursor-pointer ${
                  disabled
                    ? 'bg-slate-200/50 dark:bg-white/5 text-slate-400 dark:text-slate-600'
                    : `${secKeyClass} text-slate-700 dark:text-slate-200 hover:text-orange-600 dark:hover:text-orange-400`
                }`}
              >
                {memBtn}
              </button>
            );
          })}
        </div>

        {/* Expandable Scientific Functions Panel (Compact grid when ON) */}
        {scientificOpen && (
          <div
            aria-label="Scientific functions"
            className={`flex-[1.2] min-h-0 grid grid-cols-5 grid-rows-5 gap-1 sm:gap-1.5 mb-1.5 sm:mb-2 p-1.5 sm:p-2 rounded-2xl ${sciPanelClass}`}
          >
            {scientificKeys.map((k) => (
              <button
                key={k.label}
                type="button"
                onClick={k.action}
                className={`h-full min-h-[24px] rounded-lg font-medium text-[11px] sm:text-xs cursor-pointer ${sciKeyClass} flex items-center justify-center ${
                  k.accent
                    ? 'text-orange-600 dark:text-orange-400 font-bold'
                    : 'text-slate-800 dark:text-slate-100'
                }`}
              >
                {k.label}
              </button>
            ))}
          </div>
        )}

        {/* Main Keypad (Glassmorphic when 3D Rainbow is ON, Neumorphic when Simple) */}
        <div
          className={`min-h-0 grid grid-cols-4 grid-rows-6 transition-all duration-200 ${
            scientificOpen
              ? 'flex-[1.8] gap-1 sm:gap-1.5'
              : 'flex-1 gap-2 sm:gap-3'
          }`}
        >
          {/* Row 1: AC, ( ), %, ÷ */}
          <button
            type="button"
            onClick={handleClear}
            className={`h-full rounded-full ${secKeyClass} font-bold text-red-600 dark:text-red-400 cursor-pointer flex items-center justify-center ${
              scientificOpen ? 'min-h-[32px] text-xs sm:text-sm' : 'min-h-[44px] text-base sm:text-lg'
            }`}
          >
            AC
          </button>
          <button
            type="button"
            onClick={handleSmartParen}
            className={`h-full rounded-full ${secKeyClass} font-semibold text-slate-800 dark:text-slate-100 cursor-pointer flex items-center justify-center ${
              scientificOpen ? 'min-h-[32px] text-xs sm:text-sm' : 'min-h-[44px] text-base sm:text-lg'
            }`}
            title="Smart Parentheses"
          >
            ( )
          </button>
          <button
            type="button"
            onClick={() => appendText('%')}
            className={`h-full rounded-full ${secKeyClass} font-semibold text-slate-800 dark:text-slate-100 cursor-pointer flex items-center justify-center ${
              scientificOpen ? 'min-h-[32px] text-xs sm:text-sm' : 'min-h-[44px] text-base sm:text-lg'
            }`}
          >
            %
          </button>
          <button
            type="button"
            onClick={() => appendText('÷', true)}
            className={`h-full rounded-full ${opKeyClass} cursor-pointer flex items-center justify-center ${
              scientificOpen ? 'min-h-[32px] text-base sm:text-lg' : 'min-h-[44px] text-xl sm:text-2xl'
            }`}
          >
            ÷
          </button>

          {/* Row 2: 7, 8, 9, × */}
          {['7', '8', '9'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => appendText(d)}
              className={`h-full rounded-full ${numKeyClass} font-mono-tabular font-semibold text-slate-900 dark:text-white cursor-pointer flex items-center justify-center ${
                scientificOpen ? 'min-h-[32px] text-sm sm:text-base' : 'min-h-[44px] text-xl sm:text-2xl'
              }`}
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={() => appendText('×', true)}
            className={`h-full rounded-full ${opKeyClass} cursor-pointer flex items-center justify-center ${
              scientificOpen ? 'min-h-[32px] text-base sm:text-lg' : 'min-h-[44px] text-xl sm:text-2xl'
            }`}
          >
            ×
          </button>

          {/* Row 3: 4, 5, 6, - */}
          {['4', '5', '6'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => appendText(d)}
              className={`h-full rounded-full ${numKeyClass} font-mono-tabular font-semibold text-slate-900 dark:text-white cursor-pointer flex items-center justify-center ${
                scientificOpen ? 'min-h-[32px] text-sm sm:text-base' : 'min-h-[44px] text-xl sm:text-2xl'
              }`}
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={() => appendText('-', true)}
            className={`h-full rounded-full ${opKeyClass} cursor-pointer flex items-center justify-center ${
              scientificOpen ? 'min-h-[32px] text-base sm:text-lg' : 'min-h-[44px] text-xl sm:text-2xl'
            }`}
          >
            −
          </button>

          {/* Row 4: 1, 2, 3, + */}
          {['1', '2', '3'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => appendText(d)}
              className={`h-full rounded-full ${numKeyClass} font-mono-tabular font-semibold text-slate-900 dark:text-white cursor-pointer flex items-center justify-center ${
                scientificOpen ? 'min-h-[32px] text-sm sm:text-base' : 'min-h-[44px] text-xl sm:text-2xl'
              }`}
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={() => appendText('+', true)}
            className={`h-full rounded-full ${opKeyClass} cursor-pointer flex items-center justify-center ${
              scientificOpen ? 'min-h-[32px] text-base sm:text-lg' : 'min-h-[44px] text-xl sm:text-2xl'
            }`}
          >
            +
          </button>

          {/* Row 5: +/-, 0, ., Backspace */}
          <button
            type="button"
            onClick={handleToggleSign}
            className={`h-full rounded-full ${secKeyClass} font-semibold text-slate-800 dark:text-slate-100 cursor-pointer flex items-center justify-center ${
              scientificOpen ? 'min-h-[32px] text-xs sm:text-sm' : 'min-h-[44px] text-base sm:text-lg'
            }`}
            title="Toggle Positive / Negative"
          >
            +/−
          </button>
          <button
            type="button"
            onClick={() => appendText('0')}
            className={`h-full rounded-full ${numKeyClass} font-mono-tabular font-semibold text-slate-900 dark:text-white cursor-pointer flex items-center justify-center ${
              scientificOpen ? 'min-h-[32px] text-sm sm:text-base' : 'min-h-[44px] text-xl sm:text-2xl'
            }`}
          >
            0
          </button>
          <button
            type="button"
            onClick={() => appendText('.')}
            className={`h-full rounded-full ${numKeyClass} font-mono-tabular font-bold text-slate-900 dark:text-white cursor-pointer flex items-center justify-center ${
              scientificOpen ? 'min-h-[32px] text-base sm:text-lg' : 'min-h-[44px] text-2xl'
            }`}
          >
            .
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            aria-label="Backspace"
            className={`h-full rounded-full ${secKeyClass} flex items-center justify-center text-slate-800 dark:text-slate-100 cursor-pointer ${
              scientificOpen ? 'min-h-[32px]' : 'min-h-[44px]'
            }`}
          >
            <Delete className={scientificOpen ? 'w-4 h-4' : 'w-5 h-5'} />
          </button>

          {/* Row 6: 00, 000, =(span 2) */}
          <button
            type="button"
            onClick={() => appendText('00')}
            className={`h-full rounded-full ${numKeyClass} font-mono-tabular font-semibold text-slate-900 dark:text-white cursor-pointer flex items-center justify-center ${
              scientificOpen ? 'min-h-[32px] text-xs sm:text-sm' : 'min-h-[44px] text-lg'
            }`}
          >
            00
          </button>
          <button
            type="button"
            onClick={() => appendText('000')}
            className={`h-full rounded-full ${numKeyClass} font-mono-tabular font-semibold text-slate-900 dark:text-white cursor-pointer flex items-center justify-center ${
              scientificOpen ? 'min-h-[32px] text-xs sm:text-sm' : 'min-h-[44px] text-lg'
            }`}
          >
            000
          </button>
          <button
            type="button"
            onClick={() => void handleEquals()}
            className={`col-span-2 h-full rounded-full ${eqKeyClass} font-bold text-white cursor-pointer flex items-center justify-center ${
              scientificOpen ? 'min-h-[32px] text-lg sm:text-xl' : 'min-h-[44px] text-2xl'
            }`}
            aria-label="Equals"
          >
            =
          </button>
        </div>
      </section>

      {/* Desktop Companion Panel */}
      {!expandedCard && (
        <aside className="lg:col-span-5 xl:col-span-5 space-y-5 hidden lg:block">
          <div className={`${isRainbowActive ? 'rainbow-glass-chassis' : 'neu-card'} rounded-3xl p-5`}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Quick Actions
              </h3>
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">

              <button
                type="button"
                onClick={() => onNavigate('finance')}
                className="neu-key rounded-2xl p-3 text-left cursor-pointer"
              >
                <div className="text-xs font-semibold text-orange-600 dark:text-orange-400">
                  Finance Suite
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  GST, EMI, Discount, Tax
                </div>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('converter')}
                className="neu-key rounded-2xl p-3 text-left cursor-pointer"
              >
                <div className="text-xs font-semibold text-orange-600 dark:text-orange-400">
                  Unit & Currency
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  16 unit categories + FX
                </div>
              </button>
            </div>
          </div>
        </aside>
      )}
    </div>
  );
};
