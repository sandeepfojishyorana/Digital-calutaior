import { cleanFloat } from './mathEngine';

export interface GstResult {
  taxableAmount: number;
  gstAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  totalAmount: number;
}

export function calculateGst(
  amount: number,
  ratePercent: number,
  mode: 'add' | 'remove'
): GstResult {
  if (!Number.isFinite(amount) || !Number.isFinite(ratePercent) || amount < 0 || ratePercent < 0) {
    throw new Error('Amount and GST rate must be valid non-negative numbers');
  }
  if (mode === 'add') {
    const gstAmount = cleanFloat((amount * ratePercent) / 100);
    const totalAmount = cleanFloat(amount + gstAmount);
    return {
      taxableAmount: cleanFloat(amount),
      gstAmount,
      cgstAmount: cleanFloat(gstAmount / 2),
      sgstAmount: cleanFloat(gstAmount / 2),
      totalAmount,
    };
  }
  const taxableAmount = cleanFloat((amount * 100) / (100 + ratePercent));
  const gstAmount = cleanFloat(amount - taxableAmount);
  return {
    taxableAmount,
    gstAmount,
    cgstAmount: cleanFloat(gstAmount / 2),
    sgstAmount: cleanFloat(gstAmount / 2),
    totalAmount: cleanFloat(amount),
  };
}

export interface AmortizationRow {
  month: number;
  emi: number;
  principalPaid: number;
  interestPaid: number;
  balance: number;
}

export interface EmiResult {
  monthlyEmi: number;
  totalPayment: number;
  totalInterest: number;
  schedule: AmortizationRow[];
}

export function calculateEmi(
  principal: number,
  annualRatePercent: number,
  tenureMonths: number
): EmiResult {
  if (
    !Number.isFinite(principal) ||
    !Number.isFinite(annualRatePercent) ||
    !Number.isFinite(tenureMonths) ||
    principal <= 0 ||
    tenureMonths <= 0 ||
    annualRatePercent < 0
  ) {
    throw new Error('Principal and duration must be positive');
  }
  if (tenureMonths > 1200) {
    throw new Error('Loan tenure cannot exceed 1,200 months (100 years)');
  }
  tenureMonths = Math.max(1, Math.round(tenureMonths));

  const r = annualRatePercent / 12 / 100;
  let monthlyEmi: number;
  if (r === 0) {
    monthlyEmi = principal / tenureMonths;
  } else {
    const pow = Math.pow(1 + r, tenureMonths);
    monthlyEmi = (principal * r * pow) / (pow - 1);
  }

  const schedule: AmortizationRow[] = [];
  let balance = principal;
  let totalInterestAcc = 0;

  for (let m = 1; m <= tenureMonths; m++) {
    const interestPaid = balance * r;
    let principalPaid = monthlyEmi - interestPaid;
    if (m === tenureMonths || principalPaid > balance) {
      principalPaid = balance;
    }
    balance = Math.max(0, balance - principalPaid);
    totalInterestAcc += interestPaid;
    schedule.push({
      month: m,
      emi: cleanFloat(principalPaid + interestPaid),
      principalPaid: cleanFloat(principalPaid),
      interestPaid: cleanFloat(interestPaid),
      balance: cleanFloat(balance),
    });
  }

  const totalPayment = cleanFloat(monthlyEmi * tenureMonths);
  const totalInterest = cleanFloat(totalPayment - principal);
  return {
    monthlyEmi: cleanFloat(monthlyEmi),
    totalPayment,
    totalInterest: totalInterest >= 0 ? totalInterest : cleanFloat(totalInterestAcc),
    schedule,
  };
}

export function calculateDiscount(originalPrice: number, discountPercent: number) {
  if (
    !Number.isFinite(originalPrice) ||
    !Number.isFinite(discountPercent) ||
    originalPrice < 0 ||
    discountPercent < 0 ||
    discountPercent > 100
  ) {
    throw new Error('Price must be non-negative and discount must be between 0% and 100%');
  }
  const savings = cleanFloat((originalPrice * discountPercent) / 100);
  const finalPrice = cleanFloat(originalPrice - savings);
  return { savings, finalPrice };
}

