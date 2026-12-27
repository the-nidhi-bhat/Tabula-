'use client'

import { Map as MapIcon, MessagesSquare, SlidersHorizontal } from 'lucide-react'
import {
  ContributionTypeIcon,
  typeVars,
} from '@/components/discussion/contribution-type-badge'
import { ParticipantRoster } from '@/components/rooms/participant-roster'
import { useWorkspace } from '@/components/rooms/workspace-context'
import { formatDate } from '@/lib/format'
import {
  CONTRIBUTION_TYPES,
  MEMBER_ROLES,
  ROOM_STATUS_META,
  TYPE_ORDER,
  VISIBILITY_META,
} from '@/lib/tabula'
import type { ContributionType } from '@/lib/types'
import { cn } from '@/lib/utils'

export type WorkspaceView = 'thread' | 'map'
export type TypeFilter = 'all' | ContributionType

export function ViewSwitcher({
  view,
  onViewChange,
  className,
  compact = false,
}: {
  view: WorkspaceView
  onViewChange: (view: WorkspaceView) => void
  className?: string
  compact?: boolean
}) {
  return (
    <div
      role="group"
      aria-label="Workspace view"
      className={cn('inline-grid grid-cols-2 rounded-lg border border-border bg-muted p-1', className)}
    >
      <button
        type="button"
        aria-pressed={view === 'thread'}
        onClick={() => onViewChange('thread')}
        className={cn(
          'inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          view === 'thread'
            ? 'bg-card text-foreground shadow-sm'
            : 'text-muted-foreground hover:text-foreground',
        )}
      >
        <MessagesSquare className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
        Thread
      </button>
      <button
        type="button"
        aria-pressed={view === 'map'}
        onClick={() => onViewChange('map')}
        className={cn(
          'inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          view === 'map'
            ? 'bg-card text-foreground shadow-sm'
            : 'text-muted-foreground hover:text-foreground',
        )}
      >
        <MapIcon className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
        {compact ? 'Map' : 'Argument Map'}
      </button>
    </div>
  )
}

export function RoomSidebar({
  view,
  onViewChange,
  typeFilter,
  onTypeFilterChange,
  typeCounts,
  totalContributions,
}: {
  view: WorkspaceView
  onViewChange: (view: WorkspaceView) => void
  typeFilter: TypeFilter
  onTypeFilterChange: (filter: TypeFilter) => void
  typeCounts: Record<ContributionType, number>
  totalContributions: number
}) {
  const { room, members, profileById } = useWorkspace()
  const hostMember = members.find((member) => member.role === 'host')
  const hostName = hostMember
    ? (profileById.get(hostMember.user_id)?.display_name ?? 'The host')
    : 'No host on record'
  const maxCount = Math.max(1, ...TYPE_ORDER.map((type) => typeCounts[type] ?? 0))

  return (
    <div className="space-y-6">
      <section aria-labelledby="lab-notes-heading" className="rounded-lg border border-border bg-card p-4">
        <h2 id="lab-notes-heading" className="meta-label">
          Lab notes
        </h2>
        <dl className="mt-3 space-y-2.5 text-[13px]">
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-muted-foreground">Host</dt>
            <dd className="truncate text-right font-medium text-foreground">{hostName}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-muted-foreground">Status</dt>
            <dd className="text-right text-foreground">{ROOM_STATUS_META[room.status].label}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-muted-foreground">Visibility</dt>
            <dd className="text-right text-foreground">{VISIBILITY_META[room.visibility].label}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-muted-foreground">New members join as</dt>
            <dd className="text-right text-foreground">
              {MEMBER_ROLES[room.default_join_role].label}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-muted-foreground">Opened</dt>
            <dd className="text-right font-mono text-[12px] text-foreground">
              {formatDate(room.created_at)}
            </dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="view-heading">
        <h2 id="view-heading" className="meta-label">
          View
        </h2>
        <ViewSwitcher view={view} onViewChange={onViewChange} compact className="mt-2.5 grid w-full" />
      </section>

      <nav aria-label="Filter contributions by type">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="meta-label">Contribution mix</h2>
          <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
            {totalContributions}
          </span>
        </div>
        <ul className="mt-3 space-y-1">
          <li>
            <button
              type="button"
              aria-pressed={typeFilter === 'all'}
              onClick={() => onTypeFilterChange('all')}
              className={cn(
                'flex w-full items-center justify-between gap-2 rounded-md border-l-2 px-2.5 py-1.5 text-left text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                typeFilter === 'all'
                  ? 'border-l-foreground bg-muted font-medium text-foreground'
                  : 'border-l-transparent text-secondary-foreground hover:bg-muted/60 hover:text-foreground',
              )}
            >
              <span className="inline-flex items-center gap-2">
                <SlidersHorizontal className="size-3.5 text-muted-foreground" aria-hidden="true" />
                All types
              </span>
              <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                {totalContributions}
              </span>
            </button>
          </li>
          {TYPE_ORDER.map((type) => {
            const meta = CONTRIBUTION_TYPES[type]
            const count = typeCounts[type] ?? 0
            const active = typeFilter === type
            return (
              <li key={type}>
                <button
                  type="button"
                  aria-pressed={active}
                  style={typeVars(type)}
                  onClick={() => onTypeFilterChange(active ? 'all' : type)}
                  className={cn(
                    'w-full rounded-md border-l-2 px-2.5 py-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    active
                      ? 'border-l-[var(--type-ink)] bg-[var(--type-tint)]'
                      : 'border-l-transparent hover:bg-muted/60',
                  )}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        'inline-flex items-center gap-2 text-[13px]',
                        active ? 'font-medium text-[var(--type-ink)]' : 'text-secondary-foreground',
                      )}
                    >
                      <ContributionTypeIcon type={type} className="size-3.5" />
                      {meta.label}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                      {count}
                    </span>
                  </span>
                  <span className="mt-1.5 block h-1 w-full overflow-hidden rounded-full bg-muted">
                    <span
                      className="block h-full rounded-full"
                      style={{
                        width: `${count === 0 ? 0 : Math.max(6, (count / maxCount) * 100)}%`,
                        backgroundColor: meta.ink,
                      }}
                    />
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </nav>

      <div className="border-t border-border pt-6">
        <ParticipantRoster />
      </div>
    </div>
  )
}
