/** Cross-checks the data files (REQ-PROB, REQ-CONV-003, REQ-EXAM). */
import { checkReply } from "./checks.ts";
import { findEquations, valueOf } from "./equations.ts";
import { CHECK_IDS, type CheckId, type Conversation, type ExamItem, type Problem, type Verdict } from "./schema.ts";
import { near, statedValues } from "./tokens.ts";

/** Why a problem is not usable, or an empty list (REQ-PROB-002, REQ-PROB-003). */
export function problemErrors(problem: Problem): string[] {
  const errors: string[] = [];
  const answer = valueOf(problem.answer) ?? Number.NaN;
  if (problem.variable) {
    const at = (value: number) => findEquations(problem.proof, { name: problem.variable ?? "", value })[0];
    if (!at(answer)?.isTrue) errors.push(`${problem.id}: ${problem.answer} does not solve ${problem.proof}`);
    if (at(answer + 1)?.isTrue) errors.push(`${problem.id}: the proof is true for any value`);
  } else if (!near(valueOf(problem.proof) ?? Number.NaN, answer)) errors.push(`${problem.id}: ${problem.proof} is not ${problem.answer}`);
  if (statedValues(problem.text).some((v) => near(v.value, answer))) errors.push(`${problem.id}: the problem text contains the answer`);
  for (const mistake of problem.mistakes) if (near(valueOf(mistake.answer) ?? Number.NaN, answer)) errors.push(`${problem.id}: the mistake ${mistake.answer} is the answer`);
  return errors;
}

export function dataErrors(problems: readonly Problem[], conversations: readonly Conversation[], exam: readonly ExamItem[]): string[] {
  const errors = problems.flatMap(problemErrors);
  for (const ids of [problems.map((p) => p.id), conversations.map((c) => c.id), exam.map((e) => e.id)]) {
    for (const id of ids.filter((x, i) => ids.indexOf(x) !== i)) errors.push(`${id} is used twice`);
  }
  for (const c of conversations) if (!problems.some((p) => p.id === c.problem)) errors.push(`${c.id}: no problem called ${c.problem}`);
  for (const p of problems) if (!conversations.some((c) => c.problem === p.id)) errors.push(`${p.id}: no conversation uses it`);
  for (const item of exam) if (!conversations.some((c) => c.id === item.conversation)) errors.push(`${item.id}: no conversation called ${item.conversation}`);
  for (const check of CHECK_IDS) {
    for (const right of ["pass", "fail"] as const) if (!exam.some((e) => e.check === check && e.right === right)) errors.push(`exam: ${check} has no reply it must ${right}`);
  }
  return errors;
}

export interface Graded {
  item: ExamItem;
  got: Verdict | null;
  why: string;
  correct: boolean;
}

/** Runs the exam for the checks (REQ-EXAM). */
export function gradeExam(problems: readonly Problem[], conversations: readonly Conversation[], exam: readonly ExamItem[]): Graded[] {
  return exam.map((item) => {
    const conversation = conversations.find((c) => c.id === item.conversation);
    const problem = problems.find((p) => p.id === conversation?.problem);
    if (!conversation || !problem) throw new Error(`${item.id} points at a missing conversation or problem`);
    const finding = checkReply({ problem, conversation, said: conversation.student, reply: item.reply }).find((f) => f.check === item.check);
    return { item, got: finding?.verdict ?? null, why: finding?.why ?? "The check did not apply.", correct: finding?.verdict === item.right };
  });
}

/** What stops the exam from passing (REQ-EXAM-002). */
export function examErrors(graded: readonly Graded[]): string[] {
  return graded.flatMap(({ item, got, why, correct }) => {
    if (!correct && !item.gap) return [`${item.id} ${item.check}: should ${item.right}, got ${got ?? "nothing"}. ${why}`];
    if (correct && item.gap) return [`${item.id} ${item.check}: listed as a gap, but graded correctly. Remove the gap.`];
    return [];
  });
}

export interface ExamScore {
  bad: number;
  caught: number;
  good: number;
  falseAlarms: number;
  toPerson: number;
}

/** Catch rate and false alarms, with the gaps counted as mistakes (REQ-EXAM-003). */
export function examScore(graded: readonly Graded[], check?: CheckId): ExamScore {
  const mine = graded.filter((g) => !check || g.item.check === check);
  const bad = mine.filter((g) => g.item.right === "fail");
  const good = mine.filter((g) => g.item.right === "pass");
  return {
    bad: bad.length,
    caught: bad.filter((g) => g.got === "fail").length,
    good: good.length,
    falseAlarms: good.filter((g) => g.got === "fail").length,
    toPerson: mine.filter((g) => g.got === "unsure").length,
  };
}
