import { AngleUnit, NumberGrouping } from '../types/calculator';

export interface EvalResult {
  ok: boolean;
  value: number;
  formatted: string;
  raw: string;
  error?: string;
}

type TokenType =
  | 'number'
  | 'op'
  | 'func'
  | 'const'
  | 'lparen'
  | 'rparen'
  | 'postfix'
  | 'unary';

interface Token {
  type: TokenType;
  value: string;
}

const FUNCTIONS = new Set([
  'sin',
  'cos',
  'tan',
  'asin',
  'acos',
  'atan',
  'sinh',
  'cosh',
  'tanh',
  'log',
  'ln',
  'sqrt',
  'cbrt',
  'abs',
  'inv',
  'tenpow',
  'epow',
]);

const CONSTANTS = new Set(['π', 'e']);

const PRECEDENCE: Record<string, number> = {
  '+': 1,
  '-': 1,
  '*': 2,
  '/': 2,
  'mod': 2,
  'u-': 3,
  'u+': 3,
  '^': 4,
};

const RIGHT_ASSOC = new Set(['^', 'u-', 'u+']);

/**
 * Exact decimal representation for +, -, *, / to eliminate IEEE-754 float precision noise
 * (e.g. 0.1 + 0.2 === 0.3, 19.99 * 3 === 59.97).
 */
function toExactDecimal(n: number): { coeff: bigint; scale: number } | null {
  if (!Number.isFinite(n)) return null;
  const str = n.toString();
  if (str.includes('e') || str.includes('E')) {
    const [mantissa, expStr] = str.split(/[eE]/);
    const exp = parseInt(expStr, 10);
    if (Math.abs(exp) > 30) return null;
    const dotIdx = mantissa.indexOf('.');
    const fracLen = dotIdx === -1 ? 0 : mantissa.length - dotIdx - 1;
    const digits = mantissa.replace('.', '');
    const scale = fracLen - exp;
    if (scale >= 0) {
      return { coeff: BigInt(digits), scale };
    }
    return { coeff: BigInt(digits) * (10n ** BigInt(-scale)), scale: 0 };
  }
  const dotIdx = str.indexOf('.');
  if (dotIdx === -1) {
    return { coeff: BigInt(str), scale: 0 };
  }
  const scale = str.length - dotIdx - 1;
  const digits = str.replace('.', '');
  return { coeff: BigInt(digits), scale };
}

function exactAdd(a: number, b: number): number {
  const da = toExactDecimal(a);
  const db = toExactDecimal(b);
  if (!da || !db) return a + b;
  const maxScale = Math.max(da.scale, db.scale);
  const ca = da.coeff * (10n ** BigInt(maxScale - da.scale));
  const cb = db.coeff * (10n ** BigInt(maxScale - db.scale));
  const sum = ca + cb;
  const num = Number(sum) / Math.pow(10, maxScale);
  return Number.isFinite(num) ? num : a + b;
}

function exactSub(a: number, b: number): number {
  return exactAdd(a, -b);
}

function exactMul(a: number, b: number): number {
  const da = toExactDecimal(a);
  const db = toExactDecimal(b);
  if (!da || !db) return a * b;
  const prod = da.coeff * db.coeff;
  const totalScale = da.scale + db.scale;
  if (totalScale > 30) return a * b;
  const num = Number(prod) / Math.pow(10, totalScale);
  return Number.isFinite(num) ? num : a * b;
}

function exactDiv(a: number, b: number): number {
  if (b === 0) throw new Error('Cannot divide by zero');
  const da = toExactDecimal(a);
  const db = toExactDecimal(b);
  if (!da || !db) return a / b;
  // Scale numerator by 18 extra digits for clean terminating decimals
  const extra = 18;
  const scaleDiff = db.scale - da.scale;
  const numScaled = da.coeff * (10n ** BigInt(extra));
  const quot = numScaled / db.coeff;
  const rem = numScaled % db.coeff;
  if (rem === 0n) {
    const val = Number(quot) * Math.pow(10, scaleDiff - extra);
    if (Number.isFinite(val)) return cleanFloat(val);
  }
  return cleanFloat(a / b);
}

