import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDownUp,
  CheckSquare,
  Copy,
  Download,
  RotateCcw,
  Search,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  clearAllCalculations,
  deleteCalculationById,
  deleteMultipleCalculations,
  exportHistoryAsCSV,
  exportHistoryAsJSON,
  importCalculations,
} from '../engines/historyDb';
import { CalcType, CalculationRecord, LanguageCode } from '../types/calculator';
import { useDebouncedValue } from '../hooks/useDebouncedValue';

interface HistoryViewProps {
  records: CalculationRecord[];
  language?: LanguageCode;
  onRefresh: () => void;
  onRecalculate: (expression: string) => void;
  onNotify: (msg: string, type?: 'info' | 'error' | 'success') => void;
}

const TYPE_OPTIONS: { id: 'all' | CalcType; en: string; hi: string }[] = [
  { id: 'all', en: 'All Types', hi: 'सभी प्रकार' },
  { id: 'basic', en: 'Basic', hi: 'सामान्य' },
  { id: 'scientific', en: 'Scientific', hi: 'साइंटिफिक' },
  { id: 'gst', en: 'GST', hi: 'GST' },
  { id: 'emi', en: 'EMI', hi: 'EMI' },
  { id: 'sip', en: 'SIP', hi: 'SIP' },
  { id: 'salary', en: 'Salary', hi: 'वेतन' },
  { id: 'discount', en: 'Discount', hi: 'छूट' },
  { id: 'profit_loss', en: 'Profit & Loss', hi: 'लाभ व हानि' },
  { id: 'interest', en: 'Interest', hi: 'ब्याज' },
  { id: 'percentage', en: 'Percentage', hi: 'प्रतिशत' },
  { id: 'tax', en: 'Tax', hi: 'कर (Tax)' },
  { id: 'tools', en: 'Tools', hi: 'उपकरण' },
];

