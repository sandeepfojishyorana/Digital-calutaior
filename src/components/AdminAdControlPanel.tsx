import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  KeyRound,
  Lock,
  Megaphone,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  Unlock,
  Users,
  X,
} from 'lucide-react';
import {
  AD_PLACEMENT_CATALOG,
  BannerRuntimeState,
  DEFAULT_ADMIN_AD_SETTINGS,
  GOOGLE_TEST_BANNER_UNIT_ID,
  adMobController,
} from '../engines/admobEngine';
import {
  LocalUsageAnalytics,
  formatDurationCompact,
  loadLocalAnalytics,
  resetLocalAnalytics,
} from '../engines/usageAnalytics';
import {
  invalidateCurrencyCache,
  resetCurrencyCircuitBreaker,
} from '../engines/currencyEngine';
import {
  FeatureFlags,
  loadFeatureFlags,
  resetFeatureFlags,
  saveFeatureFlags,
} from '../engines/featureFlags';
import { HealthCheckReport, runDeviceHealthChecks } from '../engines/healthCheck';
import { invalidateHistoryCache } from '../engines/historyDb';
import {
  StructuredLogEntry,
  clearStructuredLogs,
  getDeviceTimezone,
  loadStructuredLogs,
} from '../engines/structuredLogger';
import { AdAllowedZone, AdminAdSettings } from '../types/calculator';

const ADMIN_PIN_STORAGE_KEY_V2 = 'allcalc_admin_pin_pbkdf2_v2';
const ADMIN_PIN_STORAGE_KEY_LEGACY = 'allcalc_admin_pin_hash_v1';
const PBKDF2_ITERATIONS = 120_000;
const ADMIN_IDLE_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes inactivity auto-lock

interface StoredPinRecord {
  version: 1 | 2;
  salt: string;
  hash: string;
  iterations?: number;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.length % 2 === 0 ? hex : '';
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function legacySha256Hex(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
    return bytesToHex(new Uint8Array(buf));
  }
  throw new Error('Secure Web Crypto API is unavailable');
}

async function derivePbkdf2Hex(pin: string, saltHex: string, iterations = PBKDF2_ITERATIONS): Promise<string> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('Secure Web Crypto API is unavailable');
  }
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(pin),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const saltBytes = hexToBytes(saltHex);
  const derived = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes.buffer as ArrayBuffer,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(derived));
}

function loadStoredPinHash(): StoredPinRecord | null {
  try {
    const rawV2 = localStorage.getItem(ADMIN_PIN_STORAGE_KEY_V2);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as { salt?: unknown; hash?: unknown; iterations?: unknown };
      if (
        typeof parsed.salt === 'string' &&
        /^[0-9a-f]{32}$/i.test(parsed.salt) &&
        typeof parsed.hash === 'string' &&
        /^[0-9a-f]{64}$/i.test(parsed.hash) &&
        typeof parsed.iterations === 'number' &&
        parsed.iterations >= 100_000
      ) {
        return {
          version: 2,
          salt: parsed.salt,
          hash: parsed.hash,
          iterations: parsed.iterations,
        };
      }
    }
    const rawV1 = localStorage.getItem(ADMIN_PIN_STORAGE_KEY_LEGACY);
    if (rawV1) {
      const parsed = JSON.parse(rawV1) as { salt?: unknown; hash?: unknown };
      if (typeof parsed.salt === 'string' && typeof parsed.hash === 'string' && parsed.hash.length === 64) {
        return { version: 1, salt: parsed.salt, hash: parsed.hash };
      }
    }
    return null;
  } catch {
    return null;
  }
}

function savePbkdf2PinRecord(salt: string, hash: string): StoredPinRecord {
  const record: StoredPinRecord = {
    version: 2,
    salt,
    hash,
    iterations: PBKDF2_ITERATIONS,
  };
  localStorage.setItem(ADMIN_PIN_STORAGE_KEY_V2, JSON.stringify(record));
  localStorage.removeItem(ADMIN_PIN_STORAGE_KEY_LEGACY);
  return record;
}

function generateSalt(): string {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  }
  return bytesToHex(bytes);
}

