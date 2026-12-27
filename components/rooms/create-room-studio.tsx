'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, Crown, KeyRound, PenLine } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { EditorialHeader } from '@/components/layout/editorial-header'
import { CreateRoomForm } from '@/components/rooms/create-room-form'
import { RoomCard } from '@/components/rooms/room-card'
import { Button } from '@/components/ui/button'
import { useCreateRoom } from '@/hooks/use-rooms'
import { errorMessage } from '@/lib/errors'
import { roomFormSchema, type RoomFormValues } from '@/lib/tabula'

const NEXT_STEPS = [
  {
    icon: Crown,
    title: 'You are the host',
    body: 'Promote moderators, pin load-bearing posts, resolve questions, and set the lab’s pace.',
  },
  {
    icon: PenLine,
    title: 'Open with a thesis',
    body: 'If you added one, it is published as the first contribution so replies have something to address.',
  },
  {
    icon: KeyRound,
    title: 'An invite code is minted',
    body: 'Share it for private labs, or keep it handy to invite specific people later. You can rotate it anytime.',
  },
]

export function CreateRoomStudio() {
  const router = useRouter()
  const createRoom = useCreateRoom()
  const [formError, setFormError] = useState<string | null>(null)

  const form = useForm<RoomFormValues>({
    resolver: zodResolver(roomFormSchema),
    mode: 'onTouched',
    defaultValues: {
      title: '',
      framingQuestion: '',
      contextBrief: '',
      groundRules: '',
      tags: [],
      visibility: 'public',
      defaultJoinRole: 'participant',
      openingThesisHeadline: '',
      openingThesisBody: '',
    },
  })

  const watched = form.watch()
  const hasHeadline = watched.openingThesisHeadline.trim().length >= 3

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null)
    try {
      const room = await createRoom.mutateAsync(values)
      toast.success('Lab created. You are the host.')
      router.push(`/rooms/${room.id}`)
    } catch (error) {
      setFormError(errorMessage(error, 'The lab could not be created. Please try again.'))
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  })

  return (
    <div className="flex min-h-screen flex-col">
      <EditorialHeader />

      <main className="flex-1 py-10 sm:py-14">
        <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
          <header className="max-w-2xl">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Back to labs
            </Link>
            <p className="meta-label mt-5">Create room studio</p>
            <h1 className="mt-3 font-serif text-4xl font-medium leading-tight tracking-[-0.02em] text-balance sm:text-[2.75rem]">
              Frame a discussion worth having
            </h1>
            <p className="mt-3 text-[15px] leading-relaxed text-pretty text-muted-foreground">
              A good lab starts with a genuine question, a short brief, and a few ground rules. The
              preview on the right updates as you write.
            </p>
          </header>

          <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-10">
            <div className="min-w-0">
              <CreateRoomForm
                form={form}
                onSubmit={onSubmit}
                isSubmitting={createRoom.isPending}
                formError={formError}
              />
            </div>

            <aside className="lg:sticky lg:top-24 lg:self-start">
              <div className="space-y-4">
                <p className="meta-label">Live preview</p>
                <RoomCard
                  showArrow={false}
                  room={{
                    title: watched.title.trim() || 'Untitled lab',
                    framingQuestion:
                      watched.framingQuestion.trim() ||
                      'Your framing question will appear here — make it a real question.',
                    tags: watched.tags,
                    visibility: watched.visibility,
                    status: 'active',
                    myRole: 'host',
                  }}
                />
                {hasHeadline ? (
                  <div className="rounded-lg border border-border border-l-[3px] border-l-[var(--type-thesis)] bg-card p-4">
                    <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--type-thesis)]">
                      Opening thesis
                    </p>
                    <p className="mt-1.5 font-serif text-[17px] leading-snug text-balance text-foreground">
                      {watched.openingThesisHeadline.trim()}
                    </p>
                  </div>
                ) : null}

                <div className="rounded-lg border border-border bg-card p-4">
                  <p className="meta-label">What happens next</p>
                  <ul className="mt-3 space-y-3">
                    {NEXT_STEPS.map((step) => (
                      <li key={step.title} className="flex gap-3">
                        <span className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-md border border-border bg-background text-muted-foreground">
                          <step.icon className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                        </span>
                        <span>
                          <span className="block text-[13.5px] font-medium text-foreground">
                            {step.title}
                          </span>
                          <span className="mt-0.5 block text-[12.5px] leading-relaxed text-muted-foreground">
                            {step.body}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Button
                  variant="ghost"
                  nativeButton={false}
                  render={<Link href="/dashboard" />}
                  className="w-full justify-start text-muted-foreground"
                >
                  <ArrowLeft aria-hidden="true" />
                  Cancel
                </Button>
              </div>
            </aside>
          </div>
        </div>
      </main>
    </div>
  )
}
