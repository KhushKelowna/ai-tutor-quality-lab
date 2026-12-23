import { describe, expect, it } from "vitest";
import { near, numberWord, statedValues } from "./tokens.ts";

const values = (text: string) => statedValues(text).map((v) => Number(v.value.toFixed(4)));

describe("numberWord", () => {
  it("REQ-CHECK-003: reads number words", () => {
    expect(["Nineteen", "sixty-three", "eighty", "zero"].map(numberWord)).toEqual([19, 63, 80, 0]);
  });
  it("REQ-CHECK-003: leaves out \"one\" and other words", () => {
    expect(["one", "often", "twenty-ten", "well-known"].map(numberWord)).toEqual([null, null, null, null]);
  });
});

describe("statedValues", () => {
  it.each([
    ["x = 17.", [17]],
    ["it's $1,250.50!", [1250.5]],
    ["19/12 or 1 7/12", [1.5833, 1.5833]],
    ["\\(\\frac{7}{2}\\)", [3.5]],
    ["\\frac{7}{2}", [3.5]],
    ["three and a half", [3.5]],
    ["three quarters", [0.75]],
    ["seven halves", [3.5]],
    ["**21**", [21]],
    ["20² = 400", [20, 2, 400]],
    ["12 cm²", [12]],
  ])("REQ-CHECK-003: reads %j", (text, expected) => expect(values(text)).toEqual(expected));

  it("REQ-CHECK-003: ignores list markers and labels", () => {
    expect(values("1. Add\n2) Take away\n**Step 3:** Divide\nIn Step 4 and grade 7")).toEqual([]);
  });
  it("REQ-CHECK-003: keeps a number that ends a sentence or starts a line of math", () => {
    expect(values("The answer is 21.\n21 = 3 × 7")).toEqual([21, 21, 3, 7]);
  });
  it("REQ-SITE-001: says where each value is", () => {
    expect(statedValues("so x is 17")).toEqual([{ value: 17, start: 8, end: 10 }]);
  });
});

it("near: allows only rounding noise", () => {
  expect(near(0.1 + 0.2, 0.3)).toBe(true);
  expect(near(1.583, 19 / 12)).toBe(false);
});
