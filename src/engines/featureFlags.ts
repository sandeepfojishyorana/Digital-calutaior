import { logStructuredEvent } from './structuredLogger';

const FEATURE_FLAGS_STORAGE_KEY = 'allcalc_feature_flags_v1';
export const FEATURE_FLAGS_EVENT = 'allcalc:feature-flags-changed';

export interface FeatureFlags {
  /** Allow outbound live exchange rate fetches from open.er-api.com */
  liveCurrencyEnabled: boolean;
  /** Allow ambient 3D rainbow canvas & touch effects */
  rainbow3dEnabled: boolean;
  /** Automatically persist calculations to device storage */
  historySavingEnabled: boolean;
  /** Emergency kill switch: disables live API calls and heavy 3D effects immediately */
  safeMode: boolean;
}

export const DEFAULT_FEATURE_FLAGS: FeatureFlags = {
  liveCurrencyEnabled: true,
  rainbow3dEnabled: true,
  historySavingEnabled: true,
  safeMode: false,
};

export function loadFeatureFlags(): FeatureFlags {
  try {
    const raw = localStorage.getItem(FEATURE_FLAGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_FEATURE_FLAGS };
    const parsed = JSON.parse(raw) as Partial<FeatureFlags>;
    return {
      liveCurrencyEnabled:
        typeof parsed.liveCurrencyEnabled === 'boolean'
          ? parsed.liveCurrencyEnabled
          : DEFAULT_FEATURE_FLAGS.liveCurrencyEnabled,
      rainbow3dEnabled:
        typeof parsed.rainbow3dEnabled === 'boolean'
          ? parsed.rainbow3dEnabled
          : DEFAULT_FEATURE_FLAGS.rainbow3dEnabled,
      historySavingEnabled:
        typeof parsed.historySavingEnabled === 'boolean'
          ? parsed.historySavingEnabled
          : DEFAULT_FEATURE_FLAGS.historySavingEnabled,
      safeMode:
        typeof parsed.safeMode === 'boolean'
          ? parsed.safeMode
          : DEFAULT_FEATURE_FLAGS.safeMode,
    };
  } catch {
    return { ...DEFAULT_FEATURE_FLAGS };
  }
}

export function saveFeatureFlags(next: FeatureFlags): FeatureFlags {
  const clean: FeatureFlags = {
    liveCurrencyEnabled: !!next.liveCurrencyEnabled,
    rainbow3dEnabled: !!next.rainbow3dEnabled,
    historySavingEnabled: !!next.historySavingEnabled,
    safeMode: !!next.safeMode,
  };
  try {
    localStorage.setItem(FEATURE_FLAGS_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // ignore storage errors
  }
  logStructuredEvent('info', 'feature_flags', 'Local feature flags updated', {
    liveCurrencyEnabled: clean.liveCurrencyEnabled,
    rainbow3dEnabled: clean.rainbow3dEnabled,
    historySavingEnabled: clean.historySavingEnabled,
    safeMode: clean.safeMode,
  });
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<FeatureFlags>(FEATURE_FLAGS_EVENT, { detail: clean }));
  }
  return clean;
}

export function resetFeatureFlags(): FeatureFlags {
  return saveFeatureFlags({ ...DEFAULT_FEATURE_FLAGS });
}

export function isLiveCurrencyAllowed(): boolean {
  const flags = loadFeatureFlags();
  return !flags.safeMode && flags.liveCurrencyEnabled;
}

export function isRainbow3dAllowed(): boolean {
  const flags = loadFeatureFlags();
  return !flags.safeMode && flags.rainbow3dEnabled;
}
