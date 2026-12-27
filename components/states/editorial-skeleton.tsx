import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

type Variant =
  | 'room-card'
  | 'room-card-grid'
  | 'contribution'
  | 'contribution-list'
  | 'workspace'
  | 'panel'
  | 'list-rows'

function RoomCardSkeleton() {
  return (
    <div className="flex flex-col gap-4 rounded-lg border border-border bg-card p-5">
      <div className="flex items-center gap-2">
        <Skeleton className="h-5 w-16 rounded-full" />
        <Skeleton className="h-5 w-12 rounded-full" />
      </div>
      <div className="space-y-2">
        <Skeleton className="h-6 w-4/5" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
      </div>
      <div className="space-y-3 pt-2">
        <Skeleton className="h-1.5 w-full rounded-full" />
        <div className="flex justify-between">
          <Skeleton className="h-3.5 w-24" />
          <Skeleton className="h-3.5 w-20" />
        </div>
      </div>
    </div>
  )
}

function ContributionCardSkeleton() {
  return (
    <div className="rounded-lg border border-border border-l-[3px] border-l-border bg-card px-5 py-4">
      <div className="flex items-center gap-2">
        <Skeleton className="h-5 w-20 rounded-full" />
        <Skeleton className="h-3.5 w-16" />
      </div>
      <Skeleton className="mt-3 h-5 w-3/4" />
      <div className="mt-3 space-y-2">
        <Skeleton className="h-3.5 w-full" />
        <Skeleton className="h-3.5 w-11/12" />
        <Skeleton className="h-3.5 w-2/3" />
      </div>
      <div className="mt-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Skeleton className="size-7 rounded-full" />
          <Skeleton className="h-3.5 w-28" />
        </div>
        <Skeleton className="h-7 w-24 rounded-full" />
      </div>
    </div>
  )
}

export function EditorialSkeleton({
  variant = 'contribution',
  count = 3,
  className,
}: {
  variant?: Variant
  count?: number
  className?: string
}) {
  if (variant === 'room-card') return <RoomCardSkeleton />
  if (variant === 'contribution') return <ContributionCardSkeleton />

  if (variant === 'room-card-grid') {
    return (
      <div
        className={cn('grid gap-4 sm:grid-cols-2 xl:grid-cols-3', className)}
        aria-hidden="true"
      >
        {Array.from({ length: count }).map((_, index) => (
          <RoomCardSkeleton key={index} />
        ))}
      </div>
    )
  }

  if (variant === 'contribution-list') {
    return (
      <div className={cn('space-y-4', className)} aria-hidden="true">
        {Array.from({ length: count }).map((_, index) => (
          <ContributionCardSkeleton key={index} />
        ))}
      </div>
    )
  }

  if (variant === 'list-rows') {
    return (
      <div className={cn('space-y-3', className)} aria-hidden="true">
        {Array.from({ length: count }).map((_, index) => (
          <div key={index} className="flex items-center gap-3">
            <Skeleton className="size-8 rounded-full" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-3.5 w-1/3" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          </div>
        ))}
      </div>
    )
  }

  if (variant === 'panel') {
    return (
      <div
        className={cn('space-y-4 rounded-lg border border-border bg-card p-6', className)}
        aria-hidden="true"
      >
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-7 w-2/3" />
        <div className="space-y-2 pt-2">
          <Skeleton className="h-3.5 w-full" />
          <Skeleton className="h-3.5 w-11/12" />
          <Skeleton className="h-3.5 w-4/5" />
        </div>
      </div>
    )
  }

  // workspace
  return (
    <div className={cn('space-y-6', className)} aria-hidden="true">
      <div className="space-y-3">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-4 w-1/2" />
      </div>
      <div className="grid gap-6 xl:grid-cols-[260px_minmax(0,1fr)]">
        <div className="hidden space-y-4 xl:block">
          <Skeleton className="h-24 w-full rounded-lg" />
          <Skeleton className="h-40 w-full rounded-lg" />
        </div>
        <div className="space-y-4">
          {Array.from({ length: count }).map((_, index) => (
            <ContributionCardSkeleton key={index} />
          ))}
        </div>
      </div>
    </div>
  )
}

export function RoomCardSkeletonItem() {
  return <RoomCardSkeleton />
}

export function ContributionSkeletonItem() {
  return <ContributionCardSkeleton />
}
