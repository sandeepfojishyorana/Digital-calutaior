import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_ADMIN_AD_SETTINGS,
  hasCompleteProductionAdMobIds,
  isAdAllowedForZone,
  sanitizeAdminAdSettings,
} from '../admobEngine';
import {
  convertCurrencyAmount,
  fetchLiveCurrencyRates,
  getCurrencyCircuitState,
  resetCurrencyCircuitBreaker,
} from '../currencyEngine';
import { calculateAge, calculateDateDifference } from '../dateEngine';
import {
  calculateDiscount,
  calculateEmi,
  calculateGst,
  calculateProfitLoss,
  calculateSip,
} from '../financialEngine';
import { evaluateExpression } from '../mathEngine';
import { convertUnit } from '../unitConverterEngine';

afterEach(() => {
  vi.unstubAllGlobals();
  resetCurrencyCircuitBreaker();
});

describe('mathEngine', () => {
  it('respects operator precedence and parentheses', () => {
    expect(evaluateExpression('100 + 200 × 3', 'DEG', 10, 'none').value).toBe(700);
    expect(evaluateExpression('(100 + 200) × 3', 'DEG', 10, 'none').value).toBe(900);
  });

  it('handles floating point precision cleanly', () => {
    const res = evaluateExpression('0.1 + 0.2', 'DEG', 10, 'none');
    expect(res.ok).toBe(true);
    expect(res.value).toBeCloseTo(0.3, 12);
  });

  it('supports trigonometry in DEG and percentages', () => {
    expect(evaluateExpression('sin(30)', 'DEG', 10, 'none').value).toBeCloseTo(0.5, 10);
    expect(evaluateExpression('15% × 200', 'DEG', 10, 'none').value).toBe(30);
    expect(evaluateExpression('√(144)', 'DEG', 10, 'none').value).toBe(12);
  });

  it('rejects division by zero cleanly', () => {
    const res = evaluateExpression('10 ÷ 0', 'DEG', 10, 'none');
    expect(res.ok).toBe(false);
    expect(res.error).toBeTruthy();
  });
});

describe('financialEngine', () => {
  it('calculates GST add & remove modes accurately', () => {
    const added = calculateGst(1000, 18, 'add');
    expect(added.gstAmount).toBe(180);
    expect(added.cgstAmount).toBe(90);
    expect(added.sgstAmount).toBe(90);
    expect(added.totalAmount).toBe(1180);

    const removed = calculateGst(1180, 18, 'remove');
    expect(removed.taxableAmount).toBeCloseTo(1000, 6);
    expect(removed.gstAmount).toBeCloseTo(180, 6);
  });

  it('calculates zero-interest and standard EMI schedules', () => {
    const zero = calculateEmi(12000, 0, 12);
    expect(zero.monthlyEmi).toBe(1000);
    expect(zero.totalInterest).toBe(0);
    expect(zero.schedule).toHaveLength(12);

    const std = calculateEmi(100000, 12, 12);
    expect(std.monthlyEmi).toBeCloseTo(8884.88, 1);
    expect(std.schedule[std.schedule.length - 1].balance).toBe(0);
  });

  it('calculates SIP, discount, and profit/loss', () => {
    const sip = calculateSip(5000, 1, 0);
    expect(sip.totalInvested).toBe(60000);
    expect(sip.maturityAmount).toBe(60000);

    const disc = calculateDiscount(2000, 25);
    expect(disc.savings).toBe(500);
    expect(disc.finalPrice).toBe(1500);

    const pl = calculateProfitLoss(100, 125);
    expect(pl.status).toBe('Profit');
    expect(pl.percent).toBe(25);

    expect(() => calculateDiscount(100, 150)).toThrow();
    expect(() => calculateDiscount(-50, 10)).toThrow();
    expect(() => calculateProfitLoss(-10, 50)).toThrow();
  });
});

