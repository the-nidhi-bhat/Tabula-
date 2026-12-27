'use client'

import {
  ArrowRight,
  BookOpenCheck,
  Compass,
  Network,
  Scale,
  Sparkles,
  Waypoints,
} from 'lucide-react'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { DemoSignInButton } from '@/components/auth/demo-access'
import { EditorialHeader } from '@/components/layout/editorial-header'
import { PageContainer } from '@/components/layout/page-container'
import { RoomCard, toRoomCardData } from '@/components/rooms/room-card'
import { typeVars } from '@/components/discussion/contribution-type-badge'
import { EditorialSkeleton } from '@/components/states/editorial-skeleton'
import { EmptyState } from '@/components/states/empty-state'
import { Button } from '@/components/ui/button'
import { useRoomDirectory } from '@/hooks/use-rooms'
import { CONTRIBUTION_TYPES } from '@/lib/tabula'
import type { ContributionType, RoomSummary } from '@/lib/types'
import { cn } from '@/lib/utils'

const SPECIMEN: Array<{
  type: ContributionType
  headline: string
  excerpt: string
  meta: string
  relation?: string
}> = [
  {
    type: 'thesis',
    headline: 'Cities should price curb parking by demand, not by meter.',
    excerpt: 'A variable curb price keeps a share of spaces visibly open and cuts the circling that clogs side streets.',
    meta: 'Opening thesis · 4 min ago',
  },
  {
    type: 'evidence',
    headline: 'San Francisco cut search traffic 30% after demand pricing.',
    excerpt: 'The pilot’s block-level data shows drivers finding spaces faster while short stops kept a cheap rate.',
    meta: 'Evidence · 2 min ago',
    relation: 'supports',
  },
  {
    type: 'counterargument',
    headline: 'Demand pricing pushes the cost onto shift workers.',
    excerpt: 'Flat rates protect people who cannot shift their arrival time. The design question is who gets the exemption.',
    meta: 'Counterargument · just now',
    relation: 'challenges',
  },
]

function HeroSpecimen() {
  const [selected, setSelected] = useState(1)
  const active = SPECIMEN[selected]
  const meta = CONTRIBUTION_TYPES[active.type]

  return (
    <figure className="relative rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)] sm:p-6">
      <figcaption className="flex items-center justify-between gap-3 border-b border-border pb-3">
        <span className="meta-label">Specimen · Lab No. 01</span>
        <span className="font-mono text-[11px] text-muted-foreground">3 contributions</span>
      </figcaption>

      <p className="mt-4 font-serif text-lg italic leading-snug text-pretty text-foreground">
        Should cities price curb parking by demand?
      </p>

      <ol className="mt-5 space-y-0">
        {SPECIMEN.map((node, index) => {
          const nodeMeta = CONTRIBUTION_TYPES[node.type]
          const Icon = node.type === 'thesis' ? Compass : node.type === 'evidence' ? BookOpenCheck : Scale
          const isSelected = selected === index
          return (
            <li key={node.headline} className="relative pl-0">
              {index > 0 ? (
                <div
                  aria-hidden="true"
                  className="flex items-center gap-2 py-1.5 pl-3 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground"
                >
                  <span className="h-4 w-px bg-border" />
                  <ArrowRight className="size-3" />
                  {node.relation}
                </div>
              ) : null}
              <button
                type="button"
                onClick={() => setSelected(index)}
                aria-pressed={isSelected}
                style={typeVars(node.type)}
                className={cn(
                  'block w-full rounded-lg border border-l-[3px] border-border border-l-[var(--type-ink)] bg-card px-3.5 py-3 text-left transition-all duration-200',
                  'hover:bg-[var(--type-tint)]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  isSelected && 'bg-[var(--type-tint)]/60 shadow-[0_0_0_1px_var(--type-border)]',
                )}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--type-ink)]">
                    <Icon className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                    {nodeMeta.label}
                  </span>
                  <span className="font-mono text-[10px] text-muted-foreground">{node.meta}</span>
                </span>
                <span className="mt-1.5 block font-serif text-[15px] font-medium leading-snug text-balance text-foreground">
                  {node.headline}
                </span>
                <span className="mt-1 block text-[13px] leading-relaxed text-muted-foreground">
                  {node.excerpt}
                </span>
              </button>
            </li>
          )
        })}
      </ol>

      <div
        key={active.type}
        className="mt-4 rounded-md border border-border bg-background px-3.5 py-3 text-[13px] leading-relaxed text-secondary-foreground motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-300"
      >
        <span className="meta-label mr-2 text-[var(--type-ink)]" style={typeVars(active.type)}>
          {meta.label}
        </span>
        {meta.shortDescription}
      </div>
    </figure>
  )
}

