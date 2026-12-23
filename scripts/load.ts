import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import { z } from "zod";
import { ConversationSchema, ExamItemSchema, ProblemSchema } from "../src/lib/schema.ts";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

async function yaml<T>(file: string, schema: z.ZodType<T>): Promise<T[]> {
  const parsed = z.array(schema).safeParse(parse(await readFile(join(ROOT, "data", file), "utf8")));
  if (!parsed.success) throw new Error(`data/${file}: ${z.prettifyError(parsed.error)}`);
  return parsed.data;
}

export const loadProblems = () => yaml("problems.yaml", ProblemSchema);
export const loadConversations = () => yaml("conversations.yaml", ConversationSchema);
export const loadExam = () => yaml("exam.yaml", ExamItemSchema);
