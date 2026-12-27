'use client'

import { ArrowUpRight, ListTree, Trash2 } from 'lucide-react'
import { useMemo } from 'react'
import { ContributionTypeBadge } from '@/components/discussion/contribution-type-badge'
import { EmptyState } from '@/components/states/empty-state'
import { useWorkspace } from '@/components/rooms/workspace-context'
import {
  CONTRIBUTION_STATUS_META,
  CONTRIBUTION_TYPES,
  LINK_RELATIONS,
  TYPE_ORDER,
} from '@/lib/tabula'
import type { Contribution, LinkRelation } from '@/lib/types'

type OutgoingEdge = {
  key: string
  relation: LinkRelation
  target: Contribution | undefined
  linkId: string | null
  createdBy: string | null
  fromThread: boolean
}

function shortHeadline(text: string, max = 46): string {
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`
}

export function ArgumentOutlineTable() {
  const {
    contributions,
    contributionById,
    links,
    reactions,
    profileById,
    currentUserId,
    canModerate,
    onJumpTo,
    onDeleteLink,
  } = useWorkspace()

  const reactionTotals = useMemo(() => {
    const totals = new Map<string, number>()
    for (const reaction of reactions) {
      totals.set(reaction.contribution_id, (totals.get(reaction.contribution_id) ?? 0) + 1)
    }
    return totals
  }, [reactions])

  const edgesBySource = useMemo(() => {
    const map = new Map<string, OutgoingEdge[]>()
    const push = (sourceId: string, edge: OutgoingEdge) => {
      const bucket = map.get(sourceId) ?? []
      bucket.push(edge)
      map.set(sourceId, bucket)
    }
    const covered = new Set<string>()

    for (const link of links) {
      covered.add(`${link.source_id}|${link.target_id}|${link.relation}`)
      push(link.source_id, {
        key: `link-${link.id}`,
        relation: link.relation,
        target: contributionById.get(link.target_id),
        linkId: link.id,
        createdBy: link.created_by,
        fromThread: false,
      })
    }
    for (const contribution of contributions) {
      if (
        contribution.target_contribution_id &&
        contribution.relation &&
        !covered.has(`${contribution.id}|${contribution.target_contribution_id}|${contribution.relation}`)
      ) {
        covered.add(`${contribution.id}|${contribution.target_contribution_id}|${contribution.relation}`)
        push(contribution.id, {
          key: `inline-${contribution.id}`,
          relation: contribution.relation,
          target: contributionById.get(contribution.target_contribution_id),
          linkId: null,
          createdBy: contribution.author_id,
          fromThread: false,
        })
      }
      if (contribution.parent_id) {
        covered.add(`${contribution.id}|${contribution.parent_id}|responds_to`)
        push(contribution.id, {
          key: `parent-${contribution.id}`,
          relation: 'responds_to',
          target: contributionById.get(contribution.parent_id),
          linkId: null,
          createdBy: contribution.author_id,
          fromThread: true,
        })
      }
    }
    return map
  }, [links, contributions, contributionById])

  const rows = useMemo(() => {
    return [...contributions].sort((a, b) => {
      const typeDiff = TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type)
      if (typeDiff !== 0) return typeDiff
      return new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    })
  }, [contributions])

  if (contributions.length === 0) {
    return (
      <EmptyState
        icon={ListTree}
        title="The outline is empty"
        description="Once contributions exist, this table lists every claim, author, status, endorsement count, and link."
      />
    )
  }

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card">
      <div className="overflow-x-auto scrollbar-slim">
        <table className="w-full min-w-[760px] border-collapse text-left text-[13.5px]">
          <caption className="sr-only">
            Outline of all contributions with type, author, status, endorsements, and argument links
          </caption>
          <thead>
            <tr className="border-b border-border bg-muted/60">
              <th scope="col" className="px-4 py-2.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Contribution
              </th>
              <th scope="col" className="px-4 py-2.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Author
              </th>
              <th scope="col" className="px-4 py-2.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Status
              </th>
              <th scope="col" className="px-4 py-2.5 text-right font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Endorsed
              </th>
              <th scope="col" className="px-4 py-2.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Outgoing links
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((contribution) => {
              const author = profileById.get(contribution.author_id)
              const outgoing = edgesBySource.get(contribution.id) ?? []
              return (
                <tr key={contribution.id} className="border-b border-border align-top last:border-b-0">
                  <td className="max-w-[300px] px-4 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <ContributionTypeBadge type={contribution.type} size="sm" />
                      {contribution.pinned ? (
                        <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
                          pinned
                        </span>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={() => onJumpTo(contribution.id)}
                      className="mt-1.5 inline-flex items-start gap-1 text-left font-serif text-[15px] font-medium leading-snug text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {contribution.headline}
                      <ArrowUpRight className="mt-1 size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                    </button>
                  </td>
                  <td className="px-4 py-3 text-secondary-foreground">
                    {author?.display_name ?? 'Former participant'}
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
                      {CONTRIBUTION_STATUS_META[contribution.status].label}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-[12px] tabular-nums text-secondary-foreground">
                    {reactionTotals.get(contribution.id) ?? 0}
                  </td>
                  <td className="px-4 py-3">
                    {outgoing.length === 0 ? (
                      <span className="font-mono text-[11px] text-muted-foreground">—</span>
                    ) : (
                      <ul className="flex flex-col gap-1.5">
                        {outgoing.map((edge) => {
                          const meta = LINK_RELATIONS[edge.relation]
                          const canDelete =
                            !!edge.linkId &&
                            (canModerate ||
                              (!!currentUserId && edge.createdBy === currentUserId))
                          return (
                            <li key={edge.key} className="flex items-start gap-1.5 text-[12.5px] leading-snug">
                              <span
                                aria-hidden="true"
                                className="mt-1.5 inline-block size-1.5 shrink-0 rounded-full"
                                style={{ backgroundColor: meta.color }}
                              />
                              <span>
                                <span
                                  className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em]"
                                  style={{ color: meta.color }}
                                >
                                  {meta.label}
                                </span>
                                {edge.fromThread ? (
                                  <span className="ml-1 font-mono text-[9.5px] uppercase tracking-[0.08em] text-muted-foreground">
                                    (thread)
                                  </span>
                                ) : null}
                                <span className="mx-1 text-muted-foreground">·</span>
                                {edge.target ? (
                                  <button
                                    type="button"
                                    onClick={() => onJumpTo(edge.target!.id)}
                                    className="font-serif italic text-secondary-foreground underline decoration-border underline-offset-2 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                  >
                                    {shortHeadline(edge.target.headline)}
                                  </button>
                                ) : (
                                  <span className="text-muted-foreground">a removed post</span>
                                )}
                              </span>
                              {canDelete && edge.linkId ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const link = links.find((item) => item.id === edge.linkId)
                                    if (link) onDeleteLink(link)
                                  }}
                                  aria-label={`Remove link: ${CONTRIBUTION_TYPES[contribution.type].label} ${meta.verb} ${edge.target?.headline ?? 'removed post'}`}
                                  className="ml-auto inline-flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                >
                                  <Trash2 className="size-3.5" aria-hidden="true" />
                                </button>
                              ) : null}
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