export function calculateProfitLoss(costPrice: number, sellingPrice: number) {
  if (
    !Number.isFinite(costPrice) ||
    !Number.isFinite(sellingPrice) ||
    costPrice < 0 ||
    sellingPrice < 0
  ) {
    throw new Error('Cost price and selling price must be valid non-negative numbers');
  }
  const diff = cleanFloat(sellingPrice - costPrice);
  const status = diff > 0 ? 'Profit' : diff < 0 ? 'Loss' : 'Break-even';
  const percent = costPrice !== 0 ? cleanFloat((Math.abs(diff) / costPrice) * 100) : 0;
  return {
    amount: Math.abs(diff),
    signedAmount: diff,
    percent,
    status,
  };
}

export function calculateInterest(
  principal: number,
  annualRatePercent: number,
  years: number,
  mode: 'simple' | 'compound',
  compoundingPerYear = 1
) {
  if (
    !Number.isFinite(principal) ||
    !Number.isFinite(annualRatePercent) ||
    !Number.isFinite(years) ||
    !Number.isFinite(compoundingPerYear) ||
    principal < 0 ||
    annualRatePercent < 0 ||
    annualRatePercent > 1000 ||
    years < 0 ||
    years > 200
  ) {
    throw new Error('Enter valid interest inputs (rate 0–1000%, tenure 0–200 years)');
  }
  if (mode === 'simple') {
    const interest = cleanFloat((principal * annualRatePercent * years) / 100);
    return {
      interest,
      totalAmount: cleanFloat(principal + interest),
    };
  }
  const n = Math.max(1, Math.min(365, Math.floor(compoundingPerYear)));
  const r = annualRatePercent / 100;
  const totalAmount = cleanFloat(principal * Math.pow(1 + r / n, n * years));
  return {
    interest: cleanFloat(totalAmount - principal),
    totalAmount,
  };
}

export function calculateTax(amount: number, taxPercent: number) {
  if (
    !Number.isFinite(amount) ||
    !Number.isFinite(taxPercent) ||
    amount < 0 ||
    taxPercent < 0 ||
    taxPercent > 100
  ) {
    throw new Error('Amount must be non-negative and tax rate must be between 0% and 100%');
  }
  const taxAmount = cleanFloat((amount * taxPercent) / 100);
  return {
    taxAmount,
    finalAmount: cleanFloat(amount + taxAmount),
  };
}

export interface SipResult {
  monthlyAmount: number;
  years: number;
  months: number;
  expectedRate: number;
  totalInvested: number;
  estimatedReturns: number;
  maturityAmount: number;
}

export function calculateSip(
  monthlyAmount: number,
  years: number,
  annualRatePercent: number
): SipResult {
  if (monthlyAmount <= 0 || years <= 0 || annualRatePercent < 0) {
    throw new Error('SIP inputs must be positive');
  }
  const months = Math.round(years * 12);
  const i = annualRatePercent / 12 / 100;
  const totalInvested = cleanFloat(monthlyAmount * months);
  let maturityAmount: number;
  if (i === 0) {
    maturityAmount = totalInvested;
  } else {
    maturityAmount = cleanFloat(
      monthlyAmount * ((Math.pow(1 + i, months) - 1) / i) * (1 + i)
    );
  }
  const estimatedReturns = cleanFloat(Math.max(0, maturityAmount - totalInvested));
  return {
    monthlyAmount: cleanFloat(monthlyAmount),
    years: cleanFloat(years),
    months,
    expectedRate: cleanFloat(annualRatePercent),
    totalInvested,
    estimatedReturns,
    maturityAmount,
  };
}

export interface SipDelayResult {
  startTodayMaturity: number;
  delayedMaturity: number;
  delayCost: number;
  delayMonths: number;
  todayInvested: number;
  delayedInvested: number;
}

