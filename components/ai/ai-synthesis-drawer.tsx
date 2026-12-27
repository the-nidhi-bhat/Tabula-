'use client'

import { AlertCircle, ArrowUpRight, Loader2, RefreshCw, Sparkles } from 'lucide-react'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { Markdown } from '@/components/discussion/markdown'
import { typeVars } from '@/components/discussion/contribution-type-badge'
import { EmptyState } from '@/components/states/empty-state'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useGenerateAiSummary } from '@/hooks/use-ai-lab'
import { AI_KIND_META } from '@/lib/tabula'
import {
  parseAiContent,
  steelmanContentSchema,
  summaryContentSchema,
  toneCheckContentSchema,
  TONE_OVERALL_META,
  type SteelmanContent,
  type SummaryContent,
  type ToneCheckContent,
} from '@/lib/ai/schemas'
import { errorMessage } from '@/lib/errors'
import { formatRelativeTime, pluralize } from '@/lib/format'
import type { AiSummary, AiSummaryKind, Contribution, ContributionType } from '@/lib/types'

const KIND_ORDER: AiSummaryKind[] = ['summary', 'steelman', 'tone_check']

type PanelProps = {
  roomId: string
  contributions: Contribution[]
  summaries: AiSummary[]
  canGenerate: boolean
  redirectPath: string
  onJumpTo: (contributionId: string) => void
}

function SectionHeading({ title, accent }: { title: string; accent: ContributionType }) {
  return (
    <h4
      style={typeVars(accent)}
      className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.13em] text-[var(--type-ink)]"
    >
      <span aria-hidden="true" className="inline-block size-1.5 rounded-full bg-current" />
      {title}
    </h4>
  )
}

function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="mt-2 space-y-1.5">
      {items.map((item, index) => (
        <li key={index} className="flex gap-2 text-[13.5px] leading-relaxed text-secondary-foreground">
          <span aria-hidden="true" className="mt-2 inline-block size-1 shrink-0 rounded-full bg-muted-foreground/60" />
          <span className="text-pretty">{item}</span>
        </li>
      ))}
    </ul>
  )
}

function SummaryContentBlock({ content }: { content: SummaryContent }) {
  return (
    <div className="space-y-5">
      <div>
        <h3 className="font-serif text-[19px] font-medium leading-snug text-balance text-foreground">
          {content.headline}
        </h3>
        <Markdown content={content.overview} compact className="mt-2" />
      </div>
      {content.consensus.length > 0 ? (
        <section>
          <SectionHeading title="Shared ground" accent="evidence" />
          <BulletList items={content.consensus} />
        </section>
      ) : null}
      {content.tensions.length > 0 ? (
        <section>
          <SectionHeading title="Live tensions" accent="counterargument" />
          <BulletList items={content.tensions} />
        </section>
      ) : null}
      {content.openQuestions.length > 0 ? (
        <section>
          <SectionHeading title="Open questions" accent="question" />
          <BulletList items={content.openQuestions} />
        </section>
      ) : null}
      {content.nextSteps.length > 0 ? (
        <section>
          <SectionHeading title="Possible next steps" accent="synthesis" />
          <BulletList items={content.nextSteps} />
        </section>
      ) : null}
    </div>
  )
}

