import { NextResponse } from 'next/server'
import { z } from 'zod'
import { loadPromptContext } from '@/lib/ai/server'
import {
  AiUnavailableError,
  checkDraftTone,
  generateToneCheck,
  saveSummary,
  SYNTHESIS_MODEL,
} from '@/lib/ai/service'
import { CONTRIBUTION_TYPES_TUPLE } from '@/lib/tabula'

export const runtime = 'nodejs'
export const maxDuration = 60

const draftSchema = z.object({
  headline: z.string().max(200),
  body: z.string().min(20, 'Write a little more before running a tone check.').max(8000),
  type: z.enum(CONTRIBUTION_TYPES_TUPLE),
})

const bodySchema = z.object({
  roomId: z.uuid(),
  draft: draftSchema.optional(),
})

export async function POST(request: Request) {
  const payload = await request.json().catch(() => null)
  const parsed = bodySchema.safeParse(payload)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Add at least a couple of sentences before running a tone check.' },
      { status: 400 },
    )
  }

  const context = await loadPromptContext(parsed.data.roomId)
  if ('error' in context) {
    return NextResponse.json({ error: context.error }, { status: context.status })
  }
  if (!context.user) {
    return NextResponse.json(
      { error: 'Sign in to run a tone check in this lab.' },
      { status: 401 },
    )
  }

  // Draft check: ephemeral feedback on a contribution that is not published yet.
  if (parsed.data.draft) {
    try {
      const tone = await checkDraftTone({ room: context.room, draft: parsed.data.draft })
      return NextResponse.json({ tone })
    } catch (error) {
      console.log(
        '[v0] ai draft tone check failed:',
        error instanceof Error ? error.message : error,
      )
      return NextResponse.json(
        {
          error:
            error instanceof AiUnavailableError
              ? error.message
              : 'The tone check could not be completed right now. Please try again.',
        },
        { status: error instanceof AiUnavailableError ? 503 : 502 },
      )
    }
  }

  if (context.contributions.length === 0) {
    return NextResponse.json(
      { error: 'There is nothing to review yet — add a contribution first.' },
      { status: 422 },
    )
  }

  try {
    const content = await generateToneCheck(context.room, context.contributions)
    const summary = await saveSummary({
      roomId: context.room.id,
      kind: 'tone_check',
      content,
      model: SYNTHESIS_MODEL,
      contributionCount: context.contributions.length,
      userId: context.user.id,
    })
    return NextResponse.json({ summary })
  } catch (error) {
    console.log(
      '[v0] ai tone check failed:',
      error instanceof Error ? error.message : error,
    )
    return NextResponse.json(
      {
        error:
          error instanceof AiUnavailableError
            ? error.message
            : 'The tone check could not be completed right now. Please try again.',
      },
      { status: error instanceof AiUnavailableError ? 503 : 502 },
    )
  }
}