export function calculateSipDelayCost(
  monthlyAmount: number,
  years: number,
  annualRatePercent: number,
  delayMonths: number
): SipDelayResult {
  if (monthlyAmount <= 0 || years <= 0 || annualRatePercent < 0 || delayMonths < 0) {
    throw new Error('SIP Delay inputs must be valid');
  }
  const totalMonths = Math.round(years * 12);
  const effectiveDelayedMonths = Math.max(0, totalMonths - Math.round(delayMonths));
  const i = annualRatePercent / 12 / 100;

  const computeFv = (m: number) => {
    if (m <= 0) return 0;
    if (i === 0) return monthlyAmount * m;
    return monthlyAmount * ((Math.pow(1 + i, m) - 1) / i) * (1 + i);
  };

  const startTodayMaturity = cleanFloat(computeFv(totalMonths));
  const delayedMaturity = cleanFloat(computeFv(effectiveDelayedMonths));
  const delayCost = cleanFloat(Math.max(0, startTodayMaturity - delayedMaturity));

  return {
    startTodayMaturity,
    delayedMaturity,
    delayCost,
    delayMonths: Math.round(delayMonths),
    todayInvested: cleanFloat(monthlyAmount * totalMonths),
    delayedInvested: cleanFloat(monthlyAmount * effectiveDelayedMonths),
  };
}

export interface SalaryResult {
  grossSalary: number;
  taxRate: number;
  taxAmount: number;
  netSalary: number;
  monthlyNet: number;
  annualNet: number;
  monthlyTax: number;
  annualTax: number;
}

export function calculateSalary(salaryAmount: number, taxRatePercent: number): SalaryResult {
  if (salaryAmount < 0 || taxRatePercent < 0 || taxRatePercent > 100) {
    throw new Error('Enter valid salary and 0-100% tax rate');
  }
  const taxAmount = cleanFloat((salaryAmount * taxRatePercent) / 100);
  const netSalary = cleanFloat(salaryAmount - taxAmount);
  return {
    grossSalary: cleanFloat(salaryAmount),
    taxRate: cleanFloat(taxRatePercent),
    taxAmount,
    netSalary,
    monthlyNet: cleanFloat(netSalary / 12),
    annualNet: cleanFloat(netSalary * 12),
    monthlyTax: cleanFloat(taxAmount / 12),
    annualTax: cleanFloat(taxAmount * 12),
  };
}

// Additional Tools
export function calculateAge(dobStr: string, targetStr?: string) {
  const dob = new Date(dobStr + 'T00:00:00');
  const target = targetStr ? new Date(targetStr + 'T00:00:00') : new Date();
  if (Number.isNaN(dob.getTime()) || Number.isNaN(target.getTime())) {
    throw new Error('Invalid date provided');
  }
  if (dob > target) {
    throw new Error('Date of birth cannot be in the future');
  }

  let years = target.getFullYear() - dob.getFullYear();
  let months = target.getMonth() - dob.getMonth();
  let days = target.getDate() - dob.getDate();

  if (days < 0) {
    const prevMonth = new Date(target.getFullYear(), target.getMonth(), 0);
    days += prevMonth.getDate();
    months--;
  }
  if (months < 0) {
    months += 12;
    years--;
  }

  const utcDob = Date.UTC(dob.getFullYear(), dob.getMonth(), dob.getDate());
  const utcTarget = Date.UTC(target.getFullYear(), target.getMonth(), target.getDate());
  const totalDays = Math.max(0, Math.round((utcTarget - utcDob) / 86400000));
  const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const resolveBday = (yr: number) => {
    const day = dob.getMonth() === 1 && dob.getDate() === 29 && !isLeap(yr) ? 28 : dob.getDate();
    return new Date(yr, dob.getMonth(), day);
  };
  let nextBday = resolveBday(target.getFullYear());
  if (nextBday < target) {
    nextBday = resolveBday(target.getFullYear() + 1);
  }
  const utcNextBday = Date.UTC(nextBday.getFullYear(), nextBday.getMonth(), nextBday.getDate());
  const isSameDay = dob.getMonth() === target.getMonth() && dob.getDate() === target.getDate();
  const daysToNextBirthday = isSameDay
    ? 0
    : Math.max(0, Math.round((utcNextBday - utcTarget) / 86400000));

  return { years, months, days, totalDays, daysToNextBirthday };
}

