'use client'

import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  EyeOff,
  Flag,
  Link2,
  MoreHorizontal,
  Pencil,
  Pin,
  PinOff,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Waypoints,
} from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  ContributionTypeBadge,
  ContributionTypeIcon,
  typeVars,
} from '@/components/discussion/contribution-type-badge'
import { Markdown } from '@/components/discussion/markdown'
import { ReactionBar } from '@/components/discussion/reaction-bar'
import { useWorkspace } from '@/components/rooms/workspace-context'
import {
  formatDateTime,
  formatRelativeTime,
  hostOf,
  initialsOf,
  isEdited,
} from '@/lib/format'
import {
  canDeleteContribution,
  canEditContribution,
  canFlagContribution,
  canResolveContribution,
  CONTRIBUTION_TYPES,
  LINK_RELATIONS,
  QUICK_REPLY_SUGGESTIONS,
} from '@/lib/tabula'
import type { Contribution } from '@/lib/types'
import { cn } from '@/lib/utils'

function StatusPill({
  icon: Icon,
  label,
  className,
}: {
  icon?: typeof Pin
  label: string
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border border-border bg-background px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground',
        className,
      )}
    >
      {Icon ? <Icon className="size-3" aria-hidden="true" /> : null}
      {label}
    </span>
  )
}

