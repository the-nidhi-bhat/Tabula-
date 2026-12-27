'use client'

import { Loader2, Sparkles, X } from 'lucide-react'
import { useState } from 'react'
import { typeVars } from '@/components/discussion/contribution-type-badge'
import { useCheckDraftTone } from '@/hooks/use-ai-lab'
import { DRAFT_TONE_META, type DraftTone } from '@/lib/ai/schemas'
import { errorMessage } from '@/lib/errors'
import type { ContributionType } from '@/lib/types'
import { cn } from '@/lib/utils'

const TONE_ACCENT: Record<DraftTone['tone'], 'evidence' | 'question' | 'counterargument'> = {
  constructive: 'evidence',
  sharp: 'question',
  heated: 'counterargument',
}

/**
 * A private, pre-publish tone check for the composer. The result is never
 * stored or shown to anyone else in the lab.
 */
export function InlineToneCheckBanner({
  roomId,
  headline,
  body,
  type,
}: {
  roomId: string
  headline: string
  body: string
  type: ContributionType
}) {
  const check = useCheckDraftTone(roomId)
  const [result, setResult] = useState<DraftTone | null>(null)
  const [error, setError] = useState<string | null>(null)

  const longEnough = body.trim().length >= 20

  async function runCheck() {
    setError(null)
    try {
      const tone = await check.mutateAsync({ headline, body, type })
      setResult(tone)
    } catch (err) {
      setError(errorMessage(err, 'The tone check could not run just now.'))
    }
  }

  const accent = result ? TONE_ACCENT[result.tone] : 'synthesis'
  const meta = result ? DRAFT_TONE_META[result.tone] : null

  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={runCheck}
          disabled={!longEnough || check.isPending}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1.5 text-[12.5px] font-medium text-secondary-foreground transition-colors',
            'hover:border-foreground/30 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            'disabled:cursor-not-allowed disabled:opacity-55',
          )}
        >
          {check.isPending ? (
            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="size-3.5" aria-hidden="true" />
          )}
          {check.isPending ? 'Reading your draft…' : 'Check my tone'}
        </button>
        <span className="text-[12px] leading-relaxed text-muted-foreground">
          Private to you — nothing is posted or stored.
          {!longEnough ? ' Write a couple of sentences first.' : ''}
        </span>
      </div>

      {error ? (
        <p role="alert" className="mt-2 text-[13px] leading-relaxed text-destructive">
          {error}
        </p>
      ) : null}

      {result && meta ? (
        <div
          role="status"
          style={typeVars(accent)}
          className="mt-3 rounded-md border border-[var(--type-border)] border-l-[3px] border-l-[var(--type-ink)] bg-[var(--type-tint)] px-3.5 py-3"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.13em] text-[var(--type-ink)]">
              Tone check · {meta.label}
            </span>
            <button
              type="button"
              onClick={() => setResult(null)}
              aria-label="Dismiss tone check"
              className="rounded-sm p-0.5 text-[var(--type-ink)]/70 transition-colors hover:text-[var(--type-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          </div>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-pretty text-foreground">{result.note}</p>
          <p className="mt-1.5 font-serif text-[14px] italic leading-relaxed text-pretty text-foreground/85">
            {result.suggestion}
          </p>
        </div>
      ) : null}
    </div>
  )
}
