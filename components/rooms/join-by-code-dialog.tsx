'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { KeyRound, Loader2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useJoinByInviteCode } from '@/hooks/use-rooms'
import { errorMessage } from '@/lib/errors'
import { inviteCodeSchema } from '@/lib/tabula'

const joinSchema = z.object({ code: inviteCodeSchema })
type JoinValues = z.infer<typeof joinSchema>

export function JoinByCodeDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const router = useRouter()
  const join = useJoinByInviteCode()
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<JoinValues>({
    resolver: zodResolver(joinSchema),
    defaultValues: { code: '' },
  })

  const close = (next: boolean) => {
    if (!next) {
      reset()
      setFormError(null)
    }
    onOpenChange(next)
  }

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    try {
      const result = await join.mutateAsync(values.code.trim().toLowerCase())
      toast.success(`You joined the lab as ${result.out_role}.`)
      reset()
      onOpenChange(false)
      router.push(`/rooms/${result.out_room_id}`)
    } catch (error) {
      setFormError(errorMessage(error, 'That invite code could not be used.'))
    }
  })

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <span className="mb-1 inline-flex size-10 items-center justify-center rounded-full border border-border bg-background text-foreground">
            <KeyRound className="size-5" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <DialogTitle className="font-serif text-2xl font-medium leading-snug">
            Join by invite code
          </DialogTitle>
          <DialogDescription className="leading-relaxed">
            Private labs never appear in the directory. Enter the 8-character code the host shared
            with you and you will be seated in the room.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} noValidate className="mt-2 space-y-4">
          {formError ? (
            <div
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/5 px-3.5 py-3 text-[13.5px] leading-relaxed text-destructive"
            >
              {formError}
            </div>
          ) : null}

          <div>
            <Label htmlFor="invite-code">Invite code</Label>
            <Input
              id="invite-code"
              placeholder="4f9a1c2b"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={8}
              aria-invalid={!!errors.code}
              aria-describedby={errors.code ? 'invite-code-error' : 'invite-code-hint'}
              className="mt-1.5 h-11 font-mono text-[17px] tracking-[0.28em] uppercase"
              {...register('code')}
            />
            {errors.code ? (
              <p id="invite-code-error" role="alert" className="mt-1.5 text-[13px] text-destructive">
                {errors.code.message}
              </p>
            ) : (
              <p id="invite-code-hint" className="mt-1.5 text-[13px] text-muted-foreground">
                Codes are 8 letters and numbers, like 4f9a1c2b.
              </p>
            )}
          </div>

          <DialogFooter className="px-0 pb-0">
            <Button type="button" variant="outline" onClick={() => close(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting || join.isPending}>
              {isSubmitting || join.isPending ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <KeyRound aria-hidden="true" />
              )}
              Join lab
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
