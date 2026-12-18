import { Capacitor, PluginListenerHandle } from '@capacitor/core';
import {
  AdMob,
  AdMobBannerSize,
  AdMobError,
  AdmobConsentStatus,
  BannerAdPluginEvents,
  BannerAdPosition,
  BannerAdSize,
} from '@capacitor-community/admob';
import {
  AdAllowedZone,
  AdPlacementZone,
  AdUnitPlacementIds,
  AdminAdSettings,
  TabId,
} from '../types/calculator';
import { logStructuredEvent } from './structuredLogger';

const ADMIN_AD_SETTINGS_KEY = 'allcalc_admin_ad_settings_v1';

// Official Google AdMob Android Test IDs (used when Test Mode is active or before production IDs are set)
export const GOOGLE_TEST_APP_ID = 'ca-app-pub-3940256099942544~3347511713';
export const GOOGLE_TEST_BANNER_UNIT_ID = 'ca-app-pub-3940256099942544/6300978111';

export const NO_ADS_ZONES: ReadonlySet<AdPlacementZone> = new Set<AdPlacementZone>([
  'scientific',
  'history',
  'settings',
]);

export interface AdPlacementMeta {
  zone: AdAllowedZone;
  label: string;
  adminGroupLabel: string;
  installedInApp: boolean;
}

export const AD_PLACEMENT_CATALOG: readonly AdPlacementMeta[] = [
  { zone: 'calculator', label: 'Basic Calculator', adminGroupLabel: 'Calculator Ads', installedInApp: true },
  { zone: 'finance', label: 'Finance Calculator', adminGroupLabel: 'Finance Ads', installedInApp: true },
  { zone: 'converter', label: 'Unit Converter', adminGroupLabel: 'Unit Converter Ads', installedInApp: true },
  { zone: 'date', label: 'Date & Age Calculator', adminGroupLabel: 'Date & Age Ads', installedInApp: true },
];

interface AdMobEnvConfig {
  DEV?: boolean;
  VITE_ADMOB_TEST_MODE?: string;
  VITE_ADMOB_APP_ID?: string;
  VITE_ADMOB_BANNER_CALCULATOR?: string;
  VITE_ADMOB_BANNER_FINANCE?: string;
  VITE_ADMOB_BANNER_CONVERTER?: string;
  VITE_ADMOB_BANNER_DATE?: string;
}

function getAdMobEnv(): AdMobEnvConfig {
  return ((import.meta as { env?: AdMobEnvConfig }).env) || {};
}

function isRealAdMobId(value: string | undefined, expectedSep: '~' | '/'): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed.startsWith('ca-app-pub-') || !trimmed.includes(expectedSep)) return false;
  return !trimmed.startsWith('ca-app-pub-3940256099942544');
}

function resolveDefaultAdUnitIds(): AdUnitPlacementIds {
  const env = getAdMobEnv();
  return {
    calculator: isRealAdMobId(env.VITE_ADMOB_BANNER_CALCULATOR, '/')
      ? env.VITE_ADMOB_BANNER_CALCULATOR.trim()
      : GOOGLE_TEST_BANNER_UNIT_ID,
    finance: isRealAdMobId(env.VITE_ADMOB_BANNER_FINANCE, '/')
      ? env.VITE_ADMOB_BANNER_FINANCE.trim()
      : GOOGLE_TEST_BANNER_UNIT_ID,
    converter: isRealAdMobId(env.VITE_ADMOB_BANNER_CONVERTER, '/')
      ? env.VITE_ADMOB_BANNER_CONVERTER.trim()
      : GOOGLE_TEST_BANNER_UNIT_ID,
    date: isRealAdMobId(env.VITE_ADMOB_BANNER_DATE, '/')
      ? env.VITE_ADMOB_BANNER_DATE.trim()
      : GOOGLE_TEST_BANNER_UNIT_ID,
  };
}

