'use client'

import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  KeyRound,
  LockKeyhole,
  Map as MapIcon,
  PanelLeft,
  PenLine,
  Pin,
  Settings,
  ShieldCheck,
  Sparkles,
  Waypoints,
} from 'lucide-react'
import Link from 'next/link'
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { toast } from 'sonner'
import { AiSynthesisPanel, AiSynthesisSheet } from '@/components/ai/ai-synthesis-drawer'
import { ArgumentMapCanvas } from '@/components/discussion/argument-map-canvas'
import { ArgumentOutlineTable } from '@/components/discussion/argument-outline-table'
import { ContributionComposer, type ComposerState } from '@/components/discussion/contribution-composer'
import { ContributionThread } from '@/components/discussion/contribution-thread'
import {
  ContributionTypeIcon,
  typeVars,
} from '@/components/discussion/contribution-type-badge'
import { FlagContributionDialog } from '@/components/discussion/flag-contribution-dialog'
import {
  LinkContributionDialog,
  type LinkDialogState,
} from '@/components/discussion/link-contribution-dialog'
import { Markdown } from '@/components/discussion/markdown'
import { EditorialHeader } from '@/components/layout/editorial-header'
import { PageContainer } from '@/components/layout/page-container'
import { ModerationQueueSheet } from '@/components/rooms/moderation-queue-sheet'
import { RoomAccessDenied } from '@/components/rooms/room-access-denied'
import { RoomSettingsDialog } from '@/components/rooms/room-settings-dialog'
import {
  RoomSidebar,
  ViewSwitcher,
  type TypeFilter,
  type WorkspaceView,
} from '@/components/rooms/room-sidebar'
import {
  WorkspaceProvider,
  type ThreadSort,
  type WorkspaceContextValue,
} from '@/components/rooms/workspace-context'
import { RoomStatusBadge, VisibilityBadge } from '@/components/rooms/room-card'
import { EditorialSkeleton } from '@/components/states/editorial-skeleton'
import { EmptyState } from '@/components/states/empty-state'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { UUID_PATTERN, profileMapFrom, useProfiles } from '@/hooks/use-profiles'
import { useJoinPublicRoom, useUpdateRoom } from '@/hooks/use-rooms'
import {
  useAiSummaries,
  useContributionLinks,
  useContributions,
  useDeleteContribution,
  useDeleteLink,
  useModerateContribution,
  useRoom,
  useRoomFlags,
  useRoomInvite,
  useRoomMembers,
  useRoomReactions,
  useToggleReaction,
} from '@/hooks/use-room-workspace'
import { useRoomRealtime } from '@/hooks/use-room-realtime'
import { useAuth } from '@/lib/auth-context'
import { formatRelativeTime, pluralize } from '@/lib/format'
import {
  CONTRIBUTION_TYPES,
  MEMBER_ROLES,
  ROOM_STATUS_META,
  TYPE_ORDER,
  canModerate as roleCanModerate,
  canPostAs,
  emptyTypeCounts,
} from '@/lib/tabula'
import type {
  Contribution,
  ContributionStatus,
  ContributionType,
  ModerationAction,
} from '@/lib/types'
import { cn } from '@/lib/utils'

const THREAD_STATUS_OPTIONS: Array<{ value: 'all' | ContributionStatus; label: string }> = [
  { value: 'all', label: 'All statuses' },
  { value: 'active', label: 'Open' },
  { value: 'flagged', label: 'Flagged' },
  { value: 'resolved', label: 'Resolved' },
]

const THREAD_SORT_OPTIONS: Array<{ value: ThreadSort; label: string }> = [
  { value: 'oldest', label: 'Oldest first (reading order)' },
  { value: 'newest', label: 'Newest first' },
  { value: 'endorsed', label: 'Most endorsed' },
]