function SteelmanContentBlock({
  content,
  onJumpTo,
}: {
  content: SteelmanContent
  onJumpTo: (contributionId: string) => void
}) {
  return (
    <div className="space-y-4">
      {content.note ? (
        <p className="text-[13.5px] leading-relaxed text-pretty text-muted-foreground">{content.note}</p>
      ) : null}
      {content.theses.length === 0 ? (
        <p className="rounded-md border border-dashed border-border bg-background px-3.5 py-3 text-[13px] leading-relaxed text-muted-foreground">
          No explicit thesis was found in the transcript. Open the room with a thesis contribution and
          run the steelman lab again.
        </p>
      ) : (
        content.theses.map((thesis, index) => (
          <article
            key={index}
            style={typeVars('thesis')}
            className="rounded-lg border border-border border-l-[3px] border-l-[var(--type-ink)] bg-card p-4"
          >
            <div className="flex items-start justify-between gap-2">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.13em] text-[var(--type-ink)]">
                Thesis
              </p>
              {thesis.contributionId ? (
                <button
                  type="button"
                  onClick={() => onJumpTo(thesis.contributionId!)}
                  className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.08em] text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Open in thread
                  <ArrowUpRight className="size-3" aria-hidden="true" />
                </button>
              ) : null}
            </div>
            <h3 className="mt-1.5 font-serif text-[16.5px] font-medium leading-snug text-balance text-foreground">
              {thesis.claim}
            </h3>

            <div className="mt-4 space-y-3">
              <div>
                <SectionHeading title="Strongest version" accent="evidence" />
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-pretty text-secondary-foreground">
                  {thesis.steelman}
                </p>
              </div>
              <div>
                <SectionHeading title="Strongest challenge" accent="counterargument" />
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-pretty text-secondary-foreground">
                  {thesis.strongestCounter}
                </p>
              </div>
              {thesis.evidenceGaps.length > 0 ? (
                <div>
                  <SectionHeading title="What would settle it" accent="question" />
                  <BulletList items={thesis.evidenceGaps} />
                </div>
              ) : null}
            </div>
          </article>
        ))
      )}
    </div>
  )
}

function ToneContentBlock({
  content,
  onJumpTo,
}: {
  content: ToneCheckContent
  onJumpTo: (contributionId: string) => void
}) {
  const accent: ContributionType =
    content.overall === 'constructive'
      ? 'evidence'
      : content.overall === 'heated'
        ? 'counterargument'
        : 'question'
  const meta = TONE_OVERALL_META[content.overall]

  return (
    <div className="space-y-4">
      <div
        style={typeVars(accent)}
        className="rounded-lg border border-[var(--type-border)] bg-[var(--type-tint)] px-4 py-3"
      >
        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.13em] text-[var(--type-ink)]">
          Room temperature · {meta.label}
        </p>
        <p className="mt-1 text-[13px] leading-relaxed text-foreground">{meta.description}</p>
      </div>

      <p className="text-[13.5px] leading-relaxed text-pretty text-secondary-foreground">{content.summary}</p>

      {content.observations.length > 0 ? (
        <div className="space-y-3">
          <SectionHeading title="Passages worth a second look" accent={accent} />
          {content.observations.map((observation, index) => (
            <div key={index} className="rounded-lg border border-border bg-card p-3.5">
              <div className="flex items-start justify-between gap-2">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                  {observation.tone}
                </span>
                {observation.contributionId ? (
                  <button
                    type="button"
                    onClick={() => onJumpTo(observation.contributionId!)}
                    className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.08em] text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    Open in thread
                    <ArrowUpRight className="size-3" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
              <p className="mt-1.5 font-serif text-[15px] font-medium leading-snug text-balance text-foreground">
                “{observation.headline}”
              </p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-secondary-foreground">{observation.note}</p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
                <span className="font-medium text-foreground">Try:</span> {observation.suggestion}
              </p>
            </div>
          ))}
        </div>
      ) : null}

      <p className="border-t border-border pt-4 font-serif text-[14.5px] italic leading-relaxed text-pretty text-secondary-foreground">
        {content.encouragement}
      </p>
    </div>
  )
}

function parseKindContent(kind: AiSummaryKind, content: unknown) {
  if (kind === 'summary') return parseAiContent(summaryContentSchema, content)
  if (kind === 'steelman') return parseAiContent(steelmanContentSchema, content)
  return parseAiContent(toneCheckContentSchema, content)
}