function resolveDefaultAdMobAppId(): string {
  const env = getAdMobEnv();
  return isRealAdMobId(env.VITE_ADMOB_APP_ID, '~')
    ? env.VITE_ADMOB_APP_ID.trim()
    : GOOGLE_TEST_APP_ID;
}

export const DEFAULT_AD_UNIT_IDS: AdUnitPlacementIds = resolveDefaultAdUnitIds();

export function hasCompleteProductionAdMobIds(): boolean {
  const env = getAdMobEnv();
  return (
    isRealAdMobId(env.VITE_ADMOB_APP_ID, '~') &&
    isRealAdMobId(env.VITE_ADMOB_BANNER_CALCULATOR, '/') &&
    isRealAdMobId(env.VITE_ADMOB_BANNER_FINANCE, '/') &&
    isRealAdMobId(env.VITE_ADMOB_BANNER_CONVERTER, '/') &&
    isRealAdMobId(env.VITE_ADMOB_BANNER_DATE, '/')
  );
}

function resolveDefaultAdMobTestMode(): boolean {
  const env = getAdMobEnv();
  if (env.DEV) return true;
  if (env.VITE_ADMOB_TEST_MODE !== 'false') return true;
  // Safety lock: never disable test mode if any production AdMob ID is missing or still a Google test ID
  return !hasCompleteProductionAdMobIds();
}

export const DEFAULT_ADMIN_AD_SETTINGS: AdminAdSettings = {
  masterAdsEnabled: true, // First-user ad activation enabled from user #1
  testMode: resolveDefaultAdMobTestMode(),
  adMobAppId: resolveDefaultAdMobAppId(),
  calculatorAds: true, // Bottom adaptive banner below Basic Calculator keypad
  financeAds: true,
  unitConverterAds: true,
  dateAgeAds: true,
  historyAds: false, // Permanently OFF - strict No-Ads Zone
  adUnitIds: { ...DEFAULT_AD_UNIT_IDS },
};

export function sanitizeAdminAdSettings(raw: Partial<AdminAdSettings> | null | undefined): AdminAdSettings {
  const mergedUnitIds: AdUnitPlacementIds = {
    ...DEFAULT_AD_UNIT_IDS,
    ...(raw?.adUnitIds || {}),
  };

  return {
    masterAdsEnabled:
      typeof raw?.masterAdsEnabled === 'boolean'
        ? raw.masterAdsEnabled
        : DEFAULT_ADMIN_AD_SETTINGS.masterAdsEnabled,
    testMode:
      typeof raw?.testMode === 'boolean' ? raw.testMode : DEFAULT_ADMIN_AD_SETTINGS.testMode,
    adMobAppId:
      typeof raw?.adMobAppId === 'string' && raw.adMobAppId.trim()
        ? raw.adMobAppId.trim()
        : GOOGLE_TEST_APP_ID,
    calculatorAds:
      typeof raw?.calculatorAds === 'boolean'
        ? raw.calculatorAds
        : DEFAULT_ADMIN_AD_SETTINGS.calculatorAds,
    financeAds:
      typeof raw?.financeAds === 'boolean' ? raw.financeAds : DEFAULT_ADMIN_AD_SETTINGS.financeAds,
    unitConverterAds:
      typeof raw?.unitConverterAds === 'boolean'
        ? raw.unitConverterAds
        : DEFAULT_ADMIN_AD_SETTINGS.unitConverterAds,
    dateAgeAds:
      typeof raw?.dateAgeAds === 'boolean' ? raw.dateAgeAds : DEFAULT_ADMIN_AD_SETTINGS.dateAgeAds,
    // Strictly enforced constant - History cannot ever be enabled by storage edits or admin UI
    historyAds: false,
    adUnitIds: mergedUnitIds,
  };
}

export function loadAdminAdSettings(): AdminAdSettings {
  try {
    const raw = localStorage.getItem(ADMIN_AD_SETTINGS_KEY);
    if (!raw) return DEFAULT_ADMIN_AD_SETTINGS;
    return sanitizeAdminAdSettings(JSON.parse(raw) as Partial<AdminAdSettings>);
  } catch {
    return DEFAULT_ADMIN_AD_SETTINGS;
  }
}