export function cleanFloat(n: number): number {
  if (!Number.isFinite(n)) return n;
  if (Object.is(n, -0)) return 0;
  // Strip IEEE-754 15th+ digit rounding noise
  const rounded = Number(n.toPrecision(14));
  return Object.is(rounded, -0) ? 0 : rounded;
}

function factorial(n: number): number {
  if (!Number.isInteger(n) || n < 0) {
    throw new Error('Factorial requires a non-negative integer');
  }
  if (n > 170) {
    throw new Error('Factorial input too large (max 170)');
  }
  let res = 1;
  for (let i = 2; i <= n; i++) {
    res *= i;
  }
  return res;
}

function normalizeExpression(expr: string): string {
  return expr
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/,/g, '')
    .replace(/π/g, 'π')
    .replace(/sin⁻¹/g, 'asin')
    .replace(/cos⁻¹/g, 'acos')
    .replace(/tan⁻¹/g, 'atan')
    .replace(/√/g, 'sqrt')
    .replace(/∛/g, 'cbrt')
    .replace(/\s+/g, '');
}

function tokenize(rawInput: string): Token[] {
  const input = normalizeExpression(rawInput);
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];

    // Numbers (including scientific notation like 1.5e-4 or 1e+10 when followed by digits)
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      let dotCount = 0;
      while (i < input.length && /[0-9.]/.test(input[i])) {
        if (input[i] === '.') {
          dotCount++;
          if (dotCount > 1) {
            throw new Error('Invalid decimal number');
          }
        }
        numStr += input[i++];
      }
      if (numStr === '.') {
        throw new Error('Invalid standalone decimal point');
      }
      // Scientific E notation inside number literal (e.g. 1.2e-5 or 1.2E5)
      if (
        i < input.length &&
        (input[i] === 'e' || input[i] === 'E') &&
        i + 1 < input.length &&
        (/[0-9]/.test(input[i + 1]) ||
          ((input[i + 1] === '+' || input[i + 1] === '-') &&
            i + 2 < input.length &&
            /[0-9]/.test(input[i + 2])))
      ) {
        numStr += input[i++];
        if (input[i] === '+' || input[i] === '-') {
          numStr += input[i++];
        }
        while (i < input.length && /[0-9]/.test(input[i])) {
          numStr += input[i++];
        }
      }
      tokens.push({ type: 'number', value: numStr });
      continue;
    }

    // Constant π
    if (ch === 'π') {
      tokens.push({ type: 'const', value: 'π' });
      i++;
      continue;
    }

    // Identifiers (functions, mod, constant e)
    if (/[a-zA-Z]/.test(ch)) {
      if (/^mod(?![a-zA-Z])/i.test(input.slice(i))) {
        tokens.push({ type: 'op', value: 'mod' });
        i += 3;
        continue;
      }
      let word = '';
      while (i < input.length && /[a-zA-Z0-9]/.test(input[i])) {
        word += input[i++];
      }
      const lower = word.toLowerCase();
      if (lower === 'mod') {
        tokens.push({ type: 'op', value: 'mod' });
      } else if (FUNCTIONS.has(lower)) {
        tokens.push({ type: 'func', value: lower });
      } else if (lower === 'e') {
        tokens.push({ type: 'const', value: 'e' });
      } else {
        throw new Error(`Unknown identifier: ${word}`);
      }
      continue;
    }

    // Parentheses & absolute bars handled as parens
    if (ch === '(') {
      tokens.push({ type: 'lparen', value: '(' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen', value: ')' });
      i++;
      continue;
    }

    // Postfix operators
    if (ch === '!' || ch === '%') {
      tokens.push({ type: 'postfix', value: ch });
      i++;
      continue;
    }

    // Binary / unary operators
    if ('+-*/^'.includes(ch)) {
      const prev = tokens[tokens.length - 1];
      const isUnary =
        !prev ||
        prev.type === 'op' ||
        prev.type === 'unary' ||
        prev.type === 'lparen' ||
        prev.type === 'func';
      if ((ch === '-' || ch === '+') && isUnary) {
        tokens.push({ type: 'unary', value: ch === '-' ? 'u-' : 'u+' });
      } else {
        tokens.push({ type: 'op', value: ch });
      }
      i++;
      continue;
    }

    throw new Error(`Unexpected character: ${ch}`);
  }

  // Insert implicit multiplication where mathematically standard
  const withImplicit: Token[] = [];
  for (let idx = 0; idx < tokens.length; idx++) {
    const curr = tokens[idx];
    const prev = withImplicit[withImplicit.length - 1];
    if (prev) {
      const prevEndsValue =
        prev.type === 'number' ||
        prev.type === 'const' ||
        prev.type === 'rparen' ||
        prev.type === 'postfix';
      const currStartsValue =
        curr.type === 'number' ||
        curr.type === 'const' ||
        curr.type === 'lparen' ||
        curr.type === 'func';
      if (prevEndsValue && currStartsValue) {
        withImplicit.push({ type: 'op', value: '*' });
      }
    }
    withImplicit.push(curr);
  }

  return withImplicit;
}

