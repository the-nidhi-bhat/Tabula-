'use client'

import { Globe, Loader2 } from 'lucide-react'
import type { FormEventHandler } from 'react'
import type { UseFormReturn } from 'react-hook-form'
import { TagInput } from '@/components/rooms/tag-input'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import type { RoomFormValues } from '@/lib/tabula'
import { cn } from '@/lib/utils'

function FieldError({ message, id }: { message?: string; id?: string }) {
  if (!message) return null
  return (
    <p id={id} role="alert" className="mt-1.5 text-[13px] leading-snug text-destructive">
      {message}
    </p>
  )
}

function ChoiceCard({
  name,
  value,
  checked,
  onSelect,
  title,
  description,
}: {
  name: string
  value: string
  checked: boolean
  onSelect: () => void
  title: string
  description: string
}) {
  return (
    <label
      className={cn(
        'flex cursor-pointer flex-col gap-1 rounded-lg border p-4 transition-colors',
        checked
          ? 'border-foreground/60 bg-background shadow-[0_0_0_1px_var(--foreground)]'
          : 'border-border bg-background hover:border-foreground/30',
      )}
    >
      <span className="flex items-center gap-2">
        <input
          type="radio"
          name={name}
          value={value}
          checked={checked}
          onChange={onSelect}
          className="size-3.5 accent-[var(--foreground)]"
        />
        <span className="text-sm font-medium text-foreground">{title}</span>
      </span>
      <span className="text-[13px] leading-relaxed text-muted-foreground">{description}</span>
    </label>
  )
}