export function saveAdminAdSettings(settings: AdminAdSettings): AdminAdSettings {
  const clean = sanitizeAdminAdSettings(settings);
  try {
    localStorage.setItem(ADMIN_AD_SETTINGS_KEY, JSON.stringify(clean));
  } catch {
    // ignore storage errors
  }
  return clean;
}

export function resolveActiveZone(
  activeTab: TabId,
  scientificOpen: boolean
): AdPlacementZone {
  switch (activeTab) {
    case 'home':
      return scientificOpen ? 'scientific' : 'calculator';
    case 'scientific':
      return 'scientific';
    case 'history':
      return 'history';
    case 'settings':
      return 'settings';
    case 'finance':
      return 'finance';
    case 'converter':
      return 'converter';
    case 'date':
      return 'date';
    default:
      return 'calculator';
  }
}

export interface ZoneAdDecision {
  allowed: boolean;
  isStrictNoAdsZone: boolean;
  reason: string;
  adUnitId: string | null;
}

export function isAllowedZoneType(zone: AdPlacementZone): zone is AdAllowedZone {
  return !NO_ADS_ZONES.has(zone);
}

export function isAdAllowedForZone(
  zone: AdPlacementZone,
  adSettings: AdminAdSettings
): ZoneAdDecision {
  // 1. Strict No-Ads Zone check comes first and cannot be overridden
  if (!isAllowedZoneType(zone)) {
    return {
      allowed: false,
      isStrictNoAdsZone: true,
      reason: 'Strict No-Ads Zone (permanently OFF)',
      adUnitId: null,
    };
  }

  // Defensive check against any runtime mutation of calculatorAds / historyAds
  const cleanSettings = sanitizeAdminAdSettings(adSettings);

  // 2. Master Ads switch
  if (!cleanSettings.masterAdsEnabled) {
    return {
      allowed: false,
      isStrictNoAdsZone: false,
      reason: 'Master Ads disabled in Admin Control Panel',
      adUnitId: null,
    };
  }

  // 3. Per-category toggle
  let categoryEnabled = false;
  switch (zone) {
    case 'calculator':
      categoryEnabled = cleanSettings.calculatorAds;
      break;
    case 'finance':
      categoryEnabled = cleanSettings.financeAds;
      break;
    case 'converter':
      categoryEnabled = cleanSettings.unitConverterAds;
      break;
    case 'date':
      categoryEnabled = cleanSettings.dateAgeAds;
      break;
  }

  if (!categoryEnabled) {
    return {
      allowed: false,
      isStrictNoAdsZone: false,
      reason: 'Zone disabled in Admin Control Panel',
      adUnitId: null,
    };
  }

  const configuredId = cleanSettings.adUnitIds[zone]?.trim();
  const effectiveUnitId =
    cleanSettings.testMode || !configuredId ? GOOGLE_TEST_BANNER_UNIT_ID : configuredId;

  return {
    allowed: true,
    isStrictNoAdsZone: false,
    reason: cleanSettings.testMode ? 'Allowed (AdMob Test Mode)' : 'Allowed (Production AdMob)',
    adUnitId: effectiveUnitId,
  };
}

export interface BannerRuntimeState {
  nativePlatform: boolean;
  initialized: boolean;
  visible: boolean;
  height: number;
  zone: AdPlacementZone;
  activeAdUnitId: string | null;
  consentStatus: AdmobConsentStatus | 'UNCHECKED' | 'WEB_UNSUPPORTED';
  npa: boolean;
  lastError: string | null;
}

type BannerListener = (state: BannerRuntimeState) => void;

const INIT_TIMEOUT_MS = 8000;
const BANNER_CALL_TIMEOUT_MS = 8000;
const REMOVE_TIMEOUT_MS = 3000;
const CONSENT_TIMEOUT_MS = 6000;
const INIT_SETTLE_DELAY_MS = 350;
const REMOVE_SETTLE_DELAY_MS = 200;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

