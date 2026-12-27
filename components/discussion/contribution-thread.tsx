'use client'

import { MessageSquarePlus, PenLine, SearchX } from 'lucide-react'
import { useMemo } from 'react'
import { ContributionCard } from '@/components/discussion/contribution-card'
import { EmptyState } from '@/components/states/empty-state'
import { useWorkspace, type ThreadSort } from '@/components/rooms/workspace-context'
import type { Contribution, ContributionStatus, ContributionType } from '@/lib/types'
import { cn } from '@/lib/utils'

type TypeFilter = 'all' | ContributionType
type StatusFilter = 'all' | ContributionStatus

function buildChildrenMap(visible: Contribution[]): Map<string | null, Contribution[]> {
  const ids = new Set(visible.map((item) => item.id))
  const map = new Map<string | null, Contribution[]>()
  for (const item of visible) {
    const parentKey = item.parent_id && ids.has(item.parent_id) ? item.parent_id : null
    const bucket = map.get(parentKey) ?? []
    bucket.push(item)
    map.set(parentKey, bucket)
  }
  return map
}

export function ContributionThread({
  typeFilter,
  statusFilter,
  sort,
  collapsedIds,
  onToggleCollapse,
  onClearFilters,
}: {
  typeFilter: TypeFilter
  statusFilter: StatusFilter
  sort: ThreadSort
  collapsedIds: Set<string>
  onToggleCollapse: (contributionId: string) => void
  onClearFilters: () => void
}) {
  const { contributions, reactions, canPost, onReply, room } = useWorkspace()

  const reactionTotals = useMemo(() => {
    const totals = new Map<string, number>()
    for (const reaction of reactions) {
      totals.set(reaction.contribution_id, (totals.get(reaction.contribution_id) ?? 0) + 1)
    }
    return totals
  }, [reactions])

  const visible = useMemo(() => {
    return contributions.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) return false
      if (statusFilter !== 'all' && item.status !== statusFilter) return false
      return true
    })
  }, [contributions, typeFilter, statusFilter])

  const childrenMap = useMemo(() => {
    const map = buildChildrenMap(visible)
    const compare = (a: Contribution, b: Contribution) => {
      if (sort === 'newest') {
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      }
      if (sort === 'endorsed') {
        const diff = (reactionTotals.get(b.id) ?? 0) - (reactionTotals.get(a.id) ?? 0)
        if (diff !== 0) return diff
      }
      return new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    }
    for (const bucket of map.values()) {
      bucket.sort(compare)
    }
    return map
  }, [visible, sort, reactionTotals])

  const roots = childrenMap.get(null) ?? []

  if (contributions.length === 0) {
    return (
      <EmptyState
        icon={MessageSquarePlus}
        title="The page is still blank"
        description={
          canPost
            ? 'Open the exchange with a thesis, a piece of evidence, or the question that is actually on your mind.'
            : 'No contributions have been published in this lab yet.'
        }
        action={
          canPost ? (
            <button
              type="button"
              onClick={() => onReply(null)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <PenLine className="size-4" aria-hidden="true" />
              Write the first contribution
            </button>
          ) : undefined
        }
      />
    )
  }

  if (visible.length === 0) {
    return (
      <EmptyState
        icon={SearchX}
        title="No contributions match these filters"
        description={`Nothing in this lab is currently filtered as ${typeFilter !== 'all' ? typeFilter : ''}${
          typeFilter !== 'all' && statusFilter !== 'all' ? ' and ' : ''
        }${statusFilter !== 'all' ? statusFilter : ''}.`}
        action={
          <button
            type="button"
            onClick={onClearFilters}
            className="inline-flex items-center rounded-lg border border-border bg-background px-3.5 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Clear filters
          </button>
        }
      />
    )
  }

  function renderNode(contribution: Contribution, depth: number) {
    const children = childrenMap.get(contribution.id) ?? []
    const collapsed = collapsedIds.has(contribution.id)
    const indent = depth === 0 ? '' : depth < 4 ? 'ml-3 pl-3 sm:ml-5 sm:pl-5' : 'ml-2 pl-2'

    return (
      <li key={contribution.id}>
        <ContributionCard
          contribution={contribution}
          depth={depth}
          replyCount={children.length}
          collapsed={collapsed}
          onToggleCollapse={() => onToggleCollapse(contribution.id)}
        />
        {children.length > 0 && !collapsed ? (
          <ul
            className={cn(
              'mt-3 space-y-3 border-l border-border',
              indent,
              depth >= 4 && 'border-dashed',
            )}
          >
            {children.map((child) => renderNode(child, depth + 1))}
          </ul>
        ) : null}
      </li>
    )
  }

  return (
    <div>
      <ol className="space-y-4" aria-label={`Contributions in ${room.title}, ordered by ${
        sort === 'oldest' ? 'reading order' : sort === 'newest' ? 'newest first' : 'most endorsed'
      }`}>
        {roots.map((root) => renderNode(root, 0))}
      </ol>
    </div>
  )
}
