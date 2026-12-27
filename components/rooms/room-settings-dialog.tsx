'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { Check, Copy, KeyRound, Loader2, RefreshCw, Trash2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { TagInput } from '@/components/rooms/tag-input'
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
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { Textarea } from '@/components/ui/textarea'
import { useDeleteRoom, useUpdateRoom } from '@/hooks/use-rooms'
import { useRoomInvite, useRotateInvite } from '@/hooks/use-room-workspace'
import { errorMessage } from '@/lib/errors'
import { ROOM_STATUS_META, VISIBILITY_META } from '@/lib/tabula'

const settingsSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Give the lab a title of at least 3 characters.')
    .max(120, 'Keep the title under 120 characters.'),
  framingQuestion: z
    .string()
    .trim()
    .min(8, 'A framing question of at least 8 characters gives the room a spine.')
    .max(400, 'Keep the framing question under 400 characters.'),
  contextBrief: z.string().max(6000, 'Keep the context brief under 6,000 characters.'),
  groundRules: z.string().max(3000, 'Keep the ground rules under 3,000 characters.'),
  tags: z
    .array(z.string().trim().min(1).max(24, 'Tags are limited to 24 characters.'))
    .max(8, 'Use at most 8 tags.'),
  visibility: z.enum(['public', 'private']),
  defaultJoinRole: z.enum(['participant', 'observer']),
  status: z.enum(['active', 'resolved', 'locked']),
})

type SettingsValues = z.infer<typeof settingsSchema>

function FieldError({ message }: { message?: string }) {
  if (!message) return null
  return (
    <p role="alert" className="mt-1.5 text-[13px] leading-snug text-destructive">
      {message}
    </p>
  )
}