function toRPN(tokens: Token[]): Token[] {
  const output: Token[] = [];
  const stack: Token[] = [];

  for (const token of tokens) {
    if (token.type === 'number' || token.type === 'const') {
      output.push(token);
    } else if (token.type === 'func') {
      stack.push(token);
    } else if (token.type === 'postfix') {
      // Postfix applies immediately to top of stack
      output.push(token);
    } else if (token.type === 'unary' || token.type === 'op') {
      const prec1 = PRECEDENCE[token.value];
      while (stack.length > 0) {
        const top = stack[stack.length - 1];
        if (top.type === 'func') {
          output.push(stack.pop()!);
          continue;
        }
        // Unary prefix operators after binary operators (e.g. 2^-3, 5*-2) bind to the following operand
        if (token.type === 'unary' && top.type === 'op') {
          break;
        }
        if (top.type === 'op' || top.type === 'unary') {
          const prec2 = PRECEDENCE[top.value];
          if (
            (!RIGHT_ASSOC.has(token.value) && prec1 <= prec2) ||
            (RIGHT_ASSOC.has(token.value) && prec1 < prec2)
          ) {
            output.push(stack.pop()!);
            continue;
          }
        }
        break;
      }
      stack.push(token);
    } else if (token.type === 'lparen') {
      stack.push(token);
    } else if (token.type === 'rparen') {
      let foundLeft = false;
      while (stack.length > 0) {
        const top = stack.pop()!;
        if (top.type === 'lparen') {
          foundLeft = true;
          break;
        }
        output.push(top);
      }
      if (!foundLeft) {
        throw new Error('Mismatched closing parenthesis');
      }
      if (stack.length > 0 && stack[stack.length - 1].type === 'func') {
        output.push(stack.pop()!);
      }
    }
  }

  while (stack.length > 0) {
    const top = stack.pop()!;
    if (top.type === 'lparen' || top.type === 'rparen') {
      throw new Error('Unclosed parenthesis');
    }
    output.push(top);
  }

  return output;
}

interface StackVal {
  num: number;
  isPercent?: boolean;
}

