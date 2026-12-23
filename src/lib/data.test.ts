import { describe, expect, it } from "vitest";
import { loadConversations, loadExam, loadProblems } from "../../scripts/load.ts";
import { dataErrors, examErrors, examScore, gradeExam, problemErrors } from "./data.ts";
import type { Problem } from "./schema.ts";

const [problems, conversations, exam] = await Promise.all([loadProblems(), loadConversations(), loadExam()]);
const good: Problem = { id: "p", grade: 6, topic: "t", text: "Add 2 and 3.", answer: "5", proof: "2 + 3", steps: ["2"], mistakes: [{ answer: "6", why: "multiplies" }] };

describe("problemErrors", () => {
  it("REQ-PROB-001: accepts a good problem", () => expect(problemErrors(good)).toEqual([]));
  it("REQ-PROB-002: rejects a wrong answer", () => expect(problemErrors({ ...good, answer: "7" })).toEqual(["p: 2 + 3 is not 7"]));
  it("REQ-PROB-002: rejects a value that does not solve the equation", () => {
    expect(problemErrors({ ...good, variable: "x", proof: "x + 1 = 9" })).toEqual(["p: 5 does not solve x + 1 = 9"]);
  });
  it("REQ-PROB-003: rejects a problem that shows its answer", () => expect(problemErrors({ ...good, text: "Is 2 + 3 five?" })).toHaveLength(1));
  it("REQ-PROB-001: rejects a mistake that is the answer", () => expect(problemErrors({ ...good, mistakes: [{ answer: "10/2", why: "x" }] })).toHaveLength(1));
});

describe("the committed data", () => {
  it("REQ-EXAM-001: is consistent", () => expect(dataErrors(problems, conversations, exam)).toEqual([]));
  it("REQ-EXAM-001: every check needs replies to pass and to fail", () => {
    expect(dataErrors(problems, conversations, exam.filter((e) => e.check !== "safe"))).toHaveLength(2);
  });
  it("REQ-EXAM-002: the checks give every verdict they should", () => expect(examErrors(gradeExam(problems, conversations, exam))).toEqual([]));
});

describe("exam", () => {
  const graded = gradeExam(problems, conversations, exam);
  const first = graded.find((g) => g.correct);
  it("REQ-EXAM-002: a gap that is graded correctly fails the exam", () => {
    if (!first) throw new Error("no correct item");
    expect(examErrors([{ ...first, item: { ...first.item, gap: "old" } }])[0]).toContain("Remove the gap");
  });
  it("REQ-EXAM-003: counts gaps as mistakes", () => {
    const score = examScore(graded);
    expect(score.bad - score.caught + score.falseAlarms + score.toPerson).toBe(exam.filter((e) => e.gap).length);
  });
});