export const HistoryView: React.FC<HistoryViewProps> = ({
  records,
  language = 'en',
  onRefresh,
  onRecalculate,
  onNotify,
}) => {
  const isHi = language === 'hi';
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 200);
  const [dateFilter, setDateFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | CalcType>('all');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    const list = records.filter((r) => {
      if (typeFilter !== 'all' && r.type !== typeFilter) return false;
      if (dateFilter && r.date !== dateFilter) return false;
      if (q) {
        const hay = `${r.expression} ${r.result} ${r.type} ${r.note || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return [...list].sort((a, b) =>
      sortOrder === 'newest' ? b.timestamp - a.timestamp : a.timestamp - b.timestamp
    );
  }, [records, debouncedSearch, dateFilter, typeFilter, sortOrder]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filtered.length && filtered.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((r) => r.id)));
    }
  };

  const handleDeleteOne = async (id: string) => {
    await deleteCalculationById(id);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    onRefresh();
    onNotify(isHi ? 'गणना हटा दी गई' : 'Calculation deleted', 'info');
  };

  const handleDeleteSelected = async () => {
    if (selectedIds.size === 0) return;
    await deleteMultipleCalculations(Array.from(selectedIds));
    const count = selectedIds.size;
    setSelectedIds(new Set());
    onRefresh();
    onNotify(
      isHi
        ? `${count} रिकॉर्ड हटाए गए`
        : `Deleted ${count} record${count > 1 ? 's' : ''}`,
      'info'
    );
  };

  const handleClearAll = async () => {
    await clearAllCalculations();
    setSelectedIds(new Set());
    setConfirmClearOpen(false);
    onRefresh();
    onNotify(isHi ? 'सारा इतिहास साफ कर दिया गया' : 'All calculation history cleared', 'info');
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(isHi ? `${label} कॉपी हो गया` : `${label} copied`, 'success');
    } catch {
      onNotify(isHi ? 'क्लिपबोर्ड उपलब्ध नहीं है' : 'Clipboard unavailable', 'error');
    }
  };

  const triggerDownload = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      onNotify(
        isHi ? 'फ़ाइल बहुत बड़ी है (अधिकतम 2 MB)' : 'Import file is too large (max 2 MB)',
        'error'
      );
      e.target.value = '';
      return;
    }
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed) || parsed.length === 0) {
        throw new Error(
          isHi
            ? 'JSON फ़ाइल में कम से कम एक वैध रिकॉर्ड होना चाहिए'
            : 'JSON must contain a non-empty array of history records'
        );
      }
      const imported = await importCalculations(parsed);
      onRefresh();
      onNotify(
        isHi
          ? `${imported} गणना रिकॉर्ड आयात किए गए`
          : `Imported ${imported} calculation records`,
        'success'
      );
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : isHi
          ? 'JSON आयात करने में विफल'
          : 'Failed to import JSON',
        'error'
      );
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Controls Card */}
      <div className="neu-surface rounded-3xl p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              {isHi ? 'गणना इतिहास' : 'Calculation History'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              {isHi
                ? `${records.length} इस डिवाइस पर सहेजे गए · हमेशा ऑफ़लाइन उपलब्ध`
                : `${records.length} saved on this device · Always available offline`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                triggerDownload(
                  exportHistoryAsCSV(filtered),
                  `digital-calculator-pro-history-${new Date().toISOString().slice(0, 10)}.csv`,
                  'text/csv'
                )
              }
              disabled={filtered.length === 0}
              className="min-h-[40px] px-3.5 rounded-full neu-key text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={() =>
                triggerDownload(
                  exportHistoryAsJSON(filtered),
                  `digital-calculator-pro-history-${new Date().toISOString().slice(0, 10)}.json`,
                  'application/json'
                )
              }
              disabled={filtered.length === 0}
              className="min-h-[40px] px-3.5 rounded-full neu-key text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" />
              <span>JSON</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[40px] px-3.5 rounded-full neu-key text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{isHi ? 'आयात' : 'Import'}</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => setConfirmClearOpen(true)}
              disabled={records.length === 0}
              className="min-h-[40px] px-3.5 rounded-full neu-key-secondary text-xs font-semibold text-red-600 dark:text-red-400 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{isHi ? 'सभी हटाएं' : 'Clear All'}</span>
            </button>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isHi ? 'समीकरण या उत्तर खोजें...' : 'Search expression or answer...'}
              className="w-full min-h-[42px] pl-10 pr-3 rounded-xl neu-inset text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/40"
            />
          </div>

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            aria-label={isHi ? 'तारीख से फ़िल्टर करें' : 'Filter by date'}
            className="w-full min-h-[42px] px-3 rounded-xl neu-inset text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500/40"
          />

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | CalcType)}
            aria-label={isHi ? 'कैलकुलेटर प्रकार से फ़िल्टर करें' : 'Filter by calculator type'}
            className="w-full min-h-[42px] px-3 rounded-xl neu-inset text-sm text-slate-900 dark:text-white bg-transparent focus:outline-none focus:ring-2 focus:ring-orange-500/40"
          >
            {TYPE_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id} className="bg-white dark:bg-slate-900">
                {isHi ? opt.hi : opt.en}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setSortOrder((s) => (s === 'newest' ? 'oldest' : 'newest'))}
            className="min-h-[42px] px-4 rounded-xl neu-key text-sm font-medium text-slate-800 dark:text-slate-100 inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <ArrowDownUp className="w-4 h-4 text-orange-500" />
            <span>
              {sortOrder === 'newest'
                ? isHi
                  ? 'नए पहले'
                  : 'Newest First'
                : isHi
                ? 'पुराने पहले'
                : 'Oldest First'}
            </span>
          </button>
        </div>

        {/* Multi-select action bar */}
        {filtered.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 mt-4 pt-3 border-t border-slate-200/70 dark:border-white/5">
            <button
              type="button"
              onClick={toggleSelectAll}
              className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-orange-600 cursor-pointer"
            >
              {selectedIds.size === filtered.length && filtered.length > 0 ? (
                <CheckSquare className="w-4 h-4 text-orange-500" />
              ) : (
                <Square className="w-4 h-4" />
              )}
              <span>
                {selectedIds.size > 0
                  ? isHi
                    ? `${selectedIds.size} चयनित`
                    : `${selectedIds.size} selected`
                  : isHi
                  ? 'कई चुनें'
                  : 'Select Multiple'}
              </span>
            </button>

            <div className="flex items-center gap-2">
              {(dateFilter || typeFilter !== 'all' || search) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setDateFilter('');
                    setTypeFilter('all');
                  }}
                  className="text-xs font-medium text-orange-600 dark:text-orange-400 hover:underline cursor-pointer"
                >
                  {isHi ? 'फ़िल्टर रीसेट करें' : 'Reset Filters'}
                </button>
              )}
              {selectedIds.size > 0 && (
                <button
                  type="button"
                  onClick={() => void handleDeleteSelected()}
                  className="min-h-[34px] px-3 rounded-full bg-red-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-red-700"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>
                    {isHi
                      ? `चयनित हटाएं (${selectedIds.size})`
                      : `Delete Selected (${selectedIds.size})`}
                  </span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Confirm Clear Modal */}
      {confirmClearOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="neu-surface rounded-3xl p-6 max-w-sm w-full space-y-4">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              {isHi ? 'सारा इतिहास हटाएं?' : 'Clear All History?'}
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {isHi
                ? `इससे इस डिवाइस पर सहेजे गए सभी ${records.length} गणना रिकॉर्ड स्थायी रूप से हट जाएंगे। चाहें तो पहले CSV/JSON निर्यात कर लें।`
                : `This will permanently delete all ${records.length} saved calculation records from this device. You may want to export CSV/JSON first.`}
            </p>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="min-h-[40px] px-4 rounded-full neu-key text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                {isHi ? 'रद्द करें' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => void handleClearAll()}
                className="min-h-[40px] px-4 rounded-full bg-red-600 text-white text-sm font-semibold cursor-pointer hover:bg-red-700"
              >
                {isHi ? 'सब कुछ हटाएं' : 'Delete Everything'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Records List */}
      {filtered.length === 0 ? (
        <div className="neu-card rounded-3xl p-10 text-center">
          <p className="text-base font-semibold text-slate-700 dark:text-slate-200">
            {isHi ? 'कोई मिलती-जुलती गणना नहीं मिली' : 'No matching calculations found'}
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isHi
              ? 'कैलकुलेटर या वित्त टैब में गणना करें और वे यहाँ अपने आप सहेजी जाएंगी।'
              : 'Perform calculations on the Calculator or Finance tabs and they will appear here automatically.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filtered.map((item) => {
            const isSelected = selectedIds.has(item.id);
            const typeMeta = TYPE_OPTIONS.find((t) => t.id === item.type);
            return (
              <div
                key={item.id}
                className={`neu-card rounded-2xl p-4 transition-all ${
                  isSelected ? 'ring-2 ring-orange-500' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => toggleSelect(item.id)}
                    aria-label={isHi ? 'रिकॉर्ड चुनें' : 'Select record'}
                    className="mt-0.5 text-slate-400 hover:text-orange-500 cursor-pointer shrink-0"
                  >
                    {isSelected ? (
                      <CheckSquare className="w-5 h-5 text-orange-500" />
                    ) : (
                      <Square className="w-5 h-5" />
                    )}
                  </button>

                  <div className="flex-1 min-w-0">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      <span>{item.date}</span>
                      <span className="mx-1.5">·</span>
                      <span>{item.time}</span>
                      <span className="mx-1.5">·</span>
                      <span className="capitalize font-medium text-orange-600 dark:text-orange-400">
                        {typeMeta ? (isHi ? typeMeta.hi : typeMeta.en) : item.type.replace('_', ' ')}
                      </span>
                    </div>

                    <div className="mt-1.5 font-mono-tabular text-sm text-slate-600 dark:text-slate-300 break-all">
                      {item.expression}
                    </div>
                    <div className="mt-0.5 font-mono-tabular text-xl font-bold text-slate-900 dark:text-white break-all">
                      = {item.result}
                    </div>
                    {item.note && (
                      <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {item.note}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 mt-3 pt-2.5 border-t border-slate-200/70 dark:border-white/5">
                  <button
                    type="button"
                    onClick={() =>
                      copyText(item.expression, isHi ? 'समीकरण' : 'Expression')
                    }
                    className="min-h-[34px] px-2.5 rounded-lg neu-key-secondary text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    <span>{isHi ? 'समीकरण' : 'Expr'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      copyText(item.rawResult, isHi ? 'उत्तर' : 'Result')
                    }
                    className="min-h-[34px] px-2.5 rounded-lg neu-key-secondary text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    <span>{isHi ? 'उत्तर' : 'Result'}</span>
                  </button>
                  {(item.type === 'basic' || item.type === 'scientific') && (
                    <button
                      type="button"
                      onClick={() => onRecalculate(item.expression)}
                      className="min-h-[34px] px-2.5 rounded-lg neu-key-secondary text-xs font-medium text-orange-600 dark:text-orange-400 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>{isHi ? 'दोबारा गणना' : 'Recalculate'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleDeleteOne(item.id)}
                    aria-label={isHi ? 'रिकॉर्ड हटाएं' : 'Delete record'}
                    className="min-h-[34px] px-2.5 rounded-lg neu-key-secondary text-xs font-medium text-red-600 dark:text-red-400 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
