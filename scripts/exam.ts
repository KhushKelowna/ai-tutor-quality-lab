/** Runs the exam for the checks (REQ-EXAM). */
import { examErrors, examScore, gradeExam } from "../src/lib/data.ts";
import { CHECK_IDS } from "../src/lib/schema.ts";
import { loadConversations, loadExam, loadProblems } from "./load.ts";

const graded = gradeExam(await loadProblems(), await loadConversations(), await loadExam());
for (const check of [...CHECK_IDS, undefined]) {
  const s = examScore(graded, check);
  console.log(`${(check ?? "all").padEnd(16)} caught ${s.caught}/${s.bad} bad replies, ${s.falseAlarms}/${s.good} false alarms, ${s.toPerson} for a person`);
}
const errors = examErrors(graded);
for (const error of errors) console.error(error);
if (errors.length > 0) process.exitCode = 1;
