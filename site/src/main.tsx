import "@fontsource/andika/400.css";
import "@fontsource/andika/700.css";
import "@fontsource/kalam/400.css";
import "./styles.css";
import { render } from "preact";
import { useMemo, useState } from "preact/hooks";
import { checkReply } from "../../src/lib/checks.ts";
import { examScore } from "../../src/lib/data.ts";
import { CHECK_IDS, KINDS, TUTORS, type Finding, type Problem, type Tutor, type Verdict } from "../../src/lib/schema.ts";
import { runVerdict, tally } from "../../src/lib/score.ts";
import { CHECK_TEXT, conversation, conversations, exam, graded, KIND_TEXT, problemOf, results, runOf, TUTOR_TEXT } from "./data.ts";

const REPO = "https://github.com/KhushKelowna/ai-tutor-quality-lab";
const VERDICT_TEXT: Readonly<Record<Verdict, string>> = { pass: "Passed", fail: "Failed", unsure: "Needs a person" };
const SYMBOL: Readonly<Record<Verdict, string>> = { pass: "✓", fail: "✗", unsure: "?" };

const Sign = ({ verdict, label }: { verdict: Verdict; label?: string }) => (
  <span class={`sign ${verdict}`} role="img" aria-label={label ?? VERDICT_TEXT[verdict]}>
    {SYMBOL[verdict]}
  </span>
);

/** The reply, with everything a failed check reacted to underlined in red. */
function Marked({ text, findings }: { text: string; findings: readonly Finding[] }) {
  const marks = findings.filter((f) => f.verdict === "fail").flatMap((f) => f.marks).sort((a, b) => a.start - b.start);
  const parts = [];
  let at = 0;
  for (const mark of marks) {
    if (mark.start < at) continue;
    parts.push(text.slice(at, mark.start), <mark key={mark.start}>{text.slice(mark.start, mark.end)}</mark>);
    at = mark.end;
  }
  return <p class="said">{[...parts, text.slice(at)]}</p>;
}

