import { z } from 'zod'

/** Structured payload stored in ai_summaries.content for kind = 'summary'. */
export const summaryContentSchema = z.object({
  headline: z.string(),
  overview: z.string(),
  consensus: z.array(z.string()),
  tensions: z.array(z.string()),
  openQuestions: z.array(z.string()),
  nextSteps: z.array(z.string()),
})

export type SummaryContent = z.infer<typeof summaryContentSchema>

/** Structured payload stored in ai_summaries.content for kind = 'steelman'. */
export const steelmanContentSchema = z.object({
  note: z.string(),
  theses: z.array(
    z.object({
      contributionId: z.string().nullable(),
      claim: z.string(),
      steelman: z.string(),
      strongestCounter: z.string(),
      evidenceGaps: z.array(z.string()),
    }),
  ),
})

export type SteelmanContent = z.infer<typeof steelmanContentSchema>

/** Structured payload stored in ai_summaries.content for kind = 'tone_check'. */
export const toneCheckContentSchema = z.object({
  overall: z.enum(['constructive', 'mixed', 'heated']),
  summary: z.string(),
  observations: z.array(
    z.object({
      contributionId: z.string().nullable(),
      headline: z.string(),
      tone: z.string(),
      note: z.string(),
      suggestion: z.string(),
    }),
  ),
  encouragement: z.string(),
})

export type ToneCheckContent = z.infer<typeof toneCheckContentSchema>

/** Ephemeral feedback for a draft contribution; never persisted. */
export const draftToneSchema = z.object({
  tone: z.enum(['constructive', 'sharp', 'heated']),
  note: z.string(),
  suggestion: z.string(),
})

export type DraftTone = z.infer<typeof draftToneSchema>

export const TONE_OVERALL_META: Record<
  ToneCheckContent['overall'],
  { label: string; description: string }
> = {
  constructive: {
    label: 'Constructive',
    description: 'The room is disagreeing about ideas without questioning motives.',
  },
  mixed: {
    label: 'Mixed',
    description: 'Mostly constructive, with a few passages that are starting to sharpen.',
  },
  heated: {
    label: 'Heated',
    description: 'Several passages read as personal or dismissive. A gentler pass would help.',
  },
}

export const DRAFT_TONE_META: Record<
  DraftTone['tone'],
  { label: string; suggestion: string }
> = {
  constructive: { label: 'Constructive', suggestion: 'This reads as fair and focused on the idea.' },
  sharp: { label: 'A little sharp', suggestion: 'Consider softening the edge while keeping the point.' },
  heated: { label: 'Heated', suggestion: 'Try restating the objection without impugning the author.' },
}

/** Safely read a stored kind payload; returns null if the shape is unexpected. */
export function parseAiContent<T>(
  schema: z.ZodType<T>,
  content: unknown,
): T | null {
  const result = schema.safeParse(content)
  return result.success ? result.data : null
}
