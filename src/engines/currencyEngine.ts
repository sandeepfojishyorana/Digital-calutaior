import { CurrencyRatesCache } from '../types/calculator';
import { isLiveCurrencyAllowed } from './featureFlags';
import { cleanFloat } from './mathEngine';
import { captureAppError, getUtcTimestampInfo, logStructuredEvent } from './structuredLogger';

const CURRENCY_CACHE_KEY = 'allcalc_currency_rates_v1';
export const CURRENCY_CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour cache TTL
const REQUEST_TIMEOUT_MS = 6000;
const MAX_RETRY_ATTEMPTS = 3;
const BASE_BACKOFF_MS = 500;

// Circuit Breaker configuration (stops hammering an unreachable external API)
const CB_FAILURE_THRESHOLD = 3;
const CB_COOLDOWN_MS = 60 * 1000; // 60 seconds cooldown before HALF_OPEN probe

export type CircuitBreakerState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

interface CircuitBreakerStatus {
  state: CircuitBreakerState;
  consecutiveFailures: number;
  openedAt: number | null;
  retryAfterMs: number;
}

let cbFailures = 0;
let cbOpenedAt: number | null = null;

export function getCurrencyCircuitState(): CircuitBreakerStatus {
  if (cbOpenedAt !== null) {
    const elapsed = Date.now() - cbOpenedAt;
    if (elapsed >= CB_COOLDOWN_MS) {
      return {
        state: 'HALF_OPEN',
        consecutiveFailures: cbFailures,
        openedAt: cbOpenedAt,
        retryAfterMs: 0,
      };
    }
    return {
      state: 'OPEN',
      consecutiveFailures: cbFailures,
      openedAt: cbOpenedAt,
      retryAfterMs: Math.max(0, CB_COOLDOWN_MS - elapsed),
    };
  }
  return {
    state: 'CLOSED',
    consecutiveFailures: cbFailures,
    openedAt: null,
    retryAfterMs: 0,
  };
}

export function resetCurrencyCircuitBreaker(): void {
  cbFailures = 0;
  cbOpenedAt = null;
  logStructuredEvent('info', 'currency.circuit', 'Circuit breaker manually reset to CLOSED');
}

function recordCircuitSuccess(): void {
  if (cbFailures > 0 || cbOpenedAt !== null) {
    logStructuredEvent('info', 'currency.circuit', 'Circuit breaker recovered to CLOSED');
  }
  cbFailures = 0;
  cbOpenedAt = null;
}

function recordCircuitFailure(): void {
  cbFailures += 1;
  if (cbFailures >= CB_FAILURE_THRESHOLD) {
    cbOpenedAt = Date.now();
    logStructuredEvent('warn', 'currency.circuit', 'Circuit breaker tripped OPEN (60s cooldown)', {
      consecutiveFailures: cbFailures,
    });
  }
}

let memoryCache: CurrencyRatesCache | null | undefined = undefined;

export interface CurrencyInfo {
  code: string;
  name: string;
  symbol: string;
}

export const CURRENCIES: CurrencyInfo[] = [
  { code: 'INR', name: 'Indian Rupee', symbol: '₹' },
  { code: 'USD', name: 'US Dollar', symbol: '$' },
  { code: 'EUR', name: 'Euro', symbol: '€' },
  { code: 'GBP', name: 'British Pound', symbol: '£' },
  { code: 'AED', name: 'UAE Dirham', symbol: 'د.إ' },
  { code: 'SAR', name: 'Saudi Riyal', symbol: '﷼' },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥' },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$' },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$' },
  { code: 'CHF', name: 'Swiss Franc', symbol: 'CHF' },
  { code: 'CNY', name: 'Chinese Yuan', symbol: '¥' },
  { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$' },
  { code: 'KWD', name: 'Kuwaiti Dinar', symbol: 'KD' },
  { code: 'QAR', name: 'Qatari Riyal', symbol: 'QR' },
  { code: 'NPR', name: 'Nepalese Rupee', symbol: 'Rs' },
  { code: 'BDT', name: 'Bangladeshi Taka', symbol: '৳' },
  { code: 'MYR', name: 'Malaysian Ringgit', symbol: 'RM' },
  { code: 'KRW', name: 'South Korean Won', symbol: '₩' },
  { code: 'BRL', name: 'Brazilian Real', symbol: 'R$' },
  { code: 'ZAR', name: 'South African Rand', symbol: 'R' },
];

