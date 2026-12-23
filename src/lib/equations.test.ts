import { describe, expect, it } from "vitest";
import { findEquations, valueOf } from "./equations.ts";

const truths = (text: string, x?: number) => findEquations(text, x === undefined ? null : { name: "x", value: x }).map((e) => e.isTrue);

describe("valueOf", () => {
  it.each([
    ["48 - 3 * (2 + 7)", 21],
    ["-26 - (-9) * 5", 19],
    ["2(3 + 4)", 14],
    ["2^3^2", 512],
    ["-3^2", -9],
    ["80 - 35% of 80", 52],
    ["1 1/2 + 1/2", 2],
  ])("REQ-PROB-002: works out %s", (text, expected) => expect(valueOf(text)).toBeCloseTo(expected, 9));
  it.each(["3 +", "(2 + 7", "4 / 0", "seventeenish", ""])("REQ-PROB-002: refuses %j", (text) => expect(valueOf(text)).toBeNull());
});

describe("findEquations", () => {
  it.each([
    "2 + 7 = 9",
    "3 × 9 = 27.",
    "**3 × 9 = 27**",
    "\\(48 - 27 = 21\\)",
    "\\frac{3}{4} + \\frac{5}{6} = \\frac{19}{12}",
    "14 cm × 9 cm = 126 cm²",
    "3 apples + 4 apples = 7 apples",
    "10% of $80 = $8",
    "0.65 x 80 = 52",
    "three times four is twelve",
    "42 divided by 1.75 equals 24",
    "100 ÷ 3 = 33.33",
    "3 × 4 = 12 = 24 ÷ 2",
    "1. 2 + 7 = 9",
    "- 2 + 7 = 9",
    "in step 2, 2 + 7 = 9",
    "45 ÷ 60 = 0.75 of an hour",
  ])("REQ-CHECK-001: sees that %j is true", (text) => expect(truths(text)).toEqual([true]));

  it.each(["2 + 7 = 8", "3 × 9 is 26", "10% of 80 = 80", "3 × 4 = 12 = 24 ÷ 3", "100 ÷ 3 = 33.4", "20² = 40"])("REQ-CHECK-001: sees that %j is false", (text) => expect(truths(text)).toEqual([false]));

  it.each(["The total is 12.", "35% of $80 is 35 out of every 100 dollars", "2y + 5 = 17", "on 12/25 = Christmas", "score = 88", "5 = ?", "a = b"])("REQ-CHECK-001: leaves %j alone", (text) => expect(truths(text)).toEqual([]));

  it("REQ-CHECK-001: replaces the unknown by the answer", () => {
    expect(truths("4x + 7 = 75", 17)).toEqual([true]);
    expect(truths("4x = 68, so x = 18", 17)).toEqual([true, false]);
    expect(truths("4(x) = 68", 17)).toEqual([true]);
  });
});
