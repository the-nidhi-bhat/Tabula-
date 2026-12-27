import { NextResponse } from 'next/server'
import { z } from 'zod'
import { loadPromptContext } from '@/lib/ai/server'
import {
  AiUnavailableError,
  generateSummary,
  saveSummary,
  SYNTHESIS_MODEL,
} from '@/lib/ai/service'

export const runtime = 'nodejs'
export const maxDuration = 60

const bodySchema = z.object({ roomId: z.uuid() })

export async function POST(request: Request) {
  const payload = await request.json().catch(() => null)
  const parsed = bodySchema.safeParse(payload)
  if (!parsed.success) {
    return NextResponse.json({ error: 'A valid lab id is required.' }, { status: 400 })
  }

  const context = await loadPromptContext(parsed.data.roomId)
  if ('error' in context) {
    return NextResponse.json({ error: context.error }, { status: context.status })
  }
  if (!context.user) {
    return NextResponse.json(
      { error: 'Sign in to generate an AI synthesis for this lab.' },
      { status: 401 },
    )
  }
  if (context.contributions.length === 0) {
    return NextResponse.json(
      { error: 'There is nothing to synthesize yet — add a contribution first.' },
      { status: 422 },
    )
  }

  try {
    const content = await generateSummary(context.room, context.contributions)
    const summary = await saveSummary({
      roomId: context.room.id,
      kind: 'summary',
      content,
      model: SYNTHESIS_MODEL,
      contributionCount: context.contributions.length,
      userId: context.user.id,
    })
    return NextResponse.json({ summary })
  } catch (error) {
    console.log(
      '[v0] ai summarize failed:',
      error instanceof Error ? error.message : error,
    )
    return NextResponse.json(
      {
        error:
          error instanceof AiUnavailableError
            ? error.message
            : 'The AI synthesis could not be generated right now. Please try again.',
      },
      { status: error instanceof AiUnavailableError ? 503 : 502 },
    )
  }
}
