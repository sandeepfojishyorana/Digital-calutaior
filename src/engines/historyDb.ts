import { CalcType, CalculationRecord, ConversionRecord } from '../types/calculator';
import { loadFeatureFlags } from './featureFlags';
import { captureAppError, getUtcTimestampInfo, logStructuredEvent } from './structuredLogger';

const DB_NAME = 'AllCalculatorDB';
const DB_VERSION = 1;
const CALC_STORE = 'calculations';
const CONV_STORE = 'conversions';
const FALLBACK_CALC_KEY = 'allcalc_fallback_calculations';
const FALLBACK_CONV_KEY = 'allcalc_fallback_conversions';
const IDEMPOTENCY_WINDOW_MS = 3000;

// In-memory read cache (invalidated on every write/delete/clear/import)
let calcCache: CalculationRecord[] | null = null;
let convCache: ConversionRecord[] | null = null;
let lastCalcFingerprint: { key: string; at: number } | null = null;
let lastConvFingerprint: { key: string; at: number } | null = null;

export function invalidateHistoryCache(): void {
  calcCache = null;
  convCache = null;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not supported in this browser'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(CALC_STORE)) {
        const calcStore = db.createObjectStore(CALC_STORE, { keyPath: 'id' });
        calcStore.createIndex('timestamp', 'timestamp', { unique: false });
        calcStore.createIndex('date', 'date', { unique: false });
        calcStore.createIndex('type', 'type', { unique: false });
      }
      if (!db.objectStoreNames.contains(CONV_STORE)) {
        const convStore = db.createObjectStore(CONV_STORE, { keyPath: 'id' });
        convStore.createIndex('timestamp', 'timestamp', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Failed to open database'));
  });
}

function readFallback<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T[]) : [];
  } catch {
    return [];
  }
}

function writeFallback<T>(key: string, items: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // ignore quota error
  }
}