function LiveLabsSection() {
  const { data, isLoading, isError, refetch } = useRoomDirectory()

  const publicRooms = useMemo(
    () =>
      (data ?? [])
        .filter((room: RoomSummary) => room.visibility === 'public')
        .slice(0, 3),
    [data],
  )

  return (
    <section id="live-labs" aria-labelledby="live-labs-heading" className="scroll-mt-24 border-t border-border py-16 sm:py-20">
      <PageContainer>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-xl">
            <p className="meta-label">Live public labs</p>
            <h2
              id="live-labs-heading"
              className="mt-2 font-serif text-3xl font-medium leading-tight tracking-[-0.015em] text-balance sm:text-4xl"
            >
              Reasoning in progress
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-pretty text-muted-foreground">
              Read along as an observer, then join a lab to add evidence, press on a claim, or pull the
              threads into a synthesis.
            </p>
          </div>
          <Button variant="outline" nativeButton={false} render={<Link href="/dashboard" />}>
            Browse the directory
            <ArrowRight aria-hidden="true" />
          </Button>
        </div>

        <div className="mt-8">
          {isLoading ? (
            <EditorialSkeleton variant="room-card-grid" count={3} />
          ) : isError ? (
            <EmptyState
              icon={Waypoints}
              title="The directory is out of reach"
              description="We could not load the public labs just now. Check your connection and try again."
              action={
                <Button variant="outline" onClick={() => refetch()}>
                  Try again
                </Button>
              }
            />
          ) : publicRooms.length === 0 ? (
            <EmptyState
              icon={Compass}
              title="No public labs are open yet"
              description="Tabula is quiet until someone asks a good question. Open the first lab and give the room a spine."
              action={
                <Button nativeButton={false} render={<Link href="/rooms/new" />}>
                  Start a Discussion Lab
                </Button>
              }
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {publicRooms.map((room) => (
                <RoomCard key={room.id} room={toRoomCardData(room)} />
              ))}
            </div>
          )}
        </div>
      </PageContainer>
    </section>
  )
}

const CAPABILITIES = [
  {
    icon: Compass,
    title: 'Structured contributions',
    body: 'Every post declares its role — thesis, evidence, counterargument, question, or synthesis — with an editorial prompt that helps you write the strongest version of what you mean.',
    accent: 'thesis' as ContributionType,
  },
  {
    icon: Network,
    title: 'Linked argument maps',
    body: 'Replies and cross-thread links become a readable map: what supports what, what challenges what, and where the room’s live cruxes actually sit.',
    accent: 'counterargument' as ContributionType,
  },
  {
    icon: Sparkles,
    title: 'Neutral AI synthesis',
    body: 'A calm reader summarizes shared ground and open questions, steelmans each thesis, and offers a private tone check before you publish — never picking a side.',
    accent: 'synthesis' as ContributionType,
  },
]

