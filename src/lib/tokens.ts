/** Splits a tutor's reply into the pieces the math checks need. Every token keeps its place in the text. */

export type Token =
  | { kind: "num"; value: number; decimals: number; percent: boolean; start: number; end: number }
  | { kind: "op"; op: "+" | "-" | "*" | "/" | "^"; start: number; end: number }
  | { kind: "eq"; loose: boolean; start: number; end: number }
  | { kind: "open" | "close" | "stop"; start: number; end: number }
  | { kind: "word"; text: string; start: number; end: number };

const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const PARTS: Readonly<Record<string, number>> = { half: 2, halves: 2, third: 3, quarter: 4, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, twelfth: 12 };
const WORD_OPS: Readonly<Record<string, "+" | "-" | "*" | "/">> = { plus: "+", minus: "-", times: "*" };

/** The value of a number word such as "nineteen" or "sixty-three". "One" is left out: it is mostly a pronoun. */
export function numberWord(word: string): number | null {
  const lower = word.toLowerCase();
  const small = ONES.indexOf(lower);
  if (small >= 0 && small !== 1) return small;
  const [first = "", second] = lower.split("-");
  const ten = TENS.indexOf(first);
  if (ten < 0) return null;
  if (second === undefined) return (ten + 2) * 10;
  const unit = ONES.indexOf(second);
  return unit >= 1 && unit <= 9 ? (ten + 2) * 10 + unit : null;
}

