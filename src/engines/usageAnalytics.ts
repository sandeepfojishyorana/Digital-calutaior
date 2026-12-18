export interface LocalUsageAnalytics {
  visits: number;
  toolUsage: Record<string, number>;
  totalTimeSec: number;
  adImpressions: number;
  lastVisitAt: number;
}

const ANALYTICS_STORAGE_KEY = 'allcalc_local_analytics_v2';
const SESSION_FLAG_KEY = 'allcalc_session_counted_v2';

const DEFAULT_ANALYTICS: LocalUsageAnalytics = {
  visits: 0,
  toolUsage: {},
  totalTimeSec: 0,
  adImpressions: 0,
  lastVisitAt: 0,
};

export function loadLocalAnalytics(): LocalUsageAnalytics {
  try {
    const raw = localStorage.getItem(ANALYTICS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_ANALYTICS, toolUsage: {} };
    const parsed = JSON.parse(raw) as Partial<LocalUsageAnalytics>;
    return {
      visits:
        typeof parsed.visits === 'number' && Number.isFinite(parsed.visits) && parsed.visits >= 0
          ? Math.floor(parsed.visits)
          : 0,
      toolUsage:
        parsed.toolUsage && typeof parsed.toolUsage === 'object'
          ? Object.fromEntries(
              Object.entries(parsed.toolUsage).filter(
                ([k, v]) => typeof k === 'string' && typeof v === 'number' && Number.isFinite(v) && v >= 0
              )
            )
          : {},
      totalTimeSec:
        typeof parsed.totalTimeSec === 'number' &&
        Number.isFinite(parsed.totalTimeSec) &&
        parsed.totalTimeSec >= 0
          ? Math.floor(parsed.totalTimeSec)
          : 0,
      adImpressions:
        typeof parsed.adImpressions === 'number' &&
        Number.isFinite(parsed.adImpressions) &&
        parsed.adImpressions >= 0
          ? Math.floor(parsed.adImpressions)
          : 0,
      lastVisitAt:
        typeof parsed.lastVisitAt === 'number' && Number.isFinite(parsed.lastVisitAt)
          ? parsed.lastVisitAt
          : 0,
    };
  } catch {
    return { ...DEFAULT_ANALYTICS, toolUsage: {} };
  }
}

function saveLocalAnalytics(data: LocalUsageAnalytics): void {
  try {
    localStorage.setItem(ANALYTICS_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export function recordSessionVisit(): void {
  try {
    if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem(SESSION_FLAG_KEY)) {
      return;
    }
    const current = loadLocalAnalytics();
    current.visits += 1;
    current.lastVisitAt = Date.now();
    saveLocalAnalytics(current);
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(SESSION_FLAG_KEY, '1');
    }
  } catch {
    // ignore
  }
}

export function recordToolView(label: string): void {
  const key = label.trim();
  if (!key) return;
  const current = loadLocalAnalytics();
  current.toolUsage[key] = (current.toolUsage[key] || 0) + 1;
  saveLocalAnalytics(current);
}

export function addActiveTimeSeconds(seconds: number): void {
  if (!Number.isFinite(seconds) || seconds <= 0) return;
  const current = loadLocalAnalytics();
  current.totalTimeSec += Math.floor(seconds);
  saveLocalAnalytics(current);
}

export function recordAdImpression(): void {
  const current = loadLocalAnalytics();
  current.adImpressions += 1;
  saveLocalAnalytics(current);
}

export function resetLocalAnalytics(): LocalUsageAnalytics {
  const fresh: LocalUsageAnalytics = {
    visits: 0,
    toolUsage: {},
    totalTimeSec: 0,
    adImpressions: 0,
    lastVisitAt: Date.now(),
  };
  saveLocalAnalytics(fresh);
  return fresh;
}

export function formatDurationCompact(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const remSec = sec % 60;
  if (hours > 0) return `${hours}h ${mins}m`;
  if (mins > 0) return `${mins}m ${remSec}s`;
  return `${remSec}s`;
}
