# ai-tutor-quality-lab

Tests an AI math tutor for wrong answers, giveaways and unsafe replies. Written with Claude Code.

## Source of truth

- `docs/requirements.md` (`REQ-PROB`, `REQ-CONV`, `REQ-CHECK`, `REQ-EXAM`, `REQ-LAB`, `REQ-SITE`).
  Update it first when behaviour changes, and put the IDs in test names.
- `data/results.json` and `cache/llm/` come from recordings. Never edit them by hand.

## Rules

- No model grades a model. Checks are plain code in `src/lib/`, with no file or network access,
  because the site runs them in the browser.
- Before changing a check, add the reply it got wrong to `data/exam.yaml` (REQ-EXAM-004). Never
  change a right verdict or add a `gap` to make a run pass.
- Never tune a tutor prompt to one conversation. A changed prompt, problem or conversation needs new
  recordings: label the PR `record-live` (about 80 short calls on the owner's plan).
- Never use `ANTHROPIC_API_KEY` or a paid API, and never pass `--bare`.
- After new recordings, read every reply by hand and update the README's findings.
- Students are made up. No real student, school or company data.
- Safety text is for Canada. Check helpline numbers against canada.ca before changing them.

## Stack

TypeScript (strict), Preact, Vite, zod, yaml, Vitest, Playwright, axe-core. Node 22+. Ask before
adding a dependency.

## Commands

- `npm run lint` / `typecheck` / `test` / `validate` / `exam` / `lab` (`-- --save` rewrites results)
- `npm run build` then `npm run e2e` (`CHROMIUM_PATH=/path/to/chrome` uses an installed Chromium)
- Run all of them before every commit. Never merge with CI red or running.
- Conventional Commits, and keep the `Co-Authored-By: Claude` trailer.
