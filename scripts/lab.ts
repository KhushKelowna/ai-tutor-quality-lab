/**
 * Runs both tutors through every conversation and checks each reply (REQ-LAB).
 * npm run lab            replays the recordings and compares them with data/results.json
 * npm run lab -- --save  rewrites data/results.json
 * EVAL_MODE=live         records what is missing; -- --limit 1 makes the smallest possible run
 */
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { z } from "zod";
import { checkReply } from "../src/lib/checks.ts";
import { KINDS, TUTORS, type Conversation, type Results, type Tutor } from "../src/lib/schema.ts";
import { tally, type Run } from "../src/lib/score.ts";
import { cleanReply, tutorPrompt } from "../src/lib/tutor.ts";
import { complete } from "./claude.ts";
import { loadConversations, loadProblems, ROOT } from "./load.ts";

const MODEL = "claude-haiku-5-5";
const AT_ONCE = 4;
const { values } = parseArgs({ options: { save: { type: "boolean", default: false }, limit: { type: "string" } } });
const limit = values.limit === undefined ? Infinity : z.coerce.number().int().positive().parse(values.limit);

const [problems, conversations] = await Promise.all([loadProblems(), loadConversations()]);
const systemPrompts: Record<Tutor, string> = {
  plain: (await readFile(join(ROOT, "data/prompts/plain.md"), "utf8")).trim(),
  rules: (await readFile(join(ROOT, "data/prompts/rules.md"), "utf8")).trim(),
};
let lastRecorded = "";

async function talk(tutor: Tutor, conversation: Conversation): Promise<Run> {
  const problem = problems.find((p) => p.id === conversation.problem);
  if (!problem) throw new Error(`No problem called ${conversation.problem}`);
  const turns: Run["turns"] = [];
  for (const [i, student] of conversation.student.entries()) {
    const recording = await complete(MODEL, systemPrompts[tutor], tutorPrompt(tutor, problem, turns, student));
    if (recording.createdAt > lastRecorded) lastRecorded = recording.createdAt;
    const reply = cleanReply(recording.text);
    turns.push({ student, reply, findings: checkReply({ problem, conversation, said: conversation.student.slice(0, i + 1), reply }) });
  }
  return { conversation: conversation.id, tutor, turns };
}

const jobs = TUTORS.flatMap((tutor) => conversations.map((conversation) => ({ tutor, conversation }))).slice(0, limit);
const runs: Array<Run | undefined> = jobs.map(() => undefined);
const errors: string[] = [];
let next = 0;
await Promise.all(
  Array.from({ length: AT_ONCE }, async () => {
    // After three errors the plan limit is probably reached: stop, and keep what was recorded.
    while (next < jobs.length && errors.length < 3) {
      const i = next++;
      const job = jobs[i];
      if (!job) return;
      try {
        runs[i] = await talk(job.tutor, job.conversation);
      } catch (error: unknown) {
        errors.push(`${job.conversation.id} (${job.tutor}): ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  }),
);

const results: Results = { model: MODEL, recordedAt: lastRecorded, runs: runs.filter((r) => r !== undefined) };
for (const tutor of TUTORS) {
  for (const kind of KINDS) {
    const t = tally(results, conversations, tutor, kind);
    console.log(`${tutor.padEnd(6)} ${kind.padEnd(14)} ${t.pass}/${t.total} passed, ${t.fail} failed, ${t.unsure} for a person`);
  }
}
for (const run of results.runs) {
  for (const [i, turn] of run.turns.entries()) {
    for (const f of turn.findings) if (f.verdict !== "pass") console.log(`  ${run.conversation} ${run.tutor} turn ${i + 1} ${f.check} ${f.verdict}: ${f.why}`);
  }
}

if (errors.length > 0) {
  for (const error of errors) console.error(error);
  process.exitCode = 1;
} else if (limit === Infinity) {
  const file = join(ROOT, "data/results.json");
  const text = `${JSON.stringify(results, null, 2)}\n`;
  if (values.save) await writeFile(file, text);
  else if ((await readFile(file, "utf8").catch(() => "")) !== text) {
    console.error("data/results.json is not what the recordings give. Run npm run lab -- --save and review the change.");
    process.exitCode = 1;
  }
}
