'use client'

import { Compass, KeyRound, Plus, Search, SearchX, Waypoints } from 'lucide-react'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { EditorialHeader } from '@/components/layout/editorial-header'
import { PageContainer } from '@/components/layout/page-container'
import { JoinByCodeDialog } from '@/components/rooms/join-by-code-dialog'
import { RoomCard, toRoomCardData } from '@/components/rooms/room-card'
import { EditorialSkeleton } from '@/components/states/editorial-skeleton'
import { EmptyState } from '@/components/states/empty-state'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useRoomDirectory } from '@/hooks/use-rooms'
import { useAuth } from '@/lib/auth-context'
import { ROOM_STATUS_META } from '@/lib/tabula'
import type { RoomStatus, RoomSummary } from '@/lib/types'
import { cn } from '@/lib/utils'

type TabKey = 'public' | 'mine' | 'joined'
type StatusFilter = 'all' | RoomStatus
type SortKey = 'recent' | 'active' | 'contributions'

const SORT_OPTIONS: Array<{ value: SortKey; label: string }> = [
  { value: 'recent', label: 'Most recent' },
  { value: 'active', label: 'Most active' },
  { value: 'contributions', label: 'Most contributions' },
]

const STATUS_OPTIONS: Array<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: 'All statuses' },
  { value: 'active', label: ROOM_STATUS_META.active.label },
  { value: 'resolved', label: ROOM_STATUS_META.resolved.label },
  { value: 'locked', label: ROOM_STATUS_META.locked.label },
]

