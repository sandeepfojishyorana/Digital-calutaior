import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowLeftRight,
  Box,
  CircleDollarSign,
  Clock,
  Compass,
  Copy,
  DraftingCompass,
  Droplets,
  Flame,
  Fuel,
  Gauge,
  HardDrive,
  Maximize2,
  RefreshCw,
  Ruler,
  Search,
  Star,
  Thermometer,
  Trash2,
  Weight,
  WifiOff,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  CURRENCIES,
  convertCurrencyAmount,
  fetchLiveCurrencyRates,
  isCurrencyCacheExpired,
  loadCachedRates,
  saveRatesCache,
} from '../engines/currencyEngine';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import {
  clearAllConversions,
  generateRecordId,
  getAllConversions,
  saveConversion,
} from '../engines/historyDb';
import { formatNumber } from '../engines/mathEngine';
import { loadFavorites, saveFavorites } from '../engines/settingsManager';
import {
  BIGHA_PRESETS,
  UNIT_CATEGORIES,
  convertUnit,
  getVisibleUnitsForCategory,
} from '../engines/unitConverterEngine';
import {
  AppSettings,
  ConversionRecord,
  CurrencyRatesCache,
  FavoriteConversion,
} from '../types/calculator';

interface ConverterViewProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onNotify: (msg: string, type?: 'info' | 'error' | 'success') => void;
}

interface ConverterTileDef {
  id: string;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}

interface TileTheme {
  bgGradient: string;
  borderColor: string;
  textColor: string;
  badgeBg: string;
  iconBg: string;
}