function AiKindPanel({
  kind,
  summary,
  currentCount,
  pending,
  error,
  canGenerate,
  redirectPath,
  onGenerate,
  onJumpTo,
}: {
  kind: AiSummaryKind
  summary: AiSummary | undefined
  currentCount: number
  pending: boolean
  error: string | undefined
  canGenerate: boolean
  redirectPath: string
  onGenerate: (kind: AiSummaryKind) => void
  onJumpTo: (contributionId: string) => void
}) {
  const meta = AI_KIND_META[kind]
  const parsed = useMemo(
    () => (summary ? parseKindContent(kind, summary.content) : null),
    [kind, summary],
  )

  if (pending) {
    return (
      <div role="status" aria-live="polite" className="rounded-lg border border-border bg-background p-4">
        <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.1em] text-foreground">
          <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
          Reading {pluralize(currentCount, 'contribution')}…
        </p>
        <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
          {kind === 'summary'
            ? 'Looking for shared ground, live tensions, and open questions.'
            : kind === 'steelman'
              ? 'Building the strongest version of each thesis and the challenge to it.'
              : 'Reading the room’s temperature and noting where a sentence could land more gently.'}
        </p>
        <div className="mt-4 space-y-2" aria-hidden="true">
          <Skeleton className="h-3.5 w-full" />
          <Skeleton className="h-3.5 w-11/12" />
          <Skeleton className="h-3.5 w-3/4" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="space-y-3">
        <div
          role="alert"
          className="flex gap-2.5 rounded-lg border border-destructive/30 bg-destructive/5 px-3.5 py-3"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
          <div>
            <p className="text-[13.5px] font-medium text-destructive">The AI reader could not finish</p>
            <p className="mt-0.5 text-[13px] leading-relaxed text-secondary-foreground">{error}</p>
          </div>
        </div>
        {canGenerate ? (
          <Button variant="outline" size="sm" onClick={() => onGenerate(kind)}>
            <RefreshCw aria-hidden="true" />
            Try again
          </Button>
        ) : null}
      </div>
    )
  }

  if (!summary) {
    const noContributions = currentCount === 0
    return (
      <EmptyState
        compact
        icon={Sparkles}
        title={noContributions ? 'Nothing to read yet' : `No ${meta.label.toLowerCase()} yet`}
        description={
          noContributions
            ? 'The AI reader works only from what is published in this lab. Add the first contribution, then come back.'
            : meta.description
        }
        action={
          noContributions ? undefined : canGenerate ? (
            <Button size="sm" onClick={() => onGenerate(kind)}>
              <Sparkles aria-hidden="true" />
              Generate {meta.label.toLowerCase()}
            </Button>
          ) : (
            <Button
              size="sm"
              variant="outline"
              nativeButton={false}
              render={<Link href={`/auth?redirect=${encodeURIComponent(redirectPath)}`} />}
            >
              Sign in to generate
            </Button>
          )
        }
      />
    )
  }

  if (!parsed) {
    return (
      <div className="space-y-3">
        <p className="text-[13px] leading-relaxed text-muted-foreground">
          This saved synthesis uses an older format. Regenerate it to bring it up to date.
        </p>
        {canGenerate ? (
          <Button variant="outline" size="sm" onClick={() => onGenerate(kind)}>
            <RefreshCw aria-hidden="true" />
            Regenerate
          </Button>
        ) : null}
      </div>
    )
  }

  const delta = currentCount - summary.contribution_count
  const modelShort = summary.model ? summary.model.split('/').pop() : null

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-muted-foreground">
          {pluralize(summary.contribution_count, 'contribution')} read
          {modelShort ? ` · ${modelShort}` : ''} ·{' '}
          <time dateTime={summary.updated_at} title={summary.updated_at}>
            {formatRelativeTime(summary.updated_at)}
          </time>
        </p>
        {canGenerate ? (
          <button
            type="button"
            onClick={() => onGenerate(kind)}
            disabled={pending}
            className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 font-mono text-[10px] uppercase tracking-[0.1em] text-secondary-foreground transition-colors hover:border-foreground/30 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          >
            <RefreshCw className="size-3" aria-hidden="true" />
            Regenerate
          </button>
        ) : null}
      </div>

      {delta !== 0 ? (
        <div
          style={typeVars('question')}
          className="mb-4 rounded-md border border-[var(--type-border)] bg-[var(--type-tint)] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-foreground"
        >
          {delta > 0
            ? `${pluralize(delta, 'new contribution')} since this was written. Regenerate to fold ${delta === 1 ? 'it' : 'them'} in.`
            : 'Some contributions were removed since this was written. Regenerate for an accurate reading.'}
        </div>
      ) : null}

      {kind === 'summary' ? (
        <SummaryContentBlock content={parsed as SummaryContent} />
      ) : kind === 'steelman' ? (
        <SteelmanContentBlock content={parsed as SteelmanContent} onJumpTo={onJumpTo} />
      ) : (
        <ToneContentBlock content={parsed as ToneCheckContent} onJumpTo={onJumpTo} />
      )}
    </div>
  )
}