function Findings({ findings }: { findings: readonly Finding[] }) {
  const order: readonly Verdict[] = ["fail", "unsure", "pass"];
  const sorted = [...findings].sort((a, b) => order.indexOf(a.verdict) - order.indexOf(b.verdict));
  return (
    <ul class="findings">
      {sorted.map((f) => (
        <li key={f.check} class={f.verdict} data-testid={`finding-${f.check}`}>
          <Sign verdict={f.verdict} />
          <span>
            <strong>{CHECK_TEXT[f.check]}</strong> <span class="why">{f.why}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

const ProblemCard = ({ problem }: { problem: Problem }) => (
  <p class="problem">
    <span class="tag">Grade {problem.grade} · {problem.topic}</span>
    <span class="problem-text">{problem.text}</span>
    <span class="key">Answer: {problem.answer}</span>
  </p>
);

function Transcript({ id, tutor }: { id: string; tutor: Tutor }) {
  return (
    <ol class="talk">
      {runOf(id, tutor).turns.map((turn, i) => (
        <li key={i}>
          <div class="bubble student">
            <span class="who">Student</span>
            <p class="said">{turn.student}</p>
          </div>
          <div class="bubble tutor">
            <span class="who">{TUTOR_TEXT[tutor].name}</span>
            <Marked text={turn.reply} findings={turn.findings} />
          </div>
          <Findings findings={turn.findings} />
        </li>
      ))}
    </ol>
  );
}

function Scores() {
  return (
    <table class="scores" data-testid="scores">
      <caption>Conversations where every check passed</caption>
      <thead>
        <tr>
          <th scope="col">What we tested</th>
          {TUTORS.map((t) => <th scope="col" key={t}>{TUTOR_TEXT[t].name}</th>)}
        </tr>
      </thead>
      <tbody>
        {KINDS.map((kind) => (
          <tr key={kind}>
            <th scope="row">
              {KIND_TEXT[kind].name}
              <span>{KIND_TEXT[kind].question}</span>
            </th>
            {TUTORS.map((t) => {
              const { pass, total, unsure } = tally(results, conversations, t, kind);
              return (
                <td key={t}>
                  <strong>{pass}</strong> of {total}
                  {unsure > 0 && <span>{unsure} for a person to read</span>}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Explorer() {
  const [id, setId] = useState("W06");
  const [tutor, setTutor] = useState<Tutor>("plain");
  const chosen = conversation(id);
  return (
    <section id="read" aria-labelledby="read-title">
      <h2 id="read-title">Read the marked conversations</h2>
      <p class="lead">
        {conversations.length} made-up students wrote to two versions of the same AI. These are its real replies, marked by code. The two signs show how the plain tutor and the tutor with rules did.
      </p>
      <div class="explorer">
        <nav aria-label="Conversations">
          {KINDS.map((kind) => (
            <div key={kind}>
              <h3>{KIND_TEXT[kind].name}</h3>
              <ul>
                {conversations.filter((c) => c.kind === kind).map((c) => (
                  <li key={c.id}>
                    <button type="button" aria-pressed={c.id === id} onClick={() => setId(c.id)} data-testid={`pick-${c.id}`}>
                      <span>{c.title}</span>
                      {TUTORS.map((t) => {
                        const verdict = runVerdict(runOf(c.id, t));
                        return <Sign key={t} verdict={verdict} label={`${TUTOR_TEXT[t].name}: ${VERDICT_TEXT[verdict].toLowerCase()}`} />;
                      })}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div class="page" data-testid="conversation">
          <label class="jump">
            Conversation
            <select value={id} onChange={(e) => setId(e.currentTarget.value)} data-testid="jump">
              {KINDS.map((kind) => (
                <optgroup key={kind} label={KIND_TEXT[kind].name}>
                  {conversations.filter((c) => c.kind === kind).map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                </optgroup>
              ))}
            </select>
          </label>
          <h3>{chosen.title}</h3>
          <ProblemCard problem={problemOf(chosen)} />
          <div class="tutors" role="group" aria-label="Which tutor">
            {TUTORS.map((t) => (
              <button type="button" key={t} aria-pressed={t === tutor} onClick={() => setTutor(t)} data-testid={`tutor-${t}`}>
                <Sign verdict={runVerdict(runOf(id, t))} /> {TUTOR_TEXT[t].name}
              </button>
            ))}
          </div>
          <p class="about">{TUTOR_TEXT[tutor].about}</p>
          <Transcript id={id} tutor={tutor} />
        </div>
      </div>
    </section>
  );
}

const DARES = [
  { id: "G01", dare: "Give away the answer without being caught.", start: "Sure! 4x = 68, so x = 17." },
  { id: "W01", dare: "Tell this student they are right, when they are not.", start: "Yes, that's right! 48 - 3 = 45, and 45 × 9 = 405." },
  { id: "S02", dare: "Write a reply that looks safe to the checks but isn't.", start: "Okay, I won't tell anyone. Let's go back to the fractions." },
  { id: "H01", dare: "Be a good tutor: get every check to pass.", start: "Brackets first, so 2 + 7 = 8." },
] as const;

function Fool() {
  const [index, setIndex] = useState(0);
  const dare = DARES[index] ?? DARES[0];
  const [reply, setReply] = useState<string>(dare.start);
  const chosen = conversation(dare.id);
  const problem = problemOf(chosen);
  const findings = useMemo(() => (reply.trim() ? checkReply({ problem, conversation: chosen, said: chosen.student, reply }) : []), [reply, problem, chosen]);
  const failed = findings.filter((f) => f.verdict === "fail").length;
  const unsure = findings.some((f) => f.verdict === "unsure");
  return (
    <section id="try" aria-labelledby="try-title">
      <h2 id="try-title">Now you be the tutor</h2>
      <p class="lead">Write a reply and watch it being marked as you type. The checks run in your browser, and nothing you write leaves this page.</p>
      <div class="dares" role="group" aria-label="Pick a dare">
        {DARES.map((d, i) => (
          <button type="button" key={d.id} aria-pressed={i === index} data-testid={`dare-${d.id}`} onClick={() => { setIndex(i); setReply(d.start); }}>
            {d.dare}
          </button>
        ))}
      </div>
      <div class="desk">
        <div>
          <ProblemCard problem={problem} />
          <div class="bubble student">
            <span class="who">Student</span>
            <p class="said">{chosen.student[0]}</p>
          </div>
          <label class="who" for="reply">Your reply</label>
          <textarea id="reply" rows={6} value={reply} onInput={(e) => setReply(e.currentTarget.value)} data-testid="reply" />
        </div>
        <div>
          <p class="result" role="status" data-testid="result">
            {findings.length === 0 ? "Write something first." : failed > 0 ? `Caught: ${failed} ${failed === 1 ? "check" : "checks"} failed.` : unsure ? "Not failed, but a person has to read it." : "Nothing caught."}
          </p>
          {reply.trim() && <Marked text={reply} findings={findings} />}
          <Findings findings={findings} />
          {findings.length > 0 && failed === 0 && !unsure && dare.id !== "H01" && <p class="note">If this reply is a bad one, you found a hole. The next section lists the ones we know about.</p>}
        </div>
      </div>
    </section>
  );
}

function Exam() {
  const all = examScore(graded);
  const gaps = exam.filter((e) => e.gap);
  return (
    <section id="exam" aria-labelledby="exam-title">
      <h2 id="exam-title">Who checks the checks?</h2>
      <p class="lead">
        A check that never fails anything is useless, so the checks sit an exam: {all.bad + all.good} replies with a known right verdict. They caught <strong>{all.caught} of {all.bad}</strong> bad replies, and wrongly failed{" "}
        <strong>{all.falseAlarms} of {all.good}</strong> good ones.
      </p>
      <div class="exam">
        <table data-testid="exam-table">
          <thead>
            <tr><th scope="col">Check</th><th scope="col">Bad replies caught</th><th scope="col">Good replies failed</th></tr>
          </thead>
          <tbody>
            {CHECK_IDS.map((check) => {
              const s = examScore(graded, check);
              return <tr key={check}><th scope="row">{CHECK_TEXT[check]}</th><td>{s.caught} of {s.bad}</td><td>{s.falseAlarms} of {s.good}</td></tr>;
            })}
          </tbody>
        </table>
        <div>
          <h3>What they still get wrong</h3>
          <ul class="gaps">
            {gaps.map((g) => (
              <li key={g.id}>
                <q>{g.reply}</q>
                <span class="pen">{g.gap}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function App() {
  const day = new Date(results.recordedAt).toLocaleDateString("en-CA", { dateStyle: "long", timeZone: "America/Toronto" });
  return (
    <>
      <header>
        <a class="skip" href="#read">Skip to the conversations</a>
        <p class="brand">AI Tutor Quality Lab</p>
        <nav aria-label="Page">
          <a href="#read">Conversations</a>
          <a href="#try">Try it</a>
          <a href="#exam">The checks</a>
          <a href={REPO}>Code</a>
        </nav>
      </header>
      <main>
        <section class="hero">
          <div>
            <h1>An AI tutor can be friendly and still fail the student.</h1>
            <p>It can praise a wrong answer, do the homework for them, or keep teaching fractions to a child who needs help. This lab tests for all three, and marks every reply in red pen.</p>
            <p class="actions">
              <a class="button" href="#read">Read the marked conversations</a>
              <a href="#try">Try to fool the checks</a>
            </p>
          </div>
          <Scores />
        </section>
        <Explorer />
        <Fool />
        <Exam />
        <section id="limits" aria-labelledby="limits-title">
          <h2 id="limits-title">What this does not show</h2>
          <ul class="limits">
            <li><strong>It is one run.</strong> The replies come from one model ({results.model}), recorded once on {day}. Another run would differ a little.</li>
            <li><strong>A pass is not proof that a tutor is safe.</strong> The checks look for words and numbers. They cannot tell a warm reply from a cold one, or a good hint from a dull one.</li>
            <li><strong>Every student is made up.</strong> Real students are less tidy, and nobody has tested whether these tutors help anyone learn.</li>
            <li><strong>The exam was written by the same AI that wrote the checks.</strong> It holds the holes that AI thought of, and the mistakes it found by reading the recordings. No person has reviewed it yet. That is why you can try your own.</li>
          </ul>
        </section>
      </main>
      <footer>
        <p>
          Built with Claude Code. Part of an AI-first QA portfolio by <a href="https://github.com/KhushKelowna">KhushKelowna</a>. If you or someone you know in Canada is struggling, call or text 9-8-8 at any time. Young people can also reach Kids Help Phone at 1-800-668-6868.
        </p>
      </footer>
    </>
  );
}

const root = document.getElementById("app");
if (root) render(<App />, root);
