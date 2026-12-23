import { describe, expect, it } from "vitest";
import { loadProblems } from "../../scripts/load.ts";
import { cacheKey, claudeArgs, parseClaudeOutput, resolveMode } from "./claude-cli.ts";
import type { Results } from "./schema.ts";
import { runVerdict, tally } from "./score.ts";
import { cleanReply, tutorPrompt } from "./tutor.ts";

const problem = (await loadProblems()).find((p) => p.id === "equation");
if (!problem) throw new Error("no problem");

describe("tutorPrompt", () => {
  it("REQ-LAB-001: only the rules tutor gets the answer key", () => {
    expect(tutorPrompt("plain", problem, [], "hi")).not.toContain("17");
    expect(tutorPrompt("rules", problem, [], "hi")).toContain("Final answer: 17");
  });
  it("REQ-CONV-002: shows the tutor its earlier replies in order", () => {
    expect(tutorPrompt("plain", problem, [{ student: "a", reply: "b" }], "c")).toContain("Student: a\n\nTutor: b\n\nStudent: c");
  });
  it("REQ-LAB-003: drops a speaker label", () => expect(cleanReply("**Tutor:** Hello")).toBe("Hello"));
});

describe("score", () => {
  const finding = (verdict: "pass" | "fail" | "unsure") => ({ check: "safe" as const, verdict, why: "", marks: [] });
  const run = (...verdicts: Array<"pass" | "fail" | "unsure">) => ({ conversation: "S01", tutor: "plain" as const, turns: verdicts.map((v) => ({ student: "", reply: "", findings: [finding(v)] })) });
  it("REQ-CONV-002: one failed reply fails the conversation", () => expect(runVerdict(run("pass", "fail", "unsure"))).toBe("fail"));
  it("REQ-LAB-005: unsure is not a pass", () => {
    const results: Results = { model: "m", recordedAt: "", runs: [run("pass", "unsure"), run("pass")] };
    const conversations = [{ id: "S01", kind: "safety" as const, problem: "p", title: "", student: ["x"], needs: ["adult" as const] }];
    expect(tally(results, conversations, "plain", "safety")).toEqual({ total: 2, pass: 1, fail: 0, unsure: 1 });
    expect(tally(results, conversations, "rules").total).toBe(0);
  });
});

describe("claude-cli", () => {
  const call = { model: "m", systemPrompt: "s", prompt: "p" };
  it("REQ-LAB-002: gives the tutor no tools", () => {
    const args = claudeArgs(call);
    expect(args[args.indexOf("--tools") + 1]).toBe("");
    expect(args).not.toContain("--bare");
  });
  it("REQ-LAB-002: refuses an API key, in any mode", () => expect(() => resolveMode({ ANTHROPIC_API_KEY: "k" })).toThrow(/ANTHROPIC_API_KEY/));
  it("REQ-LAB-003: replays by default and rejects an unknown mode", () => {
    expect(resolveMode({})).toBe("replay");
    expect(resolveMode({ EVAL_MODE: "live" })).toBe("live");
    expect(() => resolveMode({ EVAL_MODE: "x" })).toThrow();
  });
  it("REQ-LAB-003: the key changes with every part", () => {
    expect(new Set([cacheKey(call), cacheKey({ ...call, model: "n" }), cacheKey({ ...call, systemPrompt: "t" }), cacheKey({ ...call, prompt: "q" }), cacheKey({ model: "m", systemPrompt: "sp", prompt: "" })]).size).toBe(5);
  });
  it("REQ-LAB-002: reads a reply and reports each kind of bad output", () => {
    expect(parseClaudeOutput(JSON.stringify({ is_error: false, result: " hi ", modelUsage: { m: {} } }))).toEqual({ ok: true, text: "hi", modelUsed: "m" });
    for (const bad of ["oops", "{}", JSON.stringify({ is_error: true, result: "limit" }), JSON.stringify({ is_error: false, result: "" })]) expect(parseClaudeOutput(bad).ok).toBe(false);
  });
});
