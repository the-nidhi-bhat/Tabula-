'use client'

import { Crosshair, Maximize2, Minus, Plus, Waypoints, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ContributionTypeBadge,
  typeVars,
} from '@/components/discussion/contribution-type-badge'
import { EmptyState } from '@/components/states/empty-state'
import { useWorkspace } from '@/components/rooms/workspace-context'
import { formatRelativeTime, stripMarkdown } from '@/lib/format'
import {
  CONTRIBUTION_TYPES,
  LINK_RELATIONS,
  LINK_RELATION_ORDER,
  TYPE_ORDER,
} from '@/lib/tabula'
import type { Contribution, ContributionType, LinkRelation } from '@/lib/types'
import { cn } from '@/lib/utils'

const NODE_W = 252
const NODE_H = 112
const COL_GAP = 96
const ROW_GAP = 20
const PAD_X = 28
const PAD_TOP = 46
// Extra bottom room so backward edges can arc underneath their nodes.
const PAD_BOTTOM = 96
const MIN_SCALE = 0.35
const MAX_SCALE = 1.8

type MapView = { x: number; y: number; scale: number }

const DEFAULT_VIEW: MapView = { x: 0, y: 0, scale: 0.85 }

type MapEdge = {
  key: string
  sourceId: string
  targetId: string
  relation: LinkRelation
  linkId: string | null
}