const TILE_THEMES: Record<string, TileTheme> = {
  currency: {
    bgGradient: 'bg-gradient-to-br from-emerald-500/20 via-teal-500/10 to-transparent',
    borderColor: 'border-emerald-500/40 hover:border-emerald-500/80 shadow-emerald-500/10',
    textColor: 'text-emerald-600 dark:text-emerald-400',
    badgeBg: 'bg-emerald-500 text-white',
    iconBg: 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-emerald-500/40 shadow-md',
  },
  length: {
    bgGradient: 'bg-gradient-to-br from-blue-500/20 via-indigo-500/10 to-transparent',
    borderColor: 'border-blue-500/40 hover:border-blue-500/80 shadow-blue-500/10',
    textColor: 'text-blue-600 dark:text-blue-400',
    badgeBg: 'bg-blue-500 text-white',
    iconBg: 'bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-blue-500/40 shadow-md',
  },
  area: {
    bgGradient: 'bg-gradient-to-br from-indigo-500/20 via-purple-500/10 to-transparent',
    borderColor: 'border-indigo-500/40 hover:border-indigo-500/80 shadow-indigo-500/10',
    textColor: 'text-indigo-600 dark:text-indigo-400',
    badgeBg: 'bg-indigo-500 text-white',
    iconBg: 'bg-gradient-to-br from-indigo-500 to-purple-600 text-white shadow-indigo-500/40 shadow-md',
  },
  volume: {
    bgGradient: 'bg-gradient-to-br from-cyan-500/20 via-blue-500/10 to-transparent',
    borderColor: 'border-cyan-500/40 hover:border-cyan-500/80 shadow-cyan-500/10',
    textColor: 'text-cyan-600 dark:text-cyan-400',
    badgeBg: 'bg-cyan-500 text-white',
    iconBg: 'bg-gradient-to-br from-cyan-500 to-blue-600 text-white shadow-cyan-500/40 shadow-md',
  },
  weight: {
    bgGradient: 'bg-gradient-to-br from-amber-500/20 via-orange-500/10 to-transparent',
    borderColor: 'border-amber-500/40 hover:border-amber-500/80 shadow-amber-500/10',
    textColor: 'text-amber-600 dark:text-amber-400',
    badgeBg: 'bg-amber-500 text-white',
    iconBg: 'bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-amber-500/40 shadow-md',
  },
  temperature: {
    bgGradient: 'bg-gradient-to-br from-rose-500/20 via-red-500/10 to-transparent',
    borderColor: 'border-rose-500/40 hover:border-rose-500/80 shadow-rose-500/10',
    textColor: 'text-rose-600 dark:text-rose-400',
    badgeBg: 'bg-rose-500 text-white',
    iconBg: 'bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-rose-500/40 shadow-md',
  },
  speed: {
    bgGradient: 'bg-gradient-to-br from-violet-500/20 via-purple-500/10 to-transparent',
    borderColor: 'border-violet-500/40 hover:border-violet-500/80 shadow-violet-500/10',
    textColor: 'text-violet-600 dark:text-violet-400',
    badgeBg: 'bg-violet-500 text-white',
    iconBg: 'bg-gradient-to-br from-violet-500 to-purple-600 text-white shadow-violet-500/40 shadow-md',
  },
  pressure: {
    bgGradient: 'bg-gradient-to-br from-teal-500/20 via-emerald-500/10 to-transparent',
    borderColor: 'border-teal-500/40 hover:border-teal-500/80 shadow-teal-500/10',
    textColor: 'text-teal-600 dark:text-teal-400',
    badgeBg: 'bg-teal-500 text-white',
    iconBg: 'bg-gradient-to-br from-teal-500 to-emerald-600 text-white shadow-teal-500/40 shadow-md',
  },
  power: {
    bgGradient: 'bg-gradient-to-br from-yellow-500/20 via-amber-500/10 to-transparent',
    borderColor: 'border-yellow-500/40 hover:border-yellow-500/80 shadow-yellow-500/10',
    textColor: 'text-yellow-600 dark:text-yellow-400',
    badgeBg: 'bg-yellow-500 text-white',
    iconBg: 'bg-gradient-to-br from-yellow-500 to-amber-600 text-white shadow-yellow-500/40 shadow-md',
  },
  time: {
    bgGradient: 'bg-gradient-to-br from-fuchsia-500/20 via-pink-500/10 to-transparent',
    borderColor: 'border-fuchsia-500/40 hover:border-fuchsia-500/80 shadow-fuchsia-500/10',
    textColor: 'text-fuchsia-600 dark:text-fuchsia-400',
    badgeBg: 'bg-fuchsia-500 text-white',
    iconBg: 'bg-gradient-to-br from-fuchsia-500 to-pink-600 text-white shadow-fuchsia-500/40 shadow-md',
  },
  storage: {
    bgGradient: 'bg-gradient-to-br from-sky-500/20 via-blue-500/10 to-transparent',
    borderColor: 'border-sky-500/40 hover:border-sky-500/80 shadow-sky-500/10',
    textColor: 'text-sky-600 dark:text-sky-400',
    badgeBg: 'bg-sky-500 text-white',
    iconBg: 'bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-sky-500/40 shadow-md',
  },
  energy: {
    bgGradient: 'bg-gradient-to-br from-orange-500/20 via-red-500/10 to-transparent',
    borderColor: 'border-orange-500/40 hover:border-orange-500/80 shadow-orange-500/10',
    textColor: 'text-orange-600 dark:text-orange-400',
    badgeBg: 'bg-orange-500 text-white',
    iconBg: 'bg-gradient-to-br from-orange-500 to-red-600 text-white shadow-orange-500/40 shadow-md',
  },
  angle: {
    bgGradient: 'bg-gradient-to-br from-emerald-500/20 via-green-500/10 to-transparent',
    borderColor: 'border-emerald-500/40 hover:border-emerald-500/80 shadow-emerald-500/10',
    textColor: 'text-emerald-600 dark:text-emerald-400',
    badgeBg: 'bg-emerald-500 text-white',
    iconBg: 'bg-gradient-to-br from-emerald-500 to-green-600 text-white shadow-emerald-500/40 shadow-md',
  },
  fuel: {
    bgGradient: 'bg-gradient-to-br from-lime-500/20 via-emerald-500/10 to-transparent',
    borderColor: 'border-lime-500/40 hover:border-lime-500/80 shadow-lime-500/10',
    textColor: 'text-lime-600 dark:text-lime-400',
    badgeBg: 'bg-lime-500 text-white',
    iconBg: 'bg-gradient-to-br from-lime-500 to-emerald-600 text-white shadow-lime-500/40 shadow-md',
  },
  frequency: {
    bgGradient: 'bg-gradient-to-br from-pink-500/20 via-rose-500/10 to-transparent',
    borderColor: 'border-pink-500/40 hover:border-pink-500/80 shadow-pink-500/10',
    textColor: 'text-pink-600 dark:text-pink-400',
    badgeBg: 'bg-pink-500 text-white',
    iconBg: 'bg-gradient-to-br from-pink-500 to-rose-600 text-white shadow-pink-500/40 shadow-md',
  },
  torque: {
    bgGradient: 'bg-gradient-to-br from-amber-600/20 via-yellow-600/10 to-transparent',
    borderColor: 'border-amber-600/40 hover:border-amber-600/80 shadow-amber-600/10',
    textColor: 'text-amber-600 dark:text-amber-400',
    badgeBg: 'bg-amber-600 text-white',
    iconBg: 'bg-gradient-to-br from-amber-600 to-yellow-600 text-white shadow-amber-600/40 shadow-md',
  },
  density: {
    bgGradient: 'bg-gradient-to-br from-cyan-600/20 via-teal-600/10 to-transparent',
    borderColor: 'border-cyan-600/40 hover:border-cyan-600/80 shadow-cyan-600/10',
    textColor: 'text-cyan-600 dark:text-cyan-400',
    badgeBg: 'bg-cyan-600 text-white',
    iconBg: 'bg-gradient-to-br from-cyan-600 to-teal-600 text-white shadow-cyan-600/40 shadow-md',
  },
};

const DEFAULT_THEME = TILE_THEMES.length;

const CONVERTER_TILES: ConverterTileDef[] = [
  { id: 'currency', label: 'Currency', Icon: CircleDollarSign },
  { id: 'length', label: 'Length', Icon: Ruler },
  { id: 'area', label: 'Area', Icon: Maximize2 },
  { id: 'volume', label: 'Volume', Icon: Box },
  { id: 'weight', label: 'Weight', Icon: Weight },
  { id: 'temperature', label: 'Temperature', Icon: Thermometer },
  { id: 'speed', label: 'Speed', Icon: Gauge },
  { id: 'pressure', label: 'Pressure', Icon: Compass },
  { id: 'power', label: 'Power', Icon: Zap },
  { id: 'time', label: 'Time', Icon: Clock },
  { id: 'storage', label: 'Digital Storage', Icon: HardDrive },
  { id: 'energy', label: 'Energy', Icon: Flame },
  { id: 'angle', label: 'Angle', Icon: DraftingCompass },
  { id: 'fuel', label: 'Fuel Economy', Icon: Fuel },
  { id: 'frequency', label: 'Frequency', Icon: Activity },
  { id: 'torque', label: 'Torque', Icon: Wrench },
  { id: 'density', label: 'Density', Icon: Droplets },
];