class AdMobBannerController {
  private state: BannerRuntimeState = {
    nativePlatform: Capacitor.isNativePlatform(),
    initialized: false,
    visible: false,
    height: 0,
    zone: 'calculator',
    activeAdUnitId: null,
    consentStatus: Capacitor.isNativePlatform() ? 'UNCHECKED' : 'WEB_UNSUPPORTED',
    npa: false,
    lastError: null,
  };

  private listeners = new Set<BannerListener>();
  private pluginListenersRegistered = false;
  private pluginHandles: PluginListenerHandle[] = [];
  private initPromise: Promise<void> | null = null;
  private syncQueue: Promise<void> = Promise.resolve();
  private activeNativeBannerKey: string | null = null;
  private hasNativeBannerObject = false;
  private lastInitTestMode: boolean | null = null;
  private consentCheckStarted = false;

  public getState(): BannerRuntimeState {
    return { ...this.state };
  }

  public subscribe(listener: BannerListener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private updateState(patch: Partial<BannerRuntimeState>) {
    this.state = { ...this.state, ...patch };
    const snapshot = this.getState();
    this.listeners.forEach((fn) => fn(snapshot));
  }

  private async registerBannerEvents() {
    if (this.pluginListenersRegistered || !Capacitor.isNativePlatform()) return;
    this.pluginListenersRegistered = true;

    try {
      const hSize = await AdMob.addListener(
        BannerAdPluginEvents.SizeChanged,
        (info: AdMobBannerSize) => {
          const safeHeight = info && info.height > 0 ? info.height : 0;
          const allowed = !NO_ADS_ZONES.has(this.state.zone);
          this.updateState({
            visible: safeHeight > 0 && allowed,
            height: allowed ? safeHeight : 0,
          });
        }
      );

      const hLoaded = await AdMob.addListener(BannerAdPluginEvents.Loaded, () => {
        if (NO_ADS_ZONES.has(this.state.zone)) {
          // Extra defense: if user switched to Scientific/History/Settings mid-request, remove immediately
          void this.removeNativeBannerImmediate();
          return;
        }
        this.hasNativeBannerObject = true;
        logStructuredEvent('info', 'admob.banner', 'Banner loaded', {
          zone: this.state.zone,
          height: this.state.height > 0 ? this.state.height : 50,
          adUnitId: this.state.activeAdUnitId,
        });
        this.updateState({
          visible: true,
          height: this.state.height > 0 ? this.state.height : 50,
          lastError: null,
        });
      });

      const hFailed = await AdMob.addListener(
        BannerAdPluginEvents.FailedToLoad,
        (err: AdMobError) => {
          // BannerExecutor destroys mAdView internally on onAdFailedToLoad
          this.activeNativeBannerKey = null;
          this.hasNativeBannerObject = false;
          const message = err?.message || `AdMob load error (${err?.code ?? 'unknown'})`;
          logStructuredEvent('error', 'admob.banner', message, {
            zone: this.state.zone,
            code: err?.code ?? null,
            adUnitId: this.state.activeAdUnitId,
          });
          this.updateState({
            visible: false,
            height: 0,
            lastError: message,
          });
        }
      );

      this.pluginHandles.push(hSize, hLoaded, hFailed);
    } catch {
      this.pluginListenersRegistered = false;
    }
  }

  private runConsentCheckInBackground(): void {
    if (this.consentCheckStarted || !Capacitor.isNativePlatform()) return;
    this.consentCheckStarted = true;

    void (async () => {
      try {
        let consentInfo = await withTimeout(
          AdMob.requestConsentInfo(),
          CONSENT_TIMEOUT_MS,
          'AdMob consent info'
        );
        if (
          consentInfo.isConsentFormAvailable &&
          consentInfo.status === AdmobConsentStatus.REQUIRED
        ) {
          consentInfo = await withTimeout(
            AdMob.showConsentForm(),
            CONSENT_TIMEOUT_MS * 2,
            'AdMob consent form'
          );
        }
        const npa = consentInfo.status === AdmobConsentStatus.REQUIRED;
        this.updateState({ consentStatus: consentInfo.status, npa });
      } catch {
        // Non-blocking: if UMP is unconfigured or times out, never block or crash banner ads
        this.updateState({ consentStatus: AdmobConsentStatus.UNKNOWN });
      }
    })();
  }

  public async initializeSdk(testMode: boolean): Promise<void> {
    if (!Capacitor.isNativePlatform()) {
      this.updateState({ nativePlatform: false, initialized: false });
      return;
    }

    if (this.initPromise && this.lastInitTestMode === testMode) {
      return this.initPromise;
    }

    this.lastInitTestMode = testMode;
    this.initPromise = (async () => {
      try {
        await this.registerBannerEvents();
        await withTimeout(
          AdMob.initialize({
            initializeForTesting: testMode,
          }),
          INIT_TIMEOUT_MS,
          'AdMob initialize'
        );

        // Native AdMob.java resolves before MobileAds.initialize callback completes
        await delay(INIT_SETTLE_DELAY_MS);

        this.updateState({
          nativePlatform: true,
          initialized: true,
          lastError: null,
        });
        logStructuredEvent('info', 'admob.sdk', 'AdMob SDK initialized', {
          testMode,
        });

        // Run UMP consent asynchronously so it never blocks banner startup or spikes initial WebView RAM
        setTimeout(() => {
          this.runConsentCheckInBackground();
        }, 1200);
      } catch (err) {
        this.initPromise = null;
        this.lastInitTestMode = null;
        const msg = err instanceof Error ? err.message : 'AdMob SDK initialization failed';
        logStructuredEvent('error', 'admob.sdk', msg, { testMode });
        this.updateState({
          nativePlatform: true,
          initialized: false,
          lastError: msg,
        });
      }
    })();

    return this.initPromise;
  }

  public async openPrivacyConsentForm(): Promise<AdmobConsentStatus | 'WEB_UNSUPPORTED'> {
    if (!Capacitor.isNativePlatform()) {
      return 'WEB_UNSUPPORTED';
    }
    try {
      const info = await withTimeout(
        AdMob.requestConsentInfo(),
        CONSENT_TIMEOUT_MS,
        'AdMob consent info'
      );
      if (info.isConsentFormAvailable) {
        const updated = await withTimeout(
          AdMob.showConsentForm(),
          CONSENT_TIMEOUT_MS * 2,
          'AdMob consent form'
        );
        const npa = updated.status === AdmobConsentStatus.REQUIRED;
        this.updateState({ consentStatus: updated.status, npa });
        return updated.status;
      }
      this.updateState({ consentStatus: info.status });
      return info.status;
    } catch {
      return this.state.consentStatus === 'UNCHECKED'
        ? AdmobConsentStatus.UNKNOWN
        : this.state.consentStatus;
    }
  }

  private async removeNativeBannerImmediate(): Promise<void> {
    const hadNativeBanner = this.hasNativeBannerObject || this.activeNativeBannerKey !== null;
    this.activeNativeBannerKey = null;
    this.updateState({
      visible: false,
      height: 0,
      activeAdUnitId: null,
    });
    if (!Capacitor.isNativePlatform() || !hadNativeBanner) {
      this.hasNativeBannerObject = false;
      return;
    }
    try {
      await withTimeout(AdMob.removeBanner(), REMOVE_TIMEOUT_MS, 'AdMob removeBanner');
      // BannerExecutor.java resolves before runOnUiThread destroys mAdView; wait for UI thread to settle
      await delay(REMOVE_SETTLE_DELAY_MS);
    } catch {
      try {
        await withTimeout(AdMob.hideBanner(), 2000, 'AdMob hideBanner');
      } catch {
        // already removed
      }
    } finally {
      this.hasNativeBannerObject = false;
    }
  }

  public syncBannerForZone(
    zone: AdPlacementZone,
    adSettings: AdminAdSettings,
    isMobileViewport: boolean
  ): Promise<void> {
    // Immediately record latest zone so any in-flight load/init can abort if user entered a No-Ads zone
    this.updateState({ zone });

    this.syncQueue = this.syncQueue
      .catch(() => {
        // Ensure a prior error never permanently breaks future sync operations
      })
      .then(async () => {
        const currentZone = this.state.zone;
        const decision = isAdAllowedForZone(currentZone, adSettings);

        if (!decision.allowed || !decision.adUnitId) {
          await this.removeNativeBannerImmediate();
          return;
        }

        if (!Capacitor.isNativePlatform()) {
          // Web runtime: never display fake/mock ad banners; keep height cleanly 0
          this.activeNativeBannerKey = null;
          this.hasNativeBannerObject = false;
          this.updateState({
            nativePlatform: false,
            visible: false,
            height: 0,
            activeAdUnitId: decision.adUnitId,
            lastError: null,
          });
          return;
        }

        await this.initializeSdk(adSettings.testMode);

        // Re-check after async init in case user navigated away or init failed
        if (!this.state.initialized || !isAdAllowedForZone(this.state.zone, adSettings).allowed) {
          if (NO_ADS_ZONES.has(this.state.zone)) {
            await this.removeNativeBannerImmediate();
          }
          return;
        }

        // Reserve bottom offset above mobile tab bar (h-14 = 56px + 4px breathing gap)
        const marginDp = isMobileViewport ? 60 : 4;
        const desiredKey = `${decision.adUnitId}|${marginDp}|${adSettings.testMode ? 'T' : 'P'}`;

        // Keep existing native banner alive (loaded OR still loading) when switching between same-key ad zones
        if (this.activeNativeBannerKey === desiredKey) {
          this.updateState({ activeAdUnitId: decision.adUnitId });
          return;
        }

        if (this.hasNativeBannerObject || this.activeNativeBannerKey !== null) {
          await this.removeNativeBannerImmediate();
        }

        // Abort if user moved to a No-Ads zone while removing previous banner
        if (!isAdAllowedForZone(this.state.zone, adSettings).allowed) {
          return;
        }

        try {
          this.activeNativeBannerKey = desiredKey;
          this.hasNativeBannerObject = true;
          this.updateState({ activeAdUnitId: decision.adUnitId, lastError: null });
          await withTimeout(
            AdMob.showBanner({
              adId: decision.adUnitId,
              adSize: BannerAdSize.ADAPTIVE_BANNER,
              position: BannerAdPosition.BOTTOM_CENTER,
              margin: marginDp,
              isTesting: adSettings.testMode,
              npa: this.state.npa,
            }),
            BANNER_CALL_TIMEOUT_MS,
            'AdMob showBanner'
          );
        } catch (err) {
          this.activeNativeBannerKey = null;
          this.hasNativeBannerObject = false;
          const msg = err instanceof Error ? err.message : 'Unable to show AdMob banner';
          logStructuredEvent('error', 'admob.banner', msg, {
            zone: this.state.zone,
            adUnitId: decision.adUnitId,
          });
          this.updateState({
            visible: false,
            height: 0,
            lastError: msg,
          });
        }
      });

    return this.syncQueue;
  }

  public forceRetryBanner(
    zone: AdPlacementZone,
    adSettings: AdminAdSettings,
    isMobileViewport: boolean
  ): Promise<void> {
    this.syncQueue = this.syncQueue
      .catch(() => {})
      .then(() => this.removeNativeBannerImmediate());
    return this.syncBannerForZone(zone, adSettings, isMobileViewport);
  }

  public clearAllBanners(): Promise<void> {
    this.syncQueue = this.syncQueue
      .catch(() => {})
      .then(() => this.removeNativeBannerImmediate());
    return this.syncQueue;
  }
}

export const adMobController = new AdMobBannerController();
