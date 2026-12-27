'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, PenLine } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { InlineToneCheckBanner } from '@/components/ai/inline-tone-check-banner'
import {
  ContributionTypeIcon,
  typeVars,
} from '@/components/discussion/contribution-type-badge'
import { Markdown } from '@/components/discussion/markdown'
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
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import {
  useCreateContribution,
  useUpdateContribution,
  type ContributionDraft,
} from '@/hooks/use-room-workspace'
import { errorMessage } from '@/lib/errors'
import {
  CONTRIBUTION_TYPES,
  LINK_RELATIONS,
  LINK_RELATION_ORDER,
  QUICK_REPLY_SUGGESTIONS,
  TYPE_ORDER,
  contributionFormSchema,
  type ContributionFormValues,
} from '@/lib/tabula'
import type { Contribution, ContributionType, LinkRelation } from '@/lib/types'
import { cn } from '@/lib/utils'

export type ComposerState =
  | {
      kind: 'create'
      parent: Contribution | null
      suggestedType?: ContributionType
      linkTarget?: Contribution | null
    }
  | { kind: 'edit'; contribution: Contribution }

function truncateLabel(text: string, max = 56): string {
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`
}

/** When a user picks a cross-thread link, default the relation to what the type usually does. */
const DEFAULT_RELATION_BY_TYPE: Record<ContributionType, LinkRelation> = {
  thesis: 'responds_to',
  evidence: 'supports',
  counterargument: 'challenges',
  question: 'raises_question',
  synthesis: 'synthesizes',
}

export function ContributionComposer({
  state,
  onClose,
}: {
  state: ComposerState
  onClose: () => void
}) {
  const { room, contributions, canPost } = useWorkspace()
  const createContribution = useCreateContribution(room.id)
  const updateContribution = useUpdateContribution(room.id)
  const [formError, setFormError] = useState<string | null>(null)
  const [bodyTab, setBodyTab] = useState<'write' | 'preview'>('write')

  const editing = state.kind === 'edit' ? state.contribution : null
  const parent = state.kind === 'create' ? state.parent : null

  const defaultValues = useMemo<ContributionFormValues>(() => {
    if (state.kind === 'edit') {
      const c = state.contribution
      return {
        type: c.type,
        headline: c.headline,
        body: c.body,
        sourceUrl: c.source_url ?? '',
        parentId: c.parent_id ?? 'none',
        targetContributionId: c.target_contribution_id ?? 'none',
        relation: c.relation ?? 'responds_to',
      }
    }
    const initialType =
      state.suggestedType ??
      (state.parent ? QUICK_REPLY_SUGGESTIONS[state.parent.type][0] : 'thesis')
    return {
      type: initialType,
      headline: '',
      body: '',
      sourceUrl: '',
      parentId: state.parent?.id ?? 'none',
      targetContributionId: state.linkTarget?.id ?? 'none',
      relation: state.linkTarget ? 'challenges' : 'responds_to',
    }
  }, [state])

  const {
    register,
    handleSubmit,
    watch,
    getValues,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<ContributionFormValues>({
    resolver: zodResolver(contributionFormSchema),
    defaultValues,
  })

  const watchedType = watch('type')
  const watchedBody = watch('body')
  const watchedHeadline = watch('headline')
  const watchedTarget = watch('targetContributionId')

  const optionItems = useMemo(() => {
    const list = contributions.filter((item) => item.status !== 'hidden' && item.id !== editing?.id)
    return list.map((item) => ({
      value: item.id,
      label: `${CONTRIBUTION_TYPES[item.type].label} · ${truncateLabel(item.headline)}`,
    }))
  }, [contributions, editing?.id])

  const parentItems = useMemo(
    () => [{ value: 'none', label: 'Top-level (no reply target)' }, ...optionItems],
    [optionItems],
  )

  const targetItems = useMemo(
    () => [{ value: 'none', label: 'No cross-thread link' }, ...optionItems],
    [optionItems],
  )

  const relationItems = useMemo(
    () => LINK_RELATION_ORDER.map((relation) => ({ value: relation, label: LINK_RELATIONS[relation].label })),
    [],
  )

  const typeMeta = CONTRIBUTION_TYPES[watchedType]

  const pending = createContribution.isPending || updateContribution.isPending || isSubmitting

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    const targetId = values.targetContributionId === 'none' ? null : values.targetContributionId
    const draft: ContributionDraft = {
      type: values.type,
      headline: values.headline.trim(),
      body: values.body.trim(),
      sourceUrl: values.sourceUrl.trim() || null,
      parentId: values.parentId === 'none' ? null : values.parentId,
      targetContributionId: targetId,
      relation: targetId ? (values.relation as LinkRelation) : null,
    }

    try {
      if (state.kind === 'edit') {
        await updateContribution.mutateAsync({ contribution: state.contribution, draft })
        toast.success('Changes saved.')
      } else {
        await createContribution.mutateAsync(draft)
        toast.success('Contribution published.')
      }
      onClose()
    } catch (error) {
      setFormError(errorMessage(error, 'Your contribution could not be saved. Please try again.'))
    }
  })

  const heading =
    state.kind === 'edit'
      ? 'Edit contribution'
      : parent
        ? 'Reply in thread'
        : 'New contribution'

  const description =
    state.kind === 'edit'
      ? 'Edits are saved in place and marked as edited. Type, headline, body, source, and links can all change.'
      : parent
        ? `Addressing the ${CONTRIBUTION_TYPES[parent.type].label.toLowerCase()}: “${truncateLabel(parent.headline, 72)}”`
        : 'Choose the role your contribution plays in the argument, then state it as plainly as you can.'

  return (
    <Dialog open onOpenChange={(open) => (!open ? onClose() : undefined)}>
      <DialogContent className="max-h-[92vh] overflow-y-auto p-5 scrollbar-slim sm:max-w-2xl sm:p-6">
        <DialogHeader>
          <p className="meta-label flex items-center gap-2">
            <PenLine className="size-3.5" aria-hidden="true" />
            {CONTRIBUTION_TYPES[watchedType].label}
          </p>
          <DialogTitle className="font-serif text-2xl font-medium leading-snug sm:text-3xl">
            {heading}
          </DialogTitle>
          <DialogDescription className="leading-relaxed">{description}</DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} noValidate className="mt-2 space-y-6">
          {formError ? (
            <div
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/5 px-3.5 py-3 text-[13.5px] leading-relaxed text-destructive"
            >
              {formError}
            </div>
          ) : null}

          <fieldset>
            <legend className="text-sm font-medium text-foreground">Type of contribution</legend>
            <div
              role="radiogroup"
              aria-label="Contribution type"
              className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5"
            >
              {TYPE_ORDER.map((type) => {
                const active = watchedType === type
                return (
                  <button
                    key={type}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    style={typeVars(type)}
                    onClick={() => setValue('type', type, { shouldDirty: true })}
                    className={cn(
                      'flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      active
                        ? 'border-[var(--type-ink)] bg-[var(--type-tint)]'
                        : 'border-border bg-background hover:border-[var(--type-border)] hover:bg-[var(--type-tint)]/50',
                    )}
                  >
                    <span
                      className={cn(
                        'inline-flex items-center gap-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.1em]',
                        active ? 'text-[var(--type-ink)]' : 'text-muted-foreground',
                      )}
                    >
                      <ContributionTypeIcon type={type} className="size-3.5" />
                      {CONTRIBUTION_TYPES[type].label}
                    </span>
                  </button>
                )
              })}
            </div>
            <div
              style={typeVars(watchedType)}
              className="mt-3 rounded-md border border-[var(--type-border)] bg-[var(--type-tint)] px-3.5 py-3"
            >
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.13em] text-[var(--type-ink)]">
                Writing prompt
              </p>
              <p className="mt-1 font-serif text-[14.5px] italic leading-relaxed text-pretty text-foreground/90">
                {typeMeta.writingPrompt}
              </p>
            </div>
          </fieldset>

          <div>
            <div className="flex items-baseline justify-between gap-3">
              <Label htmlFor="composer-headline">Headline</Label>
              <span className="font-mono text-[11px] text-muted-foreground">
                {watchedHeadline.length}/160
              </span>
            </div>
            <Input
              id="composer-headline"
              placeholder="One sentence that states the point"
              className="mt-1.5 h-10"
              maxLength={160}
              aria-invalid={!!errors.headline}
              aria-describedby={errors.headline ? 'composer-headline-error' : undefined}
              {...register('headline')}
            />
            {errors.headline ? (
              <p id="composer-headline-error" role="alert" className="mt-1.5 text-[13px] text-destructive">
                {errors.headline.message}
              </p>
            ) : null}
          </div>

          <div>
            <Label htmlFor="composer-body">Body</Label>
            <Tabs value={bodyTab} onValueChange={(value) => setBodyTab(value as 'write' | 'preview')} className="mt-1.5">
              <TabsList className="h-8">
                <TabsTrigger value="write" className="px-3 text-[12.5px]">
                  Write
                </TabsTrigger>
                <TabsTrigger value="preview" className="px-3 text-[12.5px]">
                  Preview
                </TabsTrigger>
              </TabsList>
              <TabsContent value="write" className="mt-2">
                <Textarea
                  id="composer-body"
                  rows={7}
                  placeholder={typeMeta.placeholder}
                  className="min-h-[170px] leading-relaxed"
                  aria-invalid={!!errors.body}
                  {...register('body')}
                />
              </TabsContent>
              <TabsContent value="preview" className="mt-2">
                <div className="min-h-[170px] rounded-lg border border-border bg-background px-4 py-3">
                  {watchedBody.trim() ? (
                    <Markdown content={watchedBody} compact />
                  ) : (
                    <p className="text-[13px] italic text-muted-foreground">
                      Nothing to preview yet. Write a draft in the Write tab, then come back here.
                    </p>
                  )}
                </div>
              </TabsContent>
            </Tabs>
            <p className="mt-1.5 text-[13px] text-muted-foreground">
              Markdown supported. Keep to one point per contribution so replies can be precise.
            </p>
            {errors.body ? (
              <p role="alert" className="mt-1.5 text-[13px] text-destructive">
                {errors.body.message}
              </p>
            ) : null}

            {canPost ? (
              <InlineToneCheckBanner
                roomId={room.id}
                headline={watchedHeadline}
                body={watchedBody}
                type={watchedType}
              />
            ) : null}
          </div>

          <div>
            <Label htmlFor="composer-source">Source or citation</Label>
            <Input
              id="composer-source"
              type="url"
              inputMode="url"
              placeholder="https://example.org/study.pdf"
              className="mt-1.5 h-10"
              aria-invalid={!!errors.sourceUrl}
              aria-describedby={errors.sourceUrl ? 'composer-source-error' : 'composer-source-hint'}
              {...register('sourceUrl')}
            />
            {errors.sourceUrl ? (
              <p id="composer-source-error" role="alert" className="mt-1.5 text-[13px] text-destructive">
                {errors.sourceUrl.message}
              </p>
            ) : (
              <p id="composer-source-hint" className="mt-1.5 text-[13px] text-muted-foreground">
                Optional. Link the data, article, or document you are leaning on.
              </p>
            )}
          </div>

          <fieldset className="rounded-lg border border-border bg-background/60 p-4">
            <legend className="px-1 text-sm font-medium text-foreground">Threading & argument links</legend>
            <div className="mt-2 grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="composer-parent">Reply target</Label>
                <Controller
                  control={control}
                  name="parentId"
                  render={({ field }) => (
                    <Select
                      items={parentItems}
                      value={field.value}
                      onValueChange={(value) => field.onChange(typeof value === 'string' ? value : 'none')}
                    >
                      <SelectTrigger id="composer-parent" className="mt-1.5 h-10 w-full bg-background">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {parentItems.map((item) => (
                          <SelectItem key={item.value} value={item.value}>
                            {item.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted-foreground">
                  Places this contribution as a nested reply in the thread.
                </p>
              </div>

              <div>
                <Label htmlFor="composer-target">Cross-thread link</Label>
                <Controller
                  control={control}
                  name="targetContributionId"
                  render={({ field }) => (
                    <Select
                      items={targetItems}
                      value={field.value}
                      onValueChange={(value) => {
                        const next = typeof value === 'string' ? value : 'none'
                        field.onChange(next)
                        const currentRelation = getValues('relation')
                        if (next !== 'none' && (!currentRelation || currentRelation === 'responds_to')) {
                          setValue('relation', DEFAULT_RELATION_BY_TYPE[getValues('type')])
                        }
                      }}
                    >
                      <SelectTrigger id="composer-target" className="mt-1.5 h-10 w-full bg-background">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {targetItems.map((item) => (
                          <SelectItem key={item.value} value={item.value}>
                            {item.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted-foreground">
                  Draws a labelled edge on the argument map.
                </p>
              </div>
            </div>

            <div className="mt-4">
              <Label htmlFor="composer-relation">How does it relate?</Label>
              <Controller
                control={control}
                name="relation"
                render={({ field }) => (
                  <Select
                    items={relationItems}
                    value={field.value}
                    onValueChange={(value) =>
                      field.onChange(typeof value === 'string' ? value : 'responds_to')
                    }
                  >
                    <SelectTrigger
                      id="composer-relation"
                      className="mt-1.5 h-10 w-full bg-background sm:max-w-xs"
                      disabled={watchedTarget === 'none'}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {relationItems.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted-foreground">
                {watchedTarget === 'none'
                  ? 'Choose a cross-thread link to set a relation.'
                  : (LINK_RELATIONS[watch('relation') as LinkRelation]?.description ?? '')}
              </p>
              {errors.relation ? (
                <p role="alert" className="mt-1.5 text-[13px] text-destructive">
                  {errors.relation.message}
                </p>
              ) : null}
            </div>
          </fieldset>

          <DialogFooter className="px-0 pb-0">
            <Button type="button" variant="outline" onClick={onClose} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
              {pending
                ? state.kind === 'edit'
                  ? 'Saving…'
                  : 'Publishing…'
                : state.kind === 'edit'
                  ? 'Save changes'
                  : 'Publish contribution'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