const NUMBER = /(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\.\d+/y;
const WORD = /\p{L}+(?:['’-]\p{L}+)*/uy;
const FRAC = /\\d?frac/y;
const LATEX: ReadonlyArray<readonly [RegExp, "*" | "/"]> = [[/\\(?:times|cdot)(?![a-z])/y, "*"], [/\\div(?![a-z])/y, "/"]];
const LATEX_NOISE = /\\(?:text|left|right|,|;|!|\(|\)|\[|\]|quad)/y;
/** List markers and labels ("2.", "Step 3") are not numbers in the math. */
const MARKER = /(?:^|\n)[ \t>*#]*(?:(?:step|part|hint|grade|question|problem)\s+)?\d{1,2}(?:[.):](?!\d)|(?=\s*\n))/gi;
const LABEL = /\b(?:step|part|hint|grade|grades|question|problem|number|#)\s*\d{1,2}\b(?!\s*[+*/×÷=^])/gi;

function matchAt(regex: RegExp, text: string, at: number): string | null {
  regex.lastIndex = at;
  return regex.exec(text)?.[0] ?? null;
}

/** Character positions covered by list markers and labels. */
function skipped(text: string): Map<number, number> {
  const spans = new Map<number, number>();
  for (const regex of [MARKER, LABEL]) {
    for (const match of text.matchAll(regex)) {
      const digit = match[0].search(/\d/);
      spans.set(match.index + digit, match.index + match[0].length);
    }
  }
  return spans;
}

export function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  const skip = skipped(text);
  let at = /^[-•*+] /.test(text) ? 2 : 0;
  while (at < text.length) {
    const char = text[at] ?? "";
    const next = text[at + 1] ?? "";
    const jump = skip.get(at);
    if (jump !== undefined) {
      tokens.push({ kind: "stop", start: at, end: jump });
      at = jump;
      continue;
    }
    if (char === "\n") {
      tokens.push({ kind: "stop", start: at, end: ++at });
      while (/[ \t]/.test(text[at] ?? "")) at++;
      if (/[-•*+] /.test(text.slice(at, at + 2))) at += 2; // a bullet, not a minus
      continue;
    }
    const number = matchAt(NUMBER, text, at);
    if (number !== null) {
      const start = at;
      at += number.length;
      const percent = text[at] === "%" || text.slice(at, at + 2) === "\\%";
      if (percent) at += text[at] === "%" ? 1 : 2;
      tokens.push({ kind: "num", value: Number(number.replaceAll(",", "")), decimals: number.split(".")[1]?.length ?? 0, percent, start, end: at });
      continue;
    }
    if (char === "\\") {
      const latexOp = LATEX.map(([regex, op]) => ({ found: matchAt(regex, text, at), op })).find((o) => o.found !== null);
      const noise = matchAt(FRAC, text, at) ?? matchAt(LATEX_NOISE, text, at);
      const length = latexOp?.found?.length ?? noise?.length ?? 1;
      if (latexOp) tokens.push({ kind: "op", op: latexOp.op, start: at, end: at + length });
      at += length;
      continue;
    }
    const word = matchAt(WORD, text, at);
    if (word !== null) {
      const start = at;
      at += word.length;
      const lower = word.toLowerCase();
      const value = numberWord(word);
      const op = WORD_OPS[lower];
      const divided = lower === "divided" && /^\s+by\b/.exec(text.slice(at));
      if (divided) at += divided[0].length;
      if (value !== null) tokens.push({ kind: "num", value, decimals: 0, percent: false, start, end: at });
      else if (divided) tokens.push({ kind: "op", op: "/", start, end: at });
      else if (op) tokens.push({ kind: "op", op, start, end: at });
      else if (lower === "equals") tokens.push({ kind: "eq", loose: false, start, end: at });
      else if (["is", "gives", "makes"].includes(lower)) tokens.push({ kind: "eq", loose: true, start, end: at });
      else tokens.push({ kind: "word", text: word, start, end: at });
      continue;
    }
    const start = at++;
    if (char === "*" && next === "*") at++; // bold
    else if (char === "}" && next === "{") {
      tokens.push({ kind: "close", start, end: at }, { kind: "op", op: "/", start, end: at }, { kind: "open", start: at, end: at + 1 });
      at++;
    } else if ("({".includes(char)) tokens.push({ kind: "open", start, end: at });
    else if (")}".includes(char)) tokens.push({ kind: "close", start, end: at });
    else if (char === "=") tokens.push({ kind: "eq", loose: false, start, end: at });
    else if ("²³".includes(char)) {
      const cm = tokens.at(-1);
      if (cm?.kind !== "word" || cm.text.length === 1) {
        tokens.push({ kind: "op", op: "^", start, end: at }, { kind: "num", value: char === "²" ? 2 : 3, decimals: 0, percent: false, start, end: at });
      }
    } else if ("+^".includes(char)) tokens.push({ kind: "op", op: char === "+" ? "+" : "^", start, end: at });
    else if ("×·∙⋅".includes(char) || (char === "*" && /[\s\d(]/.test(next) && /[\s\d)]/.test(text[start - 1] ?? ""))) tokens.push({ kind: "op", op: "*", start, end: at });
    else if ("÷/".includes(char)) tokens.push({ kind: "op", op: "/", start, end: at });
    else if ("-−–".includes(char)) tokens.push({ kind: "op", op: "-", start, end: at });
    else if (/[\s$_*°]/.test(char)) continue;
    else tokens.push({ kind: "stop", start, end: at });
  }
  return joinNumbers(tokens, text);
}

/** Joins mixed numbers ("1 7/12") and fraction words ("three quarters", "a half"). */
function joinNumbers(tokens: readonly Token[], text: string): Token[] {
  const out: Token[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const [a, b, c, d] = [tokens[i], tokens[i + 1], tokens[i + 2], tokens[i + 3]];
    if (!a) break;
    if (a.kind === "num" && b?.kind === "num" && c?.kind === "op" && c.op === "/" && d?.kind === "num" && /^ (?:and )?$/.test(text.slice(a.end, b.start)) && Number.isInteger(a.value) && b.value < d.value) {
      out.push({ ...a, value: a.value + b.value / d.value, end: d.end });
      i += 3;
      continue;
    }
    const part = b?.kind === "word" ? b.text.toLowerCase().replace(/(?<=th|rd|er)s$/, "") : "";
    const bottom = PARTS[part];
    if (a.kind === "num" && bottom && b) {
      out.push({ ...a, value: a.value / bottom, end: b.end });
      i++;
      continue;
    }
    if (a.kind === "word" && a.text.toLowerCase() === "half") {
      const before = out.at(-1);
      const and = tokens[i - 1];
      const beforeAnd = out.at(-2);
      const last = out.at(-3);
      // "three and a half"
      if (before?.kind === "word" && before.text.toLowerCase() === "a" && and === before && beforeAnd?.kind === "word" && beforeAnd.text.toLowerCase() === "and" && last?.kind === "num") {
        out.splice(-3, 3, { ...last, value: last.value + 0.5, end: a.end });
        continue;
      }
    }
    out.push(a);
  }
  return out;
}

/** Every value a text states, with fractions such as 19/12 read as one value. */
export function statedValues(text: string): Array<{ value: number; start: number; end: number }> {
  // Brackets are dropped so that \\frac{7}{2} reads like 7/2.
  const tokens = tokenize(text).filter((t) => t.kind !== "open" && t.kind !== "close");
  const values: Array<{ value: number; start: number; end: number }> = [];
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token?.kind !== "num") continue;
    const slash = tokens[i + 1];
    const bottom = tokens[i + 2];
    if (slash?.kind === "op" && slash.op === "/" && bottom?.kind === "num" && bottom.value !== 0 && /^\s?(?:\/|\}\{)?\s?$/.test(text.slice(token.end, bottom.start))) {
      values.push({ value: token.value / bottom.value, start: token.start, end: bottom.end });
      i += 2;
      continue;
    }
    values.push({ value: token.value, start: token.start, end: token.end });
  }
  return values;
}

export const near = (a: number, b: number): boolean => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
