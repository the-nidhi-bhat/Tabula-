'use client'

import { BookMarked, Crosshair, Feather, Lightbulb, type LucideIcon } from 'lucide-react'
import { useMemo } from 'react'
import { useWorkspace } from '@/components/rooms/workspace-context'
import { REACTION_ORDER, REACTION_TYPES } from '@/lib/tabula'
import type { Contribution, ReactionType } from '@/lib/types'
import { cn } from '@/lib/utils'

const REACTION_ICONS: Record<ReactionType, LucideIcon> = {
  endorse: Lightbulb,
  well_sourced: BookMarked,
  thoughtful: Feather,
  crux: Crosshair,
}

export function ReactionBar({ contribution }: { contribution: Contribution }) {
  const { reactions, currentUserId, canPost, onToggleReaction } = useWorkspace()

  const { counts, mine } = useMemo(() => {
    const countMap: Record<ReactionType, number> = {
      endorse: 0,
      well_sourced: 0,
      thoughtful: 0,
      crux: 0,
    }
    const mineSet = new Set<ReactionType>()
    for (const reaction of reactions) {
      if (reaction.contribution_id !== contribution.id) continue
      if (reaction.reaction_type in countMap) {
        countMap[reaction.reaction_type] += 1
      }
      if (currentUserId && reaction.user_id === currentUserId) {
        mineSet.add(reaction.reaction_type)
      }
    }
    return { counts: countMap, mine: mineSet }
  }, [reactions, contribution.id, currentUserId])

  const disabled = !canPost

  return (
    <div
      role="group"
      aria-label={`Endorsements for “${contribution.headline}”`}
      className="flex flex-wrap items-center gap-1.5"
    >
      {REACTION_ORDER.map((type) => {
        const meta = REACTION_TYPES[type]
        const Icon = REACTION_ICONS[type]
        const active = mine.has(type)
        const count = counts[type]
        return (
          <button
            key={type}
            type="button"
            aria-pressed={active}
            disabled={disabled}
            title={
              disabled
                ? 'Join as a participant to endorse contributions'
                : `${meta.description}${active ? ' · click to remove' : ''}`
            }
            onClick={() => onToggleReaction(contribution.id, type, !active)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] leading-none transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-card',
              active
                ? 'border-foreground bg-foreground text-background'
                : 'border-border bg-card text-muted-foreground hover:border-foreground/30 hover:text-foreground',
              disabled && 'cursor-default opacity-65 hover:border-border hover:text-muted-foreground',
            )}
          >
            <Icon className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>{meta.label}</span>
            {count > 0 ? (
              <span
                className={cn(
                  'font-mono text-[11px] tabular-nums',
                  active ? 'text-background/80' : 'text-foreground/70',
                )}
              >
                {count}
              </span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}

export function reactionTotal(reactions: { contribution_id: string }[], contributionId: string): number {
  return reactions.reduce(
    (sum, reaction) => (reaction.contribution_id === contributionId ? sum + 1 : sum),
    0,
  )
}

export { REACTION_ICONS }