describe('unitConverterEngine', () => {
  it('maintains length and temperature swap symmetry', () => {
    const cmToM = convertUnit(100, 'length', 'cm', 'm');
    const mToCm = convertUnit(cmToM.value, 'length', 'm', 'cm');
    expect(cmToM.value).toBe(1);
    expect(mToCm.value).toBe(100);

    const cToF = convertUnit(100, 'temperature', 'c', 'f');
    const fToC = convertUnit(cToF.value, 'temperature', 'f', 'c');
    expect(cToF.value).toBe(212);
    expect(fToC.value).toBe(100);
  });

  it('distinguishes US and UK gallons accurately', () => {
    expect(convertUnit(1, 'volume', 'us_gal', 'l').value).toBeCloseTo(3.785411784, 8);
    expect(convertUnit(1, 'volume', 'uk_gal', 'l').value).toBeCloseTo(4.54609, 6);
  });
});

describe('dateEngine', () => {
  it('computes age and date differences accurately and rejects out-of-range dates', () => {
    const age = calculateAge('2000-01-01', '2026-01-01');
    expect(age).not.toBeNull();
    expect(age?.years).toBe(26);
    expect(age?.months).toBe(0);
    expect(age?.days).toBe(0);

    const diff = calculateDateDifference('2026-01-01', '2026-01-11');
    expect(diff?.totalDays).toBe(10);

    expect(calculateAge('1500-01-01', '2026-01-01')).toBeNull();
    expect(calculateAge('2026-02-30', '2026-03-01')).toBeNull();
  });
});

describe('currencyEngine & circuit breaker', () => {
  it('converts using cached rates and handles manual overrides', () => {
    const sampleCache = {
      base: 'USD',
      rates: { USD: 1, INR: 84, EUR: 0.9 },
      lastUpdated: Date.now(),
      source: 'api' as const,
    };
    const res = convertCurrencyAmount(10, 'USD', 'INR', sampleCache);
    expect(res.ok).toBe(true);
    expect(res.value).toBe(840);

    const manual = convertCurrencyAmount(10, 'USD', 'INR', null, 85);
    expect(manual.ok).toBe(true);
    expect(manual.value).toBe(850);
  });

  it('trips circuit breaker OPEN after 3 consecutive failures and resets cleanly', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, status: 404 })
    );
    resetCurrencyCircuitBreaker();
    expect(getCurrencyCircuitState().state).toBe('CLOSED');

    await expect(fetchLiveCurrencyRates('USD')).rejects.toThrow();
    await expect(fetchLiveCurrencyRates('USD')).rejects.toThrow();
    await expect(fetchLiveCurrencyRates('USD')).rejects.toThrow();

    expect(getCurrencyCircuitState().state).toBe('OPEN');
    await expect(fetchLiveCurrencyRates('USD')).rejects.toThrow(/temporarily paused/i);

    resetCurrencyCircuitBreaker();
    expect(getCurrencyCircuitState().state).toBe('CLOSED');
  });
});

describe('admobEngine policy safety', () => {
  it('keeps Scientific, History, and Settings strictly ad-free even if tampered', () => {
    const tampered = sanitizeAdminAdSettings({
      ...DEFAULT_ADMIN_AD_SETTINGS,
      masterAdsEnabled: true,
      calculatorAds: false,
      historyAds: true as unknown as false,
    });
    expect(isAdAllowedForZone('scientific', tampered).allowed).toBe(false);
    expect(isAdAllowedForZone('history', tampered).allowed).toBe(false);
    expect(isAdAllowedForZone('settings', tampered).allowed).toBe(false);
    expect(isAdAllowedForZone('calculator', tampered).allowed).toBe(false);
    expect(isAdAllowedForZone('finance', tampered).allowed).toBe(true);
  });

  it('allows Basic Calculator bottom banner when enabled and respects master/category OFF', () => {
    const enabled = sanitizeAdminAdSettings({
      ...DEFAULT_ADMIN_AD_SETTINGS,
      masterAdsEnabled: true,
      calculatorAds: true,
    });
    const masterOff = sanitizeAdminAdSettings({
      ...enabled,
      masterAdsEnabled: false,
    });
    expect(isAdAllowedForZone('calculator', enabled).allowed).toBe(true);
    expect(isAdAllowedForZone('calculator', masterOff).allowed).toBe(false);
  });

  it('keeps testMode enabled until all verified production AdMob IDs are configured', () => {
    expect(hasCompleteProductionAdMobIds()).toBe(false);
    expect(DEFAULT_ADMIN_AD_SETTINGS.testMode).toBe(true);
  });
});
