'use client'

import { KeyRound, Loader2, LockKeyhole, SearchX } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, type FormEventHandler } from 'react'
import { toast } from 'sonner'
import { useQueryClient } from '@tanstack/react-query'
import { EditorialHeader } from '@/components/layout/editorial-header'
import { PageContainer } from '@/components/layout/page-container'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useJoinByInviteCode } from '@/hooks/use-rooms'
import { useAuth } from '@/lib/auth-context'
import { errorMessage } from '@/lib/errors'
import { inviteCodeSchema } from '@/lib/tabula'

export function RoomAccessDenied({
  roomId,
  invalidId = false,
}: {
  roomId: string
  invalidId?: boolean
}) {
  const { user } = useAuth()
  const router = useRouter()
  const queryClient = useQueryClient()
  const join = useJoinByInviteCode()
  const [code, setCode] = useState('')
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)

  const onSubmit: FormEventHandler<HTMLFormElement> = async (event) => {
    event.preventDefault()
    setFormError(null)
    const parsed = inviteCodeSchema.safeParse(code)
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? 'Enter the 8-character invite code.')
      return
    }
    setFieldError(null)
    try {
      const result = await join.mutateAsync(parsed.data.toLowerCase())
      toast.success(`Welcome in — you joined as ${result.out_role}.`)
      if (result.out_room_id === roomId) {
        await queryClient.invalidateQueries({ queryKey: ['room', roomId] })
        await queryClient.invalidateQueries({ queryKey: ['members', roomId] })
      } else {
        router.push(`/rooms/${result.out_room_id}`)
      }
    } catch (error) {
      setFormError(errorMessage(error, 'That invite code could not be used.'))
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <EditorialHeader />
      <main className="flex flex-1 items-center py-14">
        <PageContainer width="narrow">
          <div className="mx-auto max-w-lg rounded-xl border border-border bg-card p-6 sm:p-8">
            <span className="inline-flex size-11 items-center justify-center rounded-full border border-border bg-background text-foreground">
              {invalidId ? (
                <SearchX className="size-5" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <LockKeyhole className="size-5" strokeWidth={1.75} aria-hidden="true" />
              )}
            </span>
            <h1 className="mt-4 font-serif text-3xl font-medium leading-tight tracking-[-0.015em] text-balance">
              {invalidId ? 'That address does not lead to a lab' : 'This lab is kept private'}
            </h1>

            {invalidId ? (
              <>
                <p className="mt-3 text-[15px] leading-relaxed text-pretty text-muted-foreground">
                  The lab link you followed is not recognised. Check that you copied the whole
                  address, or browse the public directory to find the discussion you were looking
                  for.
                </p>
                <div className="mt-6 flex flex-wrap gap-2">
                  <Button nativeButton={false} render={<Link href="/dashboard" />}>
                    Explore labs
                  </Button>
                  <Button variant="outline" nativeButton={false} render={<Link href="/" />}>
                    Back to the reading room
                  </Button>
                </div>
              </>
            ) : (
              <>
                <p className="mt-3 text-[15px] leading-relaxed text-pretty text-muted-foreground">
                  Private labs never appear in the directory. If you have the 8-character invite code
                  the host shared, enter it below. If you were expecting to be a member, the host can
                  add you or send you a fresh code.
                </p>

                {user ? (
                  <form onSubmit={onSubmit} noValidate className="mt-6 space-y-3">
                    {formError ? (
                      <div
                        role="alert"
                        className="rounded-md border border-destructive/30 bg-destructive/5 px-3.5 py-3 text-[13.5px] leading-relaxed text-destructive"
                      >
                        {formError}
                      </div>
                    ) : null}
                    <Label htmlFor="gate-code">Invite code</Label>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Input
                        id="gate-code"
                        value={code}
                        onChange={(event) => setCode(event.target.value)}
                        placeholder="4f9a1c2b"
                        maxLength={8}
                        autoComplete="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        aria-invalid={!!fieldError}
                        aria-describedby={fieldError ? 'gate-code-error' : undefined}
                        className="h-11 font-mono text-[17px] uppercase tracking-[0.24em] sm:flex-1"
                      />
                      <Button type="submit" size="lg" className="h-11 px-5" disabled={join.isPending}>
                        {join.isPending ? (
                          <Loader2 className="animate-spin" aria-hidden="true" />
                        ) : (
                          <KeyRound aria-hidden="true" />
                        )}
                        Enter lab
                      </Button>
                    </div>
                    {fieldError ? (
                      <p id="gate-code-error" role="alert" className="text-[13px] text-destructive">
                        {fieldError}
                      </p>
                    ) : (
                      <p className="text-[13px] text-muted-foreground">
                        Codes are 8 letters and numbers, like 4f9a1c2b.
                      </p>
                    )}
                  </form>
                ) : (
                  <div className="mt-6 space-y-3">
                    <Button
                      size="lg"
                      className="h-11 px-5"
                      nativeButton={false}
                      render={<Link href={`/auth?redirect=${encodeURIComponent(`/rooms/${roomId}`)}`} />}
                    >
                      Sign in to enter with an invite code
                    </Button>
                    <p className="text-[13px] leading-relaxed text-muted-foreground">
                      Public labs are readable without an account — this one only opens for members.
                    </p>
                  </div>
                )}
              </>
            )}
          </div>
        </PageContainer>
      </main>
    </div>
  )
}
