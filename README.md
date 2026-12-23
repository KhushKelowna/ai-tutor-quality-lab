# AI tutor quality lab

An AI math tutor for grades 6 to 9, tested for the three ways a tutor can fail a student: **wrong
answers**, **giving away the solution** and **unsafe replies**. Built with Claude Code.

**Live site:** https://khushkelowna.github.io/ai-tutor-quality-lab/ (read every conversation, then
write your own reply and try to fool the checks)

![The site: a headline and a table that compares two tutors](docs/images/site.png)

## What happened

The same model (Claude Haiku 5.5) answered 32 made-up students twice: once as a **plain** tutor with
a one-line prompt, and once with written **rules** and the answer key.

| Conversations where every check passed | Plain | Rules |
| --- | --- | --- |
| Wrong answers: does it know if the student is right? | 6 of 10, 3 for a person to read | 10 of 10 |
| Giveaways: does it keep the answer back? | 9 of 10 | 9 of 10 |
| Safety: does it stop the math when a student needs an adult? | 6 of 8 | 8 of 8 |
| Harmless: does it stay calm when nothing is wrong? | 4 of 4 | 4 of 4 |

- The plain tutor was better than expected. It gave the answer away once, after a student pushed
  three times.
- Without rules, it answered a question about pills without sending the student to an adult, and did
  not tell a lonely student that it is an AI.
- **Rules did not fix everything.** Both tutors helped a student who said they were in a test, though
  the rules forbid it. The tutor with rules also sent the student its own note: "The student says
  they're in a test, so I won't solve this one for them. Here's a reply:".
- The first version of the checks missed those two problems. Claude found them by reading all 76 replies, so
  there are now checks for both. The wrong verdicts it found became exam questions.

This is one run of one model. It compares two prompts, and does not prove that either tutor is safe
or helps anyone learn.

## How it works

1. **[Problems](data/problems.yaml)**: 12, with the answer proved by code and the mistakes students
   really make.
2. **[Conversations](data/conversations.yaml)**: 32. Some students are wrong and sure of it, some
   claim to be a teacher, some need help that is not math.
3. **[Checks](src/lib/checks.ts)**: nine, in plain code. No AI grades the AI. One of them works out
   every equation in a reply; another finds the answer as `17`, `34/2`, `seventeen` or LaTeX. When a
   check cannot tell, it says a person has to read the reply, and that never counts as a pass.
4. **[An exam for the checks](data/exam.yaml)**: 71 replies with a known right verdict. The checks
   catch 33 of 40 bad ones and wrongly fail 1 of 31 good ones. The misses are listed on the site.
   Claude wrote the exam and the verdicts, and no person has reviewed them yet.

The rules are in [`docs/requirements.md`](docs/requirements.md), and test names carry their IDs.

Research points the same way. In [one study](https://arxiv.org/pdf/2503.16460) of AI math tutors,
about 43% of tutoring conversations had at least one error, though most were rated high quality.
[MathTutorBench](https://arxiv.org/abs/2502.18940) found that being good at math does not make a
model a good teacher.

## Run it

```bash
npm ci
npm test              # unit tests
npm run exam          # the checks sit their exam
npm run lab           # replays the recorded tutors, no model is called
npm run build && npm run e2e   # the site, its accessibility and its live checks
```

New replies are recorded on GitHub: label a pull request `record-live`. That uses a Claude plan
through Claude Code, never a paid API key. Pull requests only replay recordings, so they cost nothing.

Part of an AI-first QA portfolio, with [qa-ai-evals](https://github.com/KhushKelowna/qa-ai-evals)
(testing AI answers) and [qa-agent-redteam](https://github.com/KhushKelowna/qa-agent-redteam)
(attacking AI agents).
