'use client'

import { Check, EyeOff, Flag, RotateCcw, ShieldCheck, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ContributionTypeBadge } from '@/components/discussion/contribution-type-badge'
import { EmptyState } from '@/components/states/empty-state'
import { useWorkspace } from '@/components/rooms/workspace-context'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { formatRelativeTime } from '@/lib/format'
import type { Contribution } from '@/lib/types'

function QueueItem({
  contribution,
  notes,
  children,
}: {
  contribution: Contribution
  notes?: Array<{ id: string; reporter: string; reason: string; createdAt: string }>
  children: React.ReactNode
}) {
  return (
    <li className="rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap items-center gap-1.5">
        <ContributionTypeBadge type={contribution.type} size="sm" />
        <span className="font-mono text-[10.5px] text-muted-foreground">
          {formatRelativeTime(contribution.created_at)}
        </span>
      </div>
      <p className="mt-2 font-serif text-[16px] font-medium leading-snug text-balance text-foreground">
        {contribution.headline}
      </p>
      {notes && notes.length > 0 ? (
        <ul className="mt-2.5 space-y-1.5 border-l-2 border-border pl-3">
          {notes.map((note) => (
            <li key={note.id} className="text-[12.5px] leading-relaxed text-secondary-foreground">
              <span className="font-medium text-foreground">Flagged by {note.reporter}:</span>{' '}
              {note.reason || 'no note attached.'}
            </li>
          ))}
        </ul>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-2">{children}</div>
    </li>
  )
}

export function ModerationQueueSheet({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { contributions, flags, profileById, onModerate, onDelete } = useWorkspace()
  const [pendingDelete, setPendingDelete] = useState<Contribution | null>(null)

  const flagged = useMemo(
    () => contributions.filter((item) => item.status === 'flagged'),
    [contributions],
  )
  const hidden = useMemo(
    () => contributions.filter((item) => item.status === 'hidden'),
    [contributions],
  )
  const resolved = useMemo(
    () => contributions.filter((item) => item.status === 'resolved'),
    [contributions],
  )

  const notesFor = (contributionId: string) =>
    flags
      .filter((flag) => flag.contribution_id === contributionId)
      .map((flag) => ({
        id: flag.id,
        reporter: profileById.get(flag.reporter_id)?.display_name ?? 'A participant',
        reason: flag.reason,
        createdAt: flag.created_at,
      }))

  const totalQueue = flagged.length + hidden.length

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="right" className="w-full gap-0 p-0 sm:max-w-md">
          <SheetHeader className="border-b border-border p-5 pr-12">
            <span className="mb-1 inline-flex size-9 items-center justify-center rounded-full border border-border bg-background text-foreground">
              <ShieldCheck className="size-4.5" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <SheetTitle className="font-serif text-2xl font-medium leading-snug">
              Moderation queue
            </SheetTitle>
            <SheetDescription className="leading-relaxed">
              Review flagged contributions, restore anything hidden by mistake, and reopen resolved
              items. Changes are logged against your host seat.
            </SheetDescription>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto p-5 scrollbar-slim">
            {flagged.length === 0 && hidden.length === 0 && resolved.length === 0 ? (
              <EmptyState
                icon={ShieldCheck}
                title="The queue is clear"
                description="Nothing has been flagged, hidden, or resolved in this lab yet. When a participant flags a post, it will appear here for review."
              />
            ) : (
              <div className="space-y-8">
                <section aria-labelledby="queue-flagged">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 id="queue-flagged" className="meta-label">Flagged for review</h3>
                    <span className="font-mono text-[11px] text-muted-foreground">{flagged.length}</span>
                  </div>
                  {flagged.length === 0 ? (
                    <p className="mt-2.5 text-[13px] leading-relaxed text-muted-foreground">
                      No open flags. {totalQueue === 0 ? 'The room is in good order.' : ''}
                    </p>
                  ) : (
                    <ul className="mt-3 space-y-3">
                      {flagged.map((contribution) => (
                        <QueueItem
                          key={contribution.id}
                          contribution={contribution}
                          notes={notesFor(contribution.id)}
                        >
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => onModerate(contribution, 'dismiss_flag')}
                          >
                            <Check aria-hidden="true" />
                            Dismiss flag
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => onModerate(contribution, 'hide')}
                          >
                            <EyeOff aria-hidden="true" />
                            Hide post
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => setPendingDelete(contribution)}
                          >
                            <Trash2 aria-hidden="true" />
                            Delete
                          </Button>
                        </QueueItem>
                      ))}
                    </ul>
                  )}
                </section>

                <section aria-labelledby="queue-hidden">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 id="queue-hidden" className="meta-label">Hidden posts</h3>
                    <span className="font-mono text-[11px] text-muted-foreground">{hidden.length}</span>
                  </div>
                  {hidden.length === 0 ? (
                    <p className="mt-2.5 text-[13px] leading-relaxed text-muted-foreground">
                      Nothing is hidden in this lab.
                    </p>
                  ) : (
                    <ul className="mt-3 space-y-3">
                      {hidden.map((contribution) => (
                        <QueueItem key={contribution.id} contribution={contribution}>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => onModerate(contribution, 'restore')}
                          >
                            <RotateCcw aria-hidden="true" />
                            Restore post
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => setPendingDelete(contribution)}
                          >
                            <Trash2 aria-hidden="true" />
                            Delete
                          </Button>
                        </QueueItem>
                      ))}
                    </ul>
                  )}
                </section>

                <section aria-labelledby="queue-resolved">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 id="queue-resolved" className="meta-label">Resolved items</h3>
                    <span className="font-mono text-[11px] text-muted-foreground">{resolved.length}</span>
                  </div>
                  {resolved.length === 0 ? (
                    <p className="mt-2.5 text-[13px] leading-relaxed text-muted-foreground">
                      No contributions have been marked resolved.
                    </p>
                  ) : (
                    <ul className="mt-3 space-y-3">
                      {resolved.map((contribution) => (
                        <QueueItem key={contribution.id} contribution={contribution}>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => onModerate(contribution, 'unresolve')}
                          >
                            <RotateCcw aria-hidden="true" />
                            Reopen
                          </Button>
                        </QueueItem>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>

      <AlertDialog
        open={!!pendingDelete}
        onOpenChange={(next) => {
          if (!next) setPendingDelete(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="font-serif text-xl leading-snug">
              Delete this contribution?
            </AlertDialogTitle>
            <AlertDialogDescription className="leading-relaxed">
              “{pendingDelete?.headline}” will be removed for everyone, along with its endorsements
              and links. Replies will stay, but they will no longer show what they were responding
              to. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (!pendingDelete) return
                onDelete(pendingDelete)
                setPendingDelete(null)
              }}
            >
              <Flag aria-hidden="true" />
              Delete permanently
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
