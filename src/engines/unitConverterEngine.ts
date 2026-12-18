import { cleanFloat } from './mathEngine';

export interface UnitDefinition {
  id: string;
  label: string;
  symbol: string;
  /** Factor to multiply unit value by to obtain the category's base unit (for linear units). */
  toBaseFactor?: number;
  /** Optional note for clarity (e.g., average month length or regional bigha). */
  note?: string;
}

export interface UnitCategory {
  id: string;
  label: string;
  baseUnitId: string;
  units: UnitDefinition[];
  isNonLinear?: boolean;
  supportsSiIec?: boolean;
  supportsBighaConfig?: boolean;
}

export interface BighaPreset {
  id: string;
  label: string;
  sqFt: number;
}

export const BIGHA_PRESETS: BighaPreset[] = [
  { id: 'up_bihar', label: 'UP / Bihar (Pucca Bigha)', sqFt: 27225 },
  { id: 'rajasthan', label: 'Rajasthan / Gujarat', sqFt: 17424 },
  { id: 'bengal', label: 'West Bengal / Assam', sqFt: 14400 },
  { id: 'himachal', label: 'Himachal / Uttarakhand', sqFt: 8712 },
  { id: 'nepal', label: 'Nepal Bigha', sqFt: 72900 },
];

export const UNIT_CATEGORIES: UnitCategory[] = [
  {
    id: 'length',
    label: 'Length',
    baseUnitId: 'm',
    units: [
      { id: 'mm', label: 'Millimeter', symbol: 'mm', toBaseFactor: 0.001 },
      { id: 'cm', label: 'Centimeter', symbol: 'cm', toBaseFactor: 0.01 },
      { id: 'm', label: 'Meter', symbol: 'm', toBaseFactor: 1 },
      { id: 'km', label: 'Kilometer', symbol: 'km', toBaseFactor: 1000 },
      { id: 'in', label: 'Inch', symbol: 'in', toBaseFactor: 0.0254 },
      { id: 'ft', label: 'Foot', symbol: 'ft', toBaseFactor: 0.3048 },
      { id: 'yd', label: 'Yard', symbol: 'yd', toBaseFactor: 0.9144 },
      { id: 'mi', label: 'Mile', symbol: 'mi', toBaseFactor: 1609.344 },
      { id: 'nmi', label: 'Nautical Mile', symbol: 'nmi', toBaseFactor: 1852 },
    ],
  },
  {
    id: 'weight',
    label: 'Weight / Mass',
    baseUnitId: 'kg',
    units: [
      { id: 'mcg', label: 'Microgram', symbol: 'µg', toBaseFactor: 1e-9 },
      { id: 'mg', label: 'Milligram', symbol: 'mg', toBaseFactor: 1e-6 },
      { id: 'g', label: 'Gram', symbol: 'g', toBaseFactor: 0.001 },
      { id: 'kg', label: 'Kilogram', symbol: 'kg', toBaseFactor: 1 },
      { id: 'q', label: 'Quintal', symbol: 'q', toBaseFactor: 100 },
      { id: 't', label: 'Metric Ton', symbol: 't', toBaseFactor: 1000 },
      { id: 'lb', label: 'Pound', symbol: 'lb', toBaseFactor: 0.45359237 },
      { id: 'oz', label: 'Ounce', symbol: 'oz', toBaseFactor: 0.028349523125 },
    ],
  },
  {
    id: 'volume',
    label: 'Liquid / Volume',
    baseUnitId: 'l',
    units: [
      { id: 'ml', label: 'Milliliter', symbol: 'mL', toBaseFactor: 0.001 },
      { id: 'cm3', label: 'Cubic Centimeter', symbol: 'cm³', toBaseFactor: 0.001 },
      { id: 'l', label: 'Liter', symbol: 'L', toBaseFactor: 1 },
      { id: 'kl', label: 'Kiloliter', symbol: 'kL', toBaseFactor: 1000 },
      { id: 'm3', label: 'Cubic Meter', symbol: 'm³', toBaseFactor: 1000 },
      { id: 'us_gal', label: 'US Gallon', symbol: 'gal (US)', toBaseFactor: 3.785411784 },
      { id: 'uk_gal', label: 'UK Gallon (Imperial)', symbol: 'gal (UK)', toBaseFactor: 4.54609 },
      { id: 'us_pt', label: 'US Pint', symbol: 'pt (US)', toBaseFactor: 0.473176473 },
      { id: 'cup', label: 'US Cup', symbol: 'cup', toBaseFactor: 0.2365882365 },
      { id: 'fl_oz', label: 'Fluid Ounce (US)', symbol: 'fl oz', toBaseFactor: 0.0295735295625 },
    ],
  },
  {
    id: 'area',
    label: 'Area',
    baseUnitId: 'm2',
    supportsBighaConfig: true,
    units: [
      { id: 'mm2', label: 'Square Millimeter', symbol: 'mm²', toBaseFactor: 1e-6 },
      { id: 'cm2', label: 'Square Centimeter', symbol: 'cm²', toBaseFactor: 1e-4 },
      { id: 'm2', label: 'Square Meter', symbol: 'm²', toBaseFactor: 1 },
      { id: 'km2', label: 'Square Kilometer', symbol: 'km²', toBaseFactor: 1e6 },
      { id: 'sqft', label: 'Square Feet', symbol: 'ft²', toBaseFactor: 0.09290304 },
      { id: 'sqin', label: 'Square Inch', symbol: 'in²', toBaseFactor: 0.00064516 },
      { id: 'sqyd', label: 'Square Yard', symbol: 'yd²', toBaseFactor: 0.83612736 },
      { id: 'acre', label: 'Acre', symbol: 'ac', toBaseFactor: 4046.8564224 },
      { id: 'hectare', label: 'Hectare', symbol: 'ha', toBaseFactor: 10000 },
      {
        id: 'bigha',
        label: 'Bigha (Configurable)',
        symbol: 'Bigha',
        note: 'Regional square-feet preset',
      },
    ],
  },
  {
    id: 'temperature',
    label: 'Temperature',
    baseUnitId: 'c',
    isNonLinear: true,
    units: [
      { id: 'c', label: 'Celsius', symbol: '°C' },
      { id: 'f', label: 'Fahrenheit', symbol: '°F' },
      { id: 'k', label: 'Kelvin', symbol: 'K' },
    ],
  },
  {
    id: 'speed',
    label: 'Speed',
    baseUnitId: 'mps',
    units: [
      { id: 'mps', label: 'Meter / Second', symbol: 'm/s', toBaseFactor: 1 },
      { id: 'kph', label: 'Kilometer / Hour', symbol: 'km/h', toBaseFactor: 1 / 3.6 },
      { id: 'mph', label: 'Mile / Hour', symbol: 'mph', toBaseFactor: 0.44704 },
      { id: 'knot', label: 'Knot', symbol: 'kn', toBaseFactor: 1852 / 3600 },
      { id: 'fps', label: 'Feet / Second', symbol: 'ft/s', toBaseFactor: 0.3048 },
    ],
  },
  {
    id: 'time',
    label: 'Time',
    baseUnitId: 's',
    units: [
      { id: 'ms', label: 'Millisecond', symbol: 'ms', toBaseFactor: 0.001 },
      { id: 's', label: 'Second', symbol: 's', toBaseFactor: 1 },
      { id: 'min', label: 'Minute', symbol: 'min', toBaseFactor: 60 },
      { id: 'hr', label: 'Hour', symbol: 'hr', toBaseFactor: 3600 },
      { id: 'day', label: 'Day', symbol: 'day', toBaseFactor: 86400 },
      { id: 'wk', label: 'Week', symbol: 'wk', toBaseFactor: 604800 },
      {
        id: 'mo',
        label: 'Month (Avg 30.4375d)',
        symbol: 'mo',
        toBaseFactor: 30.4375 * 86400,
        note: 'Average Gregorian month = 365.25 / 12 days',
      },
      {
        id: 'yr',
        label: 'Year (Julian 365.25d)',
        symbol: 'yr',
        toBaseFactor: 365.25 * 86400,
      },
    ],
  },
  {
    id: 'storage',
    label: 'Digital Storage',
    baseUnitId: 'byte',
    supportsSiIec: true,
    units: [
      { id: 'bit', label: 'Bit', symbol: 'bit', toBaseFactor: 0.125 },
      { id: 'byte', label: 'Byte', symbol: 'B', toBaseFactor: 1 },
      { id: 'kb', label: 'Kilobyte (SI 1000)', symbol: 'KB', toBaseFactor: 1e3 },
      { id: 'mb', label: 'Megabyte (SI 1000²)', symbol: 'MB', toBaseFactor: 1e6 },
      { id: 'gb', label: 'Gigabyte (SI 1000³)', symbol: 'GB', toBaseFactor: 1e9 },
      { id: 'tb', label: 'Terabyte (SI 1000⁴)', symbol: 'TB', toBaseFactor: 1e12 },
      { id: 'pb', label: 'Petabyte (SI 1000⁵)', symbol: 'PB', toBaseFactor: 1e15 },
      { id: 'kib', label: 'Kibibyte (IEC 1024)', symbol: 'KiB', toBaseFactor: 1024 },
      { id: 'mib', label: 'Mebibyte (IEC 1024²)', symbol: 'MiB', toBaseFactor: 1024 ** 2 },
      { id: 'gib', label: 'Gibibyte (IEC 1024³)', symbol: 'GiB', toBaseFactor: 1024 ** 3 },
      { id: 'tib', label: 'Tebibyte (IEC 1024⁴)', symbol: 'TiB', toBaseFactor: 1024 ** 4 },
      { id: 'pib', label: 'Pebibyte (IEC 1024⁵)', symbol: 'PiB', toBaseFactor: 1024 ** 5 },
    ],
  },
  {
    id: 'pressure',
    label: 'Pressure',
    baseUnitId: 'pa',
    units: [
      { id: 'pa', label: 'Pascal', symbol: 'Pa', toBaseFactor: 1 },
      { id: 'kpa', label: 'Kilopascal', symbol: 'kPa', toBaseFactor: 1000 },
      { id: 'bar', label: 'Bar', symbol: 'bar', toBaseFactor: 100000 },
      { id: 'mbar', label: 'Millibar', symbol: 'mbar', toBaseFactor: 100 },
      { id: 'psi', label: 'PSI (lbf/in²)', symbol: 'PSI', toBaseFactor: 6894.757293168361 },
      { id: 'atm', label: 'Standard Atmosphere', symbol: 'atm', toBaseFactor: 101325 },
    ],
  },
  {
    id: 'energy',
    label: 'Energy',
    baseUnitId: 'j',
    units: [
      { id: 'j', label: 'Joule', symbol: 'J', toBaseFactor: 1 },
      { id: 'kj', label: 'Kilojoule', symbol: 'kJ', toBaseFactor: 1000 },
      { id: 'cal', label: 'Calorie (Thermochemical)', symbol: 'cal', toBaseFactor: 4.184 },
      { id: 'kcal', label: 'Kilocalorie', symbol: 'kcal', toBaseFactor: 4184 },
      { id: 'wh', label: 'Watt-hour', symbol: 'Wh', toBaseFactor: 3600 },
      { id: 'kwh', label: 'Kilowatt-hour', symbol: 'kWh', toBaseFactor: 3600000 },
    ],
  },
  {
    id: 'power',
    label: 'Power',
    baseUnitId: 'w',
    units: [
      { id: 'w', label: 'Watt', symbol: 'W', toBaseFactor: 1 },
      { id: 'kw', label: 'Kilowatt', symbol: 'kW', toBaseFactor: 1000 },
      { id: 'mw', label: 'Megawatt', symbol: 'MW', toBaseFactor: 1000000 },
      { id: 'hp', label: 'Horsepower (Mechanical)', symbol: 'hp', toBaseFactor: 745.6998715822702 },
    ],
  },
  {
    id: 'angle',
    label: 'Angle',
    baseUnitId: 'deg',
    units: [
      { id: 'deg', label: 'Degree', symbol: '°', toBaseFactor: 1 },
      { id: 'rad', label: 'Radian', symbol: 'rad', toBaseFactor: 180 / Math.PI },
      { id: 'grad', label: 'Gradian', symbol: 'grad', toBaseFactor: 0.9 },
      { id: 'arcmin', label: 'Arcminute', symbol: '′', toBaseFactor: 1 / 60 },
      { id: 'arcsec', label: 'Arcsecond', symbol: '″', toBaseFactor: 1 / 3600 },
    ],
  },
  {
    id: 'fuel',
    label: 'Fuel Economy',
    baseUnitId: 'kml',
    isNonLinear: true,
    units: [
      { id: 'kml', label: 'Kilometer / Liter', symbol: 'km/L' },
      { id: 'l100', label: 'Liters / 100 km', symbol: 'L/100km' },
      { id: 'mpg_us', label: 'Miles / Gallon (US)', symbol: 'MPG (US)' },
      { id: 'mpg_uk', label: 'Miles / Gallon (UK)', symbol: 'MPG (UK)' },
    ],
  },
  {
    id: 'frequency',
    label: 'Frequency',
    baseUnitId: 'hz',
    units: [
      { id: 'hz', label: 'Hertz', symbol: 'Hz', toBaseFactor: 1 },
      { id: 'khz', label: 'Kilohertz', symbol: 'kHz', toBaseFactor: 1e3 },
      { id: 'mhz', label: 'Megahertz', symbol: 'MHz', toBaseFactor: 1e6 },
      { id: 'ghz', label: 'Gigahertz', symbol: 'GHz', toBaseFactor: 1e9 },
    ],
  },
  {
    id: 'torque',
    label: 'Torque',
    baseUnitId: 'nm',
    units: [
      { id: 'nm', label: 'Newton-meter', symbol: 'N·m', toBaseFactor: 1 },
      { id: 'knm', label: 'Kilonewton-meter', symbol: 'kN·m', toBaseFactor: 1000 },
      { id: 'lbft', label: 'Pound-foot', symbol: 'lb·ft', toBaseFactor: 1.3558179483314004 },
      { id: 'lbin', label: 'Pound-inch', symbol: 'lb·in', toBaseFactor: 0.1129848290276167 },
      { id: 'kgfm', label: 'Kilogram-force meter', symbol: 'kgf·m', toBaseFactor: 9.80665 },
    ],
  },
  {
    id: 'density',
    label: 'Density',
    baseUnitId: 'kgm3',
    units: [
      { id: 'kgm3', label: 'Kilogram / m³', symbol: 'kg/m³', toBaseFactor: 1 },
      { id: 'gcm3', label: 'Gram / cm³', symbol: 'g/cm³', toBaseFactor: 1000 },
      { id: 'gml', label: 'Gram / mL', symbol: 'g/mL', toBaseFactor: 1000 },
      { id: 'lbft3', label: 'Pound / ft³', symbol: 'lb/ft³', toBaseFactor: 16.01846337396014 },
      { id: 'lbin3', label: 'Pound / in³', symbol: 'lb/in³', toBaseFactor: 27679.90471020312 },
    ],
  },
];

