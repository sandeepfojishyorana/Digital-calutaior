import { getCurrencyCircuitState, isCurrencyCacheExpired, loadCachedRates } from './currencyEngine';
import { loadFeatureFlags } from './featureFlags';
import { getAllCalculations } from './historyDb';
import { evaluateExpression } from './mathEngine';
import { getUtcTimestampInfo } from './structuredLogger';

export interface HealthCheckItem {
  id: string;
  label: string;
  status: 'ok' | 'warn' | 'fail';
  detail: string;
}

export interface HealthCheckReport {
  overall: 'healthy' | 'degraded';
  checkedAtUtc: string;
  items: HealthCheckItem[];
}

export async function runDeviceHealthChecks(): Promise<HealthCheckReport> {
  const items: HealthCheckItem[] = [];

  // 1. Core Math Engine check
  const mathRes = evaluateExpression('0.1 + 0.2', 'DEG', 10, 'none');
  const mathOk = mathRes.ok && Math.abs(mathRes.value - 0.3) < 1e-12;
  items.push({
    id: 'math_engine',
    label: 'Math Engine',
    status: mathOk ? 'ok' : 'fail',
    detail: mathOk ? '0.1 + 0.2 = 0.3 (precise)' : `Unexpected: ${mathRes.error || mathRes.value}`,
  });

  // 2. LocalStorage read/write probe
  try {
    const probeKey = '__allcalc_health_probe__';
    localStorage.setItem(probeKey, '1');
    const readBack = localStorage.getItem(probeKey);
    localStorage.removeItem(probeKey);
    items.push({
      id: 'local_storage',
      label: 'Local Storage',
      status: readBack === '1' ? 'ok' : 'fail',
      detail: readBack === '1' ? 'Read/Write OK' : 'Probe mismatch',
    });
  } catch (err) {
    items.push({
      id: 'local_storage',
      label: 'Local Storage',
      status: 'fail',
      detail: err instanceof Error ? err.message : 'Unavailable',
    });
  }

  // 3. History storage (IndexedDB / fallback)
  try {
    const records = await getAllCalculations();
    items.push({
      id: 'history_db',
      label: 'History Database',
      status: 'ok',
      detail: `Accessible (${records.length} records)`,
    });
  } catch (err) {
    items.push({
      id: 'history_db',
      label: 'History Database',
      status: 'warn',
      detail: err instanceof Error ? err.message : 'Fallback storage active',
    });
  }

  // 4. Currency API Circuit Breaker & Cache fallback
  const cb = getCurrencyCircuitState();
  const cache = loadCachedRates();
  const cacheStale = isCurrencyCacheExpired(cache);
  items.push({
    id: 'currency_circuit',
    label: 'Currency Circuit Breaker',
    status: cb.state === 'OPEN' ? 'warn' : cb.state === 'HALF_OPEN' ? 'warn' : 'ok',
    detail:
      cb.state === 'OPEN'
        ? `OPEN (${Math.ceil(cb.retryAfterMs / 1000)}s cooldown) · ${cache ? 'Cached fallback ready' : 'Manual rate fallback'}`
        : `${cb.state} · Cache: ${cache ? (cacheStale ? 'Stale' : 'Fresh') : 'Empty'}`,
  });

  // 5. Connectivity & Feature Mode
  const flags = loadFeatureFlags();
  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;
  items.push({
    id: 'runtime_mode',
    label: 'Network & Safe Mode',
    status: flags.safeMode || !isOnline ? 'warn' : 'ok',
    detail: `${isOnline ? 'Online' : 'Offline'} · Safe Mode: ${flags.safeMode ? 'ON' : 'OFF'} · Live FX: ${flags.liveCurrencyEnabled ? 'ON' : 'OFF'}`,
  });

  const hasFailure = items.some((i) => i.status === 'fail');
  const hasWarning = items.some((i) => i.status === 'warn');
  const tz = getUtcTimestampInfo();

  return {
    overall: hasFailure || hasWarning ? 'degraded' : 'healthy',
    checkedAtUtc: tz.timestampUtc,
    items,
  };
}
