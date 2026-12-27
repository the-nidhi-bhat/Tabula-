'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, Waypoints } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useAddLink } from '@/hooks/use-room-workspace'
import { errorMessage } from '@/lib/errors'
import {
  CONTRIBUTION_TYPES,
  LINK_RELATIONS,
  LINK_RELATION_ORDER,
  LINK_RELATIONS_TUPLE,
} from '@/lib/tabula'
import { z } from 'zod'
import { cn } from '@/lib/utils'

const linkDialogSchema = z
  .object({
    sourceId: z
      .string()
      .refine((value) => value !== 'none', 'Choose the contribution that makes the point.'),
    targetId: z
      .string()
      .refine((value) => value !== 'none', 'Choose the contribution being addressed.'),
    relation: z.enum(LINK_RELATIONS_TUPLE),
  })
  .superRefine((values, ctx) => {
    if (values.sourceId !== 'none' && values.sourceId === values.targetId) {
      ctx.addIssue({
        code: 'custom',
        path: ['targetId'],
        message: 'A contribution cannot link to itself.',
      })
    }
  })

type LinkDialogValues = z.infer<typeof linkDialogSchema>

function labelFor(headline: string, max = 58): string {
  return headline.length <= max ? headline : `${headline.slice(0, max - 1).trimEnd()}…`
}

export type LinkDialogState = {
  open: boolean
  sourceId?: string | null
  targetId?: string | null
}

export function LinkContributionDialog({
  state,
  onOpenChange,
}: {
  state: LinkDialogState
  onOpenChange: (open: boolean) => void
}) {
  const { room, contributions, canModerate } = useWorkspace()
  const addLink = useAddLink(room.id)
  const [formError, setFormError] = useState<string | null>(null)

  const {
    control,
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<LinkDialogValues>({
    resolver: zodResolver(linkDialogSchema),
    defaultValues: { sourceId: 'none', targetId: 'none', relation: 'challenges' },
  })

  useEffect(() => {
    if (!state.open) return
    setFormError(null)
    reset({
      sourceId: state.sourceId ?? 'none',
      targetId: state.targetId ?? 'none',
      relation: 'challenges',
    })
  }, [state.open, state.sourceId, state.targetId, reset])

  const items = useMemo(
    () =>
      contributions
        .filter((item) => item.status !== 'hidden')
        .map((item) => ({
          value: item.id,
          label: `${CONTRIBUTION_TYPES[item.type].label} · ${labelFor(item.headline)}`,
        })),
    [contributions],
  )

  const sourceId = watch('sourceId')
  const relation = watch('relation')
  const relationMeta = LINK_RELATIONS[relation]

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    try {
      await addLink.mutateAsync({
        sourceId: values.sourceId,
        targetId: values.targetId,
        relation: values.relation,
      })
      toast.success('Posts connected on the argument map.')
      onOpenChange(false)
    } catch (error) {
      setFormError(errorMessage(error, 'That link could not be added.'))
    }
  })

  return (
    <Dialog open={state.open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto scrollbar-slim sm:max-w-lg">
        <DialogHeader>
          <span className="mb-1 inline-flex size-10 items-center justify-center rounded-full border border-border bg-background text-foreground">
            <Waypoints className="size-5" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <DialogTitle className="font-serif text-2xl font-medium leading-snug">
            Connect posts
          </DialogTitle>
          <DialogDescription className="leading-relaxed">
            Draw a labelled edge between two contributions on the argument map. The link is visible to
            everyone in the lab.
          </DialogDescription>
        </DialogHeader>

        {items.length < 2 ? (
          <p className="rounded-md border border-border bg-background px-3.5 py-3 text-[13.5px] leading-relaxed text-muted-foreground">
            A link needs at least two published contributions. Add another contribution first.
          </p>
        ) : (
          <form onSubmit={onSubmit} noValidate className="mt-2 space-y-5">
            {formError ? (
              <div
                role="alert"
                className="rounded-md border border-destructive/30 bg-destructive/5 px-3.5 py-3 text-[13.5px] leading-relaxed text-destructive"
              >
                {formError}
              </div>
            ) : null}

            <div>
              <Label htmlFor="link-source">This contribution…</Label>
              <Controller
                control={control}
                name="sourceId"
                render={({ field }) => (
                  <Select
                    items={[{ value: 'none', label: 'Choose the contribution making the point' }, ...items]}
                    value={field.value}
                    onValueChange={(value) => field.onChange(typeof value === 'string' ? value : 'none')}
                  >
                    <SelectTrigger id="link-source" className="mt-1.5 h-10 w-full bg-background">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Choose the contribution making the point</SelectItem>
                      {items.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.sourceId ? (
                <p role="alert" className="mt-1.5 text-[13px] text-destructive">
                  {errors.sourceId.message}
                </p>
              ) : null}
            </div>

            <fieldset>
              <legend className="text-sm font-medium text-foreground">…relates to that contribution by</legend>
              <div className="mt-2 space-y-2">
                {LINK_RELATION_ORDER.map((option) => {
                  const meta = LINK_RELATIONS[option]
                  const id = `link-relation-${option}`
                  return (
                    <label
                      key={option}
                      htmlFor={id}
                      className={cn(
                        'flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2.5 transition-colors',
                        relation === option
                          ? 'border-foreground/50 bg-background shadow-[0_0_0_1px_var(--foreground)]'
                          : 'border-border bg-background hover:border-foreground/25',
                      )}
                    >
                      <input
                        id={id}
                        type="radio"
                        value={option}
                        className="mt-1 size-3.5 accent-[var(--foreground)]"
                        {...register('relation')}
                      />
                      <span>
                        <span className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                          <span
                            aria-hidden="true"
                            className="inline-block size-2 rounded-full"
                            style={{ backgroundColor: meta.color }}
                          />
                          {meta.label}
                        </span>
                        <span className="mt-0.5 block text-[12.5px] leading-relaxed text-muted-foreground">
                          {meta.description}
                        </span>
                      </span>
                    </label>
                  )
                })}
              </div>
            </fieldset>

            <div>
              <Label htmlFor="link-target">…the contribution being addressed</Label>
              <Controller
                control={control}
                name="targetId"
                render={({ field }) => (
                  <Select
                    items={[{ value: 'none', label: 'Choose the contribution being addressed' }, ...items]}
                    value={field.value}
                    onValueChange={(value) => field.onChange(typeof value === 'string' ? value : 'none')}
                  >
                    <SelectTrigger id="link-target" className="mt-1.5 h-10 w-full bg-background">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Choose the contribution being addressed</SelectItem>
                      {items.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.targetId ? (
                <p role="alert" className="mt-1.5 text-[13px] text-destructive">
                  {errors.targetId.message}
                </p>
              ) : null}
            </div>

            {sourceId !== 'none' ? (
              <p className="rounded-md border border-border bg-background px-3.5 py-2.5 text-[13px] leading-relaxed text-secondary-foreground">
                Preview: “{items.find((item) => item.value === sourceId)?.label ?? 'This post'}”{' '}
                <span className="font-medium" style={{ color: relationMeta.color }}>
                  {relationMeta.verb}
                </span>{' '}
                the target post.
                {canModerate ? '' : ' Only you and moderators can remove the link later.'}
              </p>
            ) : null}

            <DialogFooter className="px-0 pb-0">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={addLink.isPending}>
                {addLink.isPending ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : (
                  <Waypoints aria-hidden="true" />
                )}
                Add link
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