export function convertUnit(
  value: number,
  categoryId: string,
  fromUnitId: string,
  toUnitId: string,
  options: { bighaSqFt?: number; storageMode?: 'SI' | 'IEC' } = {}
): { ok: boolean; value: number; error?: string } {
  if (!Number.isFinite(value)) {
    return { ok: false, value: NaN, error: 'Enter a valid finite number' };
  }
  if (fromUnitId === toUnitId) {
    return { ok: true, value: cleanFloat(value) };
  }

  const category = UNIT_CATEGORIES.find((c) => c.id === categoryId);
  if (!category) {
    return { ok: false, value: NaN, error: 'Unknown unit category' };
  }

  // Non-linear: Temperature
  if (categoryId === 'temperature') {
    let celsius: number;
    if (fromUnitId === 'c') celsius = value;
    else if (fromUnitId === 'f') celsius = ((value - 32) * 5) / 9;
    else if (fromUnitId === 'k') celsius = value - 273.15;
    else return { ok: false, value: NaN, error: 'Invalid temperature unit' };

    let result: number;
    if (toUnitId === 'c') result = celsius;
    else if (toUnitId === 'f') result = (celsius * 9) / 5 + 32;
    else if (toUnitId === 'k') result = celsius + 273.15;
    else return { ok: false, value: NaN, error: 'Invalid temperature unit' };

    return { ok: true, value: cleanFloat(result) };
  }

  // Non-linear: Fuel Economy
  if (categoryId === 'fuel') {
    if (value <= 0) {
      return { ok: false, value: NaN, error: 'Fuel economy must be greater than zero' };
    }
    const US_GAL_L = 3.785411784;
    const UK_GAL_L = 4.54609;
    const MILE_KM = 1.609344;

    let kml: number;
    if (fromUnitId === 'kml') kml = value;
    else if (fromUnitId === 'l100') kml = 100 / value;
    else if (fromUnitId === 'mpg_us') kml = (value * MILE_KM) / US_GAL_L;
    else if (fromUnitId === 'mpg_uk') kml = (value * MILE_KM) / UK_GAL_L;
    else return { ok: false, value: NaN, error: 'Invalid fuel unit' };

    let result: number;
    if (toUnitId === 'kml') result = kml;
    else if (toUnitId === 'l100') result = 100 / kml;
    else if (toUnitId === 'mpg_us') result = (kml * US_GAL_L) / MILE_KM;
    else if (toUnitId === 'mpg_uk') result = (kml * UK_GAL_L) / MILE_KM;
    else return { ok: false, value: NaN, error: 'Invalid fuel unit' };

    return { ok: true, value: cleanFloat(result) };
  }

  // Linear conversion with dynamic Bigha & Storage factor support
  const getFactor = (unitId: string): number | undefined => {
    if (categoryId === 'area' && unitId === 'bigha') {
      const sqFt = options.bighaSqFt && options.bighaSqFt > 0 ? options.bighaSqFt : 27225;
      return sqFt * 0.09290304;
    }
    const unit = category.units.find((u) => u.id === unitId);
    return unit?.toBaseFactor;
  };

  const fromFactor = getFactor(fromUnitId);
  const toFactor = getFactor(toUnitId);
  if (!fromFactor || !toFactor) {
    return { ok: false, value: NaN, error: 'Unsupported unit' };
  }

  const baseVal = value * fromFactor;
  const converted = baseVal / toFactor;
  return { ok: true, value: cleanFloat(converted) };
}

export function getVisibleUnitsForCategory(
  category: UnitCategory,
  storageMode: 'SI' | 'IEC' = 'SI'
): UnitDefinition[] {
  if (category.id !== 'storage') return category.units;
  if (storageMode === 'SI') {
    return category.units.filter((u) => ['bit', 'byte', 'kb', 'mb', 'gb', 'tb', 'pb'].includes(u.id));
  }
  return category.units.filter((u) => ['bit', 'byte', 'kib', 'mib', 'gib', 'tib', 'pib'].includes(u.id));
}
