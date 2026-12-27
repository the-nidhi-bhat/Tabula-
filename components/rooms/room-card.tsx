import { ArrowUpRight, Lock, LockKeyhole } from 'lucide-react'
import Link from 'next/link'
import {
  ContributionTypeBadge,
  TypeDistributionBar,
  typeVars,
} from '@/components/discussion/contribution-type-badge'
import { formatRelativeTime, pluralize } from '@/lib/format'
import { MEMBER_ROLES, VISIBILITY_META } from '@/lib/tabula'
import type {
  ContributionType,
  MemberRole,
  RoomStatus,
  RoomSummary,
  RoomVisibility,
} from '@/lib/types'
import { cn } from '@/lib/utils'

export function toRoomCardData(room: RoomSummary): RoomCardData {
  return {
    id: room.id,
    title: room.title,
    framingQuestion: room.framing_question,
    tags: room.tags,
    visibility: room.visibility,
    status: room.status,
    myRole: room.myRole,
    participantCount: room.participantCount,
    contributionCount: room.contributionCount,
    typeCounts: room.typeCounts,
    updatedAt: room.updated_at,
  }
}

export type RoomCardData = {
  id?: string
  title: string
  framingQuestion: string
  tags: string[]
  visibility: RoomVisibility
  status: RoomStatus
  myRole?: MemberRole | null
  participantCount?: number
  contributionCount?: number
  typeCounts?: Record<ContributionType, number>
  updatedAt?: string
}

export function RoomStatusBadge({ status }: { status: RoomStatus }) {
  if (status === 'active') {
    return (
      <span
        style={typeVars('evidence')}
        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--type-border)] bg-[var(--type-tint)] px-2.5 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.13em] text-[var(--type-ink)]"
      >
        <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
        Active
      </span>
    )
  }
  if (status === 'resolved') {
    return (
      <span
        style={typeVars('synthesis')}
        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--type-border)] bg-[var(--type-tint)] px-2.5 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.13em] text-[var(--type-ink)]"
      >
        <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
        Resolved
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted px-2.5 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.13em] text-secondary-foreground">
      <LockKeyhole className="size-3" aria-hidden="true" />
      Locked
    </span>
  )
}

export function VisibilityBadge({ visibility }: { visibility: RoomVisibility }) {
  if (visibility === 'public') return null
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-2.5 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.13em] text-muted-foreground">
      <Lock className="size-3" aria-hidden="true" />
      {VISIBILITY_META.private.label}
    </span>
  )
}

export function RoomCard({
  room,
  className,
  showArrow = true,
}: {
  room: RoomCardData
  className?: string
  showArrow?: boolean
}) {
  const href = room.id ? `/rooms/${room.id}` : undefined
  const roleLabel = room.myRole ? MEMBER_ROLES[room.myRole].label : null
  const totalContributions =
    room.contributionCount ??
    (room.typeCounts
      ? Object.values(room.typeCounts).reduce((sum, value) => sum + value, 0)
      : 0)

  const topType = room.typeCounts
    ? (Object.entries(room.typeCounts) as Array<[ContributionType, number]>).sort(
        (a, b) => b[1] - a[1],
      )[0]
    : undefined

  return (
    <article
      className={cn(
        'group relative flex h-full flex-col gap-4 rounded-lg border border-border bg-card p-5 transition-[border-color,box-shadow] duration-200 hover:border-foreground/25 hover:shadow-[0_1px_0_0_var(--border)]',
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <RoomStatusBadge status={room.status} />
        <VisibilityBadge visibility={room.visibility} />
        {roleLabel ? (
          <span className="inline-flex items-center rounded-full border border-foreground/15 bg-background px-2.5 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.13em] text-foreground">
            You: {roleLabel}
          </span>
        ) : null}
        {showArrow && href ? (
          <ArrowUpRight
            aria-hidden="true"
            className="ml-auto size-4 text-muted-foreground transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground"
          />
        ) : null}
      </div>

      <div className="space-y-2">
        <h3 className="font-serif text-[22px] leading-snug tracking-[-0.01em] text-balance text-foreground">
          {href ? (
            <Link
              href={href}
              className="rounded-sm outline-none after:absolute after:inset-0 after:content-[''] focus-visible:underline focus-visible:decoration-1 focus-visible:underline-offset-4"
            >
              {room.title}
            </Link>
          ) : (
            room.title
          )}
        </h3>
        <p className="line-clamp-2 font-serif text-[15px] italic leading-relaxed text-pretty text-muted-foreground">
          {room.framingQuestion}
        </p>
      </div>

      {room.tags.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5" aria-label="Topic tags">
          {room.tags.slice(0, 4).map((tag) => (
            <li
              key={tag}
              className="rounded-sm bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground"
            >
              #{tag}
            </li>
          ))}
          {room.tags.length > 4 ? (
            <li className="px-1 font-mono text-[11px] text-muted-foreground">
              +{room.tags.length - 4}
            </li>
          ) : null}
        </ul>
      ) : null}

      <div className="mt-auto space-y-3 pt-1">
        <TypeDistributionBar counts={room.typeCounts ?? ({} as Record<ContributionType, number>)} />
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
          <span>
            {pluralize(totalContributions, 'contribution')}
            {typeof room.participantCount === 'number'
              ? ` · ${pluralize(room.participantCount, 'participant')}`
              : ''}
          </span>
          <span className="flex items-center gap-2">
            {topType && topType[1] > 0 ? (
              <ContributionTypeBadge type={topType[0]} size="sm" />
            ) : null}
            {room.updatedAt ? <span>{formatRelativeTime(room.updatedAt)}</span> : null}
          </span>
        </div>
      </div>
    </article>
  )
}
