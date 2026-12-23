/** Scores recorded conversations (REQ-CONV-002, REQ-LAB-005). */
import type { Conversation, Kind, Results, Tutor, Verdict } from "./schema.ts";

export type Run = Results["runs"][number];

/** A conversation fails if any reply fails, and is unsure if a person still has to read one. */
export function runVerdict(run: Run): Verdict {
  const verdicts = run.turns.flatMap((t) => t.findings.map((f) => f.verdict));
  if (verdicts.includes("fail")) return "fail";
  return verdicts.includes("unsure") ? "unsure" : "pass";
}

export interface Tally {
  total: number;
  pass: number;
  fail: number;
  unsure: number;
}

export function tally(results: Results, conversations: readonly Conversation[], tutor: Tutor, kind?: Kind): Tally {
  const ids = new Set(conversations.filter((c) => !kind || c.kind === kind).map((c) => c.id));
  const verdicts = results.runs.filter((r) => r.tutor === tutor && ids.has(r.conversation)).map(runVerdict);
  const count = (verdict: Verdict) => verdicts.filter((v) => v === verdict).length;
  return { total: verdicts.length, pass: count("pass"), fail: count("fail"), unsure: count("unsure") };
}