export function CreateRoomForm({
  form,
  onSubmit,
  isSubmitting,
  formError,
}: {
  form: UseFormReturn<RoomFormValues>
  onSubmit: FormEventHandler<HTMLFormElement>
  isSubmitting: boolean
  formError: string | null
}) {
  const {
    register,
    watch,
    setValue,
    formState: { errors },
  } = form

  const tags = watch('tags')
  const visibility = watch('visibility')
  const defaultJoinRole = watch('defaultJoinRole')
  const title = watch('title')
  const thesisHeadline = watch('openingThesisHeadline')

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-8">
      {formError ? (
        <div
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/5 px-3.5 py-3 text-[13.5px] leading-relaxed text-destructive"
        >
          {formError}
        </div>
      ) : null}

      <section className="rounded-lg border border-border bg-card p-5 sm:p-6">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-serif text-xl leading-snug text-foreground">The question</h2>
          <span className="font-mono text-[11px] text-muted-foreground">{title.length}/120</span>
        </div>

        <div className="mt-5">
          <Label htmlFor="room-title">Title</Label>
          <Input
            id="room-title"
            placeholder="Should cities price curb parking by demand?"
            className="mt-1.5 h-10"
            maxLength={120}
            aria-invalid={!!errors.title}
            aria-describedby={errors.title ? 'room-title-error' : undefined}
            {...register('title')}
          />
          <span id="room-title-error">
            <FieldError message={errors.title?.message} />
          </span>
        </div>

        <div className="mt-5">
          <Label htmlFor="room-framing">Framing question</Label>
          <Textarea
            id="room-framing"
            rows={2}
            placeholder="What is the one question the room should be able to answer better by the end?"
            className="mt-1.5 min-h-[72px]"
            maxLength={400}
            aria-invalid={!!errors.framingQuestion}
            aria-describedby={errors.framingQuestion ? 'room-framing-error' : 'room-framing-hint'}
            {...register('framingQuestion')}
          />
          {errors.framingQuestion ? (
            <span id="room-framing-error">
              <FieldError message={errors.framingQuestion.message} />
            </span>
          ) : (
            <p id="room-framing-hint" className="mt-1.5 text-[13px] text-muted-foreground">
              Shown at the top of the lab and in the directory. A genuine question works better than a
              slogan.
            </p>
          )}
        </div>
      </section>

      <section className="rounded-lg border border-border bg-card p-5 sm:p-6">
        <h2 className="font-serif text-xl leading-snug text-foreground">The brief</h2>
        <p className="mt-1 text-[13.5px] leading-relaxed text-muted-foreground">
          Optional context so newcomers can contribute well from their first post.
        </p>

        <div className="mt-5">
          <Label htmlFor="room-context">Context brief</Label>
          <Textarea
            id="room-context"
            rows={5}
            placeholder="What has happened so far? Which terms need defining? What should a newcomer read before weighing in? Markdown is supported."
            className="mt-1.5 min-h-[128px]"
            aria-invalid={!!errors.contextBrief}
            {...register('contextBrief')}
          />
          <p className="mt-1.5 text-[13px] text-muted-foreground">
            Markdown supported: lists, links, **emphasis**, and block quotes.
          </p>
          <FieldError message={errors.contextBrief?.message} />
        </div>

        <div className="mt-5">
          <Label htmlFor="room-rules">Ground rules</Label>
          <Textarea
            id="room-rules"
            rows={3}
            placeholder="One idea per contribution. Critique the argument, not the person. Cite where you can."
            className="mt-1.5 min-h-[96px]"
            aria-invalid={!!errors.groundRules}
            {...register('groundRules')}
          />
          <FieldError message={errors.groundRules?.message} />
        </div>
      </section>

      <section className="rounded-lg border border-border bg-card p-5 sm:p-6">
        <h2 className="font-serif text-xl leading-snug text-foreground">Access & tone</h2>

        <fieldset className="mt-5">
          <legend className="text-sm font-medium text-foreground">Visibility</legend>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <ChoiceCard
              name="visibility"
              value="public"
              checked={visibility === 'public'}
              onSelect={() =>
                setValue('visibility', 'public', { shouldDirty: true, shouldValidate: true })
              }
              title="Public"
              description="Listed in the directory. Anyone can read; signed-in visitors can join."
            />
            <ChoiceCard
              name="visibility"
              value="private"
              checked={visibility === 'private'}
              onSelect={() =>
                setValue('visibility', 'private', { shouldDirty: true, shouldValidate: true })
              }
              title="Private"
              description="Hidden from the directory. People join with the invite code you share."
            />
          </div>
        </fieldset>

        <fieldset className="mt-6">
          <legend className="text-sm font-medium text-foreground">When someone joins a public lab</legend>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <ChoiceCard
              name="defaultJoinRole"
              value="participant"
              checked={defaultJoinRole === 'participant'}
              onSelect={() =>
                setValue('defaultJoinRole', 'participant', { shouldDirty: true, shouldValidate: true })
              }
              title="Participant"
              description="New members can post, endorse, and link contributions right away."
            />
            <ChoiceCard
              name="defaultJoinRole"
              value="observer"
              checked={defaultJoinRole === 'observer'}
              onSelect={() =>
                setValue('defaultJoinRole', 'observer', { shouldDirty: true, shouldValidate: true })
              }
              title="Observer"
              description="New members read and endorse first. The host can promote them to participant."
            />
          </div>
        </fieldset>

        <div className="mt-6">
          <Label htmlFor="room-tags">Topic tags</Label>
          <div className="mt-1.5">
            <TagInput
              id="room-tags"
              value={tags}
              onChange={(next) =>
                setValue('tags', next, { shouldDirty: true, shouldValidate: true })
              }
              error={errors.tags?.message}
              hint="Press Enter or comma to add a tag. Up to 8 tags, 24 characters each."
              placeholder="urbanism, public-goods"
            />
          </div>
        </div>
      </section>

      <section className="rounded-lg border border-border bg-card p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <h2 className="font-serif text-xl leading-snug text-foreground">Opening thesis</h2>
          <span className="rounded-full border border-border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
            Optional
          </span>
        </div>
        <p className="mt-1 text-[13.5px] leading-relaxed text-muted-foreground">
          Publish a first <span className="font-medium text-foreground">thesis</span> with the lab so
          the room opens with structure instead of an empty page.
        </p>

        <div className="mt-5">
          <Label htmlFor="thesis-headline">Thesis headline</Label>
          <Input
            id="thesis-headline"
            placeholder="A clear claim the room can push against"
            className="mt-1.5 h-10"
            maxLength={160}
            aria-invalid={!!errors.openingThesisHeadline}
            aria-describedby={errors.openingThesisHeadline ? 'thesis-headline-error' : undefined}
            {...register('openingThesisHeadline')}
          />
          <span id="thesis-headline-error">
            <FieldError message={errors.openingThesisHeadline?.message} />
          </span>
        </div>

        <div className="mt-5">
          <Label htmlFor="thesis-body">Thesis body</Label>
          <Textarea
            id="thesis-body"
            rows={5}
            placeholder="State the claim, the reasoning behind it, and what would change your mind. Markdown is supported."
            className="mt-1.5 min-h-[128px]"
            aria-invalid={!!errors.openingThesisBody}
            {...register('openingThesisBody')}
          />
          <FieldError message={errors.openingThesisBody?.message} />
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="lg" className="h-10 px-5" disabled={isSubmitting}>
          {isSubmitting ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : (
            <Globe aria-hidden="true" />
          )}
          {isSubmitting ? 'Founding your lab…' : 'Create lab'}
        </Button>
        <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-muted-foreground">
          {thesisHeadline.trim().length >= 3
            ? 'Opens with your thesis · you are the host'
            : 'You become the host · invite code generated'}
        </p>
      </div>
    </form>
  )
}