export function generateRecordId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `calc_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function createCalculationRecord(
  expression: string,
  result: string,
  rawResult: string,
  type: CalcType,
  note?: string
): CalculationRecord {
  const tz = getUtcTimestampInfo();
  return {
    id: generateRecordId(),
    expression,
    result,
    rawResult,
    date: tz.localDate,
    time: tz.localTime,
    timestamp: tz.timestamp,
    timestampUtc: tz.timestampUtc,
    timezone: tz.timezone,
    type,
    note,
  };
}

export async function saveCalculation(record: CalculationRecord): Promise<void> {
  if (!loadFeatureFlags().historySavingEnabled) {
    logStructuredEvent('info', 'history.save', 'Skipped save because historySavingEnabled is OFF');
    return;
  }

  // Idempotency guard: prevent accidental duplicate saves within 3s window
  const now = Date.now();
  const fp = `${record.type}|${record.expression}|${record.rawResult}`;
  if (lastCalcFingerprint && lastCalcFingerprint.key === fp && now - lastCalcFingerprint.at < IDEMPOTENCY_WINDOW_MS) {
    logStructuredEvent('info', 'history.idempotency', 'Skipped duplicate calculation save', {
      type: record.type,
    });
    return;
  }
  lastCalcFingerprint = { key: fp, at: now };

  const tz = getUtcTimestampInfo();
  const enriched: CalculationRecord = {
    ...record,
    timestampUtc: record.timestampUtc || tz.timestampUtc,
    timezone: record.timezone || tz.timezone,
  };

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(CALC_STORE, 'readwrite');
      tx.objectStore(CALC_STORE).put(enriched);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to save calculation'));
    });
    db.close();
    calcCache = null; // Cache invalidation on write
  } catch (err) {
    captureAppError('history.save', err);
    const existing = readFallback<CalculationRecord>(FALLBACK_CALC_KEY);
    const deduped = [enriched, ...existing.filter((item) => item.id !== enriched.id)];
    writeFallback(FALLBACK_CALC_KEY, deduped);
    calcCache = null;
  }
}

export async function getAllCalculations(): Promise<CalculationRecord[]> {
  if (calcCache !== null) {
    return calcCache;
  }
  try {
    const db = await openDatabase();
    const records = await new Promise<CalculationRecord[]>((resolve, reject) => {
      const tx = db.transaction(CALC_STORE, 'readonly');
      const req = tx.objectStore(CALC_STORE).getAll();
      req.onsuccess = () => resolve((req.result as CalculationRecord[]) || []);
      req.onerror = () => reject(req.error || new Error('Failed to read history'));
    });
    db.close();
    const sorted = records.sort((a, b) => b.timestamp - a.timestamp);
    calcCache = sorted;
    return sorted;
  } catch (err) {
    captureAppError('history.read', err);
    const sorted = readFallback<CalculationRecord>(FALLBACK_CALC_KEY).sort(
      (a, b) => b.timestamp - a.timestamp
    );
    calcCache = sorted;
    return sorted;
  }
}

export async function deleteCalculationById(id: string): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(CALC_STORE, 'readwrite');
      tx.objectStore(CALC_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to delete calculation'));
    });
    db.close();
    calcCache = null;
  } catch (err) {
    captureAppError('history.delete', err);
    const existing = readFallback<CalculationRecord>(FALLBACK_CALC_KEY);
    writeFallback(
      FALLBACK_CALC_KEY,
      existing.filter((item) => item.id !== id)
    );
    calcCache = null;
  }
}

export async function deleteMultipleCalculations(ids: string[]): Promise<void> {
  const idSet = new Set(ids);
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(CALC_STORE, 'readwrite');
      const store = tx.objectStore(CALC_STORE);
      for (const id of ids) {
        store.delete(id);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to delete selected records'));
    });
    db.close();
    calcCache = null;
  } catch (err) {
    captureAppError('history.deleteMany', err);
    const existing = readFallback<CalculationRecord>(FALLBACK_CALC_KEY);
    writeFallback(
      FALLBACK_CALC_KEY,
      existing.filter((item) => !idSet.has(item.id))
    );
    calcCache = null;
  }
}

export async function clearAllCalculations(): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(CALC_STORE, 'readwrite');
      tx.objectStore(CALC_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to clear history'));
    });
    db.close();
    calcCache = null;
  } catch (err) {
    captureAppError('history.clear', err);
    writeFallback(FALLBACK_CALC_KEY, []);
    calcCache = null;
  }
}

const ALLOWED_CALC_TYPES = new Set<CalcType>([
  'basic',
  'scientific',
  'gst',
  'emi',
  'sip',
  'salary',
  'discount',
  'profit_loss',
  'interest',
  'percentage',
  'tax',
  'tools',
]);

const MAX_IMPORT_RECORDS = 5000;

export async function importCalculations(records: CalculationRecord[]): Promise<number> {
  const stripCtrl = (str: string) => str.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
  const maxFutureTs = Date.now() + 24 * 60 * 60 * 1000;
  const valid: CalculationRecord[] = [];
  for (const r of records) {
    if (valid.length >= MAX_IMPORT_RECORDS) break;
    if (
      !r ||
      typeof r !== 'object' ||
      typeof r.id !== 'string' ||
      !r.id.trim() ||
      typeof r.expression !== 'string' ||
      typeof r.result !== 'string'
    ) {
      continue;
    }
    const ts =
      typeof r.timestamp === 'number' &&
      Number.isFinite(r.timestamp) &&
      r.timestamp > 0 &&
      r.timestamp <= maxFutureTs
        ? r.timestamp
        : Date.now();
    const cleanType: CalcType = ALLOWED_CALC_TYPES.has(r.type) ? r.type : 'basic';
    const cleanResult = stripCtrl(r.result).slice(0, 200);
    valid.push({
      id: stripCtrl(r.id).trim().slice(0, 128),
      expression: stripCtrl(r.expression).slice(0, 500),
      result: cleanResult,
      rawResult:
        typeof r.rawResult === 'string'
          ? stripCtrl(r.rawResult).slice(0, 200)
          : cleanResult,
      date:
        typeof r.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.date)
          ? r.date
          : new Date(ts).toISOString().slice(0, 10),
      time:
        typeof r.time === 'string' && /^\d{2}:\d{2}:\d{2}$/.test(r.time)
          ? r.time
          : '00:00:00',
      timestamp: ts,
      timestampUtc:
        typeof r.timestampUtc === 'string' ? stripCtrl(r.timestampUtc).slice(0, 40) : new Date(ts).toISOString(),
      timezone: typeof r.timezone === 'string' ? stripCtrl(r.timezone).slice(0, 64) : 'UTC',
      type: cleanType,
      note: typeof r.note === 'string' ? stripCtrl(r.note).slice(0, 300) : undefined,
    });
  }
  if (valid.length === 0) return 0;

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(CALC_STORE, 'readwrite');
      const store = tx.objectStore(CALC_STORE);
      for (const rec of valid) {
        store.put(rec);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to import history'));
    });
    db.close();
    calcCache = null;
    return valid.length;
  } catch (err) {
    captureAppError('history.import', err);
    const existing = readFallback<CalculationRecord>(FALLBACK_CALC_KEY);
    const map = new Map<string, CalculationRecord>();
    for (const r of existing) map.set(r.id, r);
    for (const r of valid) map.set(r.id, r);
    writeFallback(FALLBACK_CALC_KEY, Array.from(map.values()));
    calcCache = null;
    return valid.length;
  }
}

export function exportHistoryAsJSON(records: CalculationRecord[]): string {
  return JSON.stringify(records, null, 2);
}

export function exportHistoryAsCSV(records: CalculationRecord[]): string {
  const header = ['ID', 'Date', 'Time', 'UTC', 'Timezone', 'Type', 'Expression', 'Result', 'Note'];
  const escape = (val: string) => {
    const s = String(val);
    const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const rows = records.map((r) =>
    [
      escape(r.id),
      escape(r.date),
      escape(r.time),
      escape(r.timestampUtc || new Date(r.timestamp).toISOString()),
      escape(r.timezone || ''),
      escape(r.type),
      escape(r.expression),
      escape(r.result),
      escape(r.note || ''),
    ].join(',')
  );
  return [header.join(','), ...rows].join('\n');
}

// Conversion History Store
export async function saveConversion(record: ConversionRecord): Promise<void> {
  // Idempotency guard against rapid duplicate taps
  const now = Date.now();
  const fp = `${record.categoryId}|${record.fromUnitId}|${record.toUnitId}|${record.inputValue}`;
  if (lastConvFingerprint && lastConvFingerprint.key === fp && now - lastConvFingerprint.at < IDEMPOTENCY_WINDOW_MS) {
    logStructuredEvent('info', 'conversions.idempotency', 'Skipped duplicate conversion save');
    return;
  }
  lastConvFingerprint = { key: fp, at: now };

  const tz = getUtcTimestampInfo();
  const enriched: ConversionRecord = {
    ...record,
    timestampUtc: record.timestampUtc || tz.timestampUtc,
    timezone: record.timezone || tz.timezone,
  };

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(CONV_STORE, 'readwrite');
      tx.objectStore(CONV_STORE).put(enriched);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to save conversion'));
    });
    db.close();
    convCache = null;
  } catch (err) {
    captureAppError('conversions.save', err);
    const existing = readFallback<ConversionRecord>(FALLBACK_CONV_KEY);
    writeFallback(FALLBACK_CONV_KEY, [enriched, ...existing.filter((x) => x.id !== enriched.id)].slice(0, 50));
    convCache = null;
  }
}

export async function getAllConversions(): Promise<ConversionRecord[]> {
  if (convCache !== null) {
    return convCache;
  }
  try {
    const db = await openDatabase();
    const records = await new Promise<ConversionRecord[]>((resolve, reject) => {
      const tx = db.transaction(CONV_STORE, 'readonly');
      const req = tx.objectStore(CONV_STORE).getAll();
      req.onsuccess = () => resolve((req.result as ConversionRecord[]) || []);
      req.onerror = () => reject(req.error || new Error('Failed to read conversion history'));
    });
    db.close();
    const sorted = records.sort((a, b) => b.timestamp - a.timestamp).slice(0, 50);
    convCache = sorted;
    return sorted;
  } catch (err) {
    captureAppError('conversions.read', err);
    const sorted = readFallback<ConversionRecord>(FALLBACK_CONV_KEY).sort(
      (a, b) => b.timestamp - a.timestamp
    );
    convCache = sorted;
    return sorted;
  }
}

export async function clearAllConversions(): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(CONV_STORE, 'readwrite');
      tx.objectStore(CONV_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to clear conversion history'));
    });
    db.close();
    convCache = null;
  } catch (err) {
    captureAppError('conversions.clear', err);
    writeFallback(FALLBACK_CONV_KEY, []);
    convCache = null;
  }
}