export function LandingView() {
  return (
    <div className="flex min-h-screen flex-col">
      <EditorialHeader />

      <main className="flex-1">
        <section aria-labelledby="hero-heading" className="relative overflow-hidden">
          <PageContainer className="grid items-center gap-12 py-14 sm:py-20 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:gap-16 lg:py-24">
            <div>
              <p className="meta-label flex items-center gap-3">
                <span className="h-px w-8 bg-foreground/40" aria-hidden="true" />
                The smart discussion lab
              </p>
              <h1
                id="hero-heading"
                className="mt-5 font-serif text-[2.6rem] font-medium leading-[1.04] tracking-[-0.025em] text-balance text-foreground sm:text-6xl lg:text-[4.4rem]"
              >
                Structured inquiry for{' '}
                <em className="italic font-normal">clearer</em> thinking
              </h1>
              <p className="mt-6 max-w-xl text-[17px] leading-relaxed text-pretty text-secondary-foreground">
                Tabula turns comment threads into reasoned exchange. Every contribution has an epistemic
                role, every claim can be linked into an argument map, and quiet AI tools help the room
                hear itself clearly.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <DemoSignInButton
                  label="Try the demo lab"
                  size="lg"
                  className="h-11 px-5 text-[15px]"
                />
                <Button
                  size="lg"
                  variant="outline"
                  nativeButton={false}
                  render={<Link href="/rooms/new" />}
                  className="h-11 px-5 text-[15px]"
                >
                  Start a Discussion Lab
                  <ArrowRight aria-hidden="true" />
                </Button>
              </div>

              <p className="mt-10 max-w-lg border-t border-border pt-5 font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
                <a
                  href="#live-labs"
                  className="underline-offset-4 hover:text-foreground hover:underline"
                >
                  Explore live labs
                </a>
                <span aria-hidden="true"> · </span>
                Public labs are readable without an account
              </p>
            </div>

            <div className="relative">
              <div
                aria-hidden="true"
                className="absolute -inset-x-6 -top-6 bottom-10 rounded-[2rem] border border-border/70 bg-muted/50 sm:-inset-x-10"
              />
              <div className="relative motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-500">
                <HeroSpecimen />
              </div>
            </div>
          </PageContainer>
        </section>

        <section aria-labelledby="capabilities-heading" className="border-y border-border bg-card/60">
          <PageContainer className="py-14 sm:py-16">
            <h2 id="capabilities-heading" className="sr-only">
              What Tabula is built for
            </h2>
            <div className="grid gap-8 md:grid-cols-3 md:gap-0">
              {CAPABILITIES.map((capability, index) => {
                const Icon = capability.icon
                return (
                  <div
                    key={capability.title}
                    style={typeVars(capability.accent)}
                    className={cn(
                      'md:px-8',
                      index === 0 && 'md:pl-0',
                      index === CAPABILITIES.length - 1 && 'md:pr-0',
                      index > 0 && 'md:border-l md:border-border',
                    )}
                  >
                    <span className="inline-flex size-10 items-center justify-center rounded-md border border-[var(--type-border)] bg-[var(--type-tint)] text-[var(--type-ink)]">
                      <Icon className="size-5" strokeWidth={1.75} aria-hidden="true" />
                    </span>
                    <h3 className="mt-4 font-serif text-[22px] leading-snug tracking-[-0.01em] text-foreground">
                      {capability.title}
                    </h3>
                    <p className="mt-2 max-w-sm text-[15px] leading-relaxed text-pretty text-muted-foreground">
                      {capability.body}
                    </p>
                  </div>
                )
              })}
            </div>
          </PageContainer>
        </section>

        <LiveLabsSection />
      </main>

      <footer className="border-t border-border bg-background">
        <PageContainer className="flex flex-col gap-6 py-10 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-serif text-2xl leading-none tracking-[-0.01em] text-foreground">Tabula</p>
            <p className="mt-2 max-w-sm font-serif text-[15px] italic leading-relaxed text-muted-foreground">
              A blank slate for arguments worth having — and the people who want to have them carefully.
            </p>
          </div>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
            <Link href="/dashboard" className="hover:text-foreground hover:underline underline-offset-4">
              Explore Rooms
            </Link>
            <Link href="/rooms/new" className="hover:text-foreground hover:underline underline-offset-4">
              Start a Lab
            </Link>
            <Link href="/settings" className="hover:text-foreground hover:underline underline-offset-4">
              Settings
            </Link>
          </nav>
        </PageContainer>
        <PageContainer className="border-t border-border py-5">
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
            Tabula · The smart discussion lab · Built for careful thinking
          </p>
        </PageContainer>
      </footer>
    </div>
  )
}
