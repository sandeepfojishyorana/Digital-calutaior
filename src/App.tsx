import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Calculator,
  Calendar,
  FlaskConical,
  History as HistoryIcon,
  Landmark,
  Moon,
  Settings as SettingsIcon,
  Sparkles,
  Sun,
} from 'lucide-react';
import { AdMobBannerSlot } from './components/AdMobBannerSlot';
import { AppLogo } from './components/AppLogo';
import { CalculatorView } from './components/CalculatorView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { NavigationDrawer } from './components/NavigationDrawer';
import { Rainbow3DBackground } from './components/Rainbow3DBackground';
import { RainbowTouchEffects } from './components/RainbowTouchEffects';

const APKInstallModal = lazy(() =>
  import('./components/APKInstallModal').then((m) => ({ default: m.APKInstallModal }))
);

const AdminAdControlPanel = lazy(() =>
  import('./components/AdminAdControlPanel').then((m) => ({ default: m.AdminAdControlPanel }))
);
const ConverterView = lazy(() =>
  import('./components/ConverterView').then((m) => ({ default: m.ConverterView }))
);
const DateAgeView = lazy(() =>
  import('./components/DateAgeView').then((m) => ({ default: m.DateAgeView }))
);
const FinanceView = lazy(() =>
  import('./components/FinanceView').then((m) => ({ default: m.FinanceView }))
);
const HistoryView = lazy(() =>
  import('./components/HistoryView').then((m) => ({ default: m.HistoryView }))
);
const SettingsView = lazy(() =>
  import('./components/SettingsView').then((m) => ({ default: m.SettingsView }))
);
import {
  BannerRuntimeState,
  NO_ADS_ZONES,
  adMobController,
  loadAdminAdSettings,
  resolveActiveZone,
  saveAdminAdSettings,
} from './engines/admobEngine';
import {
  FEATURE_FLAGS_EVENT,
  FeatureFlags,
  loadFeatureFlags,
} from './engines/featureFlags';
import { getAllCalculations } from './engines/historyDb';
import {
  TRANSLATIONS,
  applyThemeToDocument,
  loadMemory,
  loadSettings,
  saveMemory,
  saveSettings,
} from './engines/settingsManager';
import {
  addActiveTimeSeconds,
  recordAdImpression,
  recordSessionVisit,
  recordToolView,
} from './engines/usageAnalytics';
import { installGlobalErrorTracking } from './engines/structuredLogger';
import {
  AdminAdSettings,
  AppSettings,
  CalculationRecord,
  FinanceModuleId,
  TabId,
} from './types/calculator';

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [scientificOpen, setScientificOpen] = useState<boolean>(false);
  const [memory, setMemory] = useState<number | null>(() => loadMemory());
  const [historyRecords, setHistoryRecords] = useState<CalculationRecord[]>([]);
  const [loadedExpr, setLoadedExpr] = useState<{ expr: string; nonce: number } | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: 'info' | 'error' | 'success' } | null>(
    null
  );
  const [installModalOpen, setInstallModalOpen] = useState<boolean>(false);
  const [secretAdminOpen, setSecretAdminOpen] = useState<boolean>(false);
  const [financeTargetMod, setFinanceTargetMod] = useState<{
    mod: FinanceModuleId | 'hub';
    nonce: number;
  } | null>(null);
  const [adminAdSettings, setAdminAdSettings] = useState<AdminAdSettings>(() =>
    loadAdminAdSettings()
  );
  const [bannerState, setBannerState] = useState<BannerRuntimeState>(() =>
    adMobController.getState()
  );
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : true
  );
  const [featureFlags, setFeatureFlags] = useState<FeatureFlags>(() => loadFeatureFlags());

  const mainRef = useRef<HTMLElement>(null);
  const prevBannerVisibleRef = useRef<boolean>(false);
  const adSyncBootedRef = useRef<boolean>(false);

  const isRainbowAllowed = !featureFlags.safeMode && featureFlags.rainbow3dEnabled;
  const isRainbowActive = settings.backgroundMode === 'rainbow3d' && isRainbowAllowed;

  useEffect(() => {
    const onFlagsChange = (ev: Event) => {
      const custom = ev as CustomEvent<FeatureFlags>;
      setFeatureFlags(custom.detail || loadFeatureFlags());
    };
    window.addEventListener(FEATURE_FLAGS_EVENT, onFlagsChange);
    return () => window.removeEventListener(FEATURE_FLAGS_EVENT, onFlagsChange);
  }, []);

  const t = TRANSLATIONS[settings.language];
  const activeZone = resolveActiveZone(activeTab, scientificOpen);

  useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTop = 0;
    }
  }, [activeTab, financeTargetMod]);

  // Real on-device usage tracking + global runtime error tracking + canonical URL sync
  useEffect(() => {
    installGlobalErrorTracking();
    recordSessionVisit();

    // Dynamic canonical & og:url for SPA SEO
    const canonicalUrl = `${window.location.origin}${window.location.pathname}`;
    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;
    let ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (!ogUrl) {
      ogUrl = document.createElement('meta');
      ogUrl.setAttribute('property', 'og:url');
      document.head.appendChild(ogUrl);
    }
    ogUrl.setAttribute('content', canonicalUrl);
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        addActiveTimeSeconds(10);
      }
    }, 10000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const labelMap: Record<string, string> = {
      calculator: 'Basic Calculator',
      scientific: 'Scientific Calculator',
      history: 'History',
      finance: 'Finance Calculator',
      converter: 'Unit Converter',
      date: 'Date & Age',
      settings: 'Settings',
    };
    recordToolView(labelMap[activeZone] || activeZone);
  }, [activeZone]);

  useEffect(() => {
    if (bannerState.visible && !prevBannerVisibleRef.current) {
      recordAdImpression();
    }
    prevBannerVisibleRef.current = bannerState.visible;
  }, [bannerState.visible]);

  // Secret Admin Console triggers: Ctrl+Shift+A / Cmd+Shift+A or URL hash #admin-console
  useEffect(() => {
    const checkHash = () => {
      const hash = window.location.hash.toLowerCase();
      if (hash === '#admin-console' || hash === '#/admin-console') {
        setSecretAdminOpen(true);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setSecretAdminOpen((open) => !open);
      }
    };
    checkHash();
    window.addEventListener('hashchange', checkHash);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('hashchange', checkHash);
      window.removeEventListener('keydown', handleKey);
    };
  }, []);

  const refreshHistory = useCallback(() => {
    void getAllCalculations().then(setHistoryRecords);
  }, []);

  useEffect(() => {
    refreshHistory();
  }, [refreshHistory]);

  useEffect(() => {
    const unsubscribe = adMobController.subscribe(setBannerState);
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => setIsMobileViewport(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const delayMs = adSyncBootedRef.current ? 120 : 1500;
    const timer = window.setTimeout(() => {
      adSyncBootedRef.current = true;
      void adMobController.syncBannerForZone(activeZone, adminAdSettings, isMobileViewport);
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [activeZone, adminAdSettings, isMobileViewport]);

  useEffect(() => {
    applyThemeToDocument(settings.theme);
    if (settings.theme === 'system' && typeof window !== 'undefined' && window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const listener = () => applyThemeToDocument('system');
      mq.addEventListener('change', listener);
      return () => mq.removeEventListener('change', listener);
    }
  }, [settings.theme]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (isRainbowActive) {
      document.documentElement.classList.add('rainbow-active');
      document.body.classList.add('rainbow-active');
    } else {
      document.documentElement.classList.remove('rainbow-active');
      document.body.classList.remove('rainbow-active');
    }
  }, [isRainbowActive]);

  const handleUpdateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  const handleUpdateAdminAdSettings = useCallback((next: AdminAdSettings) => {
    const clean = saveAdminAdSettings(next);
    setAdminAdSettings(clean);
  }, []);

  const handleUpdateMemory = useCallback((val: number | null) => {
    setMemory(val);
    saveMemory(val);
  }, []);

  const notify = useCallback((msg: string, type: 'info' | 'error' | 'success' = 'info') => {
    setToast({ msg, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(id);
  }, [toast]);

  const handleNavigate = (
    tab: TabId,
    options?: { financeMod?: FinanceModuleId | 'hub' }
  ) => {
    if (tab === 'finance') {
      setFinanceTargetMod({ mod: options?.financeMod ?? 'hub', nonce: Date.now() });
    }
    if (tab === 'scientific') {
      setScientificOpen(true);
      setActiveTab('home');
    } else if (tab === 'home') {
      setActiveTab('home');
    } else {
      setActiveTab(tab);
    }
  };

  const handleRecalculate = (expression: string) => {
    setLoadedExpr({ expr: expression, nonce: Date.now() });
    setActiveTab('home');
  };

  const isNavActive = (tab: TabId) => {
    if (tab === 'home') return activeTab === 'home' && !scientificOpen;
    if (tab === 'scientific') return activeTab === 'home' && scientificOpen;
    return activeTab === tab;
  };

  const quickToggleTheme = () => {
    const isCurrentlyDark = document.documentElement.classList.contains('dark');
    handleUpdateSettings({ theme: isCurrentlyDark ? 'light' : 'dark' });
  };

  const navItems: { id: TabId; label: string; Icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'home', label: t.home, Icon: Calculator },
    { id: 'history', label: t.history, Icon: HistoryIcon },
    { id: 'finance', label: t.finance, Icon: Landmark },
    { id: 'converter', label: t.converter, Icon: ArrowLeftRight },
    { id: 'date', label: t.date, Icon: Calendar },
    { id: 'settings', label: t.settings, Icon: SettingsIcon },
  ];

  const isHomeCalc = activeTab === 'home';

  return (
    <div
      className={`h-dvh overflow-hidden overscroll-none flex flex-col ${
        isRainbowActive ? 'bg-transparent' : 'bg-[var(--neu-bg)]'
      } text-slate-900 dark:text-slate-100 relative`}
    >
      {/* 3D Rainbow Chromatic Spatial Background */}
      <Rainbow3DBackground active={isRainbowActive} />
      {/* Global Rainbow Interactive Click / Touch Color Effects */}
      <RainbowTouchEffects active={isRainbowActive} />

      {/* Rule 89: Keyboard Skip-to-Content Link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-xl focus:bg-orange-600 focus:text-white focus:text-sm focus:font-bold focus:shadow-lg"
      >
        {settings.language === 'hi' ? 'मुख्य सामग्री पर जाएं' : 'Skip to main content'}
      </a>

      {/* Top Bar (3-zone contract on desktop, compact <= 52px on mobile) */}
      <header
        className={`relative z-30 shrink-0 backdrop-blur-md ${
          isRainbowActive
            ? 'bg-white/45 dark:bg-black/40 border-b border-white/20 dark:border-white/10'
            : 'bg-[var(--neu-bg)]/85 border-b border-slate-200/70 dark:border-white/5'
        }`}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-13 sm:h-16 flex items-center justify-between gap-3 sm:gap-4 md:gap-8">
          {/* Zone 1: Hamburger Menu & Brand Title */}
          <div className="flex items-center gap-3 shrink-0">
            <NavigationDrawer
              activeTab={activeTab}
              scientificOpen={scientificOpen}
              language={settings.language}
              onNavigate={handleNavigate}
              onToggleScientific={(open) => setScientificOpen(open)}
              onNotify={notify}
              onOpenInstallModal={() => setInstallModalOpen(true)}
              isRainbowActive={isRainbowActive}
            />
            <button
              type="button"
              onClick={() => {
                setScientificOpen(false);
                setActiveTab('home');
              }}
              className="flex items-center gap-2.5 text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <AppLogo className="w-7 h-7 shrink-0" size={28} />
              <span>{t.appTitle}</span>
            </button>
          </div>

          {/* Zone 2: Desktop Single-line Nav Links */}
          <nav
            aria-label={settings.language === 'hi' ? 'मुख्य नेविगेशन' : 'Primary navigation'}
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            {navItems.map((item) => {
              const active = isNavActive(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => handleNavigate(item.id)}
                  className={`py-1 px-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                    active
                      ? 'text-orange-600 dark:text-orange-400 border-orange-500 font-semibold'
                      : 'border-transparent hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Actions (Rainbow 3D Toggle + Theme) */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* 3D Rainbow Background Switch */}
            <button
              type="button"
              onClick={() => {
                if (!isRainbowAllowed) {
                  notify(
                    featureFlags.safeMode
                      ? settings.language === 'hi'
                        ? 'सुरक्षित मोड सक्रिय है — 3D प्रभाव अस्थायी रूप से रोके गए हैं।'
                        : 'Safe Mode is active — 3D effects are temporarily paused.'
                      : settings.language === 'hi'
                      ? '3D इंद्रधनुष बैकग्राउंड अभी बंद है।'
                      : '3D Rainbow background is currently turned off.',
                    'info'
                  );
                  return;
                }
                const nextMode =
                  settings.backgroundMode === 'rainbow3d' ? 'simple' : 'rainbow3d';
                handleUpdateSettings({ backgroundMode: nextMode });
                notify(
                  nextMode === 'rainbow3d'
                    ? settings.language === 'hi'
                      ? '3D इंद्रधनुष बैकग्राउंड सक्रिय'
                      : '3D Rainbow background active'
                    : settings.language === 'hi'
                    ? 'साधारण बैकग्राउंड सक्रिय'
                    : 'Simple background active',
                  'success'
                );
              }}
              title={
                settings.language === 'hi'
                  ? isRainbowActive
                    ? '3D इंद्रधनुष बैकग्राउंड सक्रिय है (साधारण के लिए क्लिक करें)'
                    : '3D इंद्रधनुष बैकग्राउंड चालू करें'
                  : isRainbowActive
                  ? '3D Rainbow background active (click for Simple)'
                  : 'Enable 3D Rainbow background'
              }
              aria-label={settings.language === 'hi' ? '3D इंद्रधनुष बैकग्राउंड' : '3D Rainbow Background'}
              className={`min-h-[38px] px-2.5 sm:px-3 rounded-full flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer transition-all ${
                isRainbowActive
                  ? 'bg-gradient-to-r from-pink-500 via-amber-400 to-indigo-500 text-white shadow-md shadow-pink-500/25 animate-pulse'
                  : 'neu-key text-orange-600 dark:text-orange-400 border border-orange-500/30'
              }`}
            >
              <Sparkles
                className={`w-3.5 h-3.5 ${
                  isRainbowActive ? 'text-yellow-200' : 'text-orange-500'
                }`}
              />
              <span className="hidden sm:inline">
                {settings.language === 'hi'
                  ? isRainbowActive
                    ? '3D इंद्रधनुष'
                    : '3D मोड'
                  : isRainbowActive
                  ? '3D Rainbow'
                  : '3D Mode'}
              </span>
              <span className="sm:hidden text-[11px]">3D</span>
            </button>

            <button
              type="button"
              onClick={quickToggleTheme}
              aria-label={settings.language === 'hi' ? 'लाइट या डार्क थीम बदलें' : 'Toggle light or dark theme'}
              className="min-h-[38px] min-w-[38px] sm:px-3.5 rounded-full neu-key flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
            >
              <Sun className="w-4 h-4 hidden dark:block text-orange-400" />
              <Moon className="w-4 h-4 block dark:hidden text-slate-700" />
              <span className="hidden sm:inline">
                {settings.language === 'hi' ? 'थीम' : 'Theme'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main
        id="main-content"
        tabIndex={-1}
        ref={mainRef}
        className={`relative z-10 flex-1 min-h-0 w-full max-w-6xl mx-auto px-3 sm:px-6 focus:outline-none ${
          isHomeCalc
            ? `pt-2 sm:pt-4 overflow-hidden ${
                bannerState.nativePlatform &&
                bannerState.visible &&
                bannerState.height > 0 &&
                bannerState.zone === 'calculator'
                  ? bannerState.height >= 90
                    ? 'pb-[112px] md:pb-[116px]'
                    : bannerState.height >= 60
                    ? 'pb-[80px] md:pb-[84px]'
                    : 'pb-[68px] md:pb-[72px]'
                  : 'pb-2.5 md:pb-4'
              }`
            : `pt-3 sm:pt-4 overflow-y-auto overflow-x-hidden overscroll-contain ${
                bannerState.nativePlatform &&
                bannerState.visible &&
                bannerState.height > 0 &&
                !NO_ADS_ZONES.has(activeZone)
                  ? 'pb-24 md:pb-24'
                  : 'pb-4 md:pb-8'
              }`
        }`}
      >
        <ErrorBoundary
          resetKey={activeTab}
          language={settings.language}
          fallbackTitle={
            settings.language === 'hi'
              ? 'इस उपकरण को लोड करने में समस्या आई'
              : 'This tool encountered an error'
          }
          onGoHome={() => handleNavigate('home')}
        >
        <Suspense
          fallback={
            <div className="min-h-[200px] flex items-center justify-center text-xs font-semibold text-slate-500 dark:text-slate-400">
              {settings.language === 'hi' ? 'उपकरण लोड हो रहा है...' : 'Loading tool...'}
            </div>
          }
        >
        {activeTab === 'home' && (
          <CalculatorView
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            scientificOpen={scientificOpen}
            onToggleScientific={(open) =>
              setScientificOpen((prev) => (open !== undefined ? open : !prev))
            }
            memory={memory}
            onUpdateMemory={handleUpdateMemory}
            recentHistory={historyRecords}
            onHistoryChanged={refreshHistory}
            onNavigate={handleNavigate}
            onNotify={notify}
            loadedExpression={loadedExpr}
            isRainbowActive={isRainbowActive}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView
            records={historyRecords}
            language={settings.language}
            onRefresh={refreshHistory}
            onRecalculate={handleRecalculate}
            onNotify={notify}
          />
        )}

        {activeTab === 'finance' && (
          <div className="space-y-4">
            <FinanceView
              settings={settings}
              onHistoryChanged={refreshHistory}
              onNotify={notify}
              requestedModule={financeTargetMod}
            />
            <AdMobBannerSlot
              zone="finance"
              adSettings={adminAdSettings}
              bannerState={bannerState}
            />
          </div>
        )}

        {activeTab === 'converter' && (
          <div className="space-y-4">
            <ConverterView
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              onNotify={notify}
            />
            <AdMobBannerSlot
              zone="converter"
              adSettings={adminAdSettings}
              bannerState={bannerState}
            />
          </div>
        )}

        {activeTab === 'date' && (
          <div className="space-y-4">
            <DateAgeView
              settings={settings}
              onNotify={notify}
            />
            <AdMobBannerSlot
              zone="date"
              adSettings={adminAdSettings}
              bannerState={bannerState}
            />
          </div>
        )}

        {activeTab === 'settings' && (
          <SettingsView
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            historyCount={historyRecords.length}
            onHistoryChanged={refreshHistory}
            onNavigate={handleNavigate}
            onNotify={notify}
            onOpenSecretAdmin={() => setSecretAdminOpen(true)}
          />
        )}
        </Suspense>
        </ErrorBoundary>
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile bottom navigation"
        className={`md:hidden shrink-0 w-full z-40 backdrop-blur-md border-t transition-colors pb-[env(safe-area-inset-bottom)] ${
          isRainbowActive
            ? 'bg-white/55 dark:bg-black/55 border-white/30 dark:border-white/10'
            : 'bg-[var(--neu-surface)]/92 border-slate-200/80 dark:border-white/5'
        }`}
      >
        <div className="grid grid-cols-6 items-center h-14 px-0.5">
          {navItems.map(({ id, label, Icon }) => {
            const active = isNavActive(id);
            return (
              <button
                key={id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => handleNavigate(id)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                  active
                    ? 'text-orange-600 dark:text-orange-400 font-semibold'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-4.5 h-4.5" />
                <span className="text-[10px] tracking-tight truncate max-w-full px-0.5">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Non-blocking Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-18 md:bottom-6 right-4 z-50 neu-card rounded-2xl px-4 py-2.5 text-xs sm:text-sm font-semibold shadow-xl flex items-center gap-2 border border-orange-500/30"
        >
          <span
            className={
              toast.type === 'error'
                ? 'text-red-600 dark:text-red-400'
                : toast.type === 'success'
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-slate-800 dark:text-slate-100'
            }
          >
            {toast.msg}
          </span>
        </div>
      )}

      {/* APK / PWA Mobile Install Modal (lazy-loaded) */}
      {installModalOpen && (
        <Suspense fallback={null}>
          <APKInstallModal
            isOpen={installModalOpen}
            onClose={() => setInstallModalOpen(false)}
            onNotify={notify}
            language={settings.language}
          />
        </Suspense>
      )}

      {/* Hidden Admin Console Modal (not visible anywhere in Settings UI) */}
      {secretAdminOpen && (
        <Suspense fallback={null}>
          <AdminAdControlPanel
            adSettings={adminAdSettings}
            onUpdateAdSettings={handleUpdateAdminAdSettings}
            bannerState={bannerState}
            historyCount={historyRecords.length}
            onNotify={notify}
            onClose={() => {
              setSecretAdminOpen(false);
              const hash = window.location.hash.toLowerCase();
              if (hash === '#admin-console' || hash === '#/admin-console') {
                window.history.replaceState(null, '', window.location.pathname + window.location.search);
              }
            }}
          />
        </Suspense>
      )}
    </div>
  );
}