export function RoomSettingsDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const router = useRouter()
  const { room, myRole, canModerate } = useWorkspace()
  const updateRoom = useUpdateRoom(room.id)
  const deleteRoom = useDeleteRoom()
  const rotateInvite = useRotateInvite(room.id)
  const invite = useRoomInvite(room.id, open && canModerate)
  const isHost = myRole === 'host'
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    control,
    watch,
    setValue,
    formState: { errors, isDirty },
  } = useForm<SettingsValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      title: room.title,
      framingQuestion: room.framing_question,
      contextBrief: room.context_brief,
      groundRules: room.ground_rules,
      tags: room.tags,
      visibility: room.visibility,
      defaultJoinRole: room.default_join_role,
      status: room.status,
    },
  })

  useEffect(() => {
    if (!open) return
    setFormError(null)
    reset({
      title: room.title,
      framingQuestion: room.framing_question,
      contextBrief: room.context_brief,
      groundRules: room.ground_rules,
      tags: room.tags,
      visibility: room.visibility,
      defaultJoinRole: room.default_join_role,
      status: room.status,
    })
  }, [open, room, reset])

  const statusItems = useMemo(
    () =>
      (['active', 'resolved', 'locked'] as const).map((status) => ({
        value: status,
        label: ROOM_STATUS_META[status].label,
      })),
    [],
  )
  const visibilityItems = useMemo(
    () =>
      (['public', 'private'] as const).map((value) => ({
        value,
        label: VISIBILITY_META[value].label,
      })),
    [],
  )
  const joinRoleItems = useMemo(
    () => [
      { value: 'participant', label: 'Participant' },
      { value: 'observer', label: 'Observer' },
    ],
    [],
  )

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    try {
      await updateRoom.mutateAsync(values)
      toast.success('Lab settings saved.')
      reset(values)
      onOpenChange(false)
    } catch (error) {
      setFormError(errorMessage(error, 'The lab settings could not be saved.'))
    }
  })

  async function copyInvite() {
    const code = invite.data
    if (!code) {
      toast.info('The invite code is still loading — try again in a moment.')
      return
    }
    try {
      await navigator.clipboard.writeText(code)
      toast.success(`Invite code ${code.toUpperCase()} copied.`)
    } catch {
      toast.info(`Invite code: ${code.toUpperCase()}`)
    }
  }

  async function rotateCode() {
    try {
      const code = await rotateInvite.mutateAsync()
      toast.success(`New invite code minted: ${code.toUpperCase()}. The old code no longer works.`)
    } catch {
      // useRotateInvite surfaces its own toast
    }
  }

  async function handleDelete() {
    try {
      await deleteRoom.mutateAsync(room.id)
      toast.success('The lab was deleted.')
      onOpenChange(false)
      router.push('/dashboard')
    } catch {
      // useDeleteRoom surfaces its own toast
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto scrollbar-slim p-5 sm:max-w-2xl sm:p-6">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl font-medium leading-snug sm:text-3xl">
            Lab settings
          </DialogTitle>
          <DialogDescription className="leading-relaxed">
            As a host or moderator you can adjust how this lab reads, who can take part, and where it
            is in its lifecycle.
          </DialogDescription>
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

          <section className="space-y-5">
            <h3 className="font-serif text-xl leading-snug text-foreground">The question</h3>
            <div>
              <Label htmlFor="settings-title">Title</Label>
              <Input
                id="settings-title"
                className="mt-1.5 h-10"
                maxLength={120}
                aria-invalid={!!errors.title}
                {...register('title')}
              />
              <FieldError message={errors.title?.message} />
            </div>
            <div>
              <Label htmlFor="settings-framing">Framing question</Label>
              <Textarea
                id="settings-framing"
                rows={2}
                className="mt-1.5 min-h-[72px]"
                maxLength={400}
                aria-invalid={!!errors.framingQuestion}
                {...register('framingQuestion')}
              />
              <FieldError message={errors.framingQuestion?.message} />
            </div>
            <div>
              <Label htmlFor="settings-context">Context brief</Label>
              <Textarea
                id="settings-context"
                rows={5}
                className="mt-1.5 min-h-[128px]"
                aria-invalid={!!errors.contextBrief}
                {...register('contextBrief')}
              />
              <FieldError message={errors.contextBrief?.message} />
            </div>
            <div>
              <Label htmlFor="settings-rules">Ground rules</Label>
              <Textarea
                id="settings-rules"
                rows={3}
                className="mt-1.5 min-h-[96px]"
                aria-invalid={!!errors.groundRules}
                {...register('groundRules')}
              />
              <FieldError message={errors.groundRules?.message} />
            </div>
            <div>
              <Label htmlFor="settings-tags">Topic tags</Label>
              <div className="mt-1.5">
                <TagInput
                  id="settings-tags"
                  value={watch('tags')}
                  onChange={(tags) => setValue('tags', tags, { shouldDirty: true, shouldValidate: true })}
                  error={errors.tags?.message}
                />
              </div>
            </div>
          </section>

          <section className="space-y-4 border-t border-border pt-6">
            <h3 className="font-serif text-xl leading-snug text-foreground">Access & lifecycle</h3>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <Label htmlFor="settings-status">Status</Label>
                <Controller
                  control={control}
                  name="status"
                  render={({ field }) => (
                    <Select
                      items={statusItems}
                      value={field.value}
                      onValueChange={(value) =>
                        field.onChange(typeof value === 'string' ? value : field.value)
                      }
                    >
                      <SelectTrigger id="settings-status" className="mt-1.5 h-10 w-full bg-background">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {statusItems.map((item) => (
                          <SelectItem key={item.value} value={item.value}>
                            {item.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <p className="mt-1.5 text-[12px] leading-relaxed text-muted-foreground">
                  {ROOM_STATUS_META[watch('status')].description}
                </p>
              </div>
              <div>
                <Label htmlFor="settings-visibility">Visibility</Label>
                <Controller
                  control={control}
                  name="visibility"
                  render={({ field }) => (
                    <Select
                      items={visibilityItems}
                      value={field.value}
                      onValueChange={(value) =>
                        field.onChange(typeof value === 'string' ? value : field.value)
                      }
                    >
                      <SelectTrigger id="settings-visibility" className="mt-1.5 h-10 w-full bg-background">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {visibilityItems.map((item) => (
                          <SelectItem key={item.value} value={item.value}>
                            {item.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <p className="mt-1.5 text-[12px] leading-relaxed text-muted-foreground">
                  {VISIBILITY_META[watch('visibility')].description}
                </p>
              </div>
              <div>
                <Label htmlFor="settings-join-role">New members join as</Label>
                <Controller
                  control={control}
                  name="defaultJoinRole"
                  render={({ field }) => (
                    <Select
                      items={joinRoleItems}
                      value={field.value}
                      onValueChange={(value) =>
                        field.onChange(typeof value === 'string' ? value : field.value)
                      }
                    >
                      <SelectTrigger id="settings-join-role" className="mt-1.5 h-10 w-full bg-background">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {joinRoleItems.map((item) => (
                          <SelectItem key={item.value} value={item.value}>
                            {item.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <p className="mt-1.5 text-[12px] leading-relaxed text-muted-foreground">
                  Observers read and endorse; participants can also post.
                </p>
              </div>
            </div>
          </section>

          <div className="flex flex-wrap items-center gap-3 border-t border-border pt-6">
            <Button type="submit" disabled={updateRoom.isPending || !isDirty}>
              {updateRoom.isPending ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Check aria-hidden="true" />
              )}
              {updateRoom.isPending ? 'Saving…' : 'Save settings'}
            </Button>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Close
            </Button>
            {!isDirty ? (
              <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-muted-foreground">
                No unsaved changes
              </span>
            ) : null}
          </div>
        </form>

        {canModerate ? (
          <section className="rounded-lg border border-border bg-background p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="flex items-center gap-1.5 font-serif text-lg leading-snug text-foreground">
                  <KeyRound className="size-4" aria-hidden="true" />
                  Invite code
                </h3>
                <p className="mt-1 max-w-md text-[12.5px] leading-relaxed text-muted-foreground">
                  Anyone signed in can use this 8-character code to join, including private labs.
                  Rotating it invalidates the old code immediately.
                </p>
              </div>
              {invite.isLoading ? (
                <span className="h-10 w-40 animate-pulse rounded-md bg-muted" aria-hidden="true" />
              ) : invite.isError || !invite.data ? (
                <span className="text-[12.5px] text-muted-foreground">
                  {invite.isError ? 'The invite code could not be loaded.' : '—'}
                </span>
              ) : (
                <div className="flex items-center gap-2">
                  <code className="rounded-md border border-border bg-card px-3 py-2 font-mono text-[15px] uppercase tracking-[0.24em] text-foreground">
                    {invite.data.toUpperCase()}
                  </code>
                  <Button type="button" size="sm" variant="outline" onClick={copyInvite} aria-label="Copy invite code">
                    <Copy aria-hidden="true" />
                    Copy
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={rotateCode}
                    disabled={rotateInvite.isPending}
                  >
                    {rotateInvite.isPending ? (
                      <Loader2 className="animate-spin" aria-hidden="true" />
                    ) : (
                      <RefreshCw aria-hidden="true" />
                    )}
                    Rotate
                  </Button>
                </div>
              )}
            </div>
          </section>
        ) : null}

        {isHost ? (
          <section className="rounded-lg border border-destructive/30 bg-destructive/5 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-serif text-lg leading-snug text-destructive">Delete this lab</h3>
                <p className="mt-1 max-w-md text-[12.5px] leading-relaxed text-secondary-foreground">
                  Removes the lab, every contribution, endorsement, link, flag, and AI synthesis for
                  everyone. This cannot be undone.
                </p>
              </div>
              <AlertDialog>
                <AlertDialogTrigger
                  render={<Button type="button" variant="destructive" size="sm" />}
                >
                  <Trash2 aria-hidden="true" />
                  Delete lab
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle className="font-serif text-xl leading-snug">
                      Delete “{room.title}”?
                    </AlertDialogTitle>
                    <AlertDialogDescription className="leading-relaxed">
                      Every contribution, endorsement, argument link, and AI synthesis in this lab
                      will be permanently removed for all members. This cannot be undone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Keep the lab</AlertDialogCancel>
                    <AlertDialogAction
                      variant="destructive"
                      onClick={handleDelete}
                      disabled={deleteRoom.isPending}
                    >
                      {deleteRoom.isPending ? (
                        <Loader2 className="animate-spin" aria-hidden="true" />
                      ) : (
                        <Trash2 aria-hidden="true" />
                      )}
                      Delete permanently
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </section>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
