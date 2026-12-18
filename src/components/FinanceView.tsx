import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookmarkPlus,
  Briefcase,
  Calculator as CalcIcon,
  Copy,
  Landmark,
  Percent,
  PiggyBank,
  Receipt,
  Search,
  Share2,
  Tag,
  TrendingUp,
  Wallet,
  Wrench,
} from 'lucide-react';
import {
  addSubtractDate,
  calculateAge,
  calculateDateDifference,
  calculateDiscount,
  calculateEmi,
  calculateGst,
  calculateInterest,
  calculateProfitLoss,
  calculateSalary,
  calculateSip,
  calculateSipDelayCost,
  calculateTax,
  numberToWords,
} from '../engines/financialEngine';
import { createCalculationRecord, saveCalculation } from '../engines/historyDb';
import { cleanFloat, formatNumber } from '../engines/mathEngine';
import { AppSettings, CalcType, FinanceModuleId } from '../types/calculator';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import {
  FinanceNumericKeypad,
  FinanceOutlinedInput,
  applyKeypadInput,
} from './FinanceNumericKeypad';

interface FinanceViewProps {
  settings: AppSettings;
  onHistoryChanged: () => void;
  onNotify: (msg: string, type?: 'info' | 'error' | 'success') => void;
  requestedModule?: { mod: FinanceModuleId | 'hub'; nonce: number } | null;
}

type ToolId =
  | 'age'
  | 'date_diff'
  | 'date_math'
  | 'bill_split'
  | 'tip'
  | 'time_math'
  | 'average'
  | 'ratio'
  | 'words';

interface FinanceTileDef {
  id: FinanceModuleId;
  label: string;
  title: string;
  keywords: string;
  Icon: React.ComponentType<{ className?: string }>;
}

interface TileTheme {
  bgGradient: string;
  borderColor: string;
  textColor: string;
  badgeBg: string;
  iconBg: string;
}

const FINANCE_TILE_THEMES: Record<FinanceModuleId, TileTheme> = {
  emi: {
    bgGradient: 'bg-gradient-to-br from-blue-500/20 via-indigo-500/10 to-transparent',
    borderColor: 'border-blue-500/40 hover:border-blue-500/80 shadow-blue-500/10',
    textColor: 'text-blue-600 dark:text-blue-400',
    badgeBg: 'bg-blue-500 text-white',
    iconBg: 'bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-blue-500/40 shadow-md',
  },
  sip: {
    bgGradient: 'bg-gradient-to-br from-emerald-500/20 via-teal-500/10 to-transparent',
    borderColor: 'border-emerald-500/40 hover:border-emerald-500/80 shadow-emerald-500/10',
    textColor: 'text-emerald-600 dark:text-emerald-400',
    badgeBg: 'bg-emerald-500 text-white',
    iconBg: 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-emerald-500/40 shadow-md',
  },
  salary: {
    bgGradient: 'bg-gradient-to-br from-cyan-500/20 via-blue-500/10 to-transparent',
    borderColor: 'border-cyan-500/40 hover:border-cyan-500/80 shadow-cyan-500/10',
    textColor: 'text-cyan-600 dark:text-cyan-400',
    badgeBg: 'bg-cyan-500 text-white',
    iconBg: 'bg-gradient-to-br from-cyan-500 to-blue-600 text-white shadow-cyan-500/40 shadow-md',
  },
  gst: {
    bgGradient: 'bg-gradient-to-br from-amber-500/20 via-orange-500/10 to-transparent',
    borderColor: 'border-amber-500/40 hover:border-amber-500/80 shadow-amber-500/10',
    textColor: 'text-amber-600 dark:text-amber-400',
    badgeBg: 'bg-amber-500 text-white',
    iconBg: 'bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-amber-500/40 shadow-md',
  },
  discount: {
    bgGradient: 'bg-gradient-to-br from-rose-500/20 via-pink-500/10 to-transparent',
    borderColor: 'border-rose-500/40 hover:border-rose-500/80 shadow-rose-500/10',
    textColor: 'text-rose-600 dark:text-rose-400',
    badgeBg: 'bg-rose-500 text-white',
    iconBg: 'bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-rose-500/40 shadow-md',
  },
  profit_loss: {
    bgGradient: 'bg-gradient-to-br from-violet-500/20 via-purple-500/10 to-transparent',
    borderColor: 'border-violet-500/40 hover:border-violet-500/80 shadow-violet-500/10',
    textColor: 'text-violet-600 dark:text-violet-400',
    badgeBg: 'bg-violet-500 text-white',
    iconBg: 'bg-gradient-to-br from-violet-500 to-purple-600 text-white shadow-violet-500/40 shadow-md',
  },
  interest: {
    bgGradient: 'bg-gradient-to-br from-teal-500/20 via-emerald-500/10 to-transparent',
    borderColor: 'border-teal-500/40 hover:border-teal-500/80 shadow-teal-500/10',
    textColor: 'text-teal-600 dark:text-teal-400',
    badgeBg: 'bg-teal-500 text-white',
    iconBg: 'bg-gradient-to-br from-teal-500 to-emerald-600 text-white shadow-teal-500/40 shadow-md',
  },
  percentage: {
    bgGradient: 'bg-gradient-to-br from-yellow-500/20 via-amber-500/10 to-transparent',
    borderColor: 'border-yellow-500/40 hover:border-yellow-500/80 shadow-yellow-500/10',
    textColor: 'text-yellow-600 dark:text-yellow-400',
    badgeBg: 'bg-yellow-500 text-white',
    iconBg: 'bg-gradient-to-br from-yellow-500 to-amber-600 text-white shadow-yellow-500/40 shadow-md',
  },
  tax: {
    bgGradient: 'bg-gradient-to-br from-fuchsia-500/20 via-pink-500/10 to-transparent',
    borderColor: 'border-fuchsia-500/40 hover:border-fuchsia-500/80 shadow-fuchsia-500/10',
    textColor: 'text-fuchsia-600 dark:text-fuchsia-400',
    badgeBg: 'bg-fuchsia-500 text-white',
    iconBg: 'bg-gradient-to-br from-fuchsia-500 to-pink-600 text-white shadow-fuchsia-500/40 shadow-md',
  },
  tools: {
    bgGradient: 'bg-gradient-to-br from-slate-500/20 via-blue-500/10 to-transparent',
    borderColor: 'border-slate-500/40 hover:border-slate-500/80 shadow-slate-500/10',
    textColor: 'text-slate-700 dark:text-slate-300',
    badgeBg: 'bg-slate-700 text-white',
    iconBg: 'bg-gradient-to-br from-slate-700 to-slate-900 text-white shadow-slate-500/40 shadow-md',
  },
};

const FINANCE_TILES: FinanceTileDef[] = [
  { id: 'emi', label: 'Loan / EMI', title: 'Loan Calculator', keywords: 'loan emi mortgage car home', Icon: Landmark },
  { id: 'sip', label: 'SIP Calculator', title: 'SIP Calculator', keywords: 'sip mutual fund investment delay wealth', Icon: TrendingUp },
  { id: 'salary', label: 'Salary', title: 'Salary Calculator', keywords: 'salary wage income take home payroll tax', Icon: Wallet },
  { id: 'gst', label: 'GST', title: 'GST Calculator', keywords: 'gst vat cgst sgst invoice', Icon: Receipt },
  { id: 'discount', label: 'Discount', title: 'Discount Calculator', keywords: 'discount sale offer price off', Icon: Tag },
  { id: 'profit_loss', label: 'Profit & Loss', title: 'Profit & Loss Calculator', keywords: 'profit loss margin cost selling', Icon: Briefcase },
  { id: 'interest', label: 'Interest', title: 'Simple & Compound Interest', keywords: 'simple compound interest fd rd bank', Icon: PiggyBank },
  { id: 'percentage', label: 'Percentage', title: 'Percentage Calculator', keywords: 'percentage percent ratio increase decrease', Icon: Percent },
  { id: 'tax', label: 'Tax', title: 'Tax Calculator', keywords: 'tax income sales', Icon: CalcIcon },
  { id: 'tools', label: 'Daily Tools', title: 'Daily Utility Tools', keywords: 'bill split tip time average ratio words', Icon: Wrench },
];

const DAILY_TOOLS: { id: ToolId; label: string }[] = [
  { id: 'age', label: 'Age' },
  { id: 'date_diff', label: 'Date Diff' },
  { id: 'date_math', label: 'Date +/-' },
  { id: 'bill_split', label: 'Bill Split' },
  { id: 'tip', label: 'Tip' },
  { id: 'time_math', label: 'Time Math' },
  { id: 'average', label: 'Average' },
  { id: 'ratio', label: 'Ratio' },
  { id: 'words', label: 'To Words' },
];

