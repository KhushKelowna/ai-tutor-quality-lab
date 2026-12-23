/** Checks every data file (REQ-PROB, REQ-CONV, REQ-EXAM-001). */
import { dataErrors } from "../src/lib/data.ts";
import { loadConversations, loadExam, loadProblems } from "./load.ts";

const [problems, conversations, exam] = await Promise.all([loadProblems(), loadConversations(), loadExam()]);
const errors = dataErrors(problems, conversations, exam);
for (const error of errors) console.error(error);
if (errors.length > 0) process.exitCode = 1;
else console.log(`${problems.length} problems, ${conversations.length} conversations and ${exam.length} exam replies are valid.`);
