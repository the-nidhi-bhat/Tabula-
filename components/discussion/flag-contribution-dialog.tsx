'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { Flag, Loader2 } from 'lucide-react'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { useWorkspace } from '@/components/rooms/workspace-context'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { flagFormSchema, type FlagFormValues } from '@/lib/tabula'
import type { Contribution } from '@/lib/types'

export function FlagContributionDialog({
  contribution,
  onClose,
}: {
  contribution: Contribution | null
  onClose: () => void
}) {
  const { onModerate } = useWorkspace()
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FlagFormValues>({
    resolver: zodResolver(flagFormSchema),
    defaultValues: { reason: '' },
  })

  useEffect(() => {
    if (contribution) reset({ reason: '' })
  }, [contribution, reset])

  const onSubmit = handleSubmit(async (values) => {
    if (!contribution) return
    onModerate(contribution, 'flag', values.reason.trim())
    toast.success('Flagged for a moderator to review.')
    onClose()
    reset({ reason: '' })
  })

  if (!contribution) return null

  return (
    <Dialog open onOpenChange={(open) => (!open ? onClose() : undefined)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <span className="mb-1 inline-flex size-10 items-center justify-center rounded-full border border-border bg-background text-[var(--type-counterargument)]">
            <Flag className="size-5" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <DialogTitle className="font-serif text-2xl font-medium leading-snug">
            Flag for moderation
          </DialogTitle>
          <DialogDescription className="leading-relaxed">
            A host or moderator will read “{contribution.headline}” with your note. This is for
            contributions that need a second look — not for disagreement.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} noValidate className="mt-2 space-y-4">
          <div>
            <Label htmlFor="flag-reason">What should a moderator look at?</Label>
            <Textarea
              id="flag-reason"
              rows={3}
              placeholder="e.g. This targets another participant rather than their argument."
              className="mt-1.5 min-h-[92px]"
              maxLength={500}
              aria-invalid={!!errors.reason}
              aria-describedby={errors.reason ? 'flag-reason-error' : undefined}
              {...register('reason')}
            />
            {errors.reason ? (
              <p id="flag-reason-error" role="alert" className="mt-1.5 text-[13px] text-destructive">
                {errors.reason.message}
              </p>
            ) : null}
          </div>
          <DialogFooter className="px-0 pb-0">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Flag aria-hidden="true" />}
              Send flag
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