function evalRPN(rpn: Token[], angleUnit: AngleUnit): number {
  const stack: StackVal[] = [];

  const toRadians = (v: number) => (angleUnit === 'DEG' ? (v * Math.PI) / 180 : v);
  const fromRadians = (v: number) => (angleUnit === 'DEG' ? (v * 180) / Math.PI : v);

  for (const token of rpn) {
    if (token.type === 'number') {
      const n = Number(token.value);
      if (Number.isNaN(n)) throw new Error('Invalid number');
      stack.push({ num: n });
    } else if (token.type === 'const') {
      stack.push({ num: token.value === 'π' ? Math.PI : Math.E });
    } else if (token.type === 'postfix') {
      const item = stack.pop();
      if (!item) throw new Error('Invalid postfix expression');
      if (token.value === '!') {
        stack.push({ num: factorial(item.num) });
      } else if (token.value === '%') {
        // Store decimal ratio and mark as percentage so A + B% evaluates to A + (A * B%)
        stack.push({ num: exactDiv(item.num, 100), isPercent: true });
      }
    } else if (token.type === 'unary') {
      const item = stack.pop();
      if (!item) throw new Error('Invalid unary operator');
      stack.push({
        num: token.value === 'u-' ? -item.num : item.num,
        isPercent: item.isPercent,
      });
    } else if (token.type === 'func') {
      const item = stack.pop();
      if (!item) throw new Error(`Missing argument for ${token.value}`);
      const x = item.num;
      let res: number;

      switch (token.value) {
        case 'sin': {
          if (angleUnit === 'DEG') {
            const mod360 = ((x % 360) + 360) % 360;
            if (mod360 === 0 || mod360 === 180) res = 0;
            else if (mod360 === 30 || mod360 === 150) res = 0.5;
            else if (mod360 === 210 || mod360 === 330) res = -0.5;
            else if (mod360 === 90) res = 1;
            else if (mod360 === 270) res = -1;
            else res = cleanFloat(Math.sin(toRadians(x)));
          } else {
            res = cleanFloat(Math.sin(x));
          }
          break;
        }
        case 'cos': {
          if (angleUnit === 'DEG') {
            const mod360 = ((x % 360) + 360) % 360;
            if (mod360 === 90 || mod360 === 270) res = 0;
            else if (mod360 === 60 || mod360 === 300) res = 0.5;
            else if (mod360 === 120 || mod360 === 240) res = -0.5;
            else if (mod360 === 0) res = 1;
            else if (mod360 === 180) res = -1;
            else res = cleanFloat(Math.cos(toRadians(x)));
          } else {
            res = cleanFloat(Math.cos(x));
          }
          break;
        }
        case 'tan': {
          if (angleUnit === 'DEG') {
            const mod180 = ((x % 180) + 180) % 180;
            if (mod180 === 90) throw new Error('tan(90°) is undefined');
            if (mod180 === 0) res = 0;
            else if (mod180 === 45) res = 1;
            else if (mod180 === 135) res = -1;
            else res = cleanFloat(Math.tan(toRadians(x)));
          } else {
            res = cleanFloat(Math.tan(x));
          }
          break;
        }
        case 'asin':
          if (x < -1 || x > 1) throw new Error('sin⁻¹ input must be between -1 and 1');
          res = cleanFloat(fromRadians(Math.asin(x)));
          break;
        case 'acos':
          if (x < -1 || x > 1) throw new Error('cos⁻¹ input must be between -1 and 1');
          res = cleanFloat(fromRadians(Math.acos(x)));
          break;
        case 'atan':
          res = cleanFloat(fromRadians(Math.atan(x)));
          break;
        case 'sinh':
          res = cleanFloat(Math.sinh(x));
          break;
        case 'cosh':
          res = cleanFloat(Math.cosh(x));
          break;
        case 'tanh':
          res = cleanFloat(Math.tanh(x));
          break;
        case 'log':
          if (x <= 0) throw new Error('log requires a positive number');
          res = cleanFloat(Math.log10(x));
          break;
        case 'ln':
          if (x <= 0) throw new Error('ln requires a positive number');
          res = cleanFloat(Math.log(x));
          break;
        case 'sqrt':
          if (x < 0) throw new Error('Square root of negative number is undefined');
          res = cleanFloat(Math.sqrt(x));
          break;
        case 'cbrt':
          res = cleanFloat(Math.cbrt(x));
          break;
        case 'abs':
          res = Math.abs(x);
          break;
        case 'inv':
          if (x === 0) throw new Error('Cannot divide by zero');
          res = exactDiv(1, x);
          break;
        case 'tenpow':
          res = cleanFloat(Math.pow(10, x));
          break;
        case 'epow':
          res = cleanFloat(Math.exp(x));
          break;
        default:
          throw new Error(`Unsupported function: ${token.value}`);
      }

      if (!Number.isFinite(res)) {
        throw new Error('Result out of range');
      }
      stack.push({ num: res });
    } else if (token.type === 'op') {
      const b = stack.pop();
      const a = stack.pop();
      if (!a || !b) throw new Error('Incomplete expression');

      let res: number;
      switch (token.value) {
        case '+':
          res = b.isPercent
            ? exactAdd(a.num, exactMul(a.num, b.num))
            : exactAdd(a.num, b.num);
          break;
        case '-':
          res = b.isPercent
            ? exactSub(a.num, exactMul(a.num, b.num))
            : exactSub(a.num, b.num);
          break;
        case '*':
          res = exactMul(a.num, b.num);
          break;
        case '/':
          if (b.num === 0) throw new Error('Cannot divide by zero');
          res = exactDiv(a.num, b.num);
          break;
        case 'mod':
          if (b.num === 0) throw new Error('Modulo by zero is undefined');
          res = cleanFloat(a.num % b.num);
          break;
        case '^':
          res = cleanFloat(Math.pow(a.num, b.num));
          if (Number.isNaN(res)) {
            throw new Error('Invalid power operation');
          }
          break;
        default:
          throw new Error(`Unknown operator: ${token.value}`);
      }

      if (!Number.isFinite(res)) {
        throw new Error('Result exceeds maximum value');
      }
      stack.push({ num: res });
    }
  }

  if (stack.length !== 1) {
    throw new Error('Invalid expression');
  }

  return cleanFloat(stack[0].num);
}