export function calculateDateDifference(startStr: string, endStr: string) {
  const d1 = new Date(startStr + 'T00:00:00');
  const d2 = new Date(endStr + 'T00:00:00');
  if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime())) {
    throw new Error('Invalid date');
  }
  const start = d1 <= d2 ? d1 : d2;
  const end = d1 <= d2 ? d2 : d1;

  let years = end.getFullYear() - start.getFullYear();
  let months = end.getMonth() - start.getMonth();
  let days = end.getDate() - start.getDate();

  if (days < 0) {
    const prevMonth = new Date(end.getFullYear(), end.getMonth(), 0);
    days += prevMonth.getDate();
    months--;
  }
  if (months < 0) {
    months += 12;
    years--;
  }
  const utcStart = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
  const utcEnd = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
  const totalDays = Math.max(0, Math.round((utcEnd - utcStart) / 86400000));
  const totalWeeks = cleanFloat(totalDays / 7);
  return { years, months, days, totalDays, totalWeeks };
}

export function addSubtractDate(
  startStr: string,
  operation: 'add' | 'sub',
  years: number,
  months: number,
  days: number
): string {
  const d = new Date(startStr + 'T00:00:00');
  if (Number.isNaN(d.getTime())) throw new Error('Invalid start date');
  const sign = operation === 'add' ? 1 : -1;
  const targetDay = d.getDate();
  const totalMonthShift = sign * (years * 12 + months);
  if (totalMonthShift !== 0) {
    const baseYear = d.getFullYear();
    const baseMonth = d.getMonth() + totalMonthShift;
    const clampedMonthDate = new Date(baseYear, baseMonth, 1);
    const maxDay = new Date(
      clampedMonthDate.getFullYear(),
      clampedMonthDate.getMonth() + 1,
      0
    ).getDate();
    d.setFullYear(
      clampedMonthDate.getFullYear(),
      clampedMonthDate.getMonth(),
      Math.min(targetDay, maxDay)
    );
  }
  d.setDate(d.getDate() + sign * days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function numberToWords(num: number, system: 'intl' | 'indian' = 'intl'): string {
  if (!Number.isFinite(num)) return 'Invalid number';
  if (num === 0) return 'Zero';

  const ones = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
    'Seventeen', 'Eighteen', 'Nineteen',
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const twoDigits = (n: number): string => {
    if (n < 20) return ones[n];
    return `${tens[Math.floor(n / 10)]}${n % 10 ? ' ' + ones[n % 10] : ''}`.trim();
  };

  const threeDigits = (n: number): string => {
    if (n === 0) return '';
    const h = Math.floor(n / 100);
    const rem = n % 100;
    return `${h ? ones[h] + ' Hundred' : ''}${h && rem ? ' ' : ''}${rem ? twoDigits(rem) : ''}`.trim();
  };

  const sign = num < 0 ? 'Minus ' : '';
  const abs = Math.abs(num);
  const [intStr, decStr] = String(abs).split('.');
  let intVal = parseInt(intStr, 10);

  if (intVal > 999999999999) {
    return 'Number too large for word conversion';
  }

  let words = '';
  if (intVal === 0) {
    words = 'Zero';
  } else if (system === 'indian') {
    const formatIndianInt = (n: number): string => {
      if (n === 0) return '';
      const cr = Math.floor(n / 10000000);
      n %= 10000000;
      const lk = Math.floor(n / 100000);
      n %= 100000;
      const th = Math.floor(n / 1000);
      n %= 1000;
      const out: string[] = [];
      if (cr) out.push(`${cr >= 100 ? formatIndianInt(cr) : twoDigits(cr)} Crore`);
      if (lk) out.push(`${twoDigits(lk)} Lakh`);
      if (th) out.push(`${twoDigits(th)} Thousand`);
      if (n) out.push(threeDigits(n));
      return out.join(' ');
    };
    words = formatIndianInt(intVal);
  } else {
    const scales = ['', 'Thousand', 'Million', 'Billion', 'Trillion'];
    const parts: string[] = [];
    let scaleIdx = 0;
    while (intVal > 0) {
      const chunk = intVal % 1000;
      if (chunk > 0) {
        parts.unshift(`${threeDigits(chunk)}${scales[scaleIdx] ? ' ' + scales[scaleIdx] : ''}`);
      }
      intVal = Math.floor(intVal / 1000);
      scaleIdx++;
    }
    words = parts.join(' ');
  }

  if (decStr) {
    const decWords = decStr
      .split('')
      .map((d) => (d === '0' ? 'Zero' : ones[parseInt(d, 10)]))
      .join(' ');
    words += ` Point ${decWords}`;
  }

  return `${sign}${words}`.trim();
}