export function ContributionCard({
  contribution,
  depth = 0,
  replyCount = 0,
  collapsed = false,
  onToggleCollapse,
}: {
  contribution: Contribution
  depth?: number
  replyCount?: number
  collapsed?: boolean
  onToggleCollapse?: () => void
}) {
  const {
    room,
    contributionById,
    profileById,
    currentUserId,
    myRole,
    canPost,
    canModerate,
    highlightedId,
    onReply,
    onEdit,
    onDelete,
    onModerate,
    onFlag,
    onConnect,
    onJumpTo,
  } = useWorkspace()

  const author = profileById.get(contribution.author_id)
  const authorName = author?.display_name ?? 'Former participant'
  const authorHandle = author?.handle ?? null
  const isMine = !!currentUserId && contribution.author_id === currentUserId
  const editable = canEditContribution(contribution, currentUserId, room.status)
  const deletable = canDeleteContribution(contribution, currentUserId, myRole, room.status)
  const flaggable = canFlagContribution(contribution, currentUserId, myRole, room.status)
  const resolvable = canResolveContribution(contribution, currentUserId, myRole)
  const isModerator = canModerate || myRole === 'host'
  const highlighted = highlightedId === contribution.id
  const edited = isEdited(contribution.created_at, contribution.updated_at)

  const linkTarget =
    contribution.target_contribution_id && contribution.relation
      ? contributionById.get(contribution.target_contribution_id)
      : undefined
  const relationMeta = contribution.relation ? LINK_RELATIONS[contribution.relation] : null
  const quickReplies = QUICK_REPLY_SUGGESTIONS[contribution.type]
  const isHidden = contribution.status === 'hidden'

  return (
    <article
      id={`contrib-${contribution.id}`}
      style={typeVars(contribution.type)}
      aria-label={`${CONTRIBUTION_TYPES[contribution.type].label} by ${authorName}: ${contribution.headline}`}
      className={cn(
        'relative scroll-mt-28 rounded-lg border border-border border-l-[3px] border-l-[var(--type-ink)] bg-card px-4 py-4 transition-shadow duration-300 sm:px-5',
        highlighted && 'ring-2 ring-ring ring-offset-2 ring-offset-background',
        contribution.pinned && 'shadow-[0_0_0_1px_var(--type-border)]',
        isHidden && 'opacity-75',
        contribution.status === 'resolved' && 'bg-[linear-gradient(0deg,var(--background),var(--background))]',
      )}
    >
      <header className="flex flex-wrap items-center gap-1.5">
        <ContributionTypeBadge type={contribution.type} />
        {contribution.pinned ? <StatusPill icon={Pin} label="Pinned" className="text-foreground" /> : null}
        {contribution.status === 'resolved' ? (
          <StatusPill
            icon={CheckCircle2}
            label="Resolved"
            className="border-[var(--type-synthesis-border)] bg-[var(--type-synthesis-tint)] text-[var(--type-synthesis)]"
          />
        ) : null}
        {contribution.status === 'flagged' ? (
          <StatusPill
            icon={Flag}
            label="Flagged"
            className="border-[var(--type-counterargument-border)] bg-[var(--type-counterargument-tint)] text-[var(--type-counterargument)]"
          />
        ) : null}
        {isHidden ? (
          <StatusPill
            icon={EyeOff}
            label="Hidden by moderator"
            className="border-[var(--type-question-border)] bg-[var(--type-question-tint)] text-[var(--type-question)]"
          />
        ) : null}

        <div className="ml-auto flex items-center gap-1">
          {replyCount > 0 && onToggleCollapse ? (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-expanded={!collapsed}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 font-mono text-[11px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {collapsed ? (
                <ChevronDown className="size-3.5" aria-hidden="true" />
              ) : (
                <ChevronUp className="size-3.5" aria-hidden="true" />
              )}
              {collapsed ? `Show ${replyCount} ${replyCount === 1 ? 'reply' : 'replies'}` : 'Collapse'}
            </button>
          ) : null}

          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <button
                  type="button"
                  aria-label={`Actions for “${contribution.headline}”`}
                  className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              }
            >
              <MoreHorizontal className="size-4" aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuGroup>
                <DropdownMenuLabel className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                  {CONTRIBUTION_TYPES[contribution.type].label}
                </DropdownMenuLabel>
              </DropdownMenuGroup>
              {canPost ? (
                <DropdownMenuItem onClick={() => onReply(contribution)}>
                  <ContributionTypeIcon type={contribution.type} className="size-3.5" />
                  Reply to thread
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuItem onClick={() => onConnect(contribution)}>
                <Waypoints aria-hidden="true" />
                Connect to a post
              </DropdownMenuItem>

              {editable ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => onEdit(contribution)}>
                    <Pencil aria-hidden="true" />
                    Edit
                  </DropdownMenuItem>
                </>
              ) : null}

              {resolvable && contribution.status === 'active' ? (
                <DropdownMenuItem onClick={() => onModerate(contribution, 'resolve')}>
                  <Check aria-hidden="true" />
                  Mark as resolved
                </DropdownMenuItem>
              ) : null}
              {resolvable && contribution.status === 'resolved' ? (
                <DropdownMenuItem onClick={() => onModerate(contribution, 'unresolve')}>
                  <RotateCcw aria-hidden="true" />
                  Reopen
                </DropdownMenuItem>
              ) : null}

              {isModerator ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuGroup>
                    <DropdownMenuLabel className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                      <ShieldCheck className="size-3" aria-hidden="true" />
                      Moderation
                    </DropdownMenuLabel>
                  </DropdownMenuGroup>
                  <DropdownMenuItem
                    onClick={() => onModerate(contribution, contribution.pinned ? 'unpin' : 'pin')}
                  >
                    {contribution.pinned ? <PinOff aria-hidden="true" /> : <Pin aria-hidden="true" />}
                    {contribution.pinned ? 'Unpin' : 'Pin to top'}
                  </DropdownMenuItem>
                  {contribution.status === 'flagged' ? (
                    <DropdownMenuItem onClick={() => onModerate(contribution, 'dismiss_flag')}>
                      <Check aria-hidden="true" />
                      Dismiss flag
                    </DropdownMenuItem>
                  ) : null}
                  {!isHidden ? (
                    <DropdownMenuItem onClick={() => onModerate(contribution, 'hide')}>
                      <EyeOff aria-hidden="true" />
                      Hide contribution
                    </DropdownMenuItem>
                  ) : (
                    <DropdownMenuItem onClick={() => onModerate(contribution, 'restore')}>
                      <RotateCcw aria-hidden="true" />
                      Restore contribution
                    </DropdownMenuItem>
                  )}
                </>
              ) : null}

              {flaggable ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => onFlag(contribution)}>
                    <Flag aria-hidden="true" />
                    Flag for moderation
                  </DropdownMenuItem>
                </>
              ) : null}

              {deletable ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onClick={() => onDelete(contribution)}>
                    <Trash2 aria-hidden="true" />
                    Delete
                  </DropdownMenuItem>
                </>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <h3 className="mt-3 font-serif text-[19px] font-medium leading-snug tracking-[-0.005em] text-balance text-foreground">
        {contribution.headline}
      </h3>

      {contribution.body.trim() ? (
        <Markdown content={contribution.body} compact className="mt-2 max-w-[68ch]" />
      ) : null}

      {contribution.source_url ? (
        <p className="mt-3">
          <a
            href={contribution.source_url}
            target="_blank"
            rel="noopener noreferrer nofollow ugc"
            className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-border bg-background px-2 py-1 font-mono text-[11.5px] text-secondary-foreground underline-offset-4 transition-colors hover:border-foreground/30 hover:text-foreground hover:underline"
          >
            <Link2 className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">Source · {hostOf(contribution.source_url)}</span>
          </a>
        </p>
      ) : null}

      {contribution.target_contribution_id && relationMeta ? (
        <p className="mt-3 flex flex-wrap items-center gap-1.5 text-[12.5px]">
          <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em]" style={{ color: relationMeta.color }}>
            <span
              aria-hidden="true"
              className="inline-block size-1.5 rounded-full"
              style={{ backgroundColor: relationMeta.color }}
            />
            {relationMeta.label}
          </span>
          {linkTarget ? (
            <button
              type="button"
              onClick={() => onJumpTo(linkTarget.id)}
              className="max-w-full truncate rounded-sm font-serif text-[13.5px] italic text-muted-foreground underline decoration-border underline-offset-4 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              “{linkTarget.headline}”
            </button>
          ) : (
            <span className="font-serif text-[13.5px] italic text-muted-foreground">
              a contribution no longer in this lab
            </span>
          )}
        </p>
      ) : null}

      <footer className="mt-4 space-y-3">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
          <Avatar size="sm">
            {author?.avatar_url ? <AvatarImage src={author.avatar_url} alt="" /> : null}
            <AvatarFallback className="font-mono text-[9.5px]">
              {initialsOf(authorName)}
            </AvatarFallback>
          </Avatar>
          <span className="max-w-[14rem] truncate font-medium text-foreground">{authorName}</span>
          {authorHandle ? (
            <span className="hidden font-mono text-[11px] text-muted-foreground sm:inline">
              @{authorHandle}
            </span>
          ) : null}
          <span aria-hidden="true" className="text-muted-foreground">
            ·
          </span>
          <time
            dateTime={contribution.created_at}
            title={formatDateTime(contribution.created_at)}
            className="font-mono text-[11px] text-muted-foreground"
          >
            {formatRelativeTime(contribution.created_at)}
          </time>
          {edited ? (
            <span
              className="font-mono text-[10px] uppercase tracking-[0.08em] text-muted-foreground"
              title={`Edited ${formatDateTime(contribution.updated_at)}`}
            >
              edited
            </span>
          ) : null}
          {isMine ? (
            <span className="ml-auto font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
              You
            </span>
          ) : null}
        </div>

        <ReactionBar contribution={contribution} />

        {canPost && !isHidden ? (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-dashed border-border pt-3">
            <span className="meta-label mr-1 text-[10px]">Reply as</span>
            {quickReplies.map((type) => (
              <button
                key={type}
                type="button"
                style={typeVars(type)}
                onClick={() => onReply(contribution, type)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--type-border)] bg-[var(--type-tint)] px-2.5 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[var(--type-ink)] transition-colors hover:border-[var(--type-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <ContributionTypeIcon type={type} className="size-3" />
                {CONTRIBUTION_TYPES[type].label}
              </button>
            ))}
          </div>
        ) : null}
      </footer>

      {depth >= 2 ? <span className="sr-only">Nested {depth + 1} levels deep</span> : null}
    </article>
  )
}
