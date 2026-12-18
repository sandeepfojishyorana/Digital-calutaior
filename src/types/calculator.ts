export type TabId = 'home' | 'scientific' | 'history' | 'finance' | 'converter' | 'date' | 'settings';

export type CalcType =
  | 'basic'
  | 'scientific'
  | 'gst'
  | 'emi'
  | 'sip'
  | 'salary'
  | 'discount'
  | 'profit_loss'
  | 'interest'
  | 'percentage'
  | 'tax'
  | 'tools';

export interface CalculationRecord {
  id: string;
  expression: string;
  result: string;
  rawResult: string;
  date: string; // YYYY-MM-DD (local)
  time: string; // HH:MM:SS (local)
  timestamp: number;
  timestampUtc?: string; // ISO-8601 UTC string
  timezone?: string; // IANA timezone (e.g. Asia/Kolkata)
  type: CalcType;
  note?: string;
}

export interface ConversionRecord {
  id: string;
  categoryId: string;
  categoryLabel: string;
  fromUnitId: string;
  fromUnitLabel: string;
  toUnitId: string;
  toUnitLabel: string;
  inputValue: string;
  outputValue: string;
  timestamp: number;
  timestampUtc?: string;
  timezone?: string;
}

export interface FavoriteConversion {
  id: string;
  categoryId: string;
  fromUnitId: string;
  toUnitId: string;
}

export type ThemeMode = 'light' | 'dark' | 'system';
export type BackgroundMode = 'simple' | 'rainbow3d';
export type NumberGrouping = 'intl' | 'indian' | 'none';
export type LanguageCode = 'en' | 'hi';
export type AngleUnit = 'DEG' | 'RAD';

export interface AppSettings {
  theme: ThemeMode;
  backgroundMode: BackgroundMode;
  soundEnabled: boolean;
  vibrationEnabled: boolean;
  hapticFeedback: boolean;
  decimalPrecision: number; // 0 - 10
  numberGrouping: NumberGrouping;
  language: LanguageCode;
  angleUnit: AngleUnit;
  bighaSqFt: number;
  digitalStorageMode: 'SI' | 'IEC';
}

export interface CurrencyRatesCache {
  base: string;
  rates: Record<string, number>;
  lastUpdated: number;
  lastUpdatedUtc?: string;
  timezone?: string;
  expiresAt?: number;
  source: 'api' | 'manual';
}

export type FinanceModuleId =
  | 'gst'
  | 'emi'
  | 'sip'
  | 'salary'
  | 'discount'
  | 'profit_loss'
  | 'interest'
  | 'percentage'
  | 'tax'
  | 'tools';

export type AdAllowedZone =
  | 'calculator'
  | 'finance'
  | 'converter'
  | 'date';

export type AdBlockedZone =
  | 'scientific'
  | 'history'
  | 'settings';

export type AdPlacementZone = AdAllowedZone | AdBlockedZone;

export type AdUnitPlacementIds = Record<AdAllowedZone, string>;

export interface AdminAdSettings {
  masterAdsEnabled: boolean;
  testMode: boolean;
  adMobAppId: string;
  calculatorAds: boolean;
  financeAds: boolean;
  unitConverterAds: boolean;
  dateAgeAds: boolean;
  readonly historyAds: false;
  adUnitIds: AdUnitPlacementIds;
}