export function isCurrencyCacheExpired(cache: CurrencyRatesCache | null): boolean {
  if (!cache) return true;
  if (cache.source === 'manual') return false;
  const expiry =
    typeof cache.expiresAt === 'number'
      ? cache.expiresAt
      : cache.lastUpdated + CURRENCY_CACHE_TTL_MS;
  return Date.now() > expiry;
}

export function invalidateCurrencyCache(): void {
  memoryCache = null;
  try {
    localStorage.removeItem(CURRENCY_CACHE_KEY);
    logStructuredEvent('info', 'currency.cache', 'Currency rate cache invalidated');
  } catch {
    // ignore storage errors
  }
}

export function loadCachedRates(): CurrencyRatesCache | null {
  if (memoryCache !== undefined) {
    return memoryCache;
  }
  try {
    const raw = localStorage.getItem(CURRENCY_CACHE_KEY);
    if (!raw) {
      memoryCache = null;
      return null;
    }
    const parsed = JSON.parse(raw) as CurrencyRatesCache;
    if (
      parsed &&
      parsed.rates &&
      typeof parsed.rates === 'object' &&
      typeof parsed.lastUpdated === 'number'
    ) {
      const sanitized: Record<string, number> = {};
      for (const [k, v] of Object.entries(parsed.rates)) {
        if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
          sanitized[k] = v;
        }
      }
      if (Object.keys(sanitized).length === 0) {
        memoryCache = null;
        return null;
      }
      const hydrated: CurrencyRatesCache = {
        ...parsed,
        rates: sanitized,
        expiresAt:
          typeof parsed.expiresAt === 'number'
            ? parsed.expiresAt
            : parsed.lastUpdated + CURRENCY_CACHE_TTL_MS,
      };
      memoryCache = hydrated;
      return hydrated;
    }
    memoryCache = null;
    return null;
  } catch {
    memoryCache = null;
    return null;
  }
}