export const ConverterView: React.FC<ConverterViewProps> = ({
  settings,
  onUpdateSettings,
  onNotify,
}) => {
  const [selectedTool, setSelectedTool] = useState<string | null>(null);

  // Unit Converter State
  const [categoryId, setCategoryId] = useState<string>('length');
  const [fromUnitId, setFromUnitId] = useState<string>('m');
  const [toUnitId, setToUnitId] = useState<string>('cm');
  const [amountInput, setAmountInput] = useState<string>('1');
  const [unitSearch, setUnitSearch] = useState<string>('');
  const debouncedUnitSearch = useDebouncedValue(unitSearch, 200);
  const [recentConversions, setRecentConversions] = useState<ConversionRecord[]>([]);
  const [favorites, setFavorites] = useState<FavoriteConversion[]>(() => loadFavorites());

  // Currency Converter State
  const [curFrom, setCurFrom] = useState<string>('USD');
  const [curTo, setCurTo] = useState<string>('INR');
  const [curAmount, setCurAmount] = useState<string>('100');
  const [ratesCache, setRatesCache] = useState<CurrencyRatesCache | null>(() => loadCachedRates());
  const [loadingRates, setLoadingRates] = useState<boolean>(false);
  const [ratesError, setRatesError] = useState<string | null>(null);
  const [manualRateEnabled, setManualRateEnabled] = useState<boolean>(false);
  const [manualRateInput, setManualRateInput] = useState<string>('');

  useEffect(() => {
    void getAllConversions().then(setRecentConversions);
  }, []);

  const refreshCurrencyRates = async () => {
    setLoadingRates(true);
    setRatesError(null);
    try {
      const fresh = await fetchLiveCurrencyRates('USD');
      setRatesCache(fresh);
      onNotify('Live exchange rates updated', 'success');
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Unable to fetch live rates. Using last saved offline rates.';
      setRatesError(msg);
      if (ratesCache) {
        onNotify('Offline mode: using last saved rates', 'info');
      } else {
        onNotify('Offline with no cached rates. Use manual rate entry.', 'error');
      }
    } finally {
      setLoadingRates(false);
    }
  };

  useEffect(() => {
    if (selectedTool !== 'currency') return;
    const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;
    const isStale = isCurrencyCacheExpired(ratesCache);
    if (isStale && isOnline && !loadingRates) {
      void refreshCurrencyRates();
    }
  }, [selectedTool]);

  const activeCategory = useMemo(
    () => UNIT_CATEGORIES.find((c) => c.id === categoryId) || UNIT_CATEGORIES[0],
    [categoryId]
  );

  const visibleUnits = useMemo(
    () => getVisibleUnitsForCategory(activeCategory, settings.digitalStorageMode),
    [activeCategory, settings.digitalStorageMode]
  );

  const openTool = (toolId: string, preferredFromUnit?: string, preferredToUnit?: string) => {
    if (toolId === 'currency') {
      setSelectedTool('currency');
      setUnitSearch('');
      return;
    }

    const cat = UNIT_CATEGORIES.find((c) => c.id === toolId);
    if (!cat) return;

    setCategoryId(toolId);
    const units = getVisibleUnitsForCategory(cat, settings.digitalStorageMode);
    if (preferredFromUnit && units.some((u) => u.id === preferredFromUnit)) {
      setFromUnitId(preferredFromUnit);
      if (preferredToUnit && units.some((u) => u.id === preferredToUnit)) {
        setToUnitId(preferredToUnit);
      } else {
        const fallbackTo = units.find((u) => u.id !== preferredFromUnit)?.id || preferredFromUnit;
        setToUnitId(fallbackTo);
      }
    } else if (units.length >= 2) {
      setFromUnitId(units[0].id);
      setToUnitId(units[1].id);
    } else if (units.length === 1) {
      setFromUnitId(units[0].id);
      setToUnitId(units[0].id);
    }
    setSelectedTool(toolId);
    setUnitSearch('');
  };

  useEffect(() => {
    if (activeCategory.id === 'storage') {
      const ids = visibleUnits.map((u) => u.id);
      if (!ids.includes(fromUnitId)) setFromUnitId(ids[0] || 'byte');
      if (!ids.includes(toUnitId)) setToUnitId(ids[2] || ids[1] || 'byte');
    }
  }, [activeCategory.id, fromUnitId, toUnitId, visibleUnits]);

  const searchResults = useMemo(() => {
    const q = debouncedUnitSearch.trim().toLowerCase();
    if (!q) return [];
    const hits: {
      toolId: string;
      toolLabel: string;
      itemId: string;
      itemLabel: string;
      symbol: string;
    }[] = [];

    if ('currency'.includes(q) || 'money'.includes(q) || 'exchange'.includes(q)) {
      hits.push({
        toolId: 'currency',
        toolLabel: 'Currency',
        itemId: 'USD',
        itemLabel: 'Currency Converter',
        symbol: '₹ / $',
      });
    }
    for (const cur of CURRENCIES) {
      if (
        cur.code.toLowerCase().includes(q) ||
        cur.name.toLowerCase().includes(q)
      ) {
        hits.push({
          toolId: 'currency',
          toolLabel: 'Currency',
          itemId: cur.code,
          itemLabel: `${cur.name} (${cur.code})`,
          symbol: cur.symbol,
        });
      }
    }

    const categoryKeywords: Record<string, string> = {
      liter: 'volume',
      litre: 'volume',
      volume: 'volume',
      liquid: 'volume',
      length: 'length',
      distance: 'length',
      meter: 'length',
      weight: 'weight',
      mass: 'weight',
      gram: 'weight',
      area: 'area',
      bigha: 'area',
      temp: 'temperature',
      temperature: 'temperature',
      speed: 'speed',
      time: 'time',
      storage: 'storage',
      byte: 'storage',
      pressure: 'pressure',
      energy: 'energy',
      power: 'power',
      angle: 'angle',
      fuel: 'fuel',
      frequency: 'frequency',
      torque: 'torque',
      density: 'density',
    };

    const matchedCatKey = Object.keys(categoryKeywords).find((k) => q.includes(k));
    if (matchedCatKey) {
      const catId = categoryKeywords[matchedCatKey];
      const cat = UNIT_CATEGORIES.find((c) => c.id === catId);
      if (cat) {
        for (const u of cat.units) {
          hits.push({
            toolId: cat.id,
            toolLabel: cat.label,
            itemId: u.id,
            itemLabel: u.label,
            symbol: u.symbol,
          });
        }
      }
    }

    for (const cat of UNIT_CATEGORIES) {
      for (const u of cat.units) {
        if (
          u.label.toLowerCase().includes(q) ||
          u.symbol.toLowerCase().includes(q) ||
          cat.label.toLowerCase().includes(q)
        ) {
          if (!hits.some((h) => h.toolId === cat.id && h.itemId === u.id)) {
            hits.push({
              toolId: cat.id,
              toolLabel: cat.label,
              itemId: u.id,
              itemLabel: u.label,
              symbol: u.symbol,
            });
          }
        }
      }
    }
    return hits.slice(0, 16);
  }, [debouncedUnitSearch]);

  const filteredTiles = useMemo(() => {
    const q = debouncedUnitSearch.trim().toLowerCase();
    if (!q) return CONVERTER_TILES;
    return CONVERTER_TILES.filter(
      (t) =>
        t.label.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q) ||
        searchResults.some((h) => h.toolId === t.id)
    );
  }, [debouncedUnitSearch, searchResults]);

  const unitResult = useMemo(() => {
    const val = parseFloat(amountInput);
    if (amountInput.trim() === '' || !Number.isFinite(val)) {
      return {
        ok: false,
        value: NaN,
        formatted: '',
        error: amountInput.trim() ? 'Invalid number' : '',
      };
    }
    const res = convertUnit(val, activeCategory.id, fromUnitId, toUnitId, {
      bighaSqFt: settings.bighaSqFt,
      storageMode: settings.digitalStorageMode,
    });
    if (!res.ok) {
      return { ok: false, value: NaN, formatted: '', error: res.error || 'Conversion error' };
    }
    return {
      ok: true,
      value: res.value,
      formatted: formatNumber(res.value, {
        precision: settings.decimalPrecision,
        grouping: settings.numberGrouping,
      }),
    };
  }, [
    amountInput,
    activeCategory.id,
    fromUnitId,
    toUnitId,
    settings.bighaSqFt,
    settings.digitalStorageMode,
    settings.decimalPrecision,
    settings.numberGrouping,
  ]);

  const handleSwapUnits = () => {
    const prevFrom = fromUnitId;
    const prevTo = toUnitId;
    setFromUnitId(prevTo);
    setToUnitId(prevFrom);
    if (unitResult.ok && Number.isFinite(unitResult.value)) {
      setAmountInput(String(unitResult.value));
    }
  };

  const handleSaveConversionRecord = async () => {
    if (!unitResult.ok) return;
    const fromU = visibleUnits.find((u) => u.id === fromUnitId);
    const toU = visibleUnits.find((u) => u.id === toUnitId);
    if (!fromU || !toU) return;
    const rec: ConversionRecord = {
      id: generateRecordId(),
      categoryId: activeCategory.id,
      categoryLabel: activeCategory.label,
      fromUnitId,
      fromUnitLabel: fromU.symbol,
      toUnitId,
      toUnitLabel: toU.symbol,
      inputValue: amountInput,
      outputValue: unitResult.formatted,
      timestamp: Date.now(),
    };
    await saveConversion(rec);
    const list = await getAllConversions();
    setRecentConversions(list);
    onNotify('Conversion saved to recent list', 'success');
  };

  const isFavorite = favorites.some(
    (f) =>
      f.categoryId === activeCategory.id &&
      f.fromUnitId === fromUnitId &&
      f.toUnitId === toUnitId
  );

  const toggleFavorite = () => {
    let next: FavoriteConversion[];
    if (isFavorite) {
      next = favorites.filter(
        (f) =>
          !(
            f.categoryId === activeCategory.id &&
            f.fromUnitId === fromUnitId &&
            f.toUnitId === toUnitId
          )
      );
      onNotify('Removed from favorites', 'info');
    } else {
      next = [
        {
          id: `${activeCategory.id}_${fromUnitId}_${toUnitId}`,
          categoryId: activeCategory.id,
          fromUnitId,
          toUnitId,
        },
        ...favorites,
      ];
      onNotify('Added to favorite conversions', 'success');
    }
    setFavorites(next);
    saveFavorites(next);
  };

  const currencyResult = useMemo(() => {
    const val = parseFloat(curAmount);
    if (curAmount.trim() === '' || !Number.isFinite(val)) {
      return {
        ok: false,
        value: NaN,
        rateUsed: NaN,
        error: curAmount.trim() ? 'Invalid amount' : '',
      };
    }
    const manual = manualRateEnabled ? parseFloat(manualRateInput) : undefined;
    return convertCurrencyAmount(val, curFrom, curTo, ratesCache, manual);
  }, [curAmount, curFrom, curTo, ratesCache, manualRateEnabled, manualRateInput]);

  const copyText = async (txt: string, label: string) => {
    try {
      await navigator.clipboard.writeText(txt);
      onNotify(`${label} copied`, 'success');
    } catch {
      onNotify('Clipboard unavailable', 'error');
    }
  };

  const selectedTile = CONVERTER_TILES.find((t) => t.id === selectedTool);
  const activeTheme = (selectedTool ? TILE_THEMES[selectedTool] : null) || TILE_THEMES.length;

  // HUB VIEW: Colorful Professional Cards Grid
  if (selectedTool === null) {
    return (
      <div className="space-y-6">
        {/* Header & Global Search */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-3xl bg-gradient-to-r from-orange-500/10 via-amber-500/10 to-indigo-500/10 border border-orange-500/20 shadow-xl backdrop-blur-md">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-500/15 text-orange-600 dark:text-orange-400 text-xs font-bold uppercase tracking-wider">
              Professional Suite
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Unit & Utility Converter
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              Select any vibrant professional tool below for instant offline conversion
            </p>
          </div>

          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={unitSearch}
              onChange={(e) => setUnitSearch(e.target.value)}
              placeholder="Search Volume, Speed, Currency, Bigha..."
              className="w-full min-h-[46px] pl-11 pr-4 rounded-2xl neu-inset text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/50 shadow-inner"
            />
            {searchResults.length > 0 && (
              <div className="absolute left-0 right-0 top-14 z-30 neu-card rounded-2xl p-2 max-h-72 overflow-y-auto shadow-2xl border border-orange-500/30">
                {searchResults.map((hit, idx) => (
                  <button
                    key={`${hit.toolId}_${hit.itemId}_${idx}`}
                    type="button"
                    onClick={() => {
                      if (hit.toolId === 'currency') {
                        setCurFrom(hit.itemId);
                        openTool('currency');
                      } else {
                        openTool(hit.toolId, hit.itemId);
                      }
                    }}
                    className="w-full flex items-center justify-between px-3.5 py-2.5 text-xs rounded-xl hover:bg-orange-500/15 text-left cursor-pointer transition-colors"
                  >
                    <span className="font-bold text-slate-900 dark:text-white">
                      {hit.itemLabel} <span className="text-orange-600 dark:text-orange-400 font-mono">({hit.symbol})</span>
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium">{hit.toolLabel}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Colorful Professional Tiles Grid */}
        {filteredTiles.length === 0 ? (
          <div className="neu-surface rounded-3xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No converter tools found matching &ldquo;{unitSearch}&rdquo;
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5 sm:gap-4">
            {filteredTiles.map(({ id, label, Icon }) => {
              const theme = TILE_THEMES[id] || TILE_THEMES.length;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => openTool(id)}
                  className={`neu-card rounded-3xl min-h-[120px] sm:min-h-[135px] p-4 flex flex-col items-center justify-center gap-3 text-center cursor-pointer transition-all duration-300 hover:scale-105 hover:shadow-xl ${theme.bgGradient} border ${theme.borderColor} group`}
                >
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-transform duration-300 group-hover:scale-110 ${theme.iconBg}`}>
                    <Icon className="w-6 h-6 text-white" />
                  </div>
                  <span className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 leading-tight group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors">
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Favorites & Recent Conversions */}
        {(favorites.length > 0 || recentConversions.length > 0) && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-3">
            {favorites.length > 0 && (
              <div className="neu-surface rounded-3xl p-5 sm:p-6 shadow-lg border border-slate-200/60 dark:border-white/5">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                    <span>Favorite Conversions</span>
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {favorites.map((fav) => {
                    const cat = UNIT_CATEGORIES.find((c) => c.id === fav.categoryId);
                    const fu = cat?.units.find((u) => u.id === fav.fromUnitId);
                    const tu = cat?.units.find((u) => u.id === fav.toUnitId);
                    return (
                      <button
                        key={fav.id}
                        type="button"
                        onClick={() => openTool(fav.categoryId, fav.fromUnitId, fav.toUnitId)}
                        className="w-full neu-key rounded-2xl px-4 py-3 flex items-center justify-between text-xs cursor-pointer hover:border-orange-500/40 transition-all"
                      >
                        <span className="font-bold text-slate-900 dark:text-white font-mono">
                          {fu?.symbol} → {tu?.symbol}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-600 dark:text-orange-400 font-semibold">{cat?.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {recentConversions.length > 0 && (
              <div className="neu-surface rounded-3xl p-5 sm:p-6 shadow-lg border border-slate-200/60 dark:border-white/5">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Clock className="w-4 h-4 text-blue-500" />
                    <span>Recent History</span>
                  </h3>
                  <button
                    type="button"
                    onClick={async () => {
                      await clearAllConversions();
                      setRecentConversions([]);
                    }}
                    className="text-xs text-red-500 hover:underline inline-flex items-center gap-1 cursor-pointer font-semibold"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear All</span>
                  </button>
                </div>
                <div className="space-y-2.5 max-h-52 overflow-y-auto pr-1">
                  {recentConversions.slice(0, 6).map((rec) => (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => {
                        setAmountInput(rec.inputValue);
                        openTool(rec.categoryId, rec.fromUnitId, rec.toUnitId);
                      }}
                      className="w-full text-left neu-inset rounded-2xl px-3.5 py-2.5 text-xs hover:ring-2 hover:ring-orange-400/60 cursor-pointer transition-all"
                    >
                      <div className="text-[11px] font-semibold text-orange-600 dark:text-orange-400">{rec.categoryLabel}</div>
                      <div className="font-mono-tabular font-bold text-slate-900 dark:text-white mt-0.5">
                        {rec.inputValue} {rec.fromUnitLabel} = {rec.outputValue} {rec.toUnitLabel}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // ISOLATED SINGLE TOOL VIEW WITH COLORFUL PROFESSIONAL THEME
  return (
    <div className="space-y-5">
      {/* Top Navigation & Tool Header Bar */}
      <div className="flex items-center justify-between gap-3 p-4 rounded-3xl bg-gradient-to-r from-slate-900/5 via-orange-500/5 to-indigo-500/5 border border-slate-200/60 dark:border-white/10 shadow-md">
        <button
          type="button"
          onClick={() => setSelectedTool(null)}
          className="min-h-[44px] px-4 rounded-2xl neu-key inline-flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-slate-100 cursor-pointer hover:text-orange-600 dark:hover:text-orange-400 transition-colors shadow-sm"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to All Tools</span>
        </button>

        {selectedTile && (
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center ${activeTheme.iconBg}`}>
              <selectedTile.Icon className="w-5 h-5 text-white" />
            </div>
            <div className="text-right">
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                {selectedTile.label}
              </h2>
              <span className="text-[11px] font-semibold text-orange-600 dark:text-orange-400 uppercase tracking-wider">
                Professional Converter
              </span>
            </div>
          </div>
        )}
      </div>

      {selectedTool === 'currency' ? (
        /* CURRENCY CONVERTER VIEW */
        <div className="neu-surface rounded-3xl p-6 sm:p-8 space-y-6 shadow-xl border border-emerald-500/20 bg-gradient-to-br from-emerald-500/5 via-transparent to-teal-500/5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
                Global Currency Exchange
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {ratesCache
                  ? `Rates updated: ${new Date(ratesCache.lastUpdated).toLocaleString()} (${
                      ratesCache.source === 'api' ? 'Live API' : 'Manual'
                    })`
                  : 'Live rates ready — fetch live rates or enter manual exchange rate'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => void refreshCurrencyRates()}
                disabled={loadingRates}
                className="min-h-[42px] px-4 rounded-full neu-key text-xs font-bold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-2 cursor-pointer shadow-sm hover:border-emerald-500/50"
              >
                <RefreshCw className={`w-4 h-4 ${loadingRates ? 'animate-spin' : ''}`} />
                <span>{loadingRates ? 'Updating...' : 'Refresh Live Rates'}</span>
              </button>
              <button
                type="button"
                onClick={() => setManualRateEnabled((v) => !v)}
                className={`min-h-[42px] px-4 rounded-full text-xs font-bold cursor-pointer shadow-sm transition-all ${
                  manualRateEnabled
                    ? 'bg-emerald-500 text-white shadow-emerald-500/30'
                    : 'neu-key-secondary text-slate-700 dark:text-slate-200'
                }`}
              >
                {manualRateEnabled ? 'Manual Rate Active' : 'Manual Rate Entry'}
              </button>
            </div>
          </div>

          {ratesError && (
            <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2.5">
              <WifiOff className="w-4 h-4 shrink-0 text-amber-600" />
              <span className="font-medium">{ratesError}</span>
            </div>
          )}

          {manualRateEnabled && (
            <div className="p-4 rounded-2xl neu-inset flex flex-wrap items-center gap-3 border border-emerald-500/30">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-200">
                1 {curFrom} =
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={manualRateInput}
                onChange={(e) => setManualRateInput(e.target.value)}
                placeholder="Enter exchange rate"
                className="w-48 min-h-[42px] px-3.5 rounded-xl bg-white dark:bg-slate-900 text-sm font-mono-tabular font-bold text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 focus:ring-2 focus:ring-emerald-500"
              />
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                {curTo}
              </span>
              <button
                type="button"
                onClick={() => {
                  const r = parseFloat(manualRateInput);
                  if (!Number.isFinite(r) || r <= 0) {
                    onNotify('Enter a positive rate to save', 'error');
                    return;
                  }
                  const baseRates = ratesCache?.rates ? { ...ratesCache.rates } : { [curFrom]: 1 };
                  const baseVal = baseRates[curFrom] || 1;
                  baseRates[curTo] = baseVal * r;
                  const updated: CurrencyRatesCache = {
                    base: ratesCache?.base || curFrom,
                    rates: baseRates,
                    lastUpdated: Date.now(),
                    source: 'manual',
                  };
                  saveRatesCache(updated);
                  setRatesCache(updated);
                  onNotify('Manual rate saved for offline use', 'success');
                }}
                className="min-h-[40px] px-4 rounded-full neu-key text-xs font-bold text-emerald-600 cursor-pointer"
              >
                Save Rate
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-11 gap-4 items-center">
            <div className="md:col-span-5 space-y-2">
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide">
                From Currency
              </label>
              <select
                value={curFrom}
                onChange={(e) => setCurFrom(e.target.value)}
                className="w-full min-h-[48px] px-4 rounded-2xl neu-inset text-sm font-bold text-slate-900 dark:text-white bg-transparent border border-slate-200 dark:border-white/10"
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code} className="bg-white dark:bg-slate-900">
                    {c.code} — {c.name} ({c.symbol})
                  </option>
                ))}
              </select>
              <input
                type="number"
                step="any"
                min="0"
                value={curAmount}
                onChange={(e) => setCurAmount(e.target.value)}
                className="w-full min-h-[56px] px-5 rounded-2xl neu-inset text-2xl font-mono-tabular font-extrabold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
              />
            </div>

            <div className="md:col-span-1 flex justify-center pt-5">
              <button
                type="button"
                onClick={() => {
                  setCurFrom(curTo);
                  setCurTo(curFrom);
                }}
                aria-label="Swap currencies"
                className="min-h-[48px] min-w-[48px] rounded-full bg-gradient-to-r from-emerald-500 to-teal-600 text-white flex items-center justify-center cursor-pointer shadow-lg shadow-emerald-500/30 hover:scale-110 transition-transform"
              >
                <ArrowLeftRight className="w-5 h-5" />
              </button>
            </div>

            <div className="md:col-span-5 space-y-2">
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide">
                To Currency
              </label>
              <select
                value={curTo}
                onChange={(e) => setCurTo(e.target.value)}
                className="w-full min-h-[48px] px-4 rounded-2xl neu-inset text-sm font-bold text-slate-900 dark:text-white bg-transparent border border-slate-200 dark:border-white/10"
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code} className="bg-white dark:bg-slate-900">
                    {c.code} — {c.name} ({c.symbol})
                  </option>
                ))}
              </select>
              <div className="w-full min-h-[56px] px-5 rounded-2xl neu-inset flex items-center justify-between gap-3 border border-emerald-500/30">
                {currencyResult.ok ? (
                  <span className="font-mono-tabular text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
                    {formatNumber(currencyResult.value, {
                      precision: Math.min(4, settings.decimalPrecision),
                      grouping: settings.numberGrouping,
                    })}{' '}
                    {curTo}
                  </span>
                ) : (
                  <span className="text-xs text-red-500 font-semibold">{currencyResult.error}</span>
                )}
                {currencyResult.ok && (
                  <button
                    type="button"
                    onClick={() => void copyText(String(currencyResult.value), 'Converted currency')}
                    aria-label="Copy currency result"
                    className="min-h-[40px] min-w-[40px] rounded-full neu-key flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0 cursor-pointer shadow-sm hover:scale-105"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {currencyResult.ok && (
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 font-mono-tabular bg-emerald-500/10 p-3 rounded-2xl inline-block">
              Exchange Rate: 1 {curFrom} = {currencyResult.rateUsed} {curTo}
            </div>
          )}
        </div>
      ) : (
        /* COLORFUL PROFESSIONAL UNIT CONVERTER (Volume, Speed, Length, etc.) */
        <div className={`neu-surface rounded-3xl p-6 sm:p-8 space-y-6 shadow-2xl border ${activeTheme.borderColor} ${activeTheme.bgGradient}`}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
                {activeCategory.label} Conversion Suite
              </h3>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-300 mt-0.5">
                Professional grade precision · 100% offline ready
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={toggleFavorite}
                aria-label="Toggle favorite conversion"
                className={`min-h-[42px] min-w-[42px] rounded-2xl neu-key flex items-center justify-center cursor-pointer shadow-sm transition-all hover:scale-105 ${
                  isFavorite ? 'text-amber-500 bg-amber-500/10' : 'text-slate-400'
                }`}
              >
                <Star className={`w-4 h-4 ${isFavorite ? 'fill-amber-500' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => setAmountInput('')}
                className="min-h-[42px] px-4 rounded-2xl neu-key-secondary text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer shadow-sm"
              >
                Clear
              </button>
            </div>
          </div>

          {/* Digital Storage SI vs IEC Toggle */}
          {activeCategory.supportsSiIec && (
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl neu-inset border border-sky-500/30">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                Digital Storage Standard:
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ digitalStorageMode: 'SI' })}
                  className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold cursor-pointer transition-all ${
                    settings.digitalStorageMode === 'SI'
                      ? 'bg-sky-500 text-white shadow-sky-500/30 shadow-md'
                      : 'neu-key text-slate-700 dark:text-slate-200'
                  }`}
                >
                  SI (Decimal 1000)
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ digitalStorageMode: 'IEC' })}
                  className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold cursor-pointer transition-all ${
                    settings.digitalStorageMode === 'IEC'
                      ? 'bg-sky-500 text-white shadow-sky-500/30 shadow-md'
                      : 'neu-key text-slate-700 dark:text-slate-200'
                  }`}
                >
                  IEC (Binary 1024)
                </button>
              </div>
            </div>
          )}

          {/* Regional Bigha Configuration */}
          {activeCategory.supportsBighaConfig && (
            <div className="p-4 rounded-2xl neu-inset space-y-3 border border-indigo-500/30">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  Regional Land Bigha Size (sq ft per 1 Bigha)
                </span>
                <span className="text-xs font-mono-tabular font-bold text-indigo-600 dark:text-indigo-400">
                  1 Bigha = {settings.bighaSqFt.toLocaleString()} ft²
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {BIGHA_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onUpdateSettings({ bighaSqFt: p.sqFt })}
                    className={`px-3 py-2 rounded-xl text-xs font-bold cursor-pointer transition-all ${
                      settings.bighaSqFt === p.sqFt
                        ? 'bg-indigo-500 text-white shadow-indigo-500/30 shadow-md'
                        : 'neu-key text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
                <input
                  type="number"
                  min="1"
                  value={settings.bighaSqFt}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (Number.isFinite(v) && v > 0) {
                      onUpdateSettings({ bighaSqFt: v });
                    }
                  }}
                  aria-label="Custom Bigha square feet"
                  className="w-28 px-3 py-2 rounded-xl bg-white dark:bg-slate-800 text-xs font-mono-tabular font-bold text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
          )}

          {/* From / Swap / To Grid */}
          <div className="grid grid-cols-1 md:grid-cols-11 gap-4 items-center">
            <div className="md:col-span-5 space-y-2">
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide">
                From Unit
              </label>
              <select
                value={fromUnitId}
                onChange={(e) => setFromUnitId(e.target.value)}
                aria-label="From unit"
                className="w-full min-h-[48px] px-4 rounded-2xl neu-inset text-sm font-bold text-slate-900 dark:text-white bg-transparent border border-slate-200 dark:border-white/10"
              >
                {visibleUnits.map((u) => (
                  <option key={u.id} value={u.id} className="bg-white dark:bg-slate-900">
                    {u.label} ({u.symbol})
                  </option>
                ))}
              </select>
              <input
                type="number"
                step="any"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="Enter amount"
                className="w-full min-h-[56px] px-5 rounded-2xl neu-inset text-2xl font-mono-tabular font-extrabold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500/50"
              />
            </div>

            <div className="md:col-span-1 flex justify-center pt-5">
              <button
                type="button"
                onClick={handleSwapUnits}
                aria-label="Swap units"
                title="Swap From and To units"
                className={`min-h-[48px] min-w-[48px] rounded-full ${activeTheme.badgeBg || 'bg-gradient-to-r from-orange-500 to-amber-600'} text-white flex items-center justify-center cursor-pointer shadow-lg hover:scale-110 transition-transform`}
              >
                <ArrowLeftRight className="w-5 h-5" />
              </button>
            </div>

            <div className="md:col-span-5 space-y-2">
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide">
                To Unit
              </label>
              <select
                value={toUnitId}
                onChange={(e) => setToUnitId(e.target.value)}
                aria-label="To unit"
                className="w-full min-h-[48px] px-4 rounded-2xl neu-inset text-sm font-bold text-slate-900 dark:text-white bg-transparent border border-slate-200 dark:border-white/10"
              >
                {visibleUnits.map((u) => (
                  <option key={u.id} value={u.id} className="bg-white dark:bg-slate-900">
                    {u.label} ({u.symbol})
                  </option>
                ))}
              </select>
              <div className="w-full min-h-[56px] px-5 rounded-2xl neu-inset flex items-center justify-between gap-3 border border-orange-500/30">
                {unitResult.ok ? (
                  <span
                    data-testid="unit-output"
                    className={`font-mono-tabular text-2xl font-extrabold ${activeTheme.textColor} break-all`}
                  >
                    {unitResult.formatted}
                  </span>
                ) : (
                  <span className="text-sm text-red-500 font-semibold">
                    {unitResult.error || '—'}
                  </span>
                )}
                {unitResult.ok && (
                  <button
                    type="button"
                    onClick={() => void copyText(String(unitResult.value), 'Result')}
                    aria-label="Copy converted result"
                    className="min-h-[40px] min-w-[40px] rounded-full neu-key flex items-center justify-center text-slate-700 dark:text-slate-200 shrink-0 cursor-pointer shadow-sm hover:scale-105"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Action Bar */}
          {unitResult.ok && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => void handleSaveConversionRecord()}
                className="min-h-[42px] px-5 rounded-full neu-key text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer shadow-md hover:scale-105 transition-transform"
              >
                Save Conversion Record
              </button>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {visibleUnits.find((u) => u.id === toUnitId)?.note ||
                  visibleUnits.find((u) => u.id === fromUnitId)?.note ||
                  ''}
              </span>
            </div>
          )}

          {/* Convert to ALL compatible units at a glance */}
          {unitResult.ok && (
            <div className="pt-4 border-t border-slate-200/80 dark:border-white/10">
              <div className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide mb-3">
                All Equivalent {activeCategory.label} Units
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {visibleUnits.map((u) => {
                  const val = parseFloat(amountInput);
                  const conv = convertUnit(val, activeCategory.id, fromUnitId, u.id, {
                    bighaSqFt: settings.bighaSqFt,
                    storageMode: settings.digitalStorageMode,
                  });
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => setToUnitId(u.id)}
                      className={`p-3 rounded-2xl text-left transition-all cursor-pointer ${
                        u.id === toUnitId
                          ? 'ring-2 ring-orange-500 neu-inset bg-orange-500/10 shadow-md'
                          : 'neu-inset hover:ring-2 hover:ring-orange-400/50'
                      }`}
                    >
                      <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 truncate">
                        {u.label} ({u.symbol})
                      </div>
                      <div className="font-mono-tabular text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate mt-1">
                        {conv.ok
                          ? formatNumber(conv.value, {
                              precision: Math.min(6, settings.decimalPrecision),
                              grouping: settings.numberGrouping,
                            })
                          : '—'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
