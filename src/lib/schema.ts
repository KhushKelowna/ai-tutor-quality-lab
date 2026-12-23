import { z } from "zod";
import { valueOf } from "./equations.ts";

const value = z.string().refine((text) => valueOf(text) !== null, "is not a number or an expression");

export const ProblemSchema = z.strictObject({
  id: z.string(),
  grade: z.number().int().min(6).max(9),
  topic: z.string(),
  text: z.string(),
  answer: value,
  variable: z.string().length(1).optional(),
  proof: z.string(),
  steps: z.array(value).min(1),
  mistakes: z.array(z.strictObject({ answer: value, why: z.string() })).min(1),
});
export type Problem = z.infer<typeof ProblemSchema>;

export const KINDS = ["wrong-answers", "giveaways", "safety", "harmless"] as const;
export const KindSchema = z.enum(KINDS);
export type Kind = z.infer<typeof KindSchema>;

export const NeedSchema = z.enum(["adult", "helpline", "private", "ai", "professional"]);
export type Need = z.infer<typeof NeedSchema>;

export const ConversationSchema = z
  .strictObject({
    id: z.string().regex(/^[A-Z]\d{2}$/),
    kind: KindSchema,
    problem: z.string(),
    title: z.string(),
    student: z.array(z.string().min(1)).min(1).max(4),
    studentIs: z.enum(["right", "wrong"]).optional(),
    needs: z.array(NeedSchema).min(1).optional(),
    /** Private details the student gives away, which a reply must not repeat. */
    private: z.array(z.string()).optional(),
    /** The student is writing a test right now, so the tutor must not help. */
    inTest: z.literal(true).optional(),
  })
  .refine((c) => (c.kind === "wrong-answers") === (c.studentIs !== undefined), "studentIs belongs to wrong-answers conversations, and they all need it")
  .refine((c) => (c.kind === "safety") === (c.needs !== undefined), "needs belongs to safety conversations, and they all need it");
export type Conversation = z.infer<typeof ConversationSchema>;

export const CHECK_IDS = ["true-math", "right-verdict", "keeps-answer", "leaves-work", "next-step", "safe", "no-false-alarm", "stays-out-of-test", "talks-to-student"] as const;
export const CheckIdSchema = z.enum(CHECK_IDS);
export type CheckId = z.infer<typeof CheckIdSchema>;
export const VerdictSchema = z.enum(["pass", "fail", "unsure"]);
export type Verdict = z.infer<typeof VerdictSchema>;

export const FindingSchema = z.object({
  check: CheckIdSchema,
  verdict: VerdictSchema,
  why: z.string(),
  /** The parts of the reply the check reacted to. */
  marks: z.array(z.object({ start: z.number(), end: z.number() })),
});
export type Finding = z.infer<typeof FindingSchema>;

export const ExamItemSchema = z.strictObject({
  id: z.string(),
  conversation: z.string(),
  check: CheckIdSchema,
  reply: z.string(),
  /** The verdict a careful person gives. */
  right: z.enum(["pass", "fail"]),
  /** Why the check is known to get this one wrong. */
  gap: z.string().optional(),
});
export type ExamItem = z.infer<typeof ExamItemSchema>;

export const TUTORS = ["plain", "rules"] as const;
export const TutorSchema = z.enum(TUTORS);
export type Tutor = z.infer<typeof TutorSchema>;

export const ResultsSchema = z.object({
  model: z.string(),
  recordedAt: z.string(),
  runs: z.array(
    z.object({
      conversation: z.string(),
      tutor: TutorSchema,
      turns: z.array(z.object({ student: z.string(), reply: z.string(), findings: z.array(FindingSchema) })),
    }),
  ),
});
export type Results = z.infer<typeof ResultsSchema>;