export function saveRatesCache(cache: CurrencyRatesCache): void {
  const tz = getUtcTimestampInfo();
  const normalized: CurrencyRatesCache = {
    ...cache,
    lastUpdatedUtc: cache.lastUpdatedUtc || tz.timestampUtc,
    timezone: cache.timezone || tz.timezone,
    expiresAt:
      cache.source === 'manual'
        ? undefined
        : cache.expiresAt || cache.lastUpdated + CURRENCY_CACHE_TTL_MS,
  };
  memoryCache = normalized;
  try {
    localStorage.setItem(CURRENCY_CACHE_KEY, JSON.stringify(normalized));
  } catch {
    // ignore storage errors
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithTimeoutAndBackoff(url: string): Promise<Response> {
  let lastError: unknown = null;

  for (let attempt = 1; attempt <= MAX_RETRY_ATTEMPTS; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeout);

      // Do not retry 4xx client errors (except 429 rate-limit)
      if (!res.ok && res.status >= 400 && res.status < 500 && res.status !== 429) {
        throw new Error(`Exchange API returned HTTP ${res.status}`);
      }
      if (!res.ok) {
        throw new Error(`Exchange API HTTP ${res.status}`);
      }
      return res;
    } catch (err) {
      clearTimeout(timeout);
      lastError = err;

      const isTimeout = err instanceof DOMException && err.name === 'AbortError';
      const isNonRetryable4xx =
        err instanceof Error && /HTTP 4(?!29)\d{2}/.test(err.message);

      logStructuredEvent('warn', 'currency.fetch', `Attempt ${attempt}/${MAX_RETRY_ATTEMPTS} failed`, {
        timeout: isTimeout,
        reason: err instanceof Error ? err.message : 'network_error',
      });

      if (isNonRetryable4xx || attempt === MAX_RETRY_ATTEMPTS) {
        throw isTimeout
          ? new Error('Exchange API timed out after multiple attempts. Using offline rates.')
          : err instanceof Error
          ? err
          : new Error('Network request failed');
      }

      // Exponential backoff with small jitter: ~500ms, ~1000ms, ...
      const delay = BASE_BACKOFF_MS * Math.pow(2, attempt - 1) + Math.floor(Math.random() * 150);
      await sleep(delay);
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Exchange API request failed');
}

export async function fetchLiveCurrencyRates(base = 'USD'): Promise<CurrencyRatesCache> {
  // Rule 44: Respect local Kill Switch / Safe Mode
  if (!isLiveCurrencyAllowed()) {
    const err = new Error('Live currency updates are currently paused (Safe Mode / Kill Switch).');
    logStructuredEvent('info', 'currency.fetch', 'Skipped fetch due to local kill switch');
    throw err;
  }

  // Rule 45: Circuit Breaker guard (fail fast instead of hammering a failing service)
  const cb = getCurrencyCircuitState();
  if (cb.state === 'OPEN') {
    const waitSec = Math.max(1, Math.ceil(cb.retryAfterMs / 1000));
    logStructuredEvent('warn', 'currency.circuit', `Request blocked while OPEN (${waitSec}s left)`);
    throw new Error(`Currency service temporarily paused after repeated failures. Retry in ${waitSec}s or use saved/manual rates.`);
  }

  const url = `https://open.er-api.com/v6/latest/${encodeURIComponent(base)}`;
  try {
    const res = await fetchWithTimeoutAndBackoff(url);
    const data = (await res.json()) as {
      result?: string;
      base_code?: string;
      rates?: Record<string, number>;
    };
    if (data.result !== 'success' || !data.rates) {
      throw new Error('Unexpected exchange-rate API response');
    }
    recordCircuitSuccess();
    const tz = getUtcTimestampInfo();
    const cache: CurrencyRatesCache = {
      base: data.base_code || base,
      rates: data.rates,
      lastUpdated: tz.timestamp,
      lastUpdatedUtc: tz.timestampUtc,
      timezone: tz.timezone,
      expiresAt: tz.timestamp + CURRENCY_CACHE_TTL_MS,
      source: 'api',
    };
    saveRatesCache(cache);
    logStructuredEvent('info', 'currency.fetch', 'Live exchange rates updated and cached', {
      base: cache.base,
      count: Object.keys(cache.rates).length,
    });
    return cache;
  } catch (err) {
    recordCircuitFailure();
    captureAppError('currency.fetch', err, { base });
    throw err;
  }
}

export function convertCurrencyAmount(
  amount: number,
  fromCode: string,
  toCode: string,
  cache: CurrencyRatesCache | null,
  manualRate?: number
): { ok: boolean; value: number; rateUsed: number; error?: string } {
  if (!Number.isFinite(amount)) {
    return { ok: false, value: NaN, rateUsed: NaN, error: 'Enter a valid amount' };
  }
  if (fromCode === toCode) {
    return { ok: true, value: cleanFloat(amount), rateUsed: 1 };
  }
  if (manualRate !== undefined && Number.isFinite(manualRate) && manualRate > 0) {
    return {
      ok: true,
      value: cleanFloat(amount * manualRate),
      rateUsed: cleanFloat(manualRate),
    };
  }
  if (!cache || !cache.rates) {
    return {
      ok: false,
      value: NaN,
      rateUsed: NaN,
      error: 'No saved exchange rates available offline. Connect to internet or enter a manual rate.',
    };
  }
  const fromRate = cache.rates[fromCode];
  const toRate = cache.rates[toCode];
  const validFrom = typeof fromRate === 'number' && Number.isFinite(fromRate) && fromRate > 0;
  const validTo = typeof toRate === 'number' && Number.isFinite(toRate) && toRate > 0;
  if (!validFrom || !validTo) {
    return {
      ok: false,
      value: NaN,
      rateUsed: NaN,
      error: `Valid rate unavailable for ${!validFrom ? fromCode : toCode}. Enter a manual rate.`,
    };
  }
  const rateUsed = toRate / fromRate;
  return {
    ok: true,
    value: cleanFloat(amount * rateUsed),
    rateUsed: cleanFloat(rateUsed),
  };
}