const MODERATION_TOASTS: Record<ModerationAction, string | null> = {
  flag: null,
  dismiss_flag: 'Flag dismissed.',
  hide: 'Contribution hidden.',
  restore: 'Contribution restored.',
  pin: 'Pinned to the top of the lab.',
  unpin: 'Unpinned.',
  resolve: 'Marked as resolved.',
  unresolve: 'Reopened.',
}

function RoomFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <EditorialHeader />
      <main className="flex-1 py-10 sm:py-14">
        <PageContainer>{children}</PageContainer>
      </main>
    </div>
  )
}

function TypeChip({
  type,
  label,
  count,
  active,
  onClick,
}: {
  type?: ContributionType
  label: string
  count: number
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      style={type ? typeVars(type) : undefined}
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.1em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        active
          ? type
            ? 'border-[var(--type-ink)] bg-[var(--type-tint)] text-[var(--type-ink)]'
            : 'border-foreground bg-foreground text-background'
          : 'border-border bg-card text-muted-foreground hover:border-foreground/30 hover:text-foreground',
      )}
    >
      {type ? <ContributionTypeIcon type={type} className="size-3" /> : null}
      {label}
      <span className={cn('tabular-nums', active ? 'opacity-80' : 'text-muted-foreground')}>
        {count}
      </span>
    </button>
  )
}

const DOCKED_AI_QUERY = '(min-width: 1280px)'