function FilterSelect({
  label,
  value,
  onChange,
  options,
  className,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: Array<{ value: string; label: string }>
  className?: string
}) {
  return (
    <Select
      items={options}
      value={value}
      onValueChange={(next) => onChange(typeof next === 'string' ? next : value)}
    >
      <SelectTrigger aria-label={label} className={cn('h-9 min-w-[9.5rem] bg-card', className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function sortRooms(rooms: RoomSummary[], sort: SortKey): RoomSummary[] {
  const list = [...rooms]
  if (sort === 'recent') {
    list.sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
  } else if (sort === 'active') {
    list.sort(
      (a, b) =>
        b.contributionCount + b.participantCount - (a.contributionCount + a.participantCount),
    )
  } else {
    list.sort((a, b) => b.contributionCount - a.contributionCount)
  }
  return list
}

function TabPanel({
  tab,
  rooms,
  query,
  status,
  tag,
  sort,
  onClearFilters,
  hasAnyRooms,
}: {
  tab: TabKey
  rooms: RoomSummary[]
  query: string
  status: StatusFilter
  tag: string
  sort: SortKey
  onClearFilters: () => void
  hasAnyRooms: boolean
}) {
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const list = rooms.filter((room) => {
      if (status !== 'all' && room.status !== status) return false
      if (tag !== 'all' && !room.tags.includes(tag)) return false
      if (!needle) return true
      return (
        room.title.toLowerCase().includes(needle) ||
        room.framing_question.toLowerCase().includes(needle) ||
        room.tags.some((item) => item.toLowerCase().includes(needle))
      )
    })
    return sortRooms(list, sort)
  }, [rooms, query, status, tag, sort])

  const filtersActive = query.trim().length > 0 || status !== 'all' || tag !== 'all'

  if (!hasAnyRooms) {
    if (tab === 'public') {
      return (
        <EmptyState
          icon={Compass}
          title="The public directory is quiet"
          description="No public labs have been opened yet. Frame a question worth thinking about and start the first one."
          action={
            <Button nativeButton={false} render={<Link href="/rooms/new" />}>
              <Plus aria-hidden="true" />
              New Discussion Lab
            </Button>
          }
        />
      )
    }
    if (tab === 'mine') {
      return (
        <EmptyState
          icon={Plus}
          title="You have not hosted a lab yet"
          description="As host you set the framing question, the ground rules, and who takes part. You can open with a thesis so the room has a spine from the first minute."
          action={
            <Button nativeButton={false} render={<Link href="/rooms/new" />}>
              <Plus aria-hidden="true" />
              New Discussion Lab
            </Button>
          }
        />
      )
    }
    return (
      <EmptyState
        icon={KeyRound}
        title="You have not joined any labs"
        description="Join a public lab from the directory, or enter an invite code a host shared with you."
      />
    )
  }

  if (filtered.length === 0) {
    return (
      <EmptyState
        icon={SearchX}
        title="No labs match those filters"
        description={
          filtersActive
            ? 'Try a broader search term, a different status, or clear the filters to see everything in this tab.'
            : 'Nothing to show here yet.'
        }
        action={
          filtersActive ? (
            <Button variant="outline" onClick={onClearFilters}>
              Clear filters
            </Button>
          ) : undefined
        }
      />
    )
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {filtered.map((room) => (
        <RoomCard key={room.id} room={toRoomCardData(room)} />
      ))}
    </div>
  )
}

export function DashboardView() {
  const { user } = useAuth()
  const { data, isLoading, isError, refetch } = useRoomDirectory()
  const [tab, setTab] = useState<TabKey>('public')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [tag, setTag] = useState('all')
  const [sort, setSort] = useState<SortKey>('recent')
  const [joinOpen, setJoinOpen] = useState(false)

  const rooms = useMemo(() => data ?? [], [data])

  const publicRooms = useMemo(
    () => rooms.filter((room) => room.visibility === 'public'),
    [rooms],
  )
  const myRooms = useMemo(
    () =>
      rooms.filter(
        (room) => room.myRole === 'host' || (!!user && room.created_by === user.id),
      ),
    [rooms, user],
  )
  const joinedRooms = useMemo(() => rooms.filter((room) => room.myRole !== null), [rooms])

  const allTags = useMemo(
    () => Array.from(new Set(rooms.flatMap((room) => room.tags))).sort((a, b) => a.localeCompare(b)),
    [rooms],
  )

  const tagOptions = useMemo(
    () => [
      { value: 'all', label: 'All topics' },
      ...allTags.map((item) => ({ value: item, label: `#${item}` })),
    ],
    [allTags],
  )

  const clearFilters = () => {
    setQuery('')
    setStatus('all')
    setTag('all')
  }

  const tabMeta: Array<{ key: TabKey; label: string; count: number }> = [
    { key: 'public', label: 'All Public Labs', count: publicRooms.length },
    { key: 'mine', label: 'My Rooms', count: myRooms.length },
    { key: 'joined', label: 'Joined', count: joinedRooms.length },
  ]

  return (
    <div className="flex min-h-screen flex-col">
      <EditorialHeader />

      <main className="flex-1 py-10 sm:py-14">
        <PageContainer>
          <header className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="meta-label">Your reading room</p>
              <h1 className="mt-3 font-serif text-4xl font-medium leading-tight tracking-[-0.02em] text-balance sm:text-[2.75rem]">
                Labs worth your attention
              </h1>
              <p className="mt-3 text-[15px] leading-relaxed text-pretty text-muted-foreground">
                Browse public discussions, return to labs you host, or pick up the threads you joined.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" onClick={() => setJoinOpen(true)}>
                <KeyRound aria-hidden="true" />
                Join by Invite Code
              </Button>
              <Button nativeButton={false} render={<Link href="/rooms/new" />}>
                <Plus aria-hidden="true" />
                New Discussion Lab
              </Button>
            </div>
          </header>

          <Tabs
            value={tab}
            onValueChange={(value) => setTab(value as TabKey)}
            className="mt-10"
          >
            <div className="flex flex-col gap-4 border-b border-border pb-4 lg:flex-row lg:items-center lg:justify-between">
              <TabsList className="h-9 w-full sm:w-fit">
                {tabMeta.map((item) => (
                  <TabsTrigger key={item.key} value={item.key} className="gap-2 px-3">
                    {item.label}
                    <span className="rounded-sm bg-background/70 px-1.5 font-mono text-[10.5px] text-muted-foreground">
                      {item.count}
                    </span>
                  </TabsTrigger>
                ))}
              </TabsList>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-full sm:w-64">
                  <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                  />
                  <Input
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search labs, questions, tags"
                    aria-label="Search labs"
                    className="h-9 bg-card pl-9"
                  />
                </div>
                <FilterSelect
                  label="Filter by status"
                  value={status}
                  onChange={(value) => setStatus(value as StatusFilter)}
                  options={STATUS_OPTIONS}
                />
                <FilterSelect
                  label="Filter by topic"
                  value={tag}
                  onChange={setTag}
                  options={tagOptions}
                />
                <FilterSelect
                  label="Sort labs"
                  value={sort}
                  onChange={(value) => setSort(value as SortKey)}
                  options={SORT_OPTIONS}
                />
              </div>
            </div>

            <div className="mt-6">
              {isLoading ? (
                <EditorialSkeleton variant="room-card-grid" count={6} />
              ) : isError ? (
                <EmptyState
                  icon={Waypoints}
                  title="The directory is out of reach"
                  description="We could not load your labs just now. Check your connection and try again."
                  action={
                    <Button variant="outline" onClick={() => refetch()}>
                      Try again
                    </Button>
                  }
                />
              ) : (
                <>
                  <TabsContent value="public">
                    <TabPanel
                      tab="public"
                      rooms={publicRooms}
                      query={query}
                      status={status}
                      tag={tag}
                      sort={sort}
                      onClearFilters={clearFilters}
                      hasAnyRooms={publicRooms.length > 0}
                    />
                  </TabsContent>
                  <TabsContent value="mine">
                    <TabPanel
                      tab="mine"
                      rooms={myRooms}
                      query={query}
                      status={status}
                      tag={tag}
                      sort={sort}
                      onClearFilters={clearFilters}
                      hasAnyRooms={myRooms.length > 0}
                    />
                  </TabsContent>
                  <TabsContent value="joined">
                    <TabPanel
                      tab="joined"
                      rooms={joinedRooms}
                      query={query}
                      status={status}
                      tag={tag}
                      sort={sort}
                      onClearFilters={clearFilters}
                      hasAnyRooms={joinedRooms.length > 0}
                    />
                  </TabsContent>
                </>
              )}
            </div>
          </Tabs>
        </PageContainer>
      </main>

      <JoinByCodeDialog open={joinOpen} onOpenChange={setJoinOpen} />
    </div>
  )
}
