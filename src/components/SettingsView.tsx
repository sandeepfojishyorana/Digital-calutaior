import React, { useState, useRef, useEffect } from 'react';
import {
  CheckCircle2,
  FileText,
  FlaskConical,
  Keyboard,
  Layers,
  Monitor,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Volume2,
  VolumeX,
  Vibrate,
  X,
  XCircle,
} from 'lucide-react';
import { AppLogo } from './AppLogo';
import {
  DEFAULT_ADMIN_AD_SETTINGS,
  isAdAllowedForZone,
  sanitizeAdminAdSettings,
} from '../engines/admobEngine';
import { clearAllCalculations } from '../engines/historyDb';
import { evaluateExpression } from '../engines/mathEngine';
import { DEFAULT_SETTINGS } from '../engines/settingsManager';
import { convertUnit } from '../engines/unitConverterEngine';
import {
  AppSettings,
  LanguageCode,
  NumberGrouping,
  TabId,
  ThemeMode,
} from '../types/calculator';

interface SettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  historyCount: number;
  onHistoryChanged: () => void;
  onNavigate: (tab: TabId) => void;
  onNotify: (msg: string, type?: 'info' | 'error' | 'success') => void;
  onOpenSecretAdmin?: () => void;
}

interface TestResultRow {
  label: string;
  expected: string;
  actual: string;
  passed: boolean;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onUpdateSettings,
  historyCount,
  onHistoryChanged,
  onNavigate,
  onNotify,
  onOpenSecretAdmin,
}) => {
  const [testResults, setTestResults] = useState<TestResultRow[] | null>(null);
  const [infoModal, setInfoModal] = useState<'privacy' | 'terms' | 'shortcuts' | null>(null);
  const versionTapRef = useRef<{ count: number; lastTap: number }>({ count: 0, lastTap: 0 });
  const isHi = settings.language === 'hi';

  const handleVersionTap = () => {
    if (!onOpenSecretAdmin) return;
    const now = Date.now();
    if (now - versionTapRef.current.lastTap > 3000) {
      versionTapRef.current.count = 1;
    } else {
      versionTapRef.current.count += 1;
    }
    versionTapRef.current.lastTap = now;
    if (versionTapRef.current.count >= 7) {
      versionTapRef.current = { count: 0, lastTap: 0 };
      onOpenSecretAdmin();
    }
  };

  useEffect(() => {
    if (!infoModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setInfoModal(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [infoModal]);

  const runSelfTests = () => {
    const cases: TestResultRow[] = [];

    const checkExpr = (expr: string, expectedVal: number, label = expr) => {
      const res = evaluateExpression(expr, 'DEG', 10, 'none');
      const passed = res.ok && Math.abs(res.value - expectedVal) < 1e-12;
      cases.push({
        label,
        expected: String(expectedVal),
        actual: res.ok ? String(res.value) : `Error: ${res.error}`,
        passed,
      });
    };

    checkExpr('5000 × 96', 480000);
    checkExpr('100 + 200 × 3', 700);
    checkExpr('(100 + 200) × 3', 900);

    const divZero = evaluateExpression('10 ÷ 0', 'DEG', 10, 'none');
    cases.push({
      label: isHi ? '10 ÷ 0 (शून्य से भाग त्रुटि)' : '10 ÷ 0 (Division by zero error)',
      expected: 'Error',
      actual: divZero.ok ? String(divZero.value) : `Error: ${divZero.error}`,
      passed: !divZero.ok,
    });

    checkExpr('15% × 200', 30, isHi ? '200 का 15%' : '15% of 200');
    checkExpr('√(144)', 12, '√144');
    checkExpr('sin(30)', 0.5, 'sin(30°)');
    checkExpr('2^3', 8, '2³');
    checkExpr('1000 + 250 - 100', 1150);
    checkExpr('0.1 + 0.2', 0.3, isHi ? '0.1 + 0.2 (दशमलव सटीकता)' : '0.1 + 0.2 (Decimal accuracy)');

    const cmToM = convertUnit(100, 'length', 'cm', 'm');
    const mToCm = convertUnit(cmToM.value, 'length', 'm', 'cm');
    cases.push({
      label: isHi ? 'लंबाई: 100 cm -> m -> cm (सममिति)' : 'Length: 100 cm -> m -> cm (Swap symmetry)',
      expected: '1 m / 100 cm',
      actual: `${cmToM.value} m / ${mToCm.value} cm`,
      passed: cmToM.ok && cmToM.value === 1 && mToCm.value === 100,
    });

    const cToF = convertUnit(100, 'temperature', 'c', 'f');
    const fToC = convertUnit(cToF.value, 'temperature', 'f', 'c');
    cases.push({
      label: isHi ? 'तापमान: 100°C -> °F -> °C' : 'Temp: 100°C -> °F -> °C',
      expected: '212°F / 100°C',
      actual: `${cToF.value}°F / ${fToC.value}°C`,
      passed: cToF.ok && cToF.value === 212 && fToC.value === 100,
    });

    const usGal = convertUnit(1, 'volume', 'us_gal', 'l');
    const ukGal = convertUnit(1, 'volume', 'uk_gal', 'l');
    cases.push({
      label: isHi ? 'आयतन: US बनाम UK गैलन अंतर' : 'Volume: US vs UK Gallon distinction',
      expected: '3.785411784 L vs 4.54609 L',
      actual: `${usGal.value} L vs ${ukGal.value} L`,
      passed:
        Math.abs(usGal.value - 3.785411784) < 1e-9 &&
        Math.abs(ukGal.value - 4.54609) < 1e-9,
    });

    const tampered = sanitizeAdminAdSettings({
      ...DEFAULT_ADMIN_AD_SETTINGS,
      masterAdsEnabled: true,
      calculatorAds: false,
      historyAds: true as unknown as false,
    });
    const calcOffDecision = isAdAllowedForZone('calculator', tampered);
    const calcOnDecision = isAdAllowedForZone('calculator', {
      ...DEFAULT_ADMIN_AD_SETTINGS,
      masterAdsEnabled: true,
      calculatorAds: true,
    });
    const sciDecision = isAdAllowedForZone('scientific', tampered);
    const histDecision = isAdAllowedForZone('history', tampered);
    const finDecision = isAdAllowedForZone('finance', DEFAULT_ADMIN_AD_SETTINGS);
    const masterOffDecision = isAdAllowedForZone('finance', {
      ...DEFAULT_ADMIN_AD_SETTINGS,
      masterAdsEnabled: false,
    });

    cases.push({
      label: isHi
        ? 'AdMob नीति: साइंटिफिक व इतिहास विज्ञापन स्थायी रूप से बंद'
        : 'AdMob Policy: Scientific & History locked OFF',
      expected: 'All blocked even if tampered',
      actual: `${sciDecision.allowed}/${histDecision.allowed}`,
      passed:
        !tampered.historyAds &&
        !sciDecision.allowed &&
        !histDecision.allowed,
    });

    cases.push({
      label: isHi
        ? 'AdMob नीति: बेसिक कैलकुलेटर व वित्त बैनर नियंत्रण'
        : 'AdMob Policy: Basic Calculator & Finance respect toggles',
      expected: 'CalcON:true, CalcOFF:false, Finance:true, MasterOFF:false',
      actual: `CalcON:${calcOnDecision.allowed}, CalcOFF:${calcOffDecision.allowed}, Finance:${finDecision.allowed}, MasterOFF:${masterOffDecision.allowed}`,
      passed:
        calcOnDecision.allowed &&
        !calcOffDecision.allowed &&
        finDecision.allowed &&
        !masterOffDecision.allowed,
    });

    setTestResults(cases);
    const passedCount = cases.filter((c) => c.passed).length;
    onNotify(
      isHi
        ? `सत्यापन पूर्ण: ${passedCount}/${cases.length} सफल`
        : `Verification complete: ${passedCount}/${cases.length} passed`,
      'success'
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-7 space-y-5">
        {/* Theme & Appearance */}
        <div className="neu-surface rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {isHi ? 'दिखावट और थीम' : 'Appearance & Theme'}
            </h2>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {isHi ? 'रंग व बैकग्राउंड' : 'Color & Canvas'}
            </span>
          </div>

          {/* Color Theme Selector */}
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
              {isHi ? 'रंग मोड' : 'Color Mode'}
            </div>
            <div className="grid grid-cols-3 gap-3">
              {[
                { id: 'light' as ThemeMode, label: isHi ? 'लाइट' : 'Light', Icon: Sun },
                { id: 'dark' as ThemeMode, label: isHi ? 'डार्क' : 'Dark', Icon: Moon },
                { id: 'system' as ThemeMode, label: isHi ? 'सिस्टम' : 'System', Icon: Monitor },
              ].map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onUpdateSettings({ theme: id })}
                  className={`min-h-[50px] rounded-2xl flex items-center justify-center gap-2 text-sm font-semibold cursor-pointer transition-all ${
                    settings.theme === id
                      ? 'bg-orange-500 text-white shadow-md shadow-orange-500/25'
                      : 'neu-key text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Background Style: Simple vs 3D Rainbow */}
          <div className="pt-2 border-t border-slate-200/60 dark:border-white/5 space-y-3">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {isHi ? 'बैकग्राउंड शैली' : 'Background Style'}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isHi
                  ? 'अपनी पसंद से साधारण या 3D इंद्रधनुष बैकग्राउंड चुनें'
                  : 'Switch freely between classic minimal and 3D rainbow canvas'}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  onUpdateSettings({ backgroundMode: 'simple' });
                  onNotify(isHi ? 'साधारण बैकग्राउंड सक्रिय' : 'Simple background active', 'info');
                }}
                className={`p-3.5 rounded-2xl flex items-center gap-3 text-left cursor-pointer transition-all ${
                  settings.backgroundMode === 'simple'
                    ? 'bg-orange-500 text-white shadow-md shadow-orange-500/25'
                    : 'neu-key text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    settings.backgroundMode === 'simple'
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Layers className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold truncate">
                    {isHi ? 'साधारण क्लासिक' : 'Simple Classic'}
                  </div>
                  <div
                    className={`text-xs truncate ${
                      settings.backgroundMode === 'simple'
                        ? 'text-white/85'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {isHi ? 'क्लासिक न्यूमॉर्फिक लुक' : 'Clean matte neumorphic surface'}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  onUpdateSettings({ backgroundMode: 'rainbow3d' });
                  onNotify(
                    isHi ? '3D इंद्रधनुष बैकग्राउंड सक्रिय' : '3D Rainbow background active',
                    'success'
                  );
                }}
                className={`p-3.5 rounded-2xl flex items-center gap-3 text-left cursor-pointer transition-all ${
                  settings.backgroundMode === 'rainbow3d'
                    ? 'bg-gradient-to-r from-pink-500 via-amber-500 to-indigo-600 text-white shadow-md shadow-pink-500/25'
                    : 'neu-key text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    settings.backgroundMode === 'rainbow3d'
                      ? 'bg-white/20 text-white'
                      : 'bg-orange-500/15 text-orange-500'
                  }`}
                >
                  <Sparkles className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold truncate">
                    {isHi ? '3D इंद्रधनुष' : '3D Rainbow'}
                  </div>
                  <div
                    className={`text-xs truncate ${
                      settings.backgroundMode === 'rainbow3d'
                        ? 'text-white/90'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {isHi ? '3D औरोरा व गहराई' : 'Ambient 3D aurora & depth'}
                  </div>
                </div>
              </button>
            </div>
          </div>
        </div>

        {/* Tactile Feedback & Language */}
        <div className="neu-surface rounded-3xl p-5 sm:p-6 space-y-4">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {isHi ? 'फ़ीडबैक और भाषा' : 'Feedback & Localization'}
          </h2>

          <div className="space-y-3">
            <div className="neu-inset rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {settings.soundEnabled ? (
                  <Volume2 className="w-4 h-4 text-orange-500" />
                ) : (
                  <VolumeX className="w-4 h-4 text-slate-400" />
                )}
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    {isHi ? 'बटन क्लिक ध्वनि' : 'Button Click Sound'}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {isHi ? 'कुंजी दबाने पर हल्की क्लिक ध्वनि' : 'Synthesized tactile acoustic tick on key press'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.soundEnabled}
                onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
                className={`min-h-[34px] px-4 rounded-full text-xs font-bold cursor-pointer ${
                  settings.soundEnabled
                    ? 'bg-orange-500 text-white'
                    : 'neu-key text-slate-500'
                }`}
              >
                {settings.soundEnabled ? (isHi ? 'चालू' : 'ON') : isHi ? 'बंद' : 'OFF'}
              </button>
            </div>

            <div className="neu-inset rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Vibrate className="w-4 h-4 text-orange-500" />
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    {isHi ? 'वाइब्रेशन और हैप्टिक फ़ीडबैक' : 'Vibration & Haptic Feedback'}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {isHi
                      ? 'समर्थित Android उपकरणों पर हल्का कंपन'
                      : 'Tactile vibration pulse on supported Android devices'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.vibrationEnabled}
                onClick={() =>
                  onUpdateSettings({
                    vibrationEnabled: !settings.vibrationEnabled,
                    hapticFeedback: !settings.vibrationEnabled,
                  })
                }
                className={`min-h-[34px] px-4 rounded-full text-xs font-bold cursor-pointer ${
                  settings.vibrationEnabled
                    ? 'bg-orange-500 text-white'
                    : 'neu-key text-slate-500'
                }`}
              >
                {settings.vibrationEnabled ? (isHi ? 'चालू' : 'ON') : isHi ? 'बंद' : 'OFF'}
              </button>
            </div>

            <div className="neu-inset rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  {isHi ? 'भाषा' : 'Language'}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {isHi ? 'नेविगेशन और मुख्य UI लेबल' : 'Navigation & primary UI labels'}
                </div>
              </div>
              <div className="flex gap-2">
                {(
                  [
                    { id: 'en', label: 'English' },
                    { id: 'hi', label: 'हिन्दी' },
                  ] as { id: LanguageCode; label: string }[]
                ).map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => onUpdateSettings({ language: l.id })}
                    className={`min-h-[36px] px-3.5 rounded-full text-xs font-semibold cursor-pointer ${
                      settings.language === l.id
                        ? 'bg-orange-500 text-white'
                        : 'neu-key text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Precision & Number Formatting */}
        <div className="neu-surface rounded-3xl p-5 sm:p-6 space-y-4">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {isHi ? 'सटीकता और संख्या प्रारूप' : 'Precision & Number Formatting'}
          </h2>

          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-sm font-semibold text-slate-800 dark:text-slate-200 mb-2">
                <span>{isHi ? 'दशमलव सटीकता' : 'Decimal Precision'}</span>
                <span className="font-mono-tabular text-orange-600 dark:text-orange-400">
                  {isHi ? `${settings.decimalPrecision} अंक` : `${settings.decimalPrecision} digits`}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="10"
                value={settings.decimalPrecision}
                onChange={(e) =>
                  onUpdateSettings({ decimalPrecision: parseInt(e.target.value, 10) })
                }
                className="w-full accent-orange-500 cursor-pointer"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-2">
                {isHi ? 'हज़ार विभाजक शैली' : 'Thousands Separator Style'}
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'intl', label: '1,000,000' },
                    { id: 'indian', label: '10,00,000' },
                    { id: 'none', label: isHi ? 'कोई नहीं' : 'None' },
                  ] as { id: NumberGrouping; label: string }[]
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateSettings({ numberGrouping: opt.id })}
                    className={`min-h-[40px] rounded-xl text-xs font-mono-tabular font-semibold cursor-pointer ${
                      settings.numberGrouping === opt.id
                        ? 'bg-orange-500 text-white shadow'
                        : 'neu-key text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Column: Data Management & Built-in Verification Suite */}
      <div className="lg:col-span-5 space-y-5">
        <div className="neu-surface rounded-3xl p-5 sm:p-6 space-y-4">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {isHi ? 'इतिहास और प्राथमिकताएँ' : 'History & Preferences'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isHi ? (
              <>
                इस डिवाइस पर वर्तमान में <strong className="text-slate-900 dark:text-white">{historyCount}</strong> गणना रिकॉर्ड सुरक्षित हैं।
              </>
            ) : (
              <>
                Currently storing <strong className="text-slate-900 dark:text-white">{historyCount}</strong> calculation records securely on this device.
              </>
            )}
          </p>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="min-h-[40px] px-4 rounded-full neu-key text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
            >
              {isHi ? 'इतिहास व निर्यात प्रबंधित करें' : 'Manage History & Export'}
            </button>
            <button
              type="button"
              onClick={async () => {
                await clearAllCalculations();
                onHistoryChanged();
                onNotify(isHi ? 'सभी इतिहास रिकॉर्ड हटा दिए गए' : 'All history records deleted', 'info');
              }}
              className="min-h-[40px] px-4 rounded-full neu-key-secondary text-xs font-semibold text-red-600 dark:text-red-400 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{isHi ? 'इतिहास साफ करें' : 'Clear History'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onUpdateSettings(DEFAULT_SETTINGS);
                onNotify(isHi ? 'प्राथमिकताएँ डिफ़ॉल्ट पर रीसेट हुईं' : 'Preferences restored to defaults', 'info');
              }}
              className="min-h-[40px] px-4 rounded-full neu-key-secondary text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              {isHi ? 'सेटिंग्स रीसेट करें' : 'Reset Settings'}
            </button>
          </div>
        </div>

        {/* Built-in Math & Converter Verification Suite */}
        <div className="neu-surface rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {isHi ? 'इंजन सत्यापन' : 'Engine Verification'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isHi
                  ? 'क्रम, त्रिकोणमिति, दशमलव सटीकता व यूनिट रूपांतरण जाँचें'
                  : 'Verify precedence, trig, decimal precision & unit swap symmetry'}
              </p>
            </div>
            <button
              type="button"
              onClick={runSelfTests}
              className="min-h-[40px] px-4 rounded-full neu-key-orange text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span>{isHi ? 'परीक्षण चलाएं' : 'Run Tests'}</span>
            </button>
          </div>

          {testResults && (
            <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
              {testResults.map((row) => (
                <div
                  key={row.label}
                  className="neu-inset rounded-xl px-3.5 py-2.5 flex items-start justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 dark:text-white">
                      {row.label}
                    </div>
                    <div className="font-mono-tabular text-slate-500 dark:text-slate-400 mt-0.5">
                      {isHi ? 'प्राप्त' : 'Got'}: {row.actual}
                    </div>
                  </div>
                  {row.passed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* About App & Branding */}
        <div className="neu-surface rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-4">
            <AppLogo className="w-14 h-14 shrink-0 shadow-lg rounded-2xl" size={56} />
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Digital Calculator Pro
              </h2>
              <p
                onClick={handleVersionTap}
                className="text-xs text-slate-500 dark:text-slate-400 select-none"
              >
                Official Version 1.0.0 · Premium 3D Neumorphic Edition
              </p>
            </div>
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed border-t border-slate-200/70 dark:border-white/5 pt-3">
            {isHi
              ? 'उच्च-सटीकता साइंटिफिक गणित इंजन, सहेजा गया गणना इतिहास, वित्त उपकरण, तारीख व उम्र कैलकुलेटर, और यूनिट व लाइव मुद्रा कन्वर्टर।'
              : 'High-precision scientific math engine, saved calculation history, financial suite, date & age tools, and universal unit & live currency converters.'}
          </div>
        </div>

        {/* Help, Keyboard Shortcuts & Legal */}
        <div className="neu-surface rounded-3xl p-5 sm:p-6 space-y-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-emerald-500 shrink-0" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {isHi ? 'सुरक्षा, शर्तें व शॉर्टकट' : 'Privacy, Terms & Shortcuts'}
            </h2>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {isHi
              ? 'आपका डेटा केवल इसी डिवाइस पर सुरक्षित रहता है। किसी निजी सर्वर पर गणनाएं अपलोड नहीं होतीं।'
              : 'Your calculations, history, and preferences stay strictly on your device and are never uploaded to any private server.'}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
            <button
              type="button"
              onClick={() => setInfoModal('privacy')}
              className="min-h-[38px] px-3 rounded-xl neu-key text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              <span>{isHi ? 'प्राइवेसी पॉलिसी' : 'Privacy Policy'}</span>
            </button>
            <button
              type="button"
              onClick={() => setInfoModal('terms')}
              className="min-h-[38px] px-3 rounded-xl neu-key text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-blue-500" />
              <span>{isHi ? 'उपयोग की शर्तें' : 'Terms of Use'}</span>
            </button>
            <button
              type="button"
              onClick={() => setInfoModal('shortcuts')}
              className="min-h-[38px] px-3 rounded-xl neu-key text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Keyboard className="w-3.5 h-3.5 text-orange-500" />
              <span>{isHi ? 'कीबोर्ड शॉर्टकट' : 'Shortcuts'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Info Modal: Privacy Policy / Terms of Use / Keyboard Shortcuts */}
      {infoModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn"
          onClick={(e) => {
            if (e.target === e.currentTarget) setInfoModal(null);
          }}
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg max-h-[85vh] overflow-y-auto neu-card rounded-3xl p-5 sm:p-6 space-y-4 bg-[var(--neu-bg)] dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200/60 dark:border-white/10">
            <div className="flex items-center justify-between gap-3 border-b border-slate-200/70 dark:border-white/10 pb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                {infoModal === 'privacy' && (
                  <>
                    <ShieldCheck className="w-4.5 h-4.5 text-emerald-500" />
                    <span>{isHi ? 'प्राइवेसी पॉलिसी' : 'Privacy Policy'}</span>
                  </>
                )}
                {infoModal === 'terms' && (
                  <>
                    <FileText className="w-4.5 h-4.5 text-blue-500" />
                    <span>{isHi ? 'उपयोग की शर्तें' : 'Terms of Use'}</span>
                  </>
                )}
                {infoModal === 'shortcuts' && (
                  <>
                    <Keyboard className="w-4.5 h-4.5 text-orange-500" />
                    <span>{isHi ? 'कीबोर्ड शॉर्टकट' : 'Keyboard Shortcuts'}</span>
                  </>
                )}
              </h3>
              <button
                type="button"
                onClick={() => setInfoModal(null)}
                aria-label={isHi ? 'बंद करें' : 'Close'}
                className="w-8 h-8 rounded-full neu-key flex items-center justify-center text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {infoModal === 'privacy' && (
              <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {isHi ? (
                  <>
                    <p>
                      <strong>1. स्थानीय संग्रहण:</strong> आपका सारा गणना इतिहास, सहेजे गए कन्वर्ज़न और प्राथमिकताएँ केवल आपके डिवाइस में सहेजी जाती हैं। हम कोई निजी गणना एकत्र, बेच या अपलोड नहीं करते।
                    </p>
                    <p>
                      <strong>2. इंटरनेट उपयोग:</strong> नेटवर्क का उपयोग केवल मुद्रा कन्वर्टर में लाइव विनिमय दरें प्राप्त करने और अनुमत गैर-कैलकुलेटर स्क्रीन पर वैकल्पिक विज्ञापन लोड करने के लिए किया जाता है।
                    </p>
                    <p>
                      <strong>3. विज्ञापन और सहमति:</strong> साइंटिफिक, इतिहास और सेटिंग्स स्क्रीन पूरी तरह विज्ञापन-मुक्त हैं। Android बिल्ड में Google AdMob केवल Google की प्राइवेसी नीति और सहमति नियंत्रणों के तहत अनुमत स्क्रीन (बेसिक कैलकुलेटर, वित्त, कन्वर्टर, और तारीख व उम्र) पर कार्य करता है।
                    </p>
                    <p>
                      <strong>4. डेटा नियंत्रण:</strong> आप सेटिंग्स से किसी भी समय सारा इतिहास हटा सकते हैं या प्राथमिकताएँ डिफ़ॉल्ट पर रीसेट कर सकते हैं।
                    </p>
                  </>
                ) : (
                  <>
                    <p>
                      <strong>1. Local-First Storage:</strong> All calculation history, saved conversions, and user preferences are stored locally on your device using browser storage. We do not collect, sell, or upload your personal calculations.
                    </p>
                    <p>
                      <strong>2. Internet Access:</strong> Network connectivity is only used to refresh live foreign exchange rates in the Currency Converter and to load optional advertisements on permitted tool screens inside Android builds.
                    </p>
                    <p>
                      <strong>3. Advertising &amp; Consent:</strong> The Scientific, History, and Settings screens are strictly ad-free. Where Google AdMob is enabled on Android builds (Basic Calculator, Finance, Converter, and Date &amp; Age), it operates under Google&apos;s privacy policies and consent controls.
                    </p>
                    <p>
                      <strong>4. Data Control:</strong> You can delete all saved calculation history or reset preferences to defaults at any time from Settings.
                    </p>
                  </>
                )}
                <p className="text-[11px] text-slate-400 pt-1 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {isHi
                      ? 'प्रभावी तिथि: दिसंबर 2026 · Digital Calculator Pro v1.0.0'
                      : 'Effective Date: December 2026 · Digital Calculator Pro v1.0.0'}
                  </span>
                  <a
                    href="/privacy.html"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-orange-600 dark:text-orange-400 font-semibold hover:underline"
                  >
                    {isHi ? 'पूरा पेज खोलें' : 'Open full page'}
                  </a>
                </p>
              </div>
            )}

            {infoModal === 'terms' && (
              <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {isHi ? (
                  <>
                    <p>
                      <strong>1. सूचनात्मक उपयोग:</strong> Digital Calculator Pro दैनिक सुविधा और शिक्षा के लिए गणितीय, वित्तीय (EMI, SIP, GST, ROI आदि), तारीख और यूनिट रूपांतरण अनुमान प्रदान करता है।
                    </p>
                    <p>
                      <strong>2. वित्तीय अस्वीकरण:</strong> लोन शेड्यूल, कर अनुमान और मुद्रा दरें केवल संकेतात्मक हैं। कोई भी वित्तीय निर्णय लेने से पहले अपने बैंक या कर सलाहकार से आधिकारिक आंकड़े सत्यापित करें।
                    </p>
                    <p>
                      <strong>3. विनिमय दरें:</strong> लाइव मुद्रा दरें सार्वजनिक विनिमय दर स्रोतों से प्राप्त की जाती हैं और बेहतर गति के लिए कैश की जाती हैं। बैंक दरों से हल्का अंतर संभव है।
                    </p>
                    <p>
                      <strong>4. उपलब्धता:</strong> यह ऐप बिना किसी निरंतर तृतीय-पक्ष सेवा गारंटी के &ldquo;जैसा है&rdquo; प्रदान किया जाता है।
                    </p>
                  </>
                ) : (
                  <>
                    <p>
                      <strong>1. Informational Use:</strong> Digital Calculator Pro provides mathematical, financial (EMI, SIP, GST, ROI, etc.), date, and unit conversion estimates for everyday convenience and educational use.
                    </p>
                    <p>
                      <strong>2. Financial Disclaimer:</strong> Loan schedules, tax estimates, and currency rates are indicative only. Always verify official figures with your bank, tax advisor, or financial institution before making decisions.
                    </p>
                    <p>
                      <strong>3. Exchange Rates:</strong> Live currency rates are sourced from public exchange rate feeds and cached for performance. Rates may differ slightly from real-time interbank or bank transfer rates.
                    </p>
                    <p>
                      <strong>4. Availability:</strong> The app is provided &ldquo;as is&rdquo; without warranties of uninterrupted availability on third-party exchange rate feeds.
                    </p>
                  </>
                )}
              </div>
            )}

            {infoModal === 'shortcuts' && (
              <div className="space-y-2 text-xs">
                {[
                  { key: '0 – 9 / .', desc: isHi ? 'अंक व दशमलव टाइप करें' : 'Enter digits & decimal point' },
                  { key: '+  -  *  /', desc: isHi ? 'जोड़, घटाव, गुणा, भाग' : 'Basic arithmetic operators' },
                  { key: '(  )  ^  %', desc: isHi ? 'ब्रैकेट, पावर व प्रतिशत' : 'Parentheses, exponent & percent' },
                  { key: 'Enter / =', desc: isHi ? 'उत्तर निकालें' : 'Evaluate expression' },
                  { key: 'Backspace', desc: isHi ? 'आख़िरी अक्षर हटाएं' : 'Delete last character' },
                  { key: 'Escape', desc: isHi ? 'सफाई करें / डायलॉग बंद करें' : 'Clear display or close dialog' },
                ].map((row) => (
                  <div
                    key={row.key}
                    className="neu-inset rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3"
                  >
                    <kbd className="px-2 py-1 rounded-lg bg-slate-200 dark:bg-white/10 font-mono-tabular font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                      {row.key}
                    </kbd>
                    <span className="text-slate-600 dark:text-slate-300 text-right">
                      {row.desc}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => setInfoModal(null)}
              className="w-full min-h-[40px] rounded-xl neu-key text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              {isHi ? 'बंद करें' : 'Close'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
