import { loadConversations } from "../scripts/load.ts";
import { ResultsSchema } from "../src/lib/schema.ts";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ROOT } from "../scripts/load.ts";

export const conversationCount = (await loadConversations()).length;
export const { runs } = ResultsSchema.parse(JSON.parse(await readFile(join(ROOT, "data/results.json"), "utf8")));