function subscribeToDockedLayout(onChange: () => void) {
  const media = window.matchMedia(DOCKED_AI_QUERY)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

function prefersDockedLayout() {
  return window.matchMedia(DOCKED_AI_QUERY).matches
}

function useDockedLayout() {
  return useSyncExternalStore(subscribeToDockedLayout, prefersDockedLayout, () => false)
}

export function RoomWorkspace({ roomId }: { roomId: string }) {
  const { user, profile } = useAuth()
  const validId = UUID_PATTERN.test(roomId)

  const roomQuery = useRoom(roomId)
  const membersQuery = useRoomMembers(roomId)
  const contributionsQuery = useContributions(roomId)
  const linksQuery = useContributionLinks(roomId)
  const reactionsQuery = useRoomReactions(roomId)
  const summariesQuery = useAiSummaries(roomId)

  const room = roomQuery.data ?? null
  const members = useMemo(() => membersQuery.data ?? [], [membersQuery.data])
  const contributions = useMemo(() => contributionsQuery.data ?? [], [contributionsQuery.data])
  const links = linksQuery.data ?? []
  const reactions = reactionsQuery.data ?? []
  const summaries = summariesQuery.data ?? []

  const myRole = user ? (members.find((member) => member.user_id === user.id)?.role ?? null) : null
  const isModerator = roleCanModerate(myRole)

  const flagsQuery = useRoomFlags(roomId, isModerator)
  const inviteQuery = useRoomInvite(roomId, isModerator)
  const flags = flagsQuery.data ?? []

  const profileIds = useMemo(
    () => [...members.map((member) => member.user_id), ...contributions.map((item) => item.author_id)],
    [members, contributions],
  )
  const profilesQuery = useProfiles(profileIds)
  const profileById = useMemo(() => profileMapFrom(profilesQuery.data), [profilesQuery.data])

  const moderateContribution = useModerateContribution(roomId)
  const removeContribution = useDeleteContribution(roomId)
  const removeLink = useDeleteLink(roomId)
  const toggleReaction = useToggleReaction(roomId)
  const joinPublic = useJoinPublicRoom(roomId)
  const updateRoom = useUpdateRoom(roomId)

  useRoomRealtime(roomId)

  const [viewChoice, setViewChoice] = useState<WorkspaceView | null>(null)
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | ContributionStatus>('all')
  const [sort, setSort] = useState<ThreadSort>('oldest')
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set())
  const [highlightId, setHighlightId] = useState<string | null>(null)
  const [composer, setComposer] = useState<ComposerState | null>(null)
  const [flagTarget, setFlagTarget] = useState<Contribution | null>(null)
  const [linkDialog, setLinkDialog] = useState<LinkDialogState>({ open: false })
  const [moderationOpen, setModerationOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const aiDocked = useDockedLayout()
  // null follows the layout: the docked AI drawer starts open on wide screens only.
  const [aiOpen, setAiOpen] = useState<boolean | null>(null)
  const [aiSheetOpen, setAiSheetOpen] = useState(false)
  const aiVisible = aiOpen ?? aiDocked
  const [outlineMode, setOutlineMode] = useState<'map' | 'outline'>('map')
  const highlightTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (highlightTimer.current) clearTimeout(highlightTimer.current)
    }
  }, [])

  if (!validId) {
    return <RoomAccessDenied roomId={roomId} invalidId />
  }

  if (roomQuery.isPending) {
    return (
      <div className="flex min-h-screen flex-col">
        <EditorialHeader />
        <main className="flex-1 py-10 sm:py-14">
          <PageContainer>
            <EditorialSkeleton variant="workspace" />
          </PageContainer>
        </main>
      </div>
    )
  }

  if (roomQuery.isError) {
    return (
      <RoomFrame>
        <EmptyState
          icon={ShieldCheck}
          title="The lab could not be opened"
          description="We could not reach the room just now. Check your connection, then try again."
          action={
            <Button variant="outline" onClick={() => roomQuery.refetch()}>
              Try again
            </Button>
          }
        />
      </RoomFrame>
    )
  }

  if (!room) {
    return <RoomAccessDenied roomId={roomId} />
  }

  const view: WorkspaceView = viewChoice ?? (profile?.default_view === 'map' ? 'map' : 'thread')
  const canPost = canPostAs(myRole, room.status)
  const contributionById = new Map(contributions.map((item) => [item.id, item]))
  const visibleContributions = contributions.filter((item) => item.status !== 'hidden')

  const typeCounts = emptyTypeCounts()
  for (const item of visibleContributions) {
    if (item.type in typeCounts) typeCounts[item.type] += 1
  }
  const pinned = visibleContributions.filter((item) => item.pinned)
  const flaggedCount = contributions.filter((item) => item.status === 'flagged').length
  const roomPath = `/rooms/${room.id}`

  const threadMatches = visibleContributions.filter((item) => {
    if (typeFilter !== 'all' && item.type !== typeFilter) return false
    if (statusFilter !== 'all' && item.status !== statusFilter) return false
    return true
  })

  function toggleCollapse(contributionId: string) {
    setCollapsedIds((current) => {
      const next = new Set(current)
      if (next.has(contributionId)) next.delete(contributionId)
      else next.add(contributionId)
      return next
    })
  }

  function jumpTo(contributionId: string) {
    const target = contributionById.get(contributionId)
    setCollapsedIds((current) => {
      const next = new Set(current)
      let cursor = target
      const guard = new Set<string>()
      while (cursor?.parent_id && !guard.has(cursor.parent_id)) {
        guard.add(cursor.parent_id)
        next.delete(cursor.parent_id)
        cursor = contributionById.get(cursor.parent_id)
      }
      return next
    })
    if (target && typeFilter !== 'all' && target.type !== typeFilter) setTypeFilter('all')
    if (target && statusFilter !== 'all' && target.status !== statusFilter) setStatusFilter('all')
    setViewChoice('thread')
    setAiSheetOpen(false)
    setSidebarOpen(false)
    if (highlightTimer.current) clearTimeout(highlightTimer.current)
    setHighlightId(contributionId)
    highlightTimer.current = setTimeout(() => setHighlightId(null), 3200)
    setTimeout(() => {
      document
        .getElementById(`contrib-${contributionId}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 80)
  }

  function handleModerate(contribution: Contribution, action: ModerationAction, reason?: string) {
    const message = MODERATION_TOASTS[action]
    moderateContribution.mutate(
      { contributionId: contribution.id, action, reason },
      {
        onSuccess: () => {
          if (message) toast.success(message)
          if (action === 'flag') toast.success('Flagged for a moderator to review.')
        },
      },
    )
  }

  function handleDelete(contribution: Contribution) {
    removeContribution.mutate(contribution.id, {
      onSuccess: () => toast.success('Contribution deleted.'),
    })
  }

  function handleToggleReaction(
    contributionId: string,
    reactionType: Parameters<WorkspaceContextValue['onToggleReaction']>[1],
    nextActive: boolean,
  ) {
    if (!user) return
    toggleReaction.mutate({ contributionId, reactionType, nextActive })
  }

  function handleConnect(source?: Contribution | null, target?: Contribution | null) {
    setLinkDialog({ open: true, sourceId: source?.id ?? null, targetId: target?.id ?? null })
  }

  async function handleJoin() {
    try {
      const role = await joinPublic.mutateAsync()
      toast.success(
        role === 'observer'
          ? 'You joined as an observer. A host can promote you to participant.'
          : role === 'participant'
            ? 'You are now a participant. Add your first contribution when ready.'
            : `You are now a ${MEMBER_ROLES[role].label.toLowerCase()}.`,
      )
    } catch {
      // useJoinPublicRoom surfaces its own toast
    }
  }

  async function handleReopen() {
    try {
      await updateRoom.mutateAsync({
        title: room!.title,
        framingQuestion: room!.framing_question,
        contextBrief: room!.context_brief,
        groundRules: room!.ground_rules,
        tags: room!.tags,
        visibility: room!.visibility,
        defaultJoinRole: room!.default_join_role,
        status: 'active',
      })
      toast.success('The lab is active again.')
    } catch {
      // useUpdateRoom surfaces its own toast
    }
  }

  async function copyInvite() {
    const code = inviteQuery.data
    if (!code) {
      toast.info(
        inviteQuery.isError
          ? 'The invite code could not be loaded.'
          : 'The invite code is still loading — try again in a moment.',
      )
      return
    }
    try {
      await navigator.clipboard.writeText(code)
      toast.success(`Invite code ${code.toUpperCase()} copied.`)
    } catch {
      toast.info(`Invite code: ${code.toUpperCase()}`)
    }
  }

  function toggleAi() {
    const next = !(aiVisible || aiSheetOpen)
    setAiOpen(next)
    setAiSheetOpen(next)
  }

  const contextValue: WorkspaceContextValue = {
    room,
    roomId: room.id,
    contributions,
    contributionById,
    links,
    reactions,
    flags,
    members,
    profileById,
    currentUserId: user?.id ?? null,
    myRole,
    canPost,
    canModerate: isModerator,
    highlightedId: highlightId,
    onReply: (parent, suggestedType) =>
      setComposer({ kind: 'create', parent: parent ?? null, suggestedType }),
    onEdit: (contribution) => setComposer({ kind: 'edit', contribution }),
    onDelete: handleDelete,
    onModerate: handleModerate,
    onFlag: (contribution) => setFlagTarget(contribution),
    onConnect: handleConnect,
    onJumpTo: jumpTo,
    onToggleReaction: handleToggleReaction,
    onDeleteLink: (link) => removeLink.mutate(link.id),
  }

  const composerKey =
    composer?.kind === 'edit'
      ? `edit-${composer.contribution.id}`
      : composer?.kind === 'create'
        ? `create-${composer.parent?.id ?? 'root'}-${composer.suggestedType ?? 'default'}`
        : 'composer'

  const aiPanelProps = {
    roomId: room.id,
    contributions: visibleContributions,
    summaries,
    canGenerate: !!user,
    redirectPath: roomPath,
    onJumpTo: jumpTo,
  }

  const showObserverBanner = room.status === 'active' && !canPost
  const observerUpgradeable =
    !!user && myRole === 'observer' && room.default_join_role === 'participant'
  const guestCanJoin = !!user && myRole === null && room.visibility === 'public'

  return (
    <div className="flex min-h-screen flex-col">
      <EditorialHeader />

      <main className="flex-1 pb-24 pt-6 sm:pt-8">
        <PageContainer width="wide">
          <header className="border-b border-border pb-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              >
                <ArrowLeft className="size-3.5" aria-hidden="true" />
                All labs
              </Link>
              <div className="flex items-center gap-1.5">
                <RoomStatusBadge status={room.status} />
                <VisibilityBadge visibility={room.visibility} />
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0 max-w-3xl">
                <h1 className="font-serif text-3xl font-medium leading-[1.12] tracking-[-0.02em] text-balance sm:text-[2.4rem]">
                  {room.title}
                </h1>
                <p className="mt-2.5 font-serif text-lg italic leading-relaxed text-pretty text-secondary-foreground sm:text-xl">
                  {room.framing_question}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  {room.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-sm bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground"
                    >
                      #{tag}
                    </span>
                  ))}
                  <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
                    {pluralize(visibleContributions.length, 'contribution')} ·{' '}
                    {pluralize(members.length, 'participant')} · updated{' '}
                    {formatRelativeTime(room.updated_at)}
                  </span>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2 lg:max-w-[420px] lg:justify-end">
                <ViewSwitcher view={view} onViewChange={(next) => setViewChoice(next)} />
                {canPost ? (
                  <Button size="sm" onClick={() => setComposer({ kind: 'create', parent: null })}>
                    <PenLine aria-hidden="true" />
                    New Contribution
                  </Button>
                ) : null}
                {isModerator ? (
                  <Button size="sm" variant="outline" onClick={() => setModerationOpen(true)}>
                    <ShieldCheck aria-hidden="true" />
                    Queue
                    {flaggedCount > 0 ? (
                      <span className="ml-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 font-mono text-[10px] text-destructive-foreground">
                        {flaggedCount}
                      </span>
                    ) : null}
                  </Button>
                ) : null}
                {isModerator ? (
                  <Button size="sm" variant="outline" onClick={copyInvite}>
                    <KeyRound aria-hidden="true" />
                    Invite code
                  </Button>
                ) : null}
                {isModerator ? (
                  <Button size="sm" variant="outline" onClick={() => setSettingsOpen(true)}>
                    <Settings aria-hidden="true" />
                    Settings
                  </Button>
                ) : null}
                <Button
                  size="sm"
                  variant={aiVisible || aiSheetOpen ? 'secondary' : 'outline'}
                  aria-pressed={aiVisible || aiSheetOpen}
                  onClick={toggleAi}
                >
                  <Sparkles aria-hidden="true" />
                  AI Lab
                </Button>
              </div>
            </div>

            {room.context_brief.trim() || room.ground_rules.trim() ? (
              <div className="mt-4">
                <Popover>
                  <PopoverTrigger
                    render={
                      <Button variant="ghost" size="sm" className="text-secondary-foreground" />
                    }
                  >
                    <BookOpen aria-hidden="true" />
                    Context brief & ground rules
                  </PopoverTrigger>
                  <PopoverContent align="start" className="w-[min(92vw,560px)] p-0">
                    <div className="max-h-[62vh] space-y-5 overflow-y-auto p-5 scrollbar-slim">
                      {room.context_brief.trim() ? (
                        <section>
                          <h2 className="meta-label">Context brief</h2>
                          <Markdown content={room.context_brief} compact className="mt-2" />
                        </section>
                      ) : null}
                      {room.ground_rules.trim() ? (
                        <section>
                          <h2 className="meta-label">Ground rules</h2>
                          <Markdown content={room.ground_rules} compact className="mt-2" />
                        </section>
                      ) : null}
                    </div>
                  </PopoverContent>
                </Popover>
              </div>
            ) : null}
          </header>

          {room.status !== 'active' ? (
            <div
              style={typeVars(room.status === 'locked' ? 'thesis' : 'synthesis')}
              className="mt-5 flex flex-wrap items-start justify-between gap-3 rounded-lg border border-[var(--type-border)] border-l-[3px] border-l-[var(--type-ink)] bg-[var(--type-tint)] px-4 py-3"
            >
              <div className="flex gap-2.5">
                {room.status === 'locked' ? (
                  <LockKeyhole
                    className="mt-0.5 size-4 shrink-0 text-[var(--type-ink)]"
                    aria-hidden="true"
                  />
                ) : (
                  <CheckCircle2
                    className="mt-0.5 size-4 shrink-0 text-[var(--type-ink)]"
                    aria-hidden="true"
                  />
                )}
                <div>
                  <p className="text-sm font-medium text-foreground">
                    {room.status === 'locked'
                      ? 'This lab is locked'
                      : 'This lab has been marked resolved'}
                  </p>
                  <p className="mt-0.5 text-[13px] leading-relaxed text-secondary-foreground">
                    {ROOM_STATUS_META[room.status].description}{' '}
                    {room.status === 'resolved'
                      ? 'Endorsements are paused as well; everything stays readable.'
                      : ''}
                  </p>
                </div>
              </div>
              {isModerator ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleReopen}
                  disabled={updateRoom.isPending}
                >
                  Reopen lab
                </Button>
              ) : null}
            </div>
          ) : null}

          {showObserverBanner ? (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3">
              <div className="flex items-start gap-2.5">
                <span
                  aria-hidden="true"
                  className="mt-0.5 inline-flex size-5 items-center justify-center rounded-full border border-border bg-background font-mono text-[9px] uppercase text-muted-foreground"
                >
                  O
                </span>
                <p className="text-[13.5px] leading-relaxed text-secondary-foreground">
                  {!user ? (
                    <>
                      <span className="font-medium text-foreground">You are reading as an observer.</span>{' '}
                      Sign in to join the lab, endorse contributions, and post.
                    </>
                  ) : myRole === 'observer' ? (
                    observerUpgradeable ? (
                      <>
                        <span className="font-medium text-foreground">
                          You are seated as an observer.
                        </span>{' '}
                        This lab welcomes participants — take a seat to post and link contributions.
                      </>
                    ) : (
                      <>
                        <span className="font-medium text-foreground">
                          This lab opens in observer mode.
                        </span>{' '}
                        You can read and endorse; a host can promote you to participant when the
                        room is ready for your contribution.
                      </>
                    )
                  ) : guestCanJoin ? (
                    <>
                      <span className="font-medium text-foreground">
                        You are visiting a public lab.
                      </span>{' '}
                      Join to endorse contributions and add your own.
                    </>
                  ) : (
                    'You can read this lab, but posting is not available with your current seat.'
                  )}
                </p>
              </div>
              {!user ? (
                <Button
                  size="sm"
                  nativeButton={false}
                  render={
                    <Link href={`/auth?redirect=${encodeURIComponent(roomPath)}`} />
                  }
                >
                  Sign in to contribute
                </Button>
              ) : observerUpgradeable || guestCanJoin ? (
                <Button size="sm" onClick={handleJoin} disabled={joinPublic.isPending}>
                  {observerUpgradeable
                    ? 'Join as Participant'
                    : `Join as ${MEMBER_ROLES[room.default_join_role].label}`}
                </Button>
              ) : null}
            </div>
          ) : null}

          <WorkspaceProvider value={contextValue}>
            <div className="mt-6 flex items-start gap-6">
              <div className="min-w-0 flex-1">
                <div
                  className={cn(
                    'grid gap-6',
                    view === 'thread' && 'xl:grid-cols-[248px_minmax(0,1fr)]',
                  )}
                >
                  {view === 'thread' ? (
                    <aside className="hidden xl:block">
                      <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pb-2 pr-1 scrollbar-slim">
                        <RoomSidebar
                          view={view}
                          onViewChange={setViewChoice}
                          typeFilter={typeFilter}
                          onTypeFilterChange={setTypeFilter}
                          typeCounts={typeCounts}
                          totalContributions={visibleContributions.length}
                        />
                      </div>
                    </aside>
                  ) : null}

                  <div className="min-w-0">
                    <div
                      className={cn(
                        'mb-4 flex flex-wrap items-center justify-between gap-2',
                        view === 'thread' && 'xl:hidden',
                      )}
                    >
                      <Button variant="outline" size="sm" onClick={() => setSidebarOpen(true)}>
                        <PanelLeft aria-hidden="true" />
                        Room panel
                      </Button>
                      <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
                        {pluralize(visibleContributions.length, 'contribution')}
                      </span>
                    </div>

                    {view === 'thread' ? (
                      <div className="mx-auto w-full max-w-3xl">
                        <div className="-mx-5 mb-4 flex gap-1.5 overflow-x-auto px-5 pb-1 no-scrollbar xl:hidden">
                          <TypeChip
                            label="All"
                            count={visibleContributions.length}
                            active={typeFilter === 'all'}
                            onClick={() => setTypeFilter('all')}
                          />
                          {TYPE_ORDER.map((type) => (
                            <TypeChip
                              key={type}
                              type={type}
                              label={CONTRIBUTION_TYPES[type].label}
                              count={typeCounts[type] ?? 0}
                              active={typeFilter === type}
                              onClick={() =>
                                setTypeFilter(typeFilter === type ? 'all' : type)
                              }
                            />
                          ))}
                        </div>

                        {pinned.length > 0 ? (
                          <section
                            aria-label="Pinned contributions"
                            className="mb-5 rounded-lg border border-border bg-card p-3"
                          >
                            <p className="meta-label flex items-center gap-1.5 px-1">
                              <Pin className="size-3.5" aria-hidden="true" />
                              Pinned
                            </p>
                            <ul className="mt-2 space-y-1">
                              {pinned.map((item) => (
                                <li key={item.id}>
                                  <button
                                    type="button"
                                    onClick={() => jumpTo(item.id)}
                                    style={typeVars(item.type)}
                                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                  >
                                    <ContributionTypeIcon
                                      type={item.type}
                                      className="size-3.5 shrink-0 text-[var(--type-ink)]"
                                    />
                                    <span className="truncate font-serif text-[14.5px] text-foreground">
                                      {item.headline}
                                    </span>
                                  </button>
                                </li>
                              ))}
                            </ul>
                          </section>
                        ) : null}

                        <div className="mb-4 flex flex-wrap items-center gap-2">
                          <Select
                            items={THREAD_STATUS_OPTIONS}
                            value={statusFilter}
                            onValueChange={(value) =>
                              setStatusFilter(
                                (typeof value === 'string' ? value : 'all') as
                                  | 'all'
                                  | ContributionStatus,
                              )
                            }
                          >
                            <SelectTrigger
                              size="sm"
                              aria-label="Filter by moderation status"
                              className="h-8 bg-card"
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {THREAD_STATUS_OPTIONS.map((option) => (
                                <SelectItem key={option.value} value={option.value}>
                                  {option.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>

                          <Select
                            items={THREAD_SORT_OPTIONS}
                            value={sort}
                            onValueChange={(value) =>
                              setSort(
                                (typeof value === 'string' ? value : 'oldest') as ThreadSort,
                              )
                            }
                          >
                            <SelectTrigger
                              size="sm"
                              aria-label="Sort contributions"
                              className="h-8 bg-card"
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {THREAD_SORT_OPTIONS.map((option) => (
                                <SelectItem key={option.value} value={option.value}>
                                  {option.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>

                          <span className="ml-auto font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
                            {threadMatches.length} shown
                          </span>
                        </div>

                        <ContributionThread
                          typeFilter={typeFilter}
                          statusFilter={statusFilter}
                          sort={sort}
                          collapsedIds={collapsedIds}
                          onToggleCollapse={toggleCollapse}
                          onClearFilters={() => {
                            setTypeFilter('all')
                            setStatusFilter('all')
                          }}
                        />
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div
                            role="group"
                            aria-label="Argument view style"
                            className="inline-grid grid-cols-2 rounded-lg border border-border bg-muted p-1"
                          >
                            <button
                              type="button"
                              aria-pressed={outlineMode === 'map'}
                              onClick={() => setOutlineMode('map')}
                              className={cn(
                                'inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                outlineMode === 'map'
                                  ? 'bg-card text-foreground shadow-sm'
                                  : 'text-muted-foreground hover:text-foreground',
                              )}
                            >
                              <MapIcon className="size-3.5" aria-hidden="true" />
                              Map
                            </button>
                            <button
                              type="button"
                              aria-pressed={outlineMode === 'outline'}
                              onClick={() => setOutlineMode('outline')}
                              className={cn(
                                'inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                outlineMode === 'outline'
                                  ? 'bg-card text-foreground shadow-sm'
                                  : 'text-muted-foreground hover:text-foreground',
                              )}
                            >
                              Outline table
                            </button>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="hidden font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground sm:inline">
                              {pluralize(visibleContributions.length, 'node')} ·{' '}
                              {pluralize(links.length, 'custom link')}
                            </span>
                            {canPost ? (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setLinkDialog({ open: true })}
                              >
                                <Waypoints aria-hidden="true" />
                                Connect posts
                              </Button>
                            ) : null}
                          </div>
                        </div>

                        {outlineMode === 'map' ? (
                          <ArgumentMapCanvas />
                        ) : (
                          <ArgumentOutlineTable />
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {aiVisible ? (
                <aside className="sticky top-24 hidden max-h-[calc(100vh-7rem)] w-[380px] shrink-0 self-start overflow-hidden rounded-lg border border-border bg-card xl:block">
                  <AiSynthesisPanel {...aiPanelProps} />
                </aside>
              ) : null}
            </div>

            <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
              <SheetContent
                side="left"
                className="w-[88vw] max-w-[330px] gap-0 overflow-y-auto p-0 scrollbar-slim sm:max-w-sm"
              >
                <SheetHeader className="border-b border-border p-4 pr-12">
                  <SheetTitle className="font-serif text-xl leading-snug">Room panel</SheetTitle>
                  <SheetDescription className="line-clamp-2">{room.title}</SheetDescription>
                </SheetHeader>
                <div className="p-4">
                  <RoomSidebar
                    view={view}
                    onViewChange={(next) => {
                      setViewChoice(next)
                      setSidebarOpen(false)
                    }}
                    typeFilter={typeFilter}
                    onTypeFilterChange={(next) => {
                      setTypeFilter(next)
                      if (next === 'all') return
                      setViewChoice('thread')
                      setSidebarOpen(false)
                    }}
                    typeCounts={typeCounts}
                    totalContributions={visibleContributions.length}
                  />
                </div>
              </SheetContent>
            </Sheet>

            <AiSynthesisSheet
              open={aiSheetOpen}
              onOpenChange={setAiSheetOpen}
              {...aiPanelProps}
            />

            {composer ? (
              <ContributionComposer
                key={composerKey}
                state={composer}
                onClose={() => setComposer(null)}
              />
            ) : null}

            {flagTarget ? (
              <FlagContributionDialog
                contribution={flagTarget}
                onClose={() => setFlagTarget(null)}
              />
            ) : null}

            <LinkContributionDialog
              state={linkDialog}
              onOpenChange={(open) => setLinkDialog((current) => ({ ...current, open }))}
            />

            {isModerator ? (
              <>
                <ModerationQueueSheet open={moderationOpen} onOpenChange={setModerationOpen} />
                <RoomSettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
              </>
            ) : null}

            {canPost ? (
              <button
                type="button"
                onClick={() => setComposer({ kind: 'create', parent: null })}
                aria-label="Add a contribution"
                className="fixed bottom-5 right-5 z-30 inline-flex items-center gap-2 rounded-full bg-primary px-4 py-3 text-sm font-medium text-primary-foreground shadow-lg transition-transform active:translate-y-px sm:hidden"
              >
                <PenLine className="size-4" aria-hidden="true" />
                Contribute
              </button>
            ) : null}
          </WorkspaceProvider>
        </PageContainer>
      </main>
    </div>
  )
}