export const FinanceView: React.FC<FinanceViewProps> = ({
  settings,
  onHistoryChanged,
  onNotify,
  requestedModule,
}) => {
  const [selectedMod, setSelectedMod] = useState<FinanceModuleId | null>(null);
  const [tileSearch, setTileSearch] = useState<string>('');
  const debouncedTileSearch = useDebouncedValue(tileSearch, 200);
  const [activeTool, setActiveTool] = useState<ToolId>('age');

  useEffect(() => {
    if (!requestedModule) return;
    if (requestedModule.mod === 'hub') {
      setSelectedMod(null);
    } else {
      setSelectedMod(requestedModule.mod);
    }
  }, [requestedModule]);

  const fmt = (n: number, decimals = 2) =>
    formatNumber(n, {
      precision: Math.min(decimals, settings.decimalPrecision),
      grouping: settings.numberGrouping,
    });

  const saveSummaryToHistory = async (
    expr: string,
    resultFormatted: string,
    raw: string,
    type: CalcType,
    note?: string
  ) => {
    const rec = createCalculationRecord(expr, resultFormatted, raw, type, note);
    await saveCalculation(rec);
    onHistoryChanged();
    onNotify('Saved to History', 'success');
  };

  const shareOrCopy = async (title: string, text: string) => {
    if (navigator.share) {
      try {
        await navigator.share({ title, text });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      onNotify('Summary copied to clipboard', 'success');
    } catch {
      onNotify('Clipboard unavailable', 'error');
    }
  };

  const filteredTiles = useMemo(() => {
    const q = debouncedTileSearch.trim().toLowerCase();
    if (!q) return FINANCE_TILES;
    return FINANCE_TILES.filter(
      (t) =>
        t.label.toLowerCase().includes(q) ||
        t.title.toLowerCase().includes(q) ||
        t.keywords.includes(q)
    );
  }, [debouncedTileSearch]);

  // EMI State
  const [emiPrincipal, setEmiPrincipal] = useState('');
  const [emiRate, setEmiRate] = useState('');
  const [emiTenure, setEmiTenure] = useState('');
  const [emiTenureUnit, setEmiTenureUnit] = useState<'months' | 'years'>('months');
  const [emiActiveField, setEmiActiveField] = useState<'principal' | 'rate' | 'tenure'>('tenure');
  const [emiCalculated, setEmiCalculated] = useState(false);
  const [showSchedule, setShowSchedule] = useState(false);
  const emiResultRef = useRef<HTMLDivElement>(null);

  const emiComputed = useMemo(() => {
    const p = parseFloat(emiPrincipal);
    const r = parseFloat(emiRate);
    const t = parseFloat(emiTenure);
    if (!Number.isFinite(p) || p <= 0 || !Number.isFinite(r) || r < 0 || !Number.isFinite(t) || t <= 0) {
      return null;
    }
    const months = Math.round(emiTenureUnit === 'years' ? t * 12 : t);
    if (months <= 0 || months > 600) return null;
    try {
      return { ...calculateEmi(p, r, months), months };
    } catch {
      return null;
    }
  }, [emiPrincipal, emiRate, emiTenure, emiTenureUnit]);

  const handleEmiKey = (key: string) => {
    if (emiActiveField === 'principal') setEmiPrincipal((v) => applyKeypadInput(v, key));
    else if (emiActiveField === 'rate') setEmiRate((v) => applyKeypadInput(v, key));
    else setEmiTenure((v) => applyKeypadInput(v, key));
  };

  const handleEmiBackspace = () => {
    if (emiActiveField === 'principal') setEmiPrincipal((v) => v.slice(0, -1));
    else if (emiActiveField === 'rate') setEmiRate((v) => v.slice(0, -1));
    else setEmiTenure((v) => v.slice(0, -1));
  };

  const handleEmiClearAll = () => {
    setEmiPrincipal('');
    setEmiRate('');
    setEmiTenure('');
    setEmiCalculated(false);
    setShowSchedule(false);
  };

  const handleEmiEquals = () => {
    if (!emiPrincipal || !emiRate || !emiTenure) {
      onNotify('Please enter Loan Amount, Rate of Interest, and Loan Tenure', 'error');
      return;
    }
    if (!emiComputed) {
      onNotify('Enter valid loan values (Tenure 1–600 months)', 'error');
      return;
    }
    setEmiCalculated(true);
    setTimeout(() => emiResultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
  };

  // Salary State
  const [salaryAmount, setSalaryAmount] = useState('');
  const [salaryTaxRate, setSalaryTaxRate] = useState('');
  const [salaryActiveField, setSalaryActiveField] = useState<'amount' | 'tax'>('amount');
  const [salaryCalculated, setSalaryCalculated] = useState(false);
  const salaryResultRef = useRef<HTMLDivElement>(null);

  const salaryComputed = useMemo(() => {
    const s = parseFloat(salaryAmount);
    const t = salaryTaxRate.trim() === '' ? 0 : parseFloat(salaryTaxRate);
    if (!Number.isFinite(s) || s <= 0 || !Number.isFinite(t) || t < 0 || t > 100) {
      return null;
    }
    try {
      return calculateSalary(s, t);
    } catch {
      return null;
    }
  }, [salaryAmount, salaryTaxRate]);

  const handleSalaryKey = (key: string) => {
    if (salaryActiveField === 'amount') setSalaryAmount((v) => applyKeypadInput(v, key));
    else setSalaryTaxRate((v) => applyKeypadInput(v, key));
  };

  const handleSalaryBackspace = () => {
    if (salaryActiveField === 'amount') setSalaryAmount((v) => v.slice(0, -1));
    else setSalaryTaxRate((v) => v.slice(0, -1));
  };

  const handleSalaryClearAll = () => {
    setSalaryAmount('');
    setSalaryTaxRate('');
    setSalaryCalculated(false);
  };

  const handleSalaryEquals = () => {
    if (!salaryAmount) {
      onNotify('Please enter Salary amount', 'error');
      return;
    }
    if (!salaryComputed) {
      onNotify('Enter valid salary and tax rate (0–100%)', 'error');
      return;
    }
    setSalaryCalculated(true);
    setTimeout(() => salaryResultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
  };

  // SIP State
  const [sipSubTab, setSipSubTab] = useState<'sip' | 'delay'>('sip');
  const [sipMonthly, setSipMonthly] = useState('');
  const [sipPeriodYears, setSipPeriodYears] = useState('');
  const [sipReturnRate, setSipReturnRate] = useState('');
  const [sipDelayMonths, setSipDelayMonths] = useState('');
  const [sipActiveField, setSipActiveField] = useState<'monthly' | 'period' | 'rate' | 'delay'>('monthly');
  const [sipCalculated, setSipCalculated] = useState(false);
  const sipResultRef = useRef<HTMLDivElement>(null);

  const sipComputed = useMemo(() => {
    const m = parseFloat(sipMonthly);
    const y = parseFloat(sipPeriodYears);
    const r = parseFloat(sipReturnRate);
    if (!Number.isFinite(m) || m <= 0 || !Number.isFinite(y) || y <= 0 || !Number.isFinite(r) || r < 0) {
      return null;
    }
    try {
      return calculateSip(m, y, r);
    } catch {
      return null;
    }
  }, [sipMonthly, sipPeriodYears, sipReturnRate]);

  const sipDelayComputed = useMemo(() => {
    const m = parseFloat(sipMonthly);
    const y = parseFloat(sipPeriodYears);
    const r = parseFloat(sipReturnRate);
    const d = parseFloat(sipDelayMonths);
    if (
      !Number.isFinite(m) ||
      m <= 0 ||
      !Number.isFinite(y) ||
      y <= 0 ||
      !Number.isFinite(r) ||
      r < 0 ||
      !Number.isFinite(d) ||
      d < 0
    ) {
      return null;
    }
    try {
      return calculateSipDelayCost(m, y, r, d);
    } catch {
      return null;
    }
  }, [sipMonthly, sipPeriodYears, sipReturnRate, sipDelayMonths]);

  const handleSipKey = (key: string) => {
    if (sipActiveField === 'monthly') setSipMonthly((v) => applyKeypadInput(v, key));
    else if (sipActiveField === 'period') setSipPeriodYears((v) => applyKeypadInput(v, key));
    else if (sipActiveField === 'rate') setSipReturnRate((v) => applyKeypadInput(v, key));
    else setSipDelayMonths((v) => applyKeypadInput(v, key));
  };

  const handleSipBackspace = () => {
    if (sipActiveField === 'monthly') setSipMonthly((v) => v.slice(0, -1));
    else if (sipActiveField === 'period') setSipPeriodYears((v) => v.slice(0, -1));
    else if (sipActiveField === 'rate') setSipReturnRate((v) => v.slice(0, -1));
    else setSipDelayMonths((v) => v.slice(0, -1));
  };

  const handleSipClearAll = () => {
    setSipMonthly('');
    setSipPeriodYears('');
    setSipReturnRate('');
    setSipDelayMonths('');
    setSipCalculated(false);
  };

  const handleSipEquals = () => {
    if (sipSubTab === 'sip') {
      if (!sipMonthly || !sipPeriodYears || !sipReturnRate || !sipComputed) {
        onNotify('Enter Monthly SIP Amount, Investment Period (Years), and Expected Return Rate', 'error');
        return;
      }
    } else {
      if (!sipMonthly || !sipPeriodYears || !sipReturnRate || !sipDelayMonths || !sipDelayComputed) {
        onNotify('Enter SIP Amount, Period, Return Rate, and Delay Months', 'error');
        return;
      }
    }
    setSipCalculated(true);
    setTimeout(() => sipResultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
  };

  // GST State
  const [gstAmount, setGstAmount] = useState('1000');
  const [gstRate, setGstRate] = useState('18');
  const [gstMode, setGstMode] = useState<'add' | 'remove'>('add');

  const gstComputed = useMemo(() => {
    const amt = parseFloat(gstAmount);
    const rate = parseFloat(gstRate);
    if (!Number.isFinite(amt) || amt < 0 || !Number.isFinite(rate) || rate < 0) return null;
    return calculateGst(amt, rate, gstMode);
  }, [gstAmount, gstRate, gstMode]);

  // Discount State
  const [discPrice, setDiscPrice] = useState('2499');
  const [discPct, setDiscPct] = useState('20');
  const discComputed = useMemo(() => {
    const p = parseFloat(discPrice);
    const pct = parseFloat(discPct);
    if (!Number.isFinite(p) || p < 0 || !Number.isFinite(pct) || pct < 0 || pct > 100) return null;
    return calculateDiscount(p, pct);
  }, [discPrice, discPct]);

  // Profit & Loss State
  const [costPrice, setCostPrice] = useState('1200');
  const [sellPrice, setSellPrice] = useState('1500');
  const plComputed = useMemo(() => {
    const cp = parseFloat(costPrice);
    const sp = parseFloat(sellPrice);
    if (!Number.isFinite(cp) || cp < 0 || !Number.isFinite(sp) || sp < 0) return null;
    return calculateProfitLoss(cp, sp);
  }, [costPrice, sellPrice]);

  // Interest State
  const [intPrincipal, setIntPrincipal] = useState('100000');
  const [intRate, setIntRate] = useState('8');
  const [intYears, setIntYears] = useState('3');
  const [intMode, setIntMode] = useState<'simple' | 'compound'>('compound');
  const [intCompFreq, setIntCompFreq] = useState('4');
  const intComputed = useMemo(() => {
    const p = parseFloat(intPrincipal);
    const r = parseFloat(intRate);
    const y = parseFloat(intYears);
    const f = parseInt(intCompFreq, 10) || 1;
    if (!Number.isFinite(p) || p < 0 || !Number.isFinite(r) || r < 0 || !Number.isFinite(y) || y < 0) {
      return null;
    }
    return calculateInterest(p, r, y, intMode, f);
  }, [intPrincipal, intRate, intYears, intMode, intCompFreq]);

  // Percentage State
  const [pctMode, setPctMode] = useState<'of' | 'inc' | 'dec' | 'diff'>('of');
  const [pctX, setPctX] = useState('15');
  const [pctY, setPctY] = useState('200');
  const pctComputed = useMemo(() => {
    const x = parseFloat(pctX);
    const y = parseFloat(pctY);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    if (pctMode === 'of') {
      return { label: `${x}% of ${y}`, value: cleanFloat((x / 100) * y), suffix: '' };
    }
    if (pctMode === 'inc') {
      return { label: `${x} increased by ${y}%`, value: cleanFloat(x * (1 + y / 100)), suffix: '' };
    }
    if (pctMode === 'dec') {
      return { label: `${x} decreased by ${y}%`, value: cleanFloat(x * (1 - y / 100)), suffix: '' };
    }
    if (x === 0 && y === 0) return { label: 'Difference', value: 0, suffix: '%' };
    const avg = (Math.abs(x) + Math.abs(y)) / 2;
    const diffPct = avg === 0 ? 0 : (Math.abs(x - y) / avg) * 100;
    return { label: `% Difference between ${x} & ${y}`, value: cleanFloat(diffPct), suffix: '%' };
  }, [pctMode, pctX, pctY]);

  // Tax State
  const [taxAmount, setTaxAmount] = useState('5000');
  const [taxRate, setTaxRate] = useState('10');
  const taxComputed = useMemo(() => {
    const a = parseFloat(taxAmount);
    const r = parseFloat(taxRate);
    if (!Number.isFinite(a) || a < 0 || !Number.isFinite(r) || r < 0) return null;
    return calculateTax(a, r);
  }, [taxAmount, taxRate]);

  // Daily Tools States
  const todayStr = new Date().toISOString().slice(0, 10);
  const [dobStr, setDobStr] = useState('1998-05-15');
  const [ageTargetStr, setAgeTargetStr] = useState(todayStr);
  const [dateStart, setDateStart] = useState('2026-01-01');
  const [dateEnd, setDateEnd] = useState(todayStr);
  const [dateOp, setDateOp] = useState<'add' | 'sub'>('add');
  const [addYears, setAddYears] = useState('0');
  const [addMonths, setAddMonths] = useState('1');
  const [addDays, setAddDays] = useState('15');
  const [billAmount, setBillAmount] = useState('2400');
  const [billPeople, setBillPeople] = useState('4');
  const [billTipPct, setBillTipPct] = useState('10');
  const [tipBill, setTipBill] = useState('1200');
  const [tipPct, setTipPct] = useState('15');
  const [t1H, setT1H] = useState('2');
  const [t1M, setT1M] = useState('45');
  const [t1S, setT1S] = useState('30');
  const [t2H, setT2H] = useState('1');
  const [t2M, setT2M] = useState('30');
  const [t2S, setT2S] = useState('45');
  const [timeOp, setTimeOp] = useState<'add' | 'sub'>('add');
  const [avgInput, setAvgInput] = useState('10, 20, 35, 45, 90');
  const [ratioA, setRatioA] = useState('16');
  const [ratioB, setRatioB] = useState('9');
  const [ratioTargetA, setRatioTargetA] = useState('1920');
  const [wordsNum, setWordsNum] = useState('125430');
  const [wordsSys, setWordsSys] = useState<'intl' | 'indian'>('indian');

  const inputClass =
    'w-full min-h-[46px] px-4 rounded-2xl neu-inset text-sm font-mono-tabular text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500/50';
  const labelClass = 'block text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide mb-1.5';

  const selectedTile = FINANCE_TILES.find((t) => t.id === selectedMod);
  const activeTheme = (selectedMod ? FINANCE_TILE_THEMES[selectedMod] : null) || FINANCE_TILE_THEMES.emi;

  // ==================== HUB ICON GRID (Colorful Professional) ====================
  if (selectedMod === null) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-3xl bg-gradient-to-r from-blue-500/10 via-indigo-500/10 to-emerald-500/10 border border-blue-500/20 shadow-xl backdrop-blur-md">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/15 text-blue-600 dark:text-blue-400 text-xs font-bold uppercase tracking-wider">
              Professional Suite
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Finance & Utility Calculators
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              Select any vibrant professional financial tool below for instant calculations
            </p>
          </div>

          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={tileSearch}
              onChange={(e) => setTileSearch(e.target.value)}
              placeholder="Search Loan, SIP, Salary, GST..."
              className="w-full min-h-[46px] pl-11 pr-4 rounded-2xl neu-inset text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/50 shadow-inner"
            />
          </div>
        </div>

        {filteredTiles.length === 0 ? (
          <div className="neu-surface rounded-3xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No finance tools found matching &ldquo;{tileSearch}&rdquo;
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5 sm:gap-4">
            {filteredTiles.map(({ id, label, Icon }) => {
              const theme = FINANCE_TILE_THEMES[id] || FINANCE_TILE_THEMES.emi;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setSelectedMod(id);
                    setTileSearch('');
                  }}
                  className={`neu-card rounded-3xl min-h-[120px] sm:min-h-[135px] p-4 flex flex-col items-center justify-center gap-3 text-center cursor-pointer transition-all duration-300 hover:scale-105 hover:shadow-xl ${theme.bgGradient} border ${theme.borderColor} group`}
                >
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-transform duration-300 group-hover:scale-110 ${theme.iconBg}`}>
                    <Icon className="w-6 h-6 text-white" />
                  </div>
                  <span className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 leading-tight group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // ==================== ISOLATED SINGLE CALCULATOR VIEW (Colorful Professional) ====================
  return (
    <div className="space-y-5">
      {/* Top Back & Header Bar */}
      <div className="flex items-center justify-between gap-3 p-4 rounded-3xl bg-gradient-to-r from-slate-900/5 via-blue-500/5 to-indigo-500/5 border border-slate-200/60 dark:border-white/10 shadow-md">
        <button
          type="button"
          onClick={() => setSelectedMod(null)}
          className="min-h-[44px] px-4 rounded-2xl neu-key inline-flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-slate-100 cursor-pointer hover:text-blue-600 dark:hover:text-blue-400 transition-colors shadow-sm"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to All Finance Tools</span>
        </button>

        {selectedTile && (
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center ${activeTheme.iconBg}`}>
              <selectedTile.Icon className="w-5 h-5 text-white" />
            </div>
            <div className="text-right">
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                {selectedTile.title}
              </h2>
              <span className={`text-[11px] font-bold uppercase tracking-wider ${activeTheme.textColor}`}>
                Professional Finance Suite
              </span>
            </div>
          </div>
        )}
      </div>

      {/* 1. LOAN CALCULATOR (EMI) */}
      {selectedMod === 'emi' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className={`lg:col-span-6 neu-surface rounded-3xl p-5 sm:p-6 space-y-4 shadow-xl border ${activeTheme.borderColor} ${activeTheme.bgGradient}`}>
              <FinanceOutlinedInput
                label="Loan Amount"
                value={emiPrincipal}
                active={emiActiveField === 'principal'}
                onFocusField={() => setEmiActiveField('principal')}
                onChangeValue={setEmiPrincipal}
              />

              <FinanceOutlinedInput
                label="Rate of Interest"
                value={emiRate}
                active={emiActiveField === 'rate'}
                onFocusField={() => setEmiActiveField('rate')}
                onChangeValue={setEmiRate}
                suffix="%"
              />

              <FinanceOutlinedInput
                label="Loan Tenure"
                value={emiTenure}
                active={emiActiveField === 'tenure'}
                onFocusField={() => setEmiActiveField('tenure')}
                onChangeValue={setEmiTenure}
              />

              <div className="flex items-center justify-end gap-5 py-2">
                <button
                  type="button"
                  onClick={() => setEmiTenureUnit('months')}
                  className="inline-flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-slate-200 cursor-pointer min-h-[36px]"
                >
                  <span
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                      emiTenureUnit === 'months'
                        ? 'border-blue-600 dark:border-blue-400 bg-blue-500/20'
                        : 'border-slate-400 dark:border-slate-500'
                    }`}
                  >
                    {emiTenureUnit === 'months' && (
                      <span className="w-2.5 h-2.5 rounded-full bg-blue-600 dark:bg-blue-400" />
                    )}
                  </span>
                  <span>Months</span>
                </button>

                <button
                  type="button"
                  onClick={() => setEmiTenureUnit('years')}
                  className="inline-flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-slate-200 cursor-pointer min-h-[36px]"
                >
                  <span
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                      emiTenureUnit === 'years'
                        ? 'border-blue-600 dark:border-blue-400 bg-blue-500/20'
                        : 'border-slate-400 dark:border-slate-500'
                    }`}
                  >
                    {emiTenureUnit === 'years' && (
                      <span className="w-2.5 h-2.5 rounded-full bg-blue-600 dark:bg-blue-400" />
                    )}
                  </span>
                  <span>Years</span>
                </button>
              </div>

              <FinanceNumericKeypad
                onKey={handleEmiKey}
                onClearAll={handleEmiClearAll}
                onBackspace={handleEmiBackspace}
                onEquals={handleEmiEquals}
              />
            </div>

            <div
              ref={emiResultRef}
              className={`lg:col-span-6 neu-surface rounded-3xl p-5 sm:p-6 space-y-4 shadow-xl border border-blue-500/20 ${
                !emiCalculated ? 'hidden lg:block' : 'block'
              }`}
            >
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Loan EMI Results & Breakdown
              </h3>

              {emiCalculated && emiComputed ? (
                <div className="space-y-4">
                  <div className="rounded-2xl bg-gradient-to-br from-blue-500/15 via-indigo-500/10 to-transparent border border-blue-500/30 p-5 space-y-3.5">
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-bold text-slate-700 dark:text-slate-300">
                        Monthly EMI ({emiComputed.months} mo)
                      </span>
                      <span className="font-mono-tabular text-2xl sm:text-3xl font-extrabold text-blue-600 dark:text-blue-400">
                        {fmt(emiComputed.monthlyEmi)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-slate-500 dark:text-slate-400">Principal Amount</span>
                      <span className="font-mono-tabular font-bold text-slate-900 dark:text-white">
                        {fmt(parseFloat(emiPrincipal))}
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-slate-500 dark:text-slate-400">Total Interest Payable</span>
                      <span className="font-mono-tabular font-bold text-orange-600 dark:text-orange-400">
                        {fmt(emiComputed.totalInterest)}
                      </span>
                    </div>
                    <div className="pt-3 border-t border-dashed border-blue-500/30 flex justify-between items-center">
                      <span className="font-extrabold text-slate-900 dark:text-white">Total Payment</span>
                      <span className="font-mono-tabular text-xl font-extrabold text-slate-900 dark:text-white">
                        {fmt(emiComputed.totalPayment)}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="h-3 w-full rounded-full overflow-hidden bg-slate-200 dark:bg-slate-800 flex shadow-inner">
                      <div
                        className="bg-blue-600 h-full transition-all"
                        style={{
                          width: `${Math.min(
                            100,
                            (parseFloat(emiPrincipal) / Math.max(1, emiComputed.totalPayment)) * 100
                          )}%`,
                        }}
                      />
                      <div className="bg-orange-500 h-full flex-1 transition-all" />
                    </div>
                    <div className="flex justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
                      <span>
                        Principal ({((parseFloat(emiPrincipal) / Math.max(1, emiComputed.totalPayment)) * 100).toFixed(1)}%)
                      </span>
                      <span>
                        Interest ({((emiComputed.totalInterest / Math.max(1, emiComputed.totalPayment)) * 100).toFixed(1)}%)
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowSchedule((s) => !s)}
                      className="min-h-[42px] px-4 rounded-full neu-key text-xs font-bold text-blue-600 dark:text-blue-400 cursor-pointer shadow-sm"
                    >
                      {showSchedule ? 'Hide Schedule' : 'Amortization Schedule'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void saveSummaryToHistory(
                          `EMI: ${emiPrincipal} @ ${emiRate}% (${emiComputed.months}m)`,
                          fmt(emiComputed.monthlyEmi),
                          String(emiComputed.monthlyEmi),
                          'emi',
                          `Total Interest: ${fmt(emiComputed.totalInterest)}`
                        )
                      }
                      className="min-h-[42px] px-4 rounded-full neu-key text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
                    >
                      <BookmarkPlus className="w-4 h-4 text-orange-500" />
                      <span>Save Record</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void shareOrCopy(
                          'Loan EMI Summary',
                          `Loan: ${emiPrincipal} @ ${emiRate}% for ${emiComputed.months} months\nMonthly EMI: ${fmt(emiComputed.monthlyEmi)}\nTotal Interest: ${fmt(emiComputed.totalInterest)}\nTotal Payment: ${fmt(emiComputed.totalPayment)}`
                        )
                      }
                      className="min-h-[42px] px-4 rounded-full neu-key text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
                    >
                      <Share2 className="w-4 h-4" />
                      <span>Share</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="neu-inset rounded-2xl p-6 text-sm font-medium text-slate-500 dark:text-slate-400">
                  Enter Loan Amount, Interest Rate, and Tenure using the keypad, then tap <strong className="text-blue-600 font-bold">=</strong> to calculate EMI.
                </div>
              )}
            </div>
          </div>

          {emiCalculated && showSchedule && emiComputed && (
            <div className="neu-surface rounded-3xl p-5 sm:p-6 overflow-hidden shadow-xl border border-blue-500/20">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white mb-3">
                Monthly Amortization Schedule
              </h3>
              <div className="max-h-80 overflow-auto rounded-2xl neu-inset p-2">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="text-slate-500 dark:text-slate-400 border-b border-slate-200/70 dark:border-white/10 font-bold">
                    <tr>
                      <th className="py-2.5 px-3">Month</th>
                      <th className="py-2.5 px-3 text-right">EMI</th>
                      <th className="py-2.5 px-3 text-right">Principal</th>
                      <th className="py-2.5 px-3 text-right">Interest</th>
                      <th className="py-2.5 px-3 text-right">Balance</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono-tabular divide-y divide-slate-200/40 dark:divide-white/5 font-medium">
                    {emiComputed.schedule.map((row) => (
                      <tr key={row.month} className="hover:bg-blue-500/5">
                        <td className="py-2 px-3 text-slate-700 dark:text-slate-300">{row.month}</td>
                        <td className="py-2 px-3 text-right text-slate-900 dark:text-white font-bold">{fmt(row.emi)}</td>
                        <td className="py-2 px-3 text-right text-emerald-600 dark:text-emerald-400">{fmt(row.principalPaid)}</td>
                        <td className="py-2 px-3 text-right text-orange-600 dark:text-orange-400">{fmt(row.interestPaid)}</td>
                        <td className="py-2 px-3 text-right text-slate-700 dark:text-slate-300">{fmt(row.balance)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 2. SALARY CALCULATOR */}
      {selectedMod === 'salary' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className={`lg:col-span-6 neu-surface rounded-3xl p-5 sm:p-6 space-y-4 shadow-xl border ${activeTheme.borderColor} ${activeTheme.bgGradient}`}>
            <FinanceOutlinedInput
              label="Salary amount"
              value={salaryAmount}
              active={salaryActiveField === 'amount'}
              onFocusField={() => setSalaryActiveField('amount')}
              onChangeValue={setSalaryAmount}
            />

            <FinanceOutlinedInput
              label="Tax rate"
              value={salaryTaxRate}
              active={salaryActiveField === 'tax'}
              onFocusField={() => setSalaryActiveField('tax')}
              onChangeValue={setSalaryTaxRate}
              suffix="%"
            />

            <FinanceNumericKeypad
              onKey={handleSalaryKey}
              onClearAll={handleSalaryClearAll}
              onBackspace={handleSalaryBackspace}
              onEquals={handleSalaryEquals}
            />
          </div>

          <div
            ref={salaryResultRef}
            className={`lg:col-span-6 neu-surface rounded-3xl p-5 sm:p-6 space-y-4 shadow-xl border border-cyan-500/20 ${
              !salaryCalculated ? 'hidden lg:block' : 'block'
            }`}
          >
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              Salary Breakdown & Net Pay
            </h3>

            {salaryCalculated && salaryComputed ? (
              <div className="space-y-4">
                <div className="rounded-2xl bg-gradient-to-br from-cyan-500/15 via-blue-500/10 to-transparent border border-cyan-500/30 p-5 space-y-3.5">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-bold text-slate-700 dark:text-slate-300">
                      Net Take-Home Salary
                    </span>
                    <span className="font-mono-tabular text-2xl sm:text-3xl font-extrabold text-cyan-600 dark:text-cyan-400">
                      {fmt(salaryComputed.netSalary)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-slate-500 dark:text-slate-400">Gross Salary</span>
                    <span className="font-mono-tabular font-bold text-slate-900 dark:text-white">
                      {fmt(salaryComputed.grossSalary)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-slate-500 dark:text-slate-400">
                      Tax Deducted ({salaryComputed.taxRate}%)
                    </span>
                    <span className="font-mono-tabular font-bold text-orange-600 dark:text-orange-400">
                      -{fmt(salaryComputed.taxAmount)}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="neu-inset rounded-2xl p-4 text-center">
                    <div className="text-xs font-bold text-slate-500 dark:text-slate-400">Monthly Net</div>
                    <div className="font-mono-tabular text-base font-extrabold text-slate-900 dark:text-white mt-1">
                      {fmt(salaryComputed.monthlyNet)}
                    </div>
                  </div>
                  <div className="neu-inset rounded-2xl p-4 text-center">
                    <div className="text-xs font-bold text-slate-500 dark:text-slate-400">Annual Net</div>
                    <div className="font-mono-tabular text-base font-extrabold text-slate-900 dark:text-white mt-1">
                      {fmt(salaryComputed.annualNet)}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() =>
                      void saveSummaryToHistory(
                        `Salary: ${salaryAmount} - ${salaryTaxRate || '0'}% tax`,
                        fmt(salaryComputed.netSalary),
                        String(salaryComputed.netSalary),
                        'salary',
                        `Tax: ${fmt(salaryComputed.taxAmount)}`
                      )
                    }
                    className="min-h-[42px] px-4 rounded-full neu-key text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
                  >
                    <BookmarkPlus className="w-4 h-4 text-orange-500" />
                    <span>Save Record</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void shareOrCopy(
                        'Salary Summary',
                        `Gross Salary: ${fmt(salaryComputed.grossSalary)}\nTax (${salaryComputed.taxRate}%): ${fmt(salaryComputed.taxAmount)}\nNet Salary: ${fmt(salaryComputed.netSalary)}`
                      )
                    }
                    className="min-h-[42px] px-4 rounded-full neu-key text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>Share</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="neu-inset rounded-2xl p-6 text-sm font-medium text-slate-500 dark:text-slate-400">
                Enter Salary amount and Tax rate using the keypad, then tap <strong className="text-cyan-600 font-bold">=</strong> to calculate net pay.
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. SIP CALCULATOR & SIP DELAY COST */}
      {selectedMod === 'sip' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className={`lg:col-span-6 neu-surface rounded-3xl p-5 sm:p-6 space-y-4 shadow-xl border ${activeTheme.borderColor} ${activeTheme.bgGradient}`}>
            <div className="grid grid-cols-2 gap-3 p-1 rounded-2xl neu-inset">
              <button
                type="button"
                onClick={() => {
                  setSipSubTab('sip');
                  if (sipActiveField === 'delay') setSipActiveField('monthly');
                }}
                className={`min-h-[42px] rounded-xl text-xs font-extrabold cursor-pointer transition-all ${
                  sipSubTab === 'sip'
                    ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30'
                    : 'text-slate-700 dark:text-slate-200'
                }`}
              >
                SIP Projection
              </button>
              <button
                type="button"
                onClick={() => setSipSubTab('delay')}
                className={`min-h-[42px] rounded-xl text-xs font-extrabold cursor-pointer transition-all ${
                  sipSubTab === 'delay'
                    ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30'
                    : 'text-slate-700 dark:text-slate-200'
                }`}
              >
                SIP Delay Cost
              </button>
            </div>

            <FinanceOutlinedInput
              label="Monthly SIP Amount"
              value={sipMonthly}
              active={sipActiveField === 'monthly'}
              onFocusField={() => setSipActiveField('monthly')}
              onChangeValue={setSipMonthly}
            />

            <FinanceOutlinedInput
              label="Investment Period"
              value={sipPeriodYears}
              active={sipActiveField === 'period'}
              onFocusField={() => setSipActiveField('period')}
              onChangeValue={setSipPeriodYears}
              suffix="Years"
            />

            <FinanceOutlinedInput
              label="Expected Return Rate"
              value={sipReturnRate}
              active={sipActiveField === 'rate'}
              onFocusField={() => setSipActiveField('rate')}
              onChangeValue={setSipReturnRate}
              suffix="%"
            />

            {sipSubTab === 'delay' && (
              <FinanceOutlinedInput
                label="Delay Period"
                value={sipDelayMonths}
                active={sipActiveField === 'delay'}
                onFocusField={() => setSipActiveField('delay')}
                onChangeValue={setSipDelayMonths}
                suffix="Months"
              />
            )}

            <FinanceNumericKeypad
              onKey={handleSipKey}
              onClearAll={handleSipClearAll}
              onBackspace={handleSipBackspace}
              onEquals={handleSipEquals}
            />
          </div>

          <div
            ref={sipResultRef}
            className={`lg:col-span-6 neu-surface rounded-3xl p-5 sm:p-6 space-y-4 shadow-xl border border-emerald-500/20 ${
              !sipCalculated ? 'hidden lg:block' : 'block'
            }`}
          >
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              {sipSubTab === 'sip' ? 'SIP Wealth Projection' : 'SIP Delay Cost Analysis'}
            </h3>

            {sipCalculated && sipSubTab === 'sip' && sipComputed ? (
              <div className="space-y-4">
                <div className="rounded-2xl bg-gradient-to-br from-emerald-500/15 via-teal-500/10 to-transparent border border-emerald-500/30 p-5 space-y-3.5">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-bold text-slate-700 dark:text-slate-300">
                      Total Maturity Value
                    </span>
                    <span className="font-mono-tabular text-2xl sm:text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">
                      {fmt(sipComputed.maturityAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-slate-500 dark:text-slate-400">
                      Invested ({sipComputed.months} mo)
                    </span>
                    <span className="font-mono-tabular font-bold text-slate-900 dark:text-white">
                      {fmt(sipComputed.totalInvested)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-slate-500 dark:text-slate-400">Estimated Returns</span>
                    <span className="font-mono-tabular font-extrabold text-emerald-600 dark:text-emerald-400">
                      +{fmt(sipComputed.estimatedReturns)}
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="h-3 w-full rounded-full overflow-hidden bg-slate-200 dark:bg-slate-800 flex shadow-inner">
                    <div
                      className="bg-slate-600 h-full transition-all"
                      style={{
                        width: `${Math.min(
                          100,
                          (sipComputed.totalInvested / Math.max(1, sipComputed.maturityAmount)) * 100
                        )}%`,
                      }}
                    />
                    <div className="bg-emerald-500 h-full flex-1 transition-all" />
                  </div>
                  <div className="flex justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
                    <span>
                      Invested ({((sipComputed.totalInvested / Math.max(1, sipComputed.maturityAmount)) * 100).toFixed(1)}%)
                    </span>
                    <span>
                      Returns ({((sipComputed.estimatedReturns / Math.max(1, sipComputed.maturityAmount)) * 100).toFixed(1)}%)
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() =>
                      void saveSummaryToHistory(
                        `SIP: ${sipMonthly}/mo × ${sipPeriodYears}y @ ${sipReturnRate}%`,
                        fmt(sipComputed.maturityAmount),
                        String(sipComputed.maturityAmount),
                        'sip',
                        `Invested: ${fmt(sipComputed.totalInvested)}, Gains: ${fmt(sipComputed.estimatedReturns)}`
                      )
                    }
                    className="min-h-[42px] px-4 rounded-full neu-key text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
                  >
                    <BookmarkPlus className="w-4 h-4 text-orange-500" />
                    <span>Save Record</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void shareOrCopy(
                        'SIP Summary',
                        `Monthly SIP: ${sipMonthly} for ${sipPeriodYears} yrs @ ${sipReturnRate}%\nInvested: ${fmt(sipComputed.totalInvested)}\nReturns: ${fmt(sipComputed.estimatedReturns)}\nMaturity Value: ${fmt(sipComputed.maturityAmount)}`
                      )
                    }
                    className="min-h-[42px] px-4 rounded-full neu-key text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>Share</span>
                  </button>
                </div>
              </div>
            ) : sipCalculated && sipSubTab === 'delay' && sipDelayComputed ? (
              <div className="space-y-4">
                <div className="rounded-2xl bg-gradient-to-br from-red-500/15 via-rose-500/10 to-transparent border border-red-500/30 p-5 space-y-3.5">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-bold text-slate-700 dark:text-slate-200">
                      Cost of {sipDelayComputed.delayMonths} mo Delay
                    </span>
                    <span className="font-mono-tabular text-2xl sm:text-3xl font-extrabold text-red-600 dark:text-red-400">
                      -{fmt(sipDelayComputed.delayCost)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-slate-500 dark:text-slate-400">If Started Today</span>
                    <span className="font-mono-tabular font-bold text-emerald-600 dark:text-emerald-400">
                      {fmt(sipDelayComputed.startTodayMaturity)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-slate-500 dark:text-slate-400">
                      If Delayed by {sipDelayComputed.delayMonths} mo
                    </span>
                    <span className="font-mono-tabular font-bold text-slate-900 dark:text-white">
                      {fmt(sipDelayComputed.delayedMaturity)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() =>
                      void saveSummaryToHistory(
                        `SIP Delay (${sipDelayMonths}m): ${sipMonthly}/mo × ${sipPeriodYears}y @ ${sipReturnRate}%`,
                        fmt(sipDelayComputed.delayCost),
                        String(sipDelayComputed.delayCost),
                        'sip',
                        `Today: ${fmt(sipDelayComputed.startTodayMaturity)} vs Delayed: ${fmt(sipDelayComputed.delayedMaturity)}`
                      )
                    }
                    className="min-h-[42px] px-4 rounded-full neu-key text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
                  >
                    <BookmarkPlus className="w-4 h-4 text-orange-500" />
                    <span>Save Record</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void shareOrCopy(
                        'SIP Delay Cost',
                        `SIP ${sipMonthly}/mo (${sipPeriodYears}y @ ${sipReturnRate}%) delayed by ${sipDelayMonths} months:\nStart Today: ${fmt(sipDelayComputed.startTodayMaturity)}\nDelayed: ${fmt(sipDelayComputed.delayedMaturity)}\nLoss Due to Delay: ${fmt(sipDelayComputed.delayCost)}`
                      )
                    }
                    className="min-h-[42px] px-4 rounded-full neu-key text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>Share</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="neu-inset rounded-2xl p-6 text-sm font-medium text-slate-500 dark:text-slate-400">
                Enter SIP Amount, Period, and Return Rate using the keypad, then tap <strong className="text-emerald-600 font-bold">=</strong> to project returns.
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. GST CALCULATOR */}
      {selectedMod === 'gst' && (
        <div className={`neu-surface rounded-3xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 shadow-xl border ${activeTheme.borderColor} ${activeTheme.bgGradient}`}>
          <div className="lg:col-span-6 space-y-4">
            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">GST Calculation Suite</h3>
            <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl neu-inset">
              <button
                type="button"
                onClick={() => setGstMode('add')}
                className={`min-h-[42px] rounded-xl text-xs font-extrabold cursor-pointer transition-all ${
                  gstMode === 'add'
                    ? 'bg-amber-500 text-white shadow-md shadow-amber-500/30'
                    : 'text-slate-700 dark:text-slate-200'
                }`}
              >
                Add GST (+%)
              </button>
              <button
                type="button"
                onClick={() => setGstMode('remove')}
                className={`min-h-[42px] rounded-xl text-xs font-extrabold cursor-pointer transition-all ${
                  gstMode === 'remove'
                    ? 'bg-amber-500 text-white shadow-md shadow-amber-500/30'
                    : 'text-slate-700 dark:text-slate-200'
                }`}
              >
                Remove GST (-%)
              </button>
            </div>

            <div>
              <label className={labelClass}>
                {gstMode === 'add' ? 'Base Amount' : 'Total Amount (Incl. GST)'}
              </label>
              <input
                type="number"
                value={gstAmount}
                onChange={(e) => setGstAmount(e.target.value)}
                min="0"
                step="any"
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>GST Slab (%)</label>
              <div className="grid grid-cols-5 gap-2">
                {['5', '12', '18', '28'].map((slab) => (
                  <button
                    key={slab}
                    type="button"
                    onClick={() => setGstRate(slab)}
                    className={`min-h-[42px] rounded-xl text-xs font-bold cursor-pointer transition-all ${
                      gstRate === slab
                        ? 'bg-amber-500 text-white shadow-md shadow-amber-500/30'
                        : 'neu-key text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {slab}%
                  </button>
                ))}
                <input
                  type="number"
                  value={gstRate}
                  onChange={(e) => setGstRate(e.target.value)}
                  min="0"
                  step="any"
                  aria-label="Custom GST rate"
                  placeholder="Custom"
                  className="min-h-[42px] px-2 rounded-xl neu-inset text-xs font-mono-tabular font-bold text-center text-slate-900 dark:text-white"
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 neu-inset rounded-2xl p-6 flex flex-col justify-between space-y-4 border border-amber-500/30">
            {gstComputed ? (
              <>
                <div className="space-y-3.5">
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-slate-500 dark:text-slate-400">Taxable Amount</span>
                    <span className="font-mono-tabular font-bold text-slate-900 dark:text-white">
                      {fmt(gstComputed.taxableAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-slate-500 dark:text-slate-400">
                      Total GST ({gstRate}%)
                    </span>
                    <span className="font-mono-tabular font-extrabold text-amber-600 dark:text-amber-400">
                      {fmt(gstComputed.gstAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-xs text-slate-500 dark:text-slate-400 font-medium">
                    <span>CGST ({Number(gstRate) / 2}%) / SGST ({Number(gstRate) / 2}%)</span>
                    <span className="font-mono-tabular">
                      {fmt(gstComputed.cgstAmount)} + {fmt(gstComputed.sgstAmount)}
                    </span>
                  </div>
                  <div className="pt-3 border-t border-slate-200/80 dark:border-white/10 flex justify-between items-center">
                    <span className="font-extrabold text-slate-900 dark:text-white">Final Total</span>
                    <span className="font-mono-tabular text-2xl font-extrabold text-slate-900 dark:text-white">
                      {fmt(gstComputed.totalAmount)}
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      void saveSummaryToHistory(
                        `GST ${gstMode === 'add' ? '+' : '-'}${gstRate}% on ${gstAmount}`,
                        fmt(gstComputed.totalAmount),
                        String(gstComputed.totalAmount),
                        'gst',
                        `Taxable: ${fmt(gstComputed.taxableAmount)}, GST: ${fmt(gstComputed.gstAmount)}`
                      )
                    }
                    className="min-h-[42px] px-4 rounded-full neu-key text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
                  >
                    <BookmarkPlus className="w-4 h-4 text-orange-500" />
                    <span>Save Record</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void shareOrCopy(
                        'GST Summary',
                        `Taxable: ${fmt(gstComputed.taxableAmount)}\nGST (${gstRate}%): ${fmt(gstComputed.gstAmount)}\nTotal: ${fmt(gstComputed.totalAmount)}`
                      )
                    }
                    className="min-h-[42px] px-4 rounded-full neu-key text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>Share</span>
                  </button>
                </div>
              </>
            ) : (
              <p className="text-sm font-semibold text-red-600 dark:text-red-400">
                Enter valid non-negative amount and GST percentage.
              </p>
            )}
          </div>
        </div>
      )}

      {/* 5. DISCOUNT CALCULATOR */}
      {selectedMod === 'discount' && (
        <div className={`neu-surface rounded-3xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 shadow-xl border ${activeTheme.borderColor} ${activeTheme.bgGradient}`}>
          <div className="lg:col-span-6 space-y-4">
            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">Discount Calculator</h3>
            <div>
              <label className={labelClass}>Original Price</label>
              <input
                type="number"
                value={discPrice}
                onChange={(e) => setDiscPrice(e.target.value)}
                min="0"
                step="any"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Discount Percentage (%)</label>
              <input
                type="number"
                value={discPct}
                onChange={(e) => setDiscPct(e.target.value)}
                min="0"
                max="100"
                step="any"
                className={inputClass}
              />
            </div>
          </div>
          <div className="lg:col-span-6 neu-inset rounded-2xl p-6 flex flex-col justify-between space-y-4 border border-rose-500/30">
            {discComputed ? (
              <>
                <div className="space-y-3.5">
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-slate-500 dark:text-slate-400">You Save</span>
                    <span className="font-mono-tabular font-extrabold text-emerald-600 dark:text-emerald-400 text-lg">
                      {fmt(discComputed.savings)}
                    </span>
                  </div>
                  <div className="pt-3 border-t border-slate-200/80 dark:border-white/10 flex justify-between items-center">
                    <span className="font-extrabold text-slate-900 dark:text-white">Final Discounted Price</span>
                    <span className="font-mono-tabular text-2xl sm:text-3xl font-extrabold text-rose-600 dark:text-rose-400">
                      {fmt(discComputed.finalPrice)}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void saveSummaryToHistory(
                      `${discPrice} - ${discPct}% discount`,
                      fmt(discComputed.finalPrice),
                      String(discComputed.finalPrice),
                      'discount',
                      `Saved: ${fmt(discComputed.savings)}`
                    )
                  }
                  className="self-start min-h-[42px] px-4 rounded-full neu-key text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <BookmarkPlus className="w-4 h-4 text-orange-500" />
                  <span>Save Record</span>
                </button>
              </>
            ) : (
              <p className="text-sm font-semibold text-red-600 dark:text-red-400">Enter valid price and 0–100% discount.</p>
            )}
          </div>
        </div>
      )}

      {/* 6. PROFIT & LOSS */}
      {selectedMod === 'profit_loss' && (
        <div className={`neu-surface rounded-3xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 shadow-xl border ${activeTheme.borderColor} ${activeTheme.bgGradient}`}>
          <div className="lg:col-span-6 space-y-4">
            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">Profit & Loss Calculator</h3>
            <div>
              <label className={labelClass}>Cost Price (CP)</label>
              <input
                type="number"
                value={costPrice}
                onChange={(e) => setCostPrice(e.target.value)}
                min="0"
                step="any"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Selling Price (SP)</label>
              <input
                type="number"
                value={sellPrice}
                onChange={(e) => setSellPrice(e.target.value)}
                min="0"
                step="any"
                className={inputClass}
              />
            </div>
          </div>
          <div className="lg:col-span-6 neu-inset rounded-2xl p-6 flex flex-col justify-between space-y-4 border border-violet-500/30">
            {plComputed ? (
              <>
                <div className="space-y-3.5">
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-slate-500 dark:text-slate-400">Outcome Status</span>
                    <span
                      className={`font-extrabold text-base ${
                        plComputed.status === 'Profit'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : plComputed.status === 'Loss'
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {plComputed.status}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-slate-500 dark:text-slate-400">{plComputed.status} Amount</span>
                    <span className="font-mono-tabular font-bold text-slate-900 dark:text-white">
                      {fmt(plComputed.amount)}
                    </span>
                  </div>
                  <div className="pt-3 border-t border-slate-200/80 dark:border-white/10 flex justify-between items-center">
                    <span className="font-extrabold text-slate-900 dark:text-white">{plComputed.status} Percentage</span>
                    <span className="font-mono-tabular text-2xl sm:text-3xl font-extrabold text-violet-600 dark:text-violet-400">
                      {fmt(plComputed.percent)}%
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void saveSummaryToHistory(
                      `CP ${costPrice} -> SP ${sellPrice}`,
                      `${plComputed.status} ${fmt(plComputed.amount)} (${fmt(plComputed.percent)}%)`,
                      String(plComputed.signedAmount),
                      'profit_loss'
                    )
                  }
                  className="self-start min-h-[42px] px-4 rounded-full neu-key text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <BookmarkPlus className="w-4 h-4 text-orange-500" />
                  <span>Save Record</span>
                </button>
              </>
            ) : (
              <p className="text-sm font-semibold text-red-600 dark:text-red-400">Enter valid non-negative prices.</p>
            )}
          </div>
        </div>
      )}

      {/* 7. INTEREST CALCULATOR */}
      {selectedMod === 'interest' && (
        <div className={`neu-surface rounded-3xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 shadow-xl border ${activeTheme.borderColor} ${activeTheme.bgGradient}`}>
          <div className="lg:col-span-6 space-y-4">
            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
              Simple & Compound Interest Suite
            </h3>
            <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl neu-inset">
              <button
                type="button"
                onClick={() => setIntMode('simple')}
                className={`min-h-[42px] rounded-xl text-xs font-extrabold cursor-pointer transition-all ${
                  intMode === 'simple'
                    ? 'bg-teal-500 text-white shadow-md shadow-teal-500/30'
                    : 'text-slate-700 dark:text-slate-200'
                }`}
              >
                Simple Interest
              </button>
              <button
                type="button"
                onClick={() => setIntMode('compound')}
                className={`min-h-[42px] rounded-xl text-xs font-extrabold cursor-pointer transition-all ${
                  intMode === 'compound'
                    ? 'bg-teal-500 text-white shadow-md shadow-teal-500/30'
                    : 'text-slate-700 dark:text-slate-200'
                }`}
              >
                Compound Interest
              </button>
            </div>
            <div>
              <label className={labelClass}>Principal Amount</label>
              <input
                type="number"
                value={intPrincipal}
                onChange={(e) => setIntPrincipal(e.target.value)}
                min="0"
                step="any"
                className={inputClass}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>Annual Rate (%)</label>
                <input
                  type="number"
                  value={intRate}
                  onChange={(e) => setIntRate(e.target.value)}
                  min="0"
                  step="any"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Duration (Years)</label>
                <input
                  type="number"
                  value={intYears}
                  onChange={(e) => setIntYears(e.target.value)}
                  min="0"
                  step="any"
                  className={inputClass}
                />
              </div>
            </div>
            {intMode === 'compound' && (
              <div>
                <label className={labelClass}>Compounding Frequency</label>
                <select
                  value={intCompFreq}
                  onChange={(e) => setIntCompFreq(e.target.value)}
                  className={inputClass}
                >
                  <option value="1" className="bg-white dark:bg-slate-900">Annually (1×/yr)</option>
                  <option value="2" className="bg-white dark:bg-slate-900">Half-Yearly (2×/yr)</option>
                  <option value="4" className="bg-white dark:bg-slate-900">Quarterly (4×/yr)</option>
                  <option value="12" className="bg-white dark:bg-slate-900">Monthly (12×/yr)</option>
                </select>
              </div>
            )}
          </div>
          <div className="lg:col-span-6 neu-inset rounded-2xl p-6 flex flex-col justify-between space-y-4 border border-teal-500/30">
            {intComputed ? (
              <>
                <div className="space-y-3.5">
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-slate-500 dark:text-slate-400">Principal</span>
                    <span className="font-mono-tabular font-bold text-slate-900 dark:text-white">
                      {fmt(parseFloat(intPrincipal))}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-slate-500 dark:text-slate-400">Total Interest Earned</span>
                    <span className="font-mono-tabular font-extrabold text-teal-600 dark:text-teal-400 text-base">
                      {fmt(intComputed.interest)}
                    </span>
                  </div>
                  <div className="pt-3 border-t border-slate-200/80 dark:border-white/10 flex justify-between items-center">
                    <span className="font-extrabold text-slate-900 dark:text-white">Total Maturity Amount</span>
                    <span className="font-mono-tabular text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
                      {fmt(intComputed.totalAmount)}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void saveSummaryToHistory(
                      `${intMode === 'simple' ? 'SI' : 'CI'}: ${intPrincipal} @ ${intRate}% × ${intYears}y`,
                      fmt(intComputed.totalAmount),
                      String(intComputed.totalAmount),
                      'interest',
                      `Interest: ${fmt(intComputed.interest)}`
                    )
                  }
                  className="self-start min-h-[42px] px-4 rounded-full neu-key text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <BookmarkPlus className="w-4 h-4 text-orange-500" />
                  <span>Save Record</span>
                </button>
              </>
            ) : (
              <p className="text-sm font-semibold text-red-600 dark:text-red-400">Enter valid positive inputs.</p>
            )}
          </div>
        </div>
      )}

      {/* 8. PERCENTAGE CALCULATOR */}
      {selectedMod === 'percentage' && (
        <div className={`neu-surface rounded-3xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 shadow-xl border ${activeTheme.borderColor} ${activeTheme.bgGradient}`}>
          <div className="lg:col-span-6 space-y-4">
            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">Percentage Calculator</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { id: 'of', label: 'X% of Y' },
                { id: 'inc', label: 'Increase %' },
                { id: 'dec', label: 'Decrease %' },
                { id: 'diff', label: '% Difference' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPctMode(m.id as typeof pctMode)}
                  className={`min-h-[42px] px-2 rounded-xl text-xs font-extrabold cursor-pointer transition-all ${
                    pctMode === m.id
                      ? 'bg-yellow-500 text-slate-900 shadow-md shadow-yellow-500/30'
                      : 'neu-key text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>
                  {pctMode === 'of' ? 'Percentage (X %)' : pctMode === 'diff' ? 'Value A' : 'Base Value'}
                </label>
                <input
                  type="number"
                  value={pctX}
                  onChange={(e) => setPctX(e.target.value)}
                  step="any"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>
                  {pctMode === 'of' ? 'Of Value (Y)' : pctMode === 'diff' ? 'Value B' : 'Change (%)'}
                </label>
                <input
                  type="number"
                  value={pctY}
                  onChange={(e) => setPctY(e.target.value)}
                  step="any"
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 neu-inset rounded-2xl p-6 flex flex-col justify-between space-y-4 border border-yellow-500/30">
            {pctComputed ? (
              <>
                <div className="space-y-2">
                  <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
                    {pctComputed.label}
                  </div>
                  <div className="font-mono-tabular text-3xl sm:text-4xl font-extrabold text-yellow-600 dark:text-yellow-400 mt-2">
                    {fmt(pctComputed.value, 6)}{pctComputed.suffix}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void saveSummaryToHistory(
                      pctComputed.label,
                      `${fmt(pctComputed.value, 6)}${pctComputed.suffix}`,
                      String(pctComputed.value),
                      'percentage'
                    )
                  }
                  className="self-start min-h-[42px] px-4 rounded-full neu-key text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <BookmarkPlus className="w-4 h-4 text-orange-500" />
                  <span>Save Record</span>
                </button>
              </>
            ) : (
              <p className="text-sm font-semibold text-red-600 dark:text-red-400">Enter valid numbers.</p>
            )}
          </div>
        </div>
      )}

      {/* 9. TAX CALCULATOR */}
      {selectedMod === 'tax' && (
        <div className={`neu-surface rounded-3xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 shadow-xl border ${activeTheme.borderColor} ${activeTheme.bgGradient}`}>
          <div className="lg:col-span-6 space-y-4">
            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">Tax Calculator</h3>
            <div>
              <label className={labelClass}>Pre-Tax Amount</label>
              <input
                type="number"
                value={taxAmount}
                onChange={(e) => setTaxAmount(e.target.value)}
                min="0"
                step="any"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Tax Rate (%)</label>
              <input
                type="number"
                value={taxRate}
                onChange={(e) => setTaxRate(e.target.value)}
                min="0"
                step="any"
                className={inputClass}
              />
            </div>
          </div>
          <div className="lg:col-span-6 neu-inset rounded-2xl p-6 flex flex-col justify-between space-y-4 border border-fuchsia-500/30">
            {taxComputed ? (
              <>
                <div className="space-y-3.5">
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-slate-500 dark:text-slate-400">Tax Amount ({taxRate}%)</span>
                    <span className="font-mono-tabular font-bold text-fuchsia-600 dark:text-fuchsia-400">
                      {fmt(taxComputed.taxAmount)}
                    </span>
                  </div>
                  <div className="pt-3 border-t border-slate-200/80 dark:border-white/10 flex justify-between items-center">
                    <span className="font-extrabold text-slate-900 dark:text-white">Final Total</span>
                    <span className="font-mono-tabular text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
                      {fmt(taxComputed.finalAmount)}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void saveSummaryToHistory(
                      `${taxAmount} + ${taxRate}% tax`,
                      fmt(taxComputed.finalAmount),
                      String(taxComputed.finalAmount),
                      'tax',
                      `Tax: ${fmt(taxComputed.taxAmount)}`
                    )
                  }
                  className="self-start min-h-[42px] px-4 rounded-full neu-key text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <BookmarkPlus className="w-4 h-4 text-orange-500" />
                  <span>Save Record</span>
                </button>
              </>
            ) : (
              <p className="text-sm font-semibold text-red-600 dark:text-red-400">Enter valid non-negative numbers.</p>
            )}
          </div>
        </div>
      )}

      {/* 10. DAILY TOOLS */}
      {selectedMod === 'tools' && (
        <div className={`neu-surface rounded-3xl p-6 sm:p-8 space-y-6 shadow-xl border ${activeTheme.borderColor} ${activeTheme.bgGradient}`}>
          <div className="flex flex-wrap gap-2">
            {DAILY_TOOLS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTool(t.id)}
                className={`min-h-[40px] px-4 rounded-2xl text-xs font-extrabold cursor-pointer transition-all ${
                  activeTool === t.id
                    ? 'bg-slate-800 dark:bg-slate-100 text-white dark:text-slate-900 shadow-md'
                    : 'neu-key-secondary text-slate-700 dark:text-slate-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {activeTool === 'age' && (() => {
            let res: ReturnType<typeof calculateAge> | null = null;
            let err = '';
            try {
              res = calculateAge(dobStr, ageTargetStr);
            } catch (e) {
              err = e instanceof Error ? e.message : 'Invalid dates';
            }
            return (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-3.5">
                  <div>
                    <label className={labelClass}>Date of Birth</label>
                    <input type="date" value={dobStr} onChange={(e) => setDobStr(e.target.value)} className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Target Date</label>
                    <input type="date" value={ageTargetStr} onChange={(e) => setAgeTargetStr(e.target.value)} className={inputClass} />
                  </div>
                </div>
                <div className="neu-inset rounded-2xl p-6 flex flex-col justify-center space-y-2.5">
                  {res ? (
                    <>
                      <div className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">Exact Age</div>
                      <div className="font-mono-tabular text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
                        {res.years}y {res.months}m {res.days}d
                      </div>
                      <div className="text-xs font-medium text-slate-500 dark:text-slate-400 pt-1">
                        Total Days Lived: <strong className="font-mono-tabular text-slate-800 dark:text-slate-200">{res.totalDays.toLocaleString()}</strong>
                      </div>
                      <div className="text-xs font-bold text-blue-600 dark:text-blue-400">
                        Next birthday in {res.daysToNextBirthday} days
                      </div>
                    </>
                  ) : (
                    <p className="text-sm font-semibold text-red-600 dark:text-red-400">{err}</p>
                  )}
                </div>
              </div>
            );
          })()}

          {activeTool === 'date_diff' && (() => {
            let res: ReturnType<typeof calculateDateDifference> | null = null;
            let err = '';
            try {
              res = calculateDateDifference(dateStart, dateEnd);
            } catch (e) {
              err = e instanceof Error ? e.message : 'Invalid dates';
            }
            return (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-3.5">
                  <div>
                    <label className={labelClass}>Start Date</label>
                    <input type="date" value={dateStart} onChange={(e) => setDateStart(e.target.value)} className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>End Date</label>
                    <input type="date" value={dateEnd} onChange={(e) => setDateEnd(e.target.value)} className={inputClass} />
                  </div>
                </div>
                <div className="neu-inset rounded-2xl p-6 flex flex-col justify-center space-y-2.5">
                  {res ? (
                    <>
                      <div className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">Date Duration</div>
                      <div className="font-mono-tabular text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
                        {res.years}y {res.months}m {res.days}d
                      </div>
                      <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Total Days: <strong className="font-mono-tabular">{res.totalDays.toLocaleString()}</strong> · Weeks: <strong className="font-mono-tabular">{res.totalWeeks}</strong>
                      </div>
                    </>
                  ) : (
                    <p className="text-sm font-semibold text-red-600 dark:text-red-400">{err}</p>
                  )}
                </div>
              </div>
            );
          })()}

          {activeTool === 'date_math' && (() => {
            let resultDate = '';
            let err = '';
            try {
              resultDate = addSubtractDate(
                dateStart,
                dateOp,
                parseInt(addYears, 10) || 0,
                parseInt(addMonths, 10) || 0,
                parseInt(addDays, 10) || 0
              );
            } catch (e) {
              err = e instanceof Error ? e.message : 'Invalid date';
            }
            return (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-3.5">
                  <div>
                    <label className={labelClass}>Start Date</label>
                    <input type="date" value={dateStart} onChange={(e) => setDateStart(e.target.value)} className={inputClass} />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => setDateOp('add')} className={`min-h-[40px] rounded-xl text-xs font-extrabold cursor-pointer ${dateOp === 'add' ? 'bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900' : 'neu-key text-slate-700 dark:text-slate-200'}`}>Add (+)</button>
                    <button type="button" onClick={() => setDateOp('sub')} className={`min-h-[40px] rounded-xl text-xs font-extrabold cursor-pointer ${dateOp === 'sub' ? 'bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900' : 'neu-key text-slate-700 dark:text-slate-200'}`}>Subtract (-)</button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div><label className={labelClass}>Years</label><input type="number" min="0" value={addYears} onChange={(e) => setAddYears(e.target.value)} className={inputClass} /></div>
                    <div><label className={labelClass}>Months</label><input type="number" min="0" value={addMonths} onChange={(e) => setAddMonths(e.target.value)} className={inputClass} /></div>
                    <div><label className={labelClass}>Days</label><input type="number" min="0" value={addDays} onChange={(e) => setAddDays(e.target.value)} className={inputClass} /></div>
                  </div>
                </div>
                <div className="neu-inset rounded-2xl p-6 flex flex-col justify-center space-y-1">
                  <div className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">Resulting Date</div>
                  {resultDate ? (
                    <div className="font-mono-tabular text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-1">
                      {resultDate}
                    </div>
                  ) : (
                    <p className="text-sm font-semibold text-red-600">{err}</p>
                  )}
                </div>
              </div>
            );
          })()}

          {activeTool === 'bill_split' && (() => {
            const bill = parseFloat(billAmount);
            const people = parseInt(billPeople, 10);
            const tip = parseFloat(billTipPct) || 0;
            const valid = Number.isFinite(bill) && bill >= 0 && Number.isFinite(people) && people >= 1 && tip >= 0;
            const tipAmt = valid ? (bill * tip) / 100 : 0;
            const total = valid ? bill + tipAmt : 0;
            const perPerson = valid ? total / people : 0;
            return (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-3.5">
                  <div><label className={labelClass}>Total Bill Amount</label><input type="number" min="0" value={billAmount} onChange={(e) => setBillAmount(e.target.value)} className={inputClass} /></div>
                  <div className="grid grid-cols-2 gap-3">
                    <div><label className={labelClass}>People</label><input type="number" min="1" value={billPeople} onChange={(e) => setBillPeople(e.target.value)} className={inputClass} /></div>
                    <div><label className={labelClass}>Tip (%)</label><input type="number" min="0" value={billTipPct} onChange={(e) => setBillTipPct(e.target.value)} className={inputClass} /></div>
                  </div>
                </div>
                <div className="neu-inset rounded-2xl p-6 space-y-3 flex flex-col justify-center">
                  {valid ? (
                    <>
                      <div className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">Amount Per Person</div>
                      <div className="font-mono-tabular text-3xl font-extrabold text-blue-600 dark:text-blue-400">{fmt(perPerson)}</div>
                      <div className="text-xs font-medium text-slate-500 dark:text-slate-400 pt-1">
                        Tip: {fmt(tipAmt)} · Grand Total: {fmt(total)}
                      </div>
                    </>
                  ) : <p className="text-sm font-semibold text-red-600">Enter valid bill & at least 1 person.</p>}
                </div>
              </div>
            );
          })()}

          {activeTool === 'tip' && (() => {
            const b = parseFloat(tipBill);
            const p = parseFloat(tipPct);
            const valid = Number.isFinite(b) && b >= 0 && Number.isFinite(p) && p >= 0;
            const tipAmt = valid ? (b * p) / 100 : 0;
            return (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-3.5">
                  <div><label className={labelClass}>Bill Amount</label><input type="number" min="0" value={tipBill} onChange={(e) => setTipBill(e.target.value)} className={inputClass} /></div>
                  <div><label className={labelClass}>Tip Percentage (%)</label><input type="number" min="0" value={tipPct} onChange={(e) => setTipPct(e.target.value)} className={inputClass} /></div>
                </div>
                <div className="neu-inset rounded-2xl p-6 space-y-3.5 flex flex-col justify-center">
                  {valid ? (
                    <>
                      <div className="flex justify-between text-sm font-bold text-slate-600 dark:text-slate-300"><span>Tip Amount</span><span className="font-mono-tabular text-blue-600 dark:text-blue-400">{fmt(tipAmt)}</span></div>
                      <div className="flex justify-between text-lg font-extrabold text-slate-900 dark:text-white pt-2 border-t border-slate-200/80 dark:border-white/10"><span>Total Payable</span><span className="font-mono-tabular text-xl">{fmt(b + tipAmt)}</span></div>
                    </>
                  ) : <p className="text-sm font-semibold text-red-600">Enter valid numbers.</p>}
                </div>
              </div>
            );
          })()}

          {activeTool === 'time_math' && (() => {
            const s1 = (parseInt(t1H, 10) || 0) * 3600 + (parseInt(t1M, 10) || 0) * 60 + (parseInt(t1S, 10) || 0);
            const s2 = (parseInt(t2H, 10) || 0) * 3600 + (parseInt(t2M, 10) || 0) * 60 + (parseInt(t2S, 10) || 0);
            const totalSec = timeOp === 'add' ? s1 + s2 : s1 - s2;
            const sign = totalSec < 0 ? '-' : '';
            const abs = Math.abs(totalSec);
            const hh = Math.floor(abs / 3600);
            const mm = Math.floor((abs % 3600) / 60);
            const ss = abs % 60;
            return (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-3.5">
                  <div className="grid grid-cols-3 gap-2">
                    <div><label className={labelClass}>Hours 1</label><input type="number" value={t1H} onChange={(e) => setT1H(e.target.value)} className={inputClass} /></div>
                    <div><label className={labelClass}>Min 1</label><input type="number" value={t1M} onChange={(e) => setT1M(e.target.value)} className={inputClass} /></div>
                    <div><label className={labelClass}>Sec 1</label><input type="number" value={t1S} onChange={(e) => setT1S(e.target.value)} className={inputClass} /></div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => setTimeOp('add')} className={`min-h-[38px] rounded-xl text-xs font-extrabold cursor-pointer ${timeOp === 'add' ? 'bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900' : 'neu-key text-slate-700 dark:text-slate-200'}`}>Add (+)</button>
                    <button type="button" onClick={() => setTimeOp('sub')} className={`min-h-[38px] rounded-xl text-xs font-extrabold cursor-pointer ${timeOp === 'sub' ? 'bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900' : 'neu-key text-slate-700 dark:text-slate-200'}`}>Subtract (-)</button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div><label className={labelClass}>Hours 2</label><input type="number" value={t2H} onChange={(e) => setT2H(e.target.value)} className={inputClass} /></div>
                    <div><label className={labelClass}>Min 2</label><input type="number" value={t2M} onChange={(e) => setT2M(e.target.value)} className={inputClass} /></div>
                    <div><label className={labelClass}>Sec 2</label><input type="number" value={t2S} onChange={(e) => setT2S(e.target.value)} className={inputClass} /></div>
                  </div>
                </div>
                <div className="neu-inset rounded-2xl p-6 flex flex-col justify-center space-y-1.5">
                  <div className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">Resulting Time</div>
                  <div className="font-mono-tabular text-3xl font-extrabold text-slate-900 dark:text-white mt-1">
                    {sign}{String(hh).padStart(2, '0')}:{String(mm).padStart(2, '0')}:{String(ss).padStart(2, '0')}
                  </div>
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Total Seconds: {totalSec.toLocaleString()} s
                  </div>
                </div>
              </div>
            );
          })()}

          {activeTool === 'average' && (() => {
            const nums = avgInput
              .split(/[\s,]+/)
              .map((n) => parseFloat(n.trim()))
              .filter((n) => Number.isFinite(n));
            const count = nums.length;
            const sum = nums.reduce((a, b) => a + b, 0);
            const avg = count > 0 ? sum / count : 0;
            return (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-3.5">
                  <div>
                    <label className={labelClass}>Numbers (Comma or space separated)</label>
                    <textarea
                      value={avgInput}
                      onChange={(e) => setAvgInput(e.target.value)}
                      rows={4}
                      className="w-full p-4 rounded-2xl neu-inset text-sm font-mono-tabular text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                    />
                  </div>
                </div>
                <div className="neu-inset rounded-2xl p-6 flex flex-col justify-center space-y-2">
                  <div className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">Average / Mean</div>
                  <div className="font-mono-tabular text-3xl font-extrabold text-blue-600 dark:text-blue-400">{count > 0 ? fmt(avg, 4) : '—'}</div>
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Count: {count} · Sum: {sum.toLocaleString()}
                  </div>
                </div>
              </div>
            );
          })()}

          {activeTool === 'ratio' && (() => {
            const a = parseFloat(ratioA) || 0;
            const b = parseFloat(ratioB) || 0;
            const target = parseFloat(ratioTargetA) || 0;
            const solvedB = a > 0 ? (target * b) / a : 0;
            return (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-3.5">
                  <div className="grid grid-cols-2 gap-3">
                    <div><label className={labelClass}>Ratio A</label><input type="number" value={ratioA} onChange={(e) => setRatioA(e.target.value)} className={inputClass} /></div>
                    <div><label className={labelClass}>Ratio B</label><input type="number" value={ratioB} onChange={(e) => setRatioB(e.target.value)} className={inputClass} /></div>
                  </div>
                  <div>
                    <label className={labelClass}>If A becomes:</label>
                    <input type="number" value={ratioTargetA} onChange={(e) => setRatioTargetA(e.target.value)} className={inputClass} />
                  </div>
                </div>
                <div className="neu-inset rounded-2xl p-6 flex flex-col justify-center space-y-2">
                  <div className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">Proportional B</div>
                  <div className="font-mono-tabular text-3xl font-extrabold text-blue-600 dark:text-blue-400">{fmt(solvedB, 4)}</div>
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Ratio {ratioA}:{ratioB} scaled to {target}
                  </div>
                </div>
              </div>
            );
          })()}

          {activeTool === 'words' && (() => {
            const n = parseFloat(wordsNum);
            const valid = Number.isFinite(n);
            let inWords = '';
            try {
              if (valid) inWords = numberToWords(Math.round(n), wordsSys);
            } catch {
              inWords = 'Number too large';
            }
            return (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-3.5">
                  <div>
                    <label className={labelClass}>Number to spell</label>
                    <input type="number" value={wordsNum} onChange={(e) => setWordsNum(e.target.value)} className={inputClass} />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => setWordsSys('indian')} className={`min-h-[40px] rounded-xl text-xs font-extrabold cursor-pointer ${wordsSys === 'indian' ? 'bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900' : 'neu-key text-slate-700 dark:text-slate-200'}`}>Indian System</button>
                    <button type="button" onClick={() => setWordsSys('intl')} className={`min-h-[40px] rounded-xl text-xs font-extrabold cursor-pointer ${wordsSys === 'intl' ? 'bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900' : 'neu-key text-slate-700 dark:text-slate-200'}`}>International</button>
                  </div>
                </div>
                <div className="neu-inset rounded-2xl p-6 flex flex-col justify-center space-y-2">
                  <div className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">In Words ({wordsSys === 'indian' ? 'Lakhs / Crores' : 'Millions / Billions'})</div>
                  <div className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white capitalize leading-relaxed">
                    {valid ? inWords : 'Enter valid number'}
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
};
