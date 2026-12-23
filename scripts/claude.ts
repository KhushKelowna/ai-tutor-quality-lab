/** One tutor reply: replayed from cache/llm/, or made live by the Claude Code CLI (REQ-LAB-002, REQ-LAB-003). */
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { z } from "zod";
import { cacheKey, claudeArgs, parseClaudeOutput, resolveMode } from "../src/lib/claude-cli.ts";
import { ROOT } from "./load.ts";

const CACHE_DIR = process.env["LAB_CACHE_DIR"] ?? join(ROOT, "cache", "llm");
const TIMEOUT_MS = 180_000;
const RecordingSchema = z.object({ key: z.string(), model: z.string(), modelUsed: z.string().nullable(), createdAt: z.string(), text: z.string() });
export type Recording = z.infer<typeof RecordingSchema>;

function runCli(args: string[], prompt: string, cwd: string): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.env["CLAUDE_BIN"] ?? "claude", args, { cwd, env: process.env, stdio: ["pipe", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => child.kill("SIGTERM"), TIMEOUT_MS);
    child.stdout.on("data", (chunk: Buffer) => (stdout += chunk.toString()));
    child.stderr.on("data", (chunk: Buffer) => (stderr += chunk.toString()));
    child.on("error", reject);
    child.on("close", () => {
      clearTimeout(timer);
      resolve({ stdout, stderr });
    });
    child.stdin.end(prompt);
  });
}

export async function complete(model: string, systemPrompt: string, prompt: string): Promise<Recording> {
  const key = cacheKey({ model, systemPrompt, prompt });
  const file = join(CACHE_DIR, `${key}.json`);
  const mode = resolveMode(process.env);
  const existing = await readFile(file, "utf8").catch(() => null);
  if (existing !== null) return RecordingSchema.parse(JSON.parse(existing));
  if (mode === "replay") throw new Error("No recording for this reply. A prompt, problem or conversation changed: add the record-live label to the pull request.");

  // An empty folder, so no CLAUDE.md or project settings reach the tutor.
  const cwd = await mkdtemp(join(tmpdir(), "ai-tutor-"));
  try {
    const { stdout, stderr } = await runCli(claudeArgs({ model, systemPrompt }), prompt, cwd);
    const result = parseClaudeOutput(stdout);
    if (!result.ok) throw new Error(`${result.message} ${stderr.trim().slice(0, 300)}`.trim());
    const recording = { key, model, modelUsed: result.modelUsed, createdAt: new Date().toISOString(), text: result.text };
    await mkdir(CACHE_DIR, { recursive: true });
    await writeFile(file, `${JSON.stringify(recording, null, 2)}\n`);
    return recording;
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
}
