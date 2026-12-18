import {
  AppSettings,
  FavoriteConversion,
  LanguageCode,
} from '../types/calculator';

const SETTINGS_KEY = 'allcalc_settings_v1';
const MEMORY_KEY = 'allcalc_memory_v1';
const FAVORITES_KEY = 'allcalc_conv_favorites_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  backgroundMode: 'simple',
  soundEnabled: true,
  vibrationEnabled: true,
  hapticFeedback: true,
  decimalPrecision: 8,
  numberGrouping: 'intl',
  language: 'en',
  angleUnit: 'DEG',
  bighaSqFt: 27225, // UP/Bihar standard Pucca Bigha default (configurable)
  digitalStorageMode: 'SI',
};

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const p = JSON.parse(raw) as Partial<AppSettings>;
    if (!p || typeof p !== 'object') return DEFAULT_SETTINGS;
    const prec =
      typeof p.decimalPrecision === 'number' && Number.isFinite(p.decimalPrecision)
        ? Math.min(10, Math.max(0, Math.round(p.decimalPrecision)))
        : DEFAULT_SETTINGS.decimalPrecision;
    const bigha =
      typeof p.bighaSqFt === 'number' && Number.isFinite(p.bighaSqFt) && p.bighaSqFt > 0
        ? p.bighaSqFt
        : DEFAULT_SETTINGS.bighaSqFt;
    return {
      theme: p.theme === 'light' || p.theme === 'dark' || p.theme === 'system' ? p.theme : DEFAULT_SETTINGS.theme,
      backgroundMode: p.backgroundMode === 'simple' || p.backgroundMode === 'rainbow3d' ? p.backgroundMode : DEFAULT_SETTINGS.backgroundMode,
      soundEnabled: typeof p.soundEnabled === 'boolean' ? p.soundEnabled : DEFAULT_SETTINGS.soundEnabled,
      vibrationEnabled: typeof p.vibrationEnabled === 'boolean' ? p.vibrationEnabled : DEFAULT_SETTINGS.vibrationEnabled,
      hapticFeedback: typeof p.hapticFeedback === 'boolean' ? p.hapticFeedback : DEFAULT_SETTINGS.hapticFeedback,
      decimalPrecision: prec,
      numberGrouping: p.numberGrouping === 'intl' || p.numberGrouping === 'indian' || p.numberGrouping === 'none' ? p.numberGrouping : DEFAULT_SETTINGS.numberGrouping,
      language: p.language === 'en' || p.language === 'hi' ? p.language : DEFAULT_SETTINGS.language,
      angleUnit: p.angleUnit === 'DEG' || p.angleUnit === 'RAD' ? p.angleUnit : DEFAULT_SETTINGS.angleUnit,
      bighaSqFt: bigha,
      digitalStorageMode: p.digitalStorageMode === 'SI' || p.digitalStorageMode === 'IEC' ? p.digitalStorageMode : DEFAULT_SETTINGS.digitalStorageMode,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

export function loadMemory(): number | null {
  try {
    const raw = localStorage.getItem(MEMORY_KEY);
    if (raw === null) return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

export function saveMemory(val: number | null): void {
  try {
    if (val === null) {
      localStorage.removeItem(MEMORY_KEY);
    } else {
      localStorage.setItem(MEMORY_KEY, String(val));
    }
  } catch {
    // ignore
  }
}

export function loadFavorites(): FavoriteConversion[] {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    return raw ? (JSON.parse(raw) as FavoriteConversion[]) : [];
  } catch {
    return [];
  }
}

export function saveFavorites(items: FavoriteConversion[]): void {
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
}

let audioCtx: AudioContext | null = null;

export function playKeyFeedback(settings: AppSettings, isAccent = false): void {
  if (settings.soundEnabled && typeof window !== 'undefined') {
    try {
      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioContextClass) {
        if (!audioCtx) {
          audioCtx = new AudioContextClass();
        }
        if (audioCtx.state === 'suspended') {
          audioCtx.resume().catch(() => {});
        }
        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(isAccent ? 640 : 480, now);
        osc.frequency.exponentialRampToValueAtTime(160, now + 0.025);
        gain.gain.setValueAtTime(0.055, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.03);
      }
    } catch {
      // ignore audio restrictions
    }
  }

  if (
    (settings.vibrationEnabled || settings.hapticFeedback) &&
    typeof navigator !== 'undefined' &&
    typeof navigator.vibrate === 'function'
  ) {
    try {
      navigator.vibrate(isAccent ? 18 : 10);
    } catch {
      // ignore
    }
  }
}

export function applyThemeToDocument(theme: AppSettings['theme']): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  const useDark = theme === 'dark' || (theme === 'system' && prefersDark);

  if (useDark) {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', useDark ? '#17191e' : '#eceef2');
  }
}

export const TRANSLATIONS: Record<
  LanguageCode,
  {
    appTitle: string;
    home: string;
    scientific: string;
    history: string;
    finance: string;
    converter: string;
    date: string;
    settings: string;
    clearAll: string;
    copyExpression: string;
    copyResult: string;
    noHistory: string;
    searchPlaceholder: string;
  }
> = {
  en: {
    appTitle: 'Digital Calculator Pro',
    home: 'Calculator',
    scientific: 'Scientific',
    history: 'History',
    finance: 'Finance',
    converter: 'Converter',
    date: 'Date & Age',
    settings: 'Settings',
    clearAll: 'Clear All',
    copyExpression: 'Copy Expression',
    copyResult: 'Copy Result',
    noHistory: 'No calculations saved yet',
    searchPlaceholder: 'Search expressions or answers...',
  },
  hi: {
    appTitle: 'Digital Calculator Pro',
    home: 'कैलकुलेटर',
    scientific: 'साइंटिफिक',
    history: 'इतिहास',
    finance: 'वित्त',
    converter: 'कन्वर्टर',
    date: 'तारीख और उम्र',
    settings: 'सेटिंग्स',
    clearAll: 'सभी हटाएं',
    copyExpression: 'समीकरण कॉपी करें',
    copyResult: 'उत्तर कॉपी करें',
    noHistory: 'अभी तक कोई गणना सहेजी नहीं गई है',
    searchPlaceholder: 'गणना या उत्तर खोजें...',
  },
};