export function AiSynthesisPanel({
  roomId,
  contributions,
  summaries,
  canGenerate,
  redirectPath,
  onJumpTo,
}: PanelProps) {
  const [activeTab, setActiveTab] = useState<AiSummaryKind>('summary')
  const [pendingKind, setPendingKind] = useState<AiSummaryKind | null>(null)
  const [errors, setErrors] = useState<Partial<Record<AiSummaryKind, string>>>({})
  const generate = useGenerateAiSummary(roomId)

  const visibleCount = useMemo(
    () => contributions.filter((item) => item.status !== 'hidden').length,
    [contributions],
  )

  const summaryByKind = useMemo(() => {
    const map = new Map<AiSummaryKind, AiSummary>()
    for (const summary of summaries) map.set(summary.kind, summary)
    return map
  }, [summaries])

  async function run(kind: AiSummaryKind) {
    setPendingKind(kind)
    setErrors((current) => ({ ...current, [kind]: undefined }))
    try {
      await generate.mutateAsync(kind)
    } catch (error) {
      setErrors((current) => ({
        ...current,
        [kind]: errorMessage(error, 'The AI reader could not be reached. Please try again.'),
      }))
    } finally {
      setPendingKind(null)
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-card">
      <header className="border-b border-border px-5 py-4">
        <p className="meta-label flex items-center gap-2">
          <Sparkles className="size-3.5" aria-hidden="true" />
          AI Lab
        </p>
        <h2 className="mt-1.5 font-serif text-xl leading-snug tracking-[-0.01em] text-foreground">
          The room’s neutral reader
        </h2>
        <p className="mt-1 text-[12.5px] leading-relaxed text-pretty text-muted-foreground">
          Reads only what is published in this lab, never picks a side, and never speaks for you.
        </p>
      </header>

      <Tabs
        value={activeTab}
        onValueChange={(value) => setActiveTab(value as AiSummaryKind)}
        className="flex min-h-0 flex-1 flex-col gap-0"
      >
        <div className="border-b border-border px-4 py-2.5">
          <TabsList className="w-full">
            {KIND_ORDER.map((kind) => (
              <TabsTrigger key={kind} value={kind} className="flex-1 px-1.5 text-[12.5px]">
                {AI_KIND_META[kind].label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 scrollbar-slim">
          {KIND_ORDER.map((kind) => (
            <TabsContent key={kind} value={kind} className="mt-0">
              <AiKindPanel
                kind={kind}
                summary={summaryByKind.get(kind)}
                currentCount={visibleCount}
                pending={pendingKind === kind}
                error={errors[kind]}
                canGenerate={canGenerate}
                redirectPath={redirectPath}
                onGenerate={run}
                onJumpTo={onJumpTo}
              />
            </TabsContent>
          ))}
        </div>
      </Tabs>

      <footer className="border-t border-border px-5 py-3">
        <p className="text-[11.5px] leading-relaxed text-muted-foreground">
          AI can misread a room. Treat this as a reading aid, not a verdict — the contributions carry
          the authority.
        </p>
      </footer>
    </div>
  )
}

export function AiSynthesisSheet({
  open,
  onOpenChange,
  ...panelProps
}: PanelProps & { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full gap-0 p-0 sm:max-w-md xl:hidden"
      >
        <SheetHeader className="sr-only">
          <SheetTitle>AI Lab</SheetTitle>
          <SheetDescription>Neutral summary, steelman, and tone check tools for this lab.</SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-hidden">
          <AiSynthesisPanel {...panelProps} />
        </div>
      </SheetContent>
    </Sheet>
  )
}