type NodePos = {
  contribution: Contribution
  x: number
  y: number
  column: number
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

function buildEdges(contributions: Contribution[], links: ReturnType<typeof useWorkspace>['links']): MapEdge[] {
  const ids = new Set(contributions.map((item) => item.id))
  const seen = new Set<string>()
  const edges: MapEdge[] = []

  const add = (edge: MapEdge) => {
    if (!ids.has(edge.sourceId) || !ids.has(edge.targetId)) return
    if (edge.sourceId === edge.targetId) return
    const signature = `${edge.sourceId}|${edge.targetId}|${edge.relation}`
    if (seen.has(signature)) return
    seen.add(signature)
    edges.push(edge)
  }

  for (const link of links) {
    add({
      key: `link-${link.id}`,
      sourceId: link.source_id,
      targetId: link.target_id,
      relation: link.relation,
      linkId: link.id,
    })
  }
  for (const contribution of contributions) {
    if (contribution.parent_id) {
      add({
        key: `parent-${contribution.id}`,
        sourceId: contribution.id,
        targetId: contribution.parent_id,
        relation: 'responds_to',
        linkId: null,
      })
    }
    if (contribution.target_contribution_id && contribution.relation) {
      add({
        key: `inline-${contribution.id}`,
        sourceId: contribution.id,
        targetId: contribution.target_contribution_id,
        relation: contribution.relation,
        linkId: null,
      })
    }
  }
  return edges
}

function buildLayout(contributions: Contribution[]) {
  const byType = new Map<ContributionType, Contribution[]>()
  for (const contribution of contributions) {
    const bucket = byType.get(contribution.type) ?? []
    bucket.push(contribution)
    byType.set(contribution.type, bucket)
  }
  // Only occupy columns for the types present, so a small lab fills the canvas.
  const activeTypes = TYPE_ORDER.filter((type) => (byType.get(type) ?? []).length > 0)

  const positions = new Map<string, NodePos>()
  let maxRows = 0
  activeTypes.forEach((type, column) => {
    const list = byType.get(type) ?? []
    list.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
    maxRows = Math.max(maxRows, list.length)
    list.forEach((contribution, row) => {
      positions.set(contribution.id, {
        contribution,
        x: PAD_X + column * (NODE_W + COL_GAP),
        y: PAD_TOP + row * (NODE_H + ROW_GAP),
        column,
      })
    })
  })

  const columns = Math.max(1, activeTypes.length)
  const width = PAD_X * 2 + columns * NODE_W + (columns - 1) * COL_GAP
  const rows = Math.max(1, maxRows)
  const height = PAD_TOP + rows * (NODE_H + ROW_GAP) - ROW_GAP + PAD_BOTTOM
  return { positions, width, height, activeTypes }
}

function edgeGeometry(from: NodePos, to: NodePos) {
  const sx = from.x + NODE_W
  const sy = from.y + NODE_H / 2
  const tx = to.x
  const ty = to.y + NODE_H / 2

  if (tx > sx) {
    const bend = Math.max(46, (tx - sx) * 0.42)
    return {
      d: `M ${sx} ${sy} C ${sx + bend} ${sy}, ${tx - bend} ${ty}, ${tx} ${ty}`,
      lx: (sx + tx) / 2,
      ly: (sy + ty) / 2 - 7,
    }
  }

  // Target sits to the left: arc underneath both nodes so the line never
  // runs through a card body.
  const span = Math.abs(from.column - to.column)
  const lift = 46 + span * 9
  const startX = from.x + NODE_W * 0.72
  const startY = from.y + NODE_H
  const endX = to.x + NODE_W * 0.72
  const endY = to.y + NODE_H
  return {
    d: `M ${startX} ${startY} C ${startX} ${startY + lift}, ${endX} ${endY + lift}, ${endX} ${endY}`,
    lx: (startX + endX) / 2,
    ly: (startY + endY) / 2 + lift * 0.75 + 12,
  }
}

export function ArgumentMapCanvas() {
  const {
    contributions,
    links,
    reactions,
    profileById,
    highlightedId,
    onConnect,
    onJumpTo,
  } = useWorkspace()

  const containerRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 0, height: 560 })
  const [manualView, setManualView] = useState<MapView | null>(null)
  const [pinnedId, setPinnedId] = useState<string | null>(null)
  const [dismissedHighlightId, setDismissedHighlightId] = useState<string | null>(null)
  const dragRef = useRef<{
    pointerId: number
    startX: number
    startY: number
    originX: number
    originY: number
  } | null>(null)

  const layout = useMemo(() => buildLayout(contributions), [contributions])
  const edges = useMemo(() => buildEdges(contributions, links), [contributions, links])

  const reactionTotals = useMemo(() => {
    const totals = new Map<string, number>()
    for (const reaction of reactions) {
      totals.set(reaction.contribution_id, (totals.get(reaction.contribution_id) ?? 0) + 1)
    }
    return totals
  }, [reactions])

  // A contribution highlighted from the thread briefly takes over the selection;
  // a node the reader clicks stays selected for as long as it is on the canvas.
  const activeHighlightId =
    highlightedId && highlightedId !== dismissedHighlightId && layout.positions.has(highlightedId)
      ? highlightedId
      : null
  const selectedId =
    activeHighlightId ?? (pinnedId && layout.positions.has(pinnedId) ? pinnedId : null)

  function selectNode(id: string) {
    setDismissedHighlightId(activeHighlightId)
    setPinnedId(id)
  }

  function clearSelection() {
    setDismissedHighlightId(activeHighlightId)
    setPinnedId(null)
  }

  useEffect(() => {
    const element = containerRef.current
    if (!element) return
    const update = () => {
      const rect = element.getBoundingClientRect()
      setSize({ width: rect.width, height: rect.height })
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  // Until the reader pans or zooms, the map keeps itself fitted to the canvas.
  const autoView = useMemo<MapView | null>(() => {
    if (size.width <= 0) return null
    const scale = clamp(
      Math.min((size.width - 28) / layout.width, (size.height - 28) / layout.height),
      0.5,
      1.05,
    )
    return {
      scale,
      x: (size.width - layout.width * scale) / 2,
      y: (size.height - layout.height * scale) / 2,
    }
  }, [layout.width, layout.height, size.width, size.height])

  const view = manualView ?? autoView ?? DEFAULT_VIEW

  const updateView = useCallback(
    (next: (current: MapView) => MapView) => {
      setManualView((current) => next(current ?? autoView ?? DEFAULT_VIEW))
    },
    [autoView],
  )

  const zoomAt = useCallback(
    (factor: number, px: number, py: number) => {
      updateView((current) => {
        const scale = clamp(current.scale * factor, MIN_SCALE, MAX_SCALE)
        const ratio = scale / current.scale
        return {
          scale,
          x: px - (px - current.x) * ratio,
          y: py - (py - current.y) * ratio,
        }
      })
    },
    [updateView],
  )

  const zoomCentre = useCallback(
    (factor: number) => zoomAt(factor, size.width / 2, size.height / 2),
    [zoomAt, size.width, size.height],
  )

  useEffect(() => {
    const element = containerRef.current
    if (!element) return
    const handleWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return
      event.preventDefault()
      const rect = element.getBoundingClientRect()
      zoomAt(event.deltaY < 0 ? 1.1 : 1 / 1.1, event.clientX - rect.left, event.clientY - rect.top)
    }
    element.addEventListener('wheel', handleWheel, { passive: false })
    return () => element.removeEventListener('wheel', handleWheel)
  }, [zoomAt])

  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    if ((event.target as HTMLElement).closest('button')) return
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: view.x,
      originY: view.y,
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    updateView((current) => ({
      ...current,
      x: drag.originX + (event.clientX - drag.startX),
      y: drag.originY + (event.clientY - drag.startY),
    }))
  }

  function handlePointerUp(event: React.PointerEvent<HTMLDivElement>) {
    if (dragRef.current?.pointerId !== event.pointerId) return
    dragRef.current = null
    try {
      event.currentTarget.releasePointerCapture(event.pointerId)
    } catch {
      // pointer capture already released
    }
  }

  if (contributions.length === 0) {
    return (
      <EmptyState
        icon={Waypoints}
        title="Nothing to map yet"
        description="The argument map draws itself from contributions and their links. Publish the first thesis and the canvas comes alive."
      />
    )
  }

  const selected = selectedId ? layout.positions.get(selectedId) : undefined
  const selectedEdges = selectedId
    ? edges.filter((edge) => edge.sourceId === selectedId || edge.targetId === selectedId)
    : []
  const connectedIds = new Set<string>()
  for (const edge of selectedEdges) {
    connectedIds.add(edge.sourceId)
    connectedIds.add(edge.targetId)
  }
  const showEdgeLabels = edges.length <= 40

  return (
    <div
      ref={containerRef}
      role="group"
      aria-label="Interactive argument map. Drag to pan, use the controls to zoom, and use the Outline table for a linear view."
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="relative h-[560px] w-full touch-none overflow-hidden rounded-lg border border-border bg-card select-none sm:h-[620px]"
      style={{
        backgroundImage: 'radial-gradient(var(--border) 1px, transparent 1px)',
        backgroundSize: '22px 22px',
      }}
    >
      <div
        className="absolute left-0 top-0 origin-top-left"
        style={{
          width: layout.width,
          height: layout.height,
          transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
        }}
      >
        <svg
          aria-hidden="true"
          width={layout.width}
          height={layout.height}
          className="pointer-events-none absolute left-0 top-0 overflow-visible"
        >
          <defs>
            {LINK_RELATION_ORDER.map((relation) => (
              <marker
                key={relation}
                id={`tabula-arrow-${relation}`}
                viewBox="0 0 10 10"
                refX="8.5"
                refY="5"
                markerWidth="7"
                markerHeight="7"
                orient="auto-start-reverse"
              >
                <path
                  d="M 0.5 1.5 L 8 5 L 0.5 8.5"
                  fill="none"
                  stroke={LINK_RELATIONS[relation].color}
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </marker>
            ))}
          </defs>

          {layout.activeTypes.map((type, column) => (
            <g key={type}>
              <circle
                cx={PAD_X + column * (NODE_W + COL_GAP) + 4}
                cy={22}
                r={3}
                fill={CONTRIBUTION_TYPES[type].ink}
              />
              <text
                x={PAD_X + column * (NODE_W + COL_GAP) + 13}
                y={26}
                fill={CONTRIBUTION_TYPES[type].ink}
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 10,
                  fontWeight: 600,
                  letterSpacing: '0.14em',
                  textTransform: 'uppercase',
                }}
              >
                {CONTRIBUTION_TYPES[type].plural}
              </text>
            </g>
          ))}

          {edges.map((edge) => {
            const from = layout.positions.get(edge.sourceId)
            const to = layout.positions.get(edge.targetId)
            if (!from || !to) return null
            const geometry = edgeGeometry(from, to)
            const meta = LINK_RELATIONS[edge.relation]
            const related = !selectedId || edge.sourceId === selectedId || edge.targetId === selectedId
            return (
              <g key={edge.key} opacity={related ? 1 : 0.28}>
                <path
                  d={geometry.d}
                  fill="none"
                  stroke={meta.color}
                  strokeWidth={selectedId && related ? 1.9 : 1.4}
                  strokeDasharray={edge.linkId ? undefined : '5 5'}
                  markerEnd={`url(#tabula-arrow-${edge.relation})`}
                  opacity={0.9}
                />
                {showEdgeLabels ? (
                  <text
                    x={geometry.lx}
                    y={geometry.ly}
                    textAnchor="middle"
                    fill={meta.color}
                    stroke="var(--card)"
                    strokeWidth={4}
                    paintOrder="stroke"
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: 8.5,
                      fontWeight: 600,
                      letterSpacing: '0.1em',
                      textTransform: 'uppercase',
                    }}
                  >
                    {meta.label}
                  </text>
                ) : null}
              </g>
            )
          })}
        </svg>

        {Array.from(layout.positions.values()).map((node) => {
          const { contribution, x, y } = node
          const author = profileById.get(contribution.author_id)
          const endorsements = reactionTotals.get(contribution.id) ?? 0
          const isSelected = selectedId === contribution.id
          const isConnected = connectedIds.has(contribution.id)
          return (
            <button
              key={contribution.id}
              type="button"
              aria-pressed={isSelected}
              aria-label={`Inspect ${CONTRIBUTION_TYPES[contribution.type].label}: ${contribution.headline}`}
              onClick={(event) => {
                event.stopPropagation()
                selectNode(contribution.id)
              }}
              style={{ left: x, top: y, width: NODE_W, height: NODE_H, ...typeVars(contribution.type) }}
              className={cn(
                'absolute overflow-hidden rounded-lg border border-border border-l-[3px] border-l-[var(--type-ink)] bg-card px-3 py-2.5 text-left transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                'shadow-xs',
                isSelected
                  ? 'z-10 ring-2 ring-ring shadow-xl'
                  : isConnected && selectedId
                    ? 'z-10 shadow-lg'
                    : 'hover:shadow-lg',
                contribution.status === 'hidden' && 'opacity-60',
              )}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.13em] text-[var(--type-ink)]">
                  {CONTRIBUTION_TYPES[contribution.type].label}
                </span>
                {endorsements > 0 ? (
                  <span className="font-mono text-[9.5px] text-muted-foreground">
                    {endorsements} endorsed
                  </span>
                ) : null}
              </span>
              <span className="mt-1 line-clamp-2 block font-serif text-[13.5px] font-medium leading-[1.32] text-balance text-foreground">
                {contribution.headline}
              </span>
              <span className="absolute inset-x-3 bottom-2.5 flex items-center justify-between gap-2 font-mono text-[9.5px] text-muted-foreground">
                <span className="truncate">{author?.display_name ?? 'Participant'}</span>
                <span className="shrink-0">{formatRelativeTime(contribution.created_at)}</span>
              </span>
            </button>
          )
        })}
      </div>

      <div className="absolute left-3 top-3 z-20 hidden max-w-[calc(100%-6rem)] flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-border bg-card/95 px-2.5 py-1.5 backdrop-blur-sm md:flex">
        {LINK_RELATION_ORDER.map((relation) => (
          <span
            key={relation}
            className="inline-flex items-center gap-1.5 font-mono text-[9.5px] font-medium uppercase tracking-[0.1em] text-secondary-foreground"
          >
            <span
              aria-hidden="true"
              className="inline-block size-1.5 rounded-full"
              style={{ backgroundColor: LINK_RELATIONS[relation].color }}
            />
            {LINK_RELATIONS[relation].label}
          </span>
        ))}
        <span className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-muted-foreground">
          dashed = thread reply
        </span>
      </div>

      <div className="absolute right-3 top-3 z-20 flex flex-col gap-1 rounded-lg border border-border bg-card/95 p-1 shadow-sm backdrop-blur-sm">
        <button
          type="button"
          onClick={() => zoomCentre(1.18)}
          aria-label="Zoom in"
          className="inline-flex size-7 items-center justify-center rounded-md text-secondary-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Plus className="size-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => zoomCentre(1 / 1.18)}
          aria-label="Zoom out"
          className="inline-flex size-7 items-center justify-center rounded-md text-secondary-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Minus className="size-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => setManualView(null)}
          aria-label="Fit the whole map in view"
          className="inline-flex size-7 items-center justify-center rounded-md text-secondary-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Maximize2 className="size-3.5" aria-hidden="true" />
        </button>
      </div>

      {selected ? (
        <div
          style={typeVars(selected.contribution.type)}
          className="absolute inset-x-3 bottom-3 z-20 rounded-lg border border-border border-l-[3px] border-l-[var(--type-ink)] bg-card/97 p-4 shadow-xl backdrop-blur-sm sm:inset-x-auto sm:left-3 sm:w-[330px]"
        >
          <div className="flex items-start justify-between gap-2">
            <ContributionTypeBadge type={selected.contribution.type} size="sm" />
            <button
              type="button"
              onClick={clearSelection}
              aria-label="Close inspection panel"
              className="-mt-1 -mr-1 inline-flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          </div>
          <h3 className="mt-2 font-serif text-[17px] font-medium leading-snug text-balance text-foreground">
            {selected.contribution.headline}
          </h3>
          {selected.contribution.body.trim() ? (
            <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
              {stripMarkdown(selected.contribution.body, 150)}
            </p>
          ) : null}
          <p className="mt-2 font-mono text-[10.5px] uppercase tracking-[0.08em] text-muted-foreground">
            {profileById.get(selected.contribution.author_id)?.display_name ?? 'Participant'} ·{' '}
            {formatRelativeTime(selected.contribution.created_at)} ·{' '}
            {reactionTotals.get(selected.contribution.id) ?? 0} endorsements
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onJumpTo(selected.contribution.id)}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1.5 text-[12.5px] font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Crosshair className="size-3.5" aria-hidden="true" />
              Open in thread
            </button>
            <button
              type="button"
              onClick={() => onConnect(selected.contribution, null)}
              className="inline-flex items-center gap-1.5 rounded-md bg-primary px-2.5 py-1.5 text-[12.5px] font-medium text-primary-foreground transition-colors hover:bg-primary/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Waypoints className="size-3.5" aria-hidden="true" />
              Connect from here
            </button>
          </div>
        </div>
      ) : (
        <p className="pointer-events-none absolute bottom-3 left-3 z-20 hidden rounded-md border border-border bg-card/95 px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground backdrop-blur-sm sm:block">
          Drag to pan · ⌘/Ctrl + scroll to zoom · click a node to inspect
        </p>
      )}
    </div>
  )
}
