import { BookOpenCheck, Compass, HelpCircle, Layers, Scale, type LucideIcon } from 'lucide-react'
import type { CSSProperties } from 'react'
import { CONTRIBUTION_TYPES, TYPE_ORDER } from '@/lib/tabula'
import type { ContributionType } from '@/lib/types'
import { cn } from '@/lib/utils'

const ICONS: Record<ContributionType, LucideIcon> = {
  thesis: Compass,
  evidence: BookOpenCheck,
  counterargument: Scale,
  question: HelpCircle,
  synthesis: Layers,
}

/** Inline custom properties so a subtree can address --type-ink / -tint / -border. */
export function typeVars(type: ContributionType): CSSProperties {
  const meta = CONTRIBUTION_TYPES[type]
  return {
    '--type-ink': meta.ink,
    '--type-tint': meta.tint,
    '--type-border': meta.border,
  } as CSSProperties
}

export function ContributionTypeIcon({
  type,
  className,
}: {
  type: ContributionType
  className?: string
}) {
  const Icon = ICONS[type]
  return <Icon aria-hidden="true" strokeWidth={1.75} className={cn('size-4', className)} />
}

export function ContributionTypeBadge({
  type,
  size = 'default',
  className,
}: {
  type: ContributionType
  size?: 'default' | 'sm'
  className?: string
}) {
  const meta = CONTRIBUTION_TYPES[type]
  return (
    <span
      style={typeVars(type)}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-[var(--type-border)] bg-[var(--type-tint)] text-[var(--type-ink)]',
        'font-mono text-[10.5px] font-semibold uppercase tracking-[0.13em]',
        size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1',
        className,
      )}
    >
      <ContributionTypeIcon type={type} className={size === 'sm' ? 'size-3' : 'size-3.5'} />
      {meta.label}
    </span>
  )
}

export function TypeDistributionBar({
  counts,
  className,
}: {
  counts: Record<ContributionType, number>
  className?: string
}) {
  const total = TYPE_ORDER.reduce((sum, type) => sum + (counts[type] ?? 0), 0)

  if (total === 0) {
    return <div className={cn('h-1.5 w-full rounded-full bg-muted', className)} aria-hidden="true" />
  }

  const summary = TYPE_ORDER.filter((type) => (counts[type] ?? 0) > 0)
    .map((type) => `${counts[type]} ${CONTRIBUTION_TYPES[type].plural.toLowerCase()}`)
    .join(', ')

  return (
    <div
      role="img"
      aria-label={`Contribution mix: ${summary}`}
      className={cn('flex h-1.5 w-full overflow-hidden rounded-full bg-muted', className)}
    >
      {TYPE_ORDER.filter((type) => (counts[type] ?? 0) > 0).map((type) => (
        <span
          key={type}
          className="h-full first:rounded-l-full last:rounded-r-full"
          style={{
            width: `${((counts[type] ?? 0) / total) * 100}%`,
            backgroundColor: CONTRIBUTION_TYPES[type].ink,
          }}
        />
      ))}
    </div>
  )
}