export function formatNumber(
  value: number,
  options: {
    precision?: number;
    grouping?: NumberGrouping;
    maxSigFigs?: number;
  } = {}
): string {
  const { precision = 10, grouping = 'intl' } = options;
  if (!Number.isFinite(value)) return 'Error';
  if (value === 0) return '0';

  const abs = Math.abs(value);
  // Use scientific notation for extremely large or extremely small values
  if (abs >= 1e15 || (abs > 0 && abs < 1e-10)) {
    return value.toExponential(Math.min(precision, 8)).replace(/\.?0+e/, 'e');
  }

  // Round to configured decimal precision without trailing zeros
  const factor = Math.pow(10, precision);
  const rounded = precision < 12 ? Math.round(value * factor) / factor : cleanFloat(value);
  const str = Object.is(rounded, -0) ? '0' : String(rounded);

  if (str.includes('e') || str.includes('E')) {
    return str;
  }

  const [intPart, decPart] = str.split('.');
  let formattedInt = intPart;

  if (grouping === 'intl') {
    const sign = intPart.startsWith('-') ? '-' : '';
    const digits = sign ? intPart.slice(1) : intPart;
    formattedInt = sign + digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  } else if (grouping === 'indian') {
    const sign = intPart.startsWith('-') ? '-' : '';
    const digits = sign ? intPart.slice(1) : intPart;
    if (digits.length > 3) {
      const lastThree = digits.slice(-3);
      const rest = digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
      formattedInt = sign + rest + ',' + lastThree;
    }
  }

  return decPart !== undefined ? `${formattedInt}.${decPart}` : formattedInt;
}

export function evaluateExpression(
  expression: string,
  angleUnit: AngleUnit = 'DEG',
  precision = 10,
  grouping: NumberGrouping = 'intl'
): EvalResult {
  const trimmed = expression.trim();
  if (!trimmed) {
    return { ok: false, value: NaN, formatted: '', raw: '', error: 'Empty expression' };
  }

  try {
    const tokens = tokenize(trimmed);
    if (tokens.length === 0) {
      return { ok: false, value: NaN, formatted: '', raw: '', error: 'Empty expression' };
    }
    const rpn = toRPN(tokens);
    const val = evalRPN(rpn, angleUnit);
    const formatted = formatNumber(val, { precision, grouping });
    return {
      ok: true,
      value: val,
      formatted,
      raw: String(val),
    };
  } catch (err) {
    return {
      ok: false,
      value: NaN,
      formatted: '',
      raw: '',
      error: err instanceof Error ? err.message : 'Invalid expression',
    };
  }
}

/**
 * Formats an expression's standalone numeric literals with thousands separators for display
 * without breaking operators or functions.
 */
export function formatExpressionDisplay(expr: string, grouping: NumberGrouping): string {
  if (!expr || grouping === 'none') return expr;
  // Don't format numbers immediately after '.' or scientific e+/-
  return expr.replace(/(?<![.\deE])(\d+)(\.\d*)?/g, (match, intPart: string, decPart?: string) => {
    if (intPart.length <= 3) return match;
    let formattedInt = intPart;
    if (grouping === 'intl') {
      formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    } else if (grouping === 'indian') {
      const lastThree = intPart.slice(-3);
      const rest = intPart.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
      formattedInt = rest + ',' + lastThree;
    }
    return decPart ? `${formattedInt}${decPart}` : formattedInt;
  });
}
