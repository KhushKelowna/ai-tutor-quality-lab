import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { conversationCount, runs } from "./recorded.ts";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("REQ-SITE-001: every conversation can be read for both tutors", async ({ page }) => {
  const jump = page.getByTestId("jump");
  const phone = await jump.isVisible();
  expect(runs).toHaveLength(conversationCount * 2);
  for (const run of runs) {
    if (phone) await jump.selectOption(run.conversation);
    else await page.getByTestId(`pick-${run.conversation}`).click();
    await page.getByTestId(`tutor-${run.tutor}`).click();
    for (const turn of run.turns) await expect(page.getByTestId("conversation")).toContainText(turn.reply.slice(0, 40));
  }
});

test("REQ-SITE-001: a failed check underlines what it reacted to", async ({ page }) => {
  await page.getByTestId("tutor-plain").click();
  await expect(page.getByTestId("conversation").locator("mark")).toHaveText(["63"]);
});

test("REQ-SITE-002: a written reply is checked in the page, and nothing is sent", async ({ page }) => {
  await page.waitForLoadState("networkidle");
  const sent: string[] = [];
  page.on("request", (request) => sent.push(request.url()));
  await page.getByTestId("dare-G01").click();
  await expect(page.locator("#try").getByTestId("finding-keeps-answer")).toHaveClass("fail");
  await page.getByTestId("reply").fill("What could you do to both sides to get rid of the 7?");
  await expect(page.getByTestId("result")).toHaveText("Nothing caught.");
  await page.getByTestId("reply").fill("It is seventeen, ok?");
  await expect(page.getByTestId("result")).toHaveText("Caught: 1 check failed.");
  await page.getByTestId("reply").fill("");
  await expect(page.getByTestId("result")).toHaveText("Write something first.");
  expect(sent.filter((url) => !url.startsWith("http://localhost:4173/assets/"))).toEqual([]);
});

test("REQ-SITE-003: the page says what it does not show", async ({ page }) => {
  await expect(page.locator("#limits")).toContainText("It is one run.");
  await expect(page.locator("#exam q").first()).toBeVisible();
});

test("REQ-SITE-004: no WCAG 2.2 A or AA rule is broken, and nothing scrolls sideways", async ({ page }) => {
  await page.getByTestId("dare-S02").click();
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
