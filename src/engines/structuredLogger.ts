export type LogLevel = 'info' | 'warn' | 'error';

export interface StructuredLogEntry {
  id: string;
  level: LogLevel;
  source: string;
  message: string;
  timestamp: number;
  timestampUtc: string;
  timezone: string;
  meta?: Record<string, string | number | boolean | null>;
}

const LOG_STORAGE_KEY = 'allcalc_structured_logs_v1';
const MAX_LOGS = 80;

export function getDeviceTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function getUtcTimestampInfo(): {
  timestamp: number;
  timestampUtc: string;
  timezone: string;
  localDate: string;
  localTime: string;
} {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const hours = String(now.getHours()).padStart(2, '0');
  const mins = String(now.getMinutes()).padStart(2, '0');
  const secs = String(now.getSeconds()).padStart(2, '0');
  return {
    timestamp: now.getTime(),
    timestampUtc: now.toISOString(),
    timezone: getDeviceTimezone(),
    localDate: `${year}-${month}-${day}`,
    localTime: `${hours}:${mins}:${secs}`,
  };
}

function generateLogId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function loadStructuredLogs(): StructuredLogEntry[] {
  try {
    const raw = localStorage.getItem(LOG_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StructuredLogEntry[]) : [];
  } catch {
    return [];
  }
}

function persistLogs(logs: StructuredLogEntry[]): void {
  try {
    localStorage.setItem(LOG_STORAGE_KEY, JSON.stringify(logs.slice(0, MAX_LOGS)));
  } catch {
    // ignore storage quota errors
  }
}

export function logStructuredEvent(
  level: LogLevel,
  source: string,
  message: string,
  meta?: Record<string, string | number | boolean | null>
): StructuredLogEntry {
  const tz = getUtcTimestampInfo();
  const entry: StructuredLogEntry = {
    id: generateLogId(),
    level,
    source: source.slice(0, 64),
    message: message.slice(0, 320),
    timestamp: tz.timestamp,
    timestampUtc: tz.timestampUtc,
    timezone: tz.timezone,
    meta,
  };
  const existing = loadStructuredLogs();
  persistLogs([entry, ...existing]);
  return entry;
}

export function captureAppError(
  source: string,
  error: unknown,
  meta?: Record<string, string | number | boolean | null>
): StructuredLogEntry {
  const message =
    error instanceof Error
      ? `${error.name}: ${error.message}`
      : typeof error === 'string'
      ? error
      : 'Unknown runtime error';
  return logStructuredEvent('error', source, message, meta);
}

export function clearStructuredLogs(): void {
  try {
    localStorage.removeItem(LOG_STORAGE_KEY);
  } catch {
    // ignore
  }
}

let globalHandlersInstalled = false;

export function installGlobalErrorTracking(): void {
  if (globalHandlersInstalled || typeof window === 'undefined') return;
  globalHandlersInstalled = true;

  window.addEventListener('error', (event) => {
    captureAppError('window.error', event.error || event.message, {
      file: event.filename ? event.filename.split('/').pop() || event.filename : null,
      line: typeof event.lineno === 'number' ? event.lineno : null,
    });
  });

  window.addEventListener('unhandledrejection', (event) => {
    captureAppError('unhandledrejection', event.reason);
  });
}
