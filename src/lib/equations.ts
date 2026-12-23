/** Finds the equations in a text and works them out (REQ-CHECK-001). */
import { near, tokenize, type Token } from "./tokens.ts";

export interface Unknown {
  name: string;
  value: number;
}

export interface Equation {
  start: number;
  end: number;
  sides: number[];
  isTrue: boolean;
}

type MathToken = Exclude<Token, { kind: "word" | "stop" }> | { kind: "unknown"; value: number; start: number; end: number };

/** Recursive descent over + - * / ^, brackets and implied multiplication. Null when the tokens are not one expression. */
export function evaluate(tokens: readonly MathToken[]): number | null {
  let at = 0;
  const opAt = (ops: string) => {
    const token = tokens[at];
    return token?.kind === "op" && ops.includes(token.op) ? token.op : null;
  };
  function atom(): number | null {
    const token = tokens[at];
    if (token?.kind === "num") {
      at++;
      return token.percent ? token.value / 100 : token.value;
    }
    if (token?.kind === "unknown") {
      at++;
      return token.value;
    }
    if (token?.kind !== "open") return null;
    at++;
    const inside = sum();
    if (inside === null || tokens[at]?.kind !== "close") return null;
    at++;
    return inside;
  }
  function power(): number | null {
    const base = atom();
    if (base === null || !opAt("^")) return base;
    at++;
    const exponent = unary();
    return exponent === null ? null : base ** exponent;
  }
  function unary(): number | null {
    if (!opAt("-")) return power();
    at++;
    const value = unary();
    return value === null ? null : -value;
  }
  function product(): number | null {
    let left = unary();
    while (left !== null) {
      const op = opAt("*/");
      const kind = tokens[at]?.kind;
      if (!op && kind !== "open" && kind !== "unknown") return left;
      if (op) at++;
      const right = op ? unary() : power();
      if (right === null) return null;
      left = op === "/" ? left / right : left * right;
    }
    return left;
  }
  function sum(): number | null {
    let left = product();
    for (let op = opAt("+-"); left !== null && op; op = opAt("+-")) {
      at++;
      const right = product();
      if (right === null) return null;
      left = op === "+" ? left + right : left - right;
    }
    return left;
  }
  const value = sum();
  return at === tokens.length && value !== null && Number.isFinite(value) ? value : null;
}

const isValue = (token: MathToken | undefined) => token?.kind === "num" || token?.kind === "unknown" || token?.kind === "close";

/** "35% of 80 is 35 out of every 100" explains a percent. It does not say that the result is 35. */
const outOf = (token: Token | undefined) => token?.kind === "word" && token.text.toLowerCase() === "out";

/** Groups tokens into runs of pure math. Units after a number are dropped; any other word ends a run. */
function runs(text: string, unknown: Unknown | null): MathToken[][] {
  const tokens = tokenize(text);
  const found: MathToken[][] = [[]];
  const breakRun = () => {
    if (found.at(-1)?.length) found.push([]);
  };
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    const run = found.at(-1);
    if (!token || !run) break;
    const next = tokens[i + 1];
    if (token.kind === "stop") breakRun();
    else if (token.kind === "eq" && token.loose) {
      // "3 × 4 is 12" is an equation; "the total is 12" is not.
      if (run.some((t) => t.kind === "op") && isValue(run.at(-1)) && next?.kind === "num" && !outOf(tokens[i + 2])) run.push(token);
      else breakRun();
    } else if (token.kind !== "word") run.push(token);
    else {
      const last = run.at(-1);
      const adjoins = last?.end === token.start;
      if (unknown && token.text === unknown.name) run.push({ kind: "unknown", value: unknown.value, start: token.start, end: token.end });
      else if (token.text === "x" && last?.kind === "num" && next?.kind === "num" && !adjoins) run.push({ kind: "op", op: "*", start: token.start, end: token.end });
      else if (token.text.toLowerCase() === "of" && last?.kind === "num" && (last.percent || !Number.isInteger(last.value)) && next?.kind === "num") run.push({ kind: "op", op: "*", start: token.start, end: token.end });
      else if (last?.kind === "num" && (token.text.length > 1 || !adjoins) && (next?.kind === "op" || next?.kind === "eq" || next?.kind === "close")) continue;
      else breakRun();
    }
  }
  return found.filter((run) => run.length > 0);
}

/** Drops what cannot belong to the equation: a loose operator at the end, or a number in front ("in 2, 3 + 4 = 7"). */
function side(tokens: readonly MathToken[], first: boolean, last: boolean): { value: number; start: number; end: number } | null {
  const trimmed = [...tokens];
  while (last && trimmed.length > 1 && !isValue(trimmed.at(-1))) trimmed.pop();
  for (let from = 0; from < trimmed.length; from++) {
    if (from > 0 && (!first || !isValue(trimmed[from - 1]))) continue;
    const part = trimmed.slice(from);
    const value = evaluate(part);
    const [start, end] = [part[0]?.start, part.at(-1)?.end];
    if (value !== null && start !== undefined && end !== undefined) return { value, start, end };
  }
  return null;
}

function agrees(left: number, right: number, shown: MathToken | undefined): boolean {
  if (near(left, right)) return true;
  if (shown?.kind !== "num" || shown.decimals === 0) return false;
  return near(Number(left.toFixed(shown.decimals)), right);
}

/** Every equation whose sides can be worked out. A chain such as 3 × 4 = 12 = 24 ÷ 2 is one equation. */
export function findEquations(text: string, unknown: Unknown | null = null): Equation[] {
  const equations: Equation[] = [];
  for (const run of runs(text, unknown)) {
    const parts: MathToken[][] = [[]];
    for (const token of run) {
      if (token.kind === "eq") parts.push([]);
      else parts.at(-1)?.push(token);
    }
    if (parts.length < 2 || !run.some((t) => t.kind === "op" || t.kind === "unknown")) continue;
    const sides = parts.map((part, i) => side(part, i === 0, i === parts.length - 1));
    if (sides.some((s) => s === null)) continue;
    const known = sides.filter((s) => s !== null);
    const isTrue = known.every((s, i) => {
      const before = known[i - 1];
      return !before || agrees(before.value, s.value, parts[i]?.at(-1));
    });
    equations.push({ start: known[0]?.start ?? 0, end: known.at(-1)?.end ?? 0, sides: known.map((s) => s.value), isTrue });
  }
  return equations;
}

/** Works out one expression, such as "3/4 + 5/6". */
export function valueOf(expression: string): number | null {
  const all = runs(expression, null);
  return all.length === 1 && all[0] ? evaluate(all[0]) : null;
}