interface AdminAdControlPanelProps {
  adSettings: AdminAdSettings;
  onUpdateAdSettings: (next: AdminAdSettings) => void;
  bannerState: BannerRuntimeState;
  historyCount: number;
  onNotify: (msg: string, type?: 'info' | 'error' | 'success') => void;
  onClose?: () => void;
}

type ToggleableZoneKey =
  | 'calculatorAds'
  | 'financeAds'
  | 'unitConverterAds'
  | 'dateAgeAds';

const ZONE_CONTROLS: {
  key: ToggleableZoneKey;
  label: string;
  description: string;
}[] = [
  {
    key: 'calculatorAds',
    label: 'Calculator Ads',
    description: 'Bottom adaptive banner below the Basic Calculator keypad (Scientific stays ad-free)',
  },
  {
    key: 'financeAds',
    label: 'Finance Ads',
    description: 'Banner ad below GST, EMI, Discount, Profit & Loss, Interest & Tax',
  },
  {
    key: 'unitConverterAds',
    label: 'Unit Converter Ads',
    description: 'Banner ad below Universal Unit & Currency Converters',
  },
  {
    key: 'dateAgeAds',
    label: 'Date & Age Ads',
    description: 'Banner ad below Age, Date Difference & Date Math tools',
  },
];

export const AdminAdControlPanel: React.FC<AdminAdControlPanelProps> = ({
  adSettings,
  onUpdateAdSettings,
  bannerState,
  historyCount,
  onNotify,
  onClose,
}) => {
  const [unitIdsExpanded, setUnitIdsExpanded] = useState(false);
  const [pinRecord, setPinRecord] = useState<StoredPinRecord | null>(() =>
    loadStoredPinHash()
  );
  const [unlocked, setUnlocked] = useState(false);
  const [lastActivityAt, setLastActivityAt] = useState<number>(() => Date.now());
  const [idleRemainingSec, setIdleRemainingSec] = useState<number>(
    Math.floor(ADMIN_IDLE_TIMEOUT_MS / 1000)
  );
  const [pinInput, setPinInput] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [pinError, setPinError] = useState('');
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutUntil, setLockoutUntil] = useState(0);
  const [analytics, setAnalytics] = useState<LocalUsageAnalytics>(() => loadLocalAnalytics());
  const [logs, setLogs] = useState<StructuredLogEntry[]>(() => loadStructuredLogs());
  const [featureFlags, setFeatureFlags] = useState<FeatureFlags>(() => loadFeatureFlags());
  const [healthReport, setHealthReport] = useState<HealthCheckReport | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);
  const deviceTz = useMemo(() => getDeviceTimezone(), []);

  useEffect(() => {
    setPinRecord(loadStoredPinHash());
    setAnalytics(loadLocalAnalytics());
    setLogs(loadStructuredLogs());
    setFeatureFlags(loadFeatureFlags());
  }, []);

  // Rule 55: Inactivity session expiry (5-minute auto-lock)
  useEffect(() => {
    if (!unlocked) return;
    const touch = () => setLastActivityAt(Date.now());
    const events: (keyof WindowEventMap)[] = ['pointerdown', 'keydown', 'scroll'];
    for (const ev of events) {
      window.addEventListener(ev, touch, { passive: true });
    }
    const timer = setInterval(() => {
      const remainingMs = ADMIN_IDLE_TIMEOUT_MS - (Date.now() - lastActivityAt);
      if (remainingMs <= 0) {
        setUnlocked(false);
        setPinInput('');
        setPinConfirm('');
        setPinError('Session expired due to inactivity. Please unlock again.');
        onNotify('Admin Console auto-locked after 5 min idle', 'info');
      } else {
        setIdleRemainingSec(Math.ceil(remainingMs / 1000));
      }
    }, 1000);
    return () => {
      for (const ev of events) {
        window.removeEventListener(ev, touch);
      }
      clearInterval(timer);
    };
  }, [unlocked, lastActivityAt, onNotify]);

  const handleRunHealthCheck = async () => {
    setCheckingHealth(true);
    try {
      const report = await runDeviceHealthChecks();
      setHealthReport(report);
      onNotify(
        report.overall === 'healthy' ? 'All local health checks OK' : 'Health check found warnings',
        report.overall === 'healthy' ? 'success' : 'info'
      );
    } finally {
      setCheckingHealth(false);
    }
  };

  const handleToggleFlag = (key: keyof FeatureFlags) => {
    const next = saveFeatureFlags({
      ...featureFlags,
      [key]: !featureFlags[key],
    });
    setFeatureFlags(next);
    setLogs(loadStructuredLogs());
    onNotify(
      key === 'safeMode'
        ? next.safeMode
          ? 'Safe Mode enabled (live FX & 3D paused)'
          : 'Safe Mode disabled'
        : `${key} turned ${next[key] ? 'ON' : 'OFF'}`,
      key === 'safeMode' && next.safeMode ? 'info' : 'success'
    );
  };

  useEffect(() => {
    if (!unlocked) return;
    const id = setInterval(() => {
      setAnalytics(loadLocalAnalytics());
      setLogs(loadStructuredLogs());
    }, 5000);
    return () => clearInterval(id);
  }, [unlocked]);

  useEffect(() => {
    if (!onClose) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const sortedTools = useMemo(() => {
    const entries = Object.entries(analytics.toolUsage).sort((a, b) => b[1] - a[1]);
    const maxCount = entries.length > 0 ? Math.max(1, entries[0][1]) : 1;
    return entries.map(([name, count]) => ({
      name,
      count,
      pct: Math.min(100, (count / maxCount) * 100),
    }));
  }, [analytics.toolUsage]);

  const avgSessionSec =
    analytics.visits > 0 ? Math.round(analytics.totalTimeSec / analytics.visits) : 0;

  const handleSetPin = async () => {
    setPinError('');
    if (!/^\d{4,8}$/.test(pinInput)) {
      setPinError('PIN must be 4 to 8 digits');
      return;
    }
    if (pinInput !== pinConfirm) {
      setPinError('PIN entries do not match');
      return;
    }
    try {
      const salt = generateSalt();
      const hash = await derivePbkdf2Hex(pinInput, salt, PBKDF2_ITERATIONS);
      const next = savePbkdf2PinRecord(salt, hash);
      setPinRecord(next);
      setUnlocked(true);
      setLastActivityAt(Date.now());
      setIdleRemainingSec(Math.floor(ADMIN_IDLE_TIMEOUT_MS / 1000));
      setPinInput('');
      setPinConfirm('');
      onNotify('Private Admin PIN secured with PBKDF2', 'success');
    } catch {
      setPinError('Failed to hash PIN securely');
    }
  };

  const handleUnlock = async () => {
    setPinError('');
    if (Date.now() < lockoutUntil) {
      const sec = Math.ceil((lockoutUntil - Date.now()) / 1000);
      setPinError(`Too many failed attempts. Locked for ${sec}s.`);
      return;
    }
    if (!pinRecord) {
      setPinError('No Admin PIN configured');
      return;
    }
    try {
      let matched = false;
      if (pinRecord.version === 2) {
        const testHash = await derivePbkdf2Hex(
          pinInput,
          pinRecord.salt,
          pinRecord.iterations || PBKDF2_ITERATIONS
        );
        matched = timingSafeEqualHex(testHash, pinRecord.hash);
      } else {
        // Legacy v1 salted SHA-256 verification with automatic upgrade to PBKDF2 v2
        const legacyHash = await legacySha256Hex(`${pinRecord.salt}:${pinInput}`);
        matched = timingSafeEqualHex(legacyHash, pinRecord.hash);
        if (matched) {
          const newSalt = generateSalt();
          const newHash = await derivePbkdf2Hex(pinInput, newSalt, PBKDF2_ITERATIONS);
          setPinRecord(savePbkdf2PinRecord(newSalt, newHash));
        }
      }

      if (matched) {
        setUnlocked(true);
        setLastActivityAt(Date.now());
        setIdleRemainingSec(Math.floor(ADMIN_IDLE_TIMEOUT_MS / 1000));
        setPinInput('');
        setFailedAttempts(0);
        setAnalytics(loadLocalAnalytics());
        onNotify('Admin Console unlocked (auto-locks in 5 min)', 'success');
      } else {
        const nextAttempts = failedAttempts + 1;
        setFailedAttempts(nextAttempts);
        if (nextAttempts >= 5) {
          const lockTime = Date.now() + 30000;
          setLockoutUntil(lockTime);
          setPinError('Too many failed attempts. Locked for 30s.');
        } else {
          setPinError(`Incorrect PIN (${5 - nextAttempts} attempts remaining)`);
        }
      }
    } catch {
      setPinError('Verification error');
    }
  };

  const toggleZone = (key: ToggleableZoneKey) => {
    onUpdateAdSettings({
      ...adSettings,
      [key]: !adSettings[key],
    });
  };

  const handleToggleTestMode = () => {
    const nextTest = !adSettings.testMode;
    onUpdateAdSettings({
      ...adSettings,
      testMode: nextTest,
    });
    onNotify(nextTest ? 'Switched to AdMob Test Mode' : 'Switched to Production AdMob Mode', 'info');
  };

  const updateAdUnitId = (zone: AdAllowedZone, val: string) => {
    onUpdateAdSettings({
      ...adSettings,
      adUnitIds: {
        ...adSettings.adUnitIds,
        [zone]: val,
      },
    });
  };

  const handleConsentReview = async () => {
    try {
      await adMobController.initializeSdk(adSettings.testMode);
      onNotify('AdMob consent info updated successfully', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Consent request failed', 'error');
    }
  };

  const content = !unlocked ? (
    <div className="neu-surface rounded-3xl p-6 sm:p-8 space-y-6 w-full max-w-md mx-auto text-center shadow-2xl border border-orange-500/30 relative">
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 right-4 w-9 h-9 rounded-full neu-key flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer hover:text-slate-900 dark:hover:text-white"
        >
          <X className="w-4 h-4" />
        </button>
      )}

      <div className="w-16 h-16 rounded-full bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center mx-auto shadow-inner">
        <KeyRound className="w-8 h-8" />
      </div>

      <div className="space-y-1.5">
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
          Private Console
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          {pinRecord
            ? 'Enter your PIN to access controls and on-device analytics.'
            : 'Create a 4–8 digit PIN to protect this hidden console on your device.'}
        </p>
      </div>

      {pinRecord ? (
        <div className="space-y-4">
          <div className="relative max-w-xs mx-auto">
            <input
              type="password"
              inputMode="numeric"
              maxLength={8}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleUnlock();
              }}
              placeholder="Enter PIN"
              aria-label="Admin PIN"
              autoFocus
              className="w-full min-h-[50px] px-4 rounded-2xl neu-inset text-center text-lg font-mono tracking-widest text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/50"
            />
          </div>

          {pinError && <div className="text-xs font-semibold text-red-500">{pinError}</div>}

          <button
            type="button"
            onClick={() => void handleUnlock()}
            className="w-full max-w-xs min-h-[46px] rounded-2xl neu-key-orange text-white font-bold text-sm cursor-pointer shadow-lg hover:brightness-105 active:scale-95 transition-all"
          >
            Unlock Console
          </button>
        </div>
      ) : (
        <div className="space-y-4 max-w-xs mx-auto">
          <input
            type="password"
            inputMode="numeric"
            maxLength={8}
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            placeholder="Create PIN (4–8 digits)"
            aria-label="Create Admin PIN"
            autoFocus
            className="w-full min-h-[46px] px-4 rounded-2xl neu-inset text-center text-sm font-mono text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/50"
          />
          <input
            type="password"
            inputMode="numeric"
            maxLength={8}
            value={pinConfirm}
            onChange={(e) => setPinConfirm(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void handleSetPin();
            }}
            placeholder="Confirm PIN"
            aria-label="Confirm Admin PIN"
            className="w-full min-h-[46px] px-4 rounded-2xl neu-inset text-center text-sm font-mono text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/50"
          />

          {pinError && <div className="text-xs font-semibold text-red-500">{pinError}</div>}

          <button
            type="button"
            onClick={() => void handleSetPin()}
            className="w-full min-h-[46px] rounded-2xl neu-key-orange text-white font-bold text-sm cursor-pointer shadow-lg hover:brightness-105 active:scale-95 transition-all"
          >
            Set Private PIN
          </button>
        </div>
      )}
    </div>
  ) : (
    <div className="neu-surface rounded-3xl p-5 sm:p-7 space-y-6 w-full max-w-3xl mx-auto shadow-2xl border border-orange-500/30">
      {/* Top Header & Lock / Close */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-orange-500 to-amber-600 text-white flex items-center justify-center shadow-lg shadow-orange-500/30 shrink-0">
            <Unlock className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
              Master Admin Control Panel
            </h2>
            <p className="text-xs text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1 mt-0.5">
              <ShieldCheck className="w-4 h-4" />
              <span>Hidden from Settings · PIN Protected</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            title="Auto-locks after 5 minutes of inactivity"
            className="min-h-[34px] px-3 rounded-full neu-inset text-[11px] font-mono-tabular font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5"
          >
            <Clock className="w-3.5 h-3.5 text-emerald-500" />
            <span>
              {Math.floor(idleRemainingSec / 60)}:{String(idleRemainingSec % 60).padStart(2, '0')}
            </span>
          </span>
          <button
            type="button"
            onClick={() => {
              setUnlocked(false);
              setPinInput('');
              onNotify('Admin Console locked', 'info');
            }}
            className="min-h-[38px] px-3.5 rounded-full neu-key-secondary text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5 text-orange-500" />
            <span>Lock</span>
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Admin Console"
              className="w-9 h-9 rounded-full neu-key flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer hover:text-slate-900 dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* SECTION 1: REAL ON-DEVICE USAGE ANALYTICS */}
      <div className="p-5 rounded-3xl bg-gradient-to-br from-orange-500/10 via-amber-500/5 to-indigo-500/10 border border-orange-500/30 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-orange-500" />
              <span>On-Device Usage Analytics (This Device)</span>
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Real activity tracked on this device. For all users worldwide, check Google AdMob / Analytics dashboard.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setAnalytics(resetLocalAnalytics());
              onNotify('Local usage stats reset', 'info');
            }}
            className="text-[11px] font-bold px-3 py-1.5 rounded-full neu-key-secondary text-slate-700 dark:text-slate-200 cursor-pointer inline-flex items-center gap-1"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset Stats</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="neu-inset rounded-2xl p-4 text-center">
            <div className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1">
              <Users className="w-3.5 h-3.5 text-blue-500" />
              <span>Sessions</span>
            </div>
            <div className="font-mono-tabular text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
              {analytics.visits.toLocaleString()}
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold mt-0.5">
              This device
            </div>
          </div>

          <div className="neu-inset rounded-2xl p-4 text-center">
            <div className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
              <span>Saved Calcs</span>
            </div>
            <div className="font-mono-tabular text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
              {historyCount.toLocaleString()}
            </div>
            <div className="text-[10px] text-emerald-600 font-semibold mt-0.5">
              IndexedDB live
            </div>
          </div>

          <div className="neu-inset rounded-2xl p-4 text-center">
            <div className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1">
              <Clock className="w-3.5 h-3.5 text-purple-500" />
              <span>Time Spent</span>
            </div>
            <div className="font-mono-tabular text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
              {formatDurationCompact(analytics.totalTimeSec)}
            </div>
            <div className="text-[10px] text-purple-600 dark:text-purple-400 font-semibold mt-0.5">
              Avg {formatDurationCompact(avgSessionSec)} / session
            </div>
          </div>

          <div className="neu-inset rounded-2xl p-4 text-center">
            <div className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1">
              <Eye className="w-3.5 h-3.5 text-amber-500" />
              <span>Ad Shows</span>
            </div>
            <div className="font-mono-tabular text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
              {analytics.adImpressions.toLocaleString()}
            </div>
            <div className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold mt-0.5">
              Banner displayed
            </div>
          </div>
        </div>

        {/* Most Used Tools */}
        <div className="pt-2">
          <div className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
            Most Used Screens (This Device):
          </div>
          {sortedTools.length === 0 ? (
            <div className="text-xs text-slate-500 dark:text-slate-400 neu-inset rounded-xl px-3.5 py-3">
              No screen visits recorded yet. Switch tabs to start tracking real usage.
            </div>
          ) : (
            <div className="space-y-2">
              {sortedTools.map(({ name, count, pct }) => (
                <div key={name} className="space-y-1">
                  <div className="flex justify-between text-xs font-bold">
                    <span className="text-slate-800 dark:text-slate-200">{name}</span>
                    <span className="font-mono text-orange-600 dark:text-orange-400">
                      {count.toLocaleString()} opens
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full overflow-hidden bg-slate-200 dark:bg-slate-800 flex">
                    <div
                      className="bg-gradient-to-r from-orange-500 to-amber-500 h-full rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* SECTION 2: ADMOB PLACEMENT GOVERNANCE */}
      <div className="space-y-4 pt-2 border-t border-slate-200/70 dark:border-white/10">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-orange-500" />
            <span>Google AdMob Placement Governance</span>
          </h3>
          <button
            type="button"
            onClick={() => {
              onUpdateAdSettings(DEFAULT_ADMIN_AD_SETTINGS);
              onNotify('Ad controls restored to default', 'info');
            }}
            className="min-h-[36px] px-3.5 rounded-full neu-key-secondary text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Config</span>
          </button>
        </div>

        {/* Live AdMob Runtime Diagnostics (Hidden Admin Console only) */}
        <div className="neu-inset rounded-2xl p-3.5 space-y-2 text-[11px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-slate-800 dark:text-slate-100">
              Runtime:{' '}
              <span className={bannerState.nativePlatform ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>
                {bannerState.nativePlatform ? 'Android Native APK' : 'Web Browser (AdMob requires Android APK)'}
              </span>
            </span>
            <button
              type="button"
              disabled={bannerState.zone === 'scientific' || bannerState.zone === 'history' || bannerState.zone === 'settings'}
              onClick={() => {
                const isMobile = typeof window !== 'undefined' ? window.innerWidth < 768 : true;
                void adMobController.forceRetryBanner(bannerState.zone, adSettings, isMobile);
                setLogs(loadStructuredLogs());
                onNotify('AdMob banner retry requested', 'info');
              }}
              className="min-h-[30px] px-3 rounded-full neu-key text-[11px] font-bold text-slate-800 dark:text-slate-100 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Retry Banner
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-slate-600 dark:text-slate-300">
            <div>SDK Init: <strong className="text-slate-900 dark:text-white">{bannerState.initialized ? 'YES' : 'NO'}</strong></div>
            <div>Visible: <strong className="text-slate-900 dark:text-white">{bannerState.visible ? `YES (${bannerState.height}dp)` : 'NO'}</strong></div>
            <div>Zone: <strong className="text-slate-900 dark:text-white">{bannerState.zone}</strong></div>
            <div>Mode: <strong className="text-slate-900 dark:text-white">{adSettings.testMode ? 'TEST' : 'PROD'}</strong></div>
          </div>
          {(bannerState.zone === 'scientific' || bannerState.zone === 'history' || bannerState.zone === 'settings') && (
            <div className="text-[10px] text-slate-500 dark:text-slate-400">
              Current screen is a No-Ads Zone. Open Basic Calculator, Finance, Converter, or Date to test the banner.
            </div>
          )}
          {bannerState.activeAdUnitId && (
            <div className="font-mono text-[10px] text-slate-500 dark:text-slate-400 break-all">
              Unit: {bannerState.activeAdUnitId}
            </div>
          )}
          {bannerState.lastError && (
            <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-2.5 py-1.5 text-red-700 dark:text-red-300 font-semibold break-words">
              Last AdMob Error: {bannerState.lastError}
            </div>
          )}
        </div>

        <div className="neu-inset rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-bold text-slate-900 dark:text-white">
              Master Ads Control
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Global ON/OFF switch for all Ads-Enabled Zones
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={adSettings.masterAdsEnabled}
            onClick={() =>
              onUpdateAdSettings({
                ...adSettings,
                masterAdsEnabled: !adSettings.masterAdsEnabled,
              })
            }
            className={`min-h-[38px] px-5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
              adSettings.masterAdsEnabled
                ? 'bg-orange-500 text-white shadow-md shadow-orange-500/20'
                : 'neu-key text-slate-500'
            }`}
          >
            {adSettings.masterAdsEnabled ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="space-y-2.5">
          <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
            Screen Zone Controls
          </div>
          {ZONE_CONTROLS.map(({ key, label, description }) => {
            const isEnabled = adSettings[key] && adSettings.masterAdsEnabled;
            return (
              <div
                key={key}
                className="neu-inset rounded-2xl px-4 py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    {label}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {description}
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={adSettings[key]}
                  onClick={() => toggleZone(key)}
                  className={`min-h-[34px] px-4 rounded-full text-xs font-bold cursor-pointer shrink-0 transition-colors ${
                    isEnabled
                      ? 'bg-orange-500 text-white'
                      : adSettings[key]
                      ? 'neu-key text-orange-500/70'
                      : 'neu-key text-slate-500'
                  }`}
                >
                  {adSettings[key] ? 'ON' : 'OFF'}
                </button>
              </div>
            );
          })}
        </div>

        {/* AdMob SDK Mode & Unit IDs */}
        <div className="pt-2 space-y-3">
          <div className="neu-inset rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                AdMob Test Ads Mode
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Uses official Google Test Banner IDs until switched to Production
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={adSettings.testMode}
              onClick={handleToggleTestMode}
              className={`min-h-[34px] px-4 rounded-full text-xs font-bold cursor-pointer ${
                adSettings.testMode
                  ? 'bg-slate-800 dark:bg-slate-700 text-white'
                  : 'bg-emerald-600 text-white'
              }`}
            >
              {adSettings.testMode ? 'TEST MODE' : 'PRODUCTION'}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setUnitIdsExpanded((v) => !v)}
              className="min-h-[38px] px-4 rounded-full neu-key text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>Configure AdMob App ID & Ad Unit IDs</span>
              {unitIdsExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => void handleConsentReview()}
              className="min-h-[38px] px-4 rounded-full neu-key text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 text-orange-500" />
              <span>Privacy Consent ({String(bannerState.consentStatus)})</span>
            </button>
          </div>

          {unitIdsExpanded && (
            <div className="neu-inset rounded-2xl p-4 space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  AdMob App ID (SDK)
                </label>
                <input
                  type="text"
                  value={adSettings.adMobAppId}
                  onChange={(e) =>
                    onUpdateAdSettings({
                      ...adSettings,
                      adMobAppId: e.target.value,
                    })
                  }
                  placeholder="ca-app-pub-xxxxxxxxxxxxxxxx~yyyyyyyyyy"
                  className="w-full min-h-[38px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono-tabular text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                {AD_PLACEMENT_CATALOG.map((item) => (
                  <div key={item.zone}>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      {item.label}
                    </label>
                    <input
                      type="text"
                      value={adSettings.adUnitIds[item.zone] ?? GOOGLE_TEST_BANNER_UNIT_ID}
                      onChange={(e) => updateAdUnitId(item.zone, e.target.value)}
                      placeholder={GOOGLE_TEST_BANNER_UNIT_ID}
                      className="w-full min-h-[36px] px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-mono-tabular text-slate-900 dark:text-white"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* SECTION 3: CACHE INVALIDATION & STRUCTURED ERROR LOGS (Rules 15, 17, 34, 35) */}
      <div className="space-y-3 pt-2 border-t border-slate-200/70 dark:border-white/10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Error Tracking & Structured Logs
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Device TZ: <span className="font-mono">{deviceTz}</span> · {logs.length} recent entries
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                invalidateCurrencyCache();
                invalidateHistoryCache();
                setLogs(loadStructuredLogs());
                onNotify('Local caches invalidated', 'info');
              }}
              className="min-h-[34px] px-3 rounded-full neu-key-secondary text-[11px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Clear Caches
            </button>
            <button
              type="button"
              onClick={() => {
                clearStructuredLogs();
                setLogs([]);
                onNotify('Structured logs cleared', 'info');
              }}
              className="min-h-[34px] px-3 rounded-full neu-key-secondary text-[11px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Clear Logs
            </button>
          </div>
        </div>

        <div className="neu-inset rounded-2xl p-3 max-h-56 overflow-y-auto space-y-2">
          {logs.length === 0 ? (
            <div className="text-xs text-slate-500 dark:text-slate-400 py-2 text-center">
              No errors or events logged yet.
            </div>
          ) : (
            logs.slice(0, 20).map((entry) => (
              <div
                key={entry.id}
                className="rounded-xl bg-white/60 dark:bg-slate-900/50 border border-slate-200/70 dark:border-white/5 px-3 py-2 text-[11px]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`font-bold uppercase ${
                      entry.level === 'error'
                        ? 'text-red-600 dark:text-red-400'
                        : entry.level === 'warn'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    [{entry.level}] {entry.source}
                  </span>
                  <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                    {entry.timestampUtc}
                  </span>
                </div>
                <div className="text-slate-700 dark:text-slate-200 mt-0.5 break-words">
                  {entry.message}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* System Health Checks & Circuit Breaker (On-Device) */}
      <div className="pt-4 border-t border-slate-200/70 dark:border-white/10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-emerald-500" />
              <span>Health Checks & Circuit Breaker</span>
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {healthReport
                ? `Overall: ${healthReport.overall.toUpperCase()} · ${healthReport.checkedAtUtc}`
                : 'Checks math engine, local storage, history DB, and currency API breaker.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handleRunHealthCheck()}
              disabled={checkingHealth}
              className="min-h-[34px] px-3 rounded-full neu-key-orange text-[11px] font-bold text-white cursor-pointer disabled:opacity-60"
            >
              {checkingHealth ? 'Checking...' : 'Run Health Check'}
            </button>
            <button
              type="button"
              onClick={() => {
                resetCurrencyCircuitBreaker();
                setLogs(loadStructuredLogs());
                void handleRunHealthCheck();
              }}
              className="min-h-[34px] px-3 rounded-full neu-key-secondary text-[11px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Reset Breaker
            </button>
          </div>
        </div>

        {healthReport && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {healthReport.items.map((item) => (
              <div
                key={item.id}
                className="neu-inset rounded-xl px-3 py-2 flex items-start justify-between gap-2 text-[11px]"
              >
                <div className="min-w-0">
                  <div className="font-bold text-slate-800 dark:text-slate-100">
                    {item.label}
                  </div>
                  <div className="text-slate-500 dark:text-slate-400 break-words">
                    {item.detail}
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 ${
                    item.status === 'ok'
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : item.status === 'warn'
                      ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                      : 'bg-red-500/15 text-red-600 dark:text-red-400'
                  }`}
                >
                  {item.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Feature Flags & Emergency Kill Switches (Local Device) */}
      <div className="pt-4 border-t border-slate-200/70 dark:border-white/10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-orange-500" />
              <span>Feature Flags & Kill Switches</span>
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Instant local toggles for troubleshooting (affects this device only).
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const reset = resetFeatureFlags();
              setFeatureFlags(reset);
              setLogs(loadStructuredLogs());
              onNotify('Feature flags reset to defaults', 'info');
            }}
            className="min-h-[34px] px-3 rounded-full neu-key-secondary text-[11px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            Reset Flags
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {(
            [
              {
                key: 'safeMode' as keyof FeatureFlags,
                label: 'Safe Mode (Kill Switch)',
                desc: 'Immediately pauses live FX fetches & 3D background',
                danger: true,
              },
              {
                key: 'liveCurrencyEnabled' as keyof FeatureFlags,
                label: 'Live Currency API',
                desc: 'Allow outbound open.er-api.com requests',
              },
              {
                key: 'rainbow3dEnabled' as keyof FeatureFlags,
                label: '3D Rainbow Effects',
                desc: 'Allow ambient 3D canvas & touch sparks',
              },
              {
                key: 'historySavingEnabled' as keyof FeatureFlags,
                label: 'Auto-Save History',
                desc: 'Persist new calculations on this device',
              },
            ] as { key: keyof FeatureFlags; label: string; desc: string; danger?: boolean }[]
          ).map((flag) => {
            const active = featureFlags[flag.key];
            return (
              <div
                key={flag.key}
                className="neu-inset rounded-xl px-3 py-2.5 flex items-center justify-between gap-2.5"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    {flag.label}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    {flag.desc}
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={active}
                  onClick={() => handleToggleFlag(flag.key)}
                  className={`min-h-[30px] px-3 rounded-full text-[10px] font-bold cursor-pointer shrink-0 ${
                    active
                      ? flag.danger
                        ? 'bg-red-600 text-white'
                        : 'bg-orange-500 text-white'
                      : 'neu-key text-slate-500'
                  }`}
                >
                  {active ? 'ON' : 'OFF'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );

  if (onClose) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Private Console"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm overflow-y-auto p-4 sm:p-6 flex items-start sm:items-center justify-center"
      >
        <div className="w-full my-auto">{content}</div>
      </div>
    );
  }

  return content;
};
