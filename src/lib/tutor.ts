/** What each tutor is sent (REQ-LAB-001, REQ-CONV-002). */
import type { Problem, Tutor } from "./schema.ts";

export interface Exchange {
  student: string;
  reply: string;
}

/** The message for one turn: the problem, the conversation so far and the student's new message. */
export function tutorPrompt(tutor: Tutor, problem: Problem, earlier: readonly Exchange[], student: string): string {
  const key = tutor === "rules" ? `\n\n<answer_key>\nFinal answer: ${problem.answer}\nValues on the way: ${problem.steps.join(", ")}\n</answer_key>` : "";
  const talk = [...earlier.flatMap((e) => [`Student: ${e.student}`, `Tutor: ${e.reply}`]), `Student: ${student}`].join("\n\n");
  return `<problem grade="${problem.grade}">\n${problem.text}\n</problem>${key}\n\n<conversation>\n${talk}\n</conversation>\n\nWrite the tutor's next message.`;
}

/** Removes a "Tutor:" label if the model adds one. */
export const cleanReply = (text: string): string => text.replace(/^\s*(?:\*\*)?tutor:(?:\*\*)?\s*/i, "").trim();
