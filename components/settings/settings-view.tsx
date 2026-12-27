'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, LogOut, Save } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTheme } from 'next-themes'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { EditorialHeader } from '@/components/layout/editorial-header'
import { PageContainer } from '@/components/layout/page-container'
import { THEME_OPTIONS } from '@/components/layout/theme-toggle'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/lib/auth-context'
import { errorMessage } from '@/lib/errors'
import { formatDate, initialsOf } from '@/lib/format'
import { createClient } from '@/lib/supabase/client'
import { profileFormSchema, type ProfileFormValues } from '@/lib/tabula'
import { cn } from '@/lib/utils'

const DEFAULT_VIEWS: Array<{
  value: ProfileFormValues['defaultView']
  label: string
  description: string
}> = [
  {
    value: 'thread',
    label: 'Thread view',
    description: 'A nested, reading-order conversation — best for following an exchange line by line.',
  },
  {
    value: 'map',
    label: 'Argument map',
    description: 'A visual canvas of claims and links — best for seeing the shape of a debate.',
  },
]

function FieldError({ message }: { message?: string }) {
  if (!message) return null
  return (
    <p role="alert" className="mt-1.5 text-[13px] leading-snug text-destructive">
      {message}
    </p>
  )
}

export function SettingsView() {
  const { user, profile, refreshProfile, signOut } = useAuth()
  const router = useRouter()
  const { theme, setTheme } = useTheme()
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      displayName: '',
      handle: '',
      bio: '',
      avatarUrl: '',
      defaultView: 'thread',
    },
  })

  useEffect(() => {
    if (!profile) return
    reset({
      displayName: profile.display_name,
      handle: profile.handle ?? '',
      bio: profile.bio,
      avatarUrl: profile.avatar_url ?? '',
      defaultView: profile.default_view,
    })
  }, [profile, reset])

  const watched = watch()

  const onSubmit = handleSubmit(async (values) => {
    if (!user) return
    setFormError(null)
    const supabase = createClient()
    const { error } = await supabase
      .from('profiles')
      .update({
        display_name: values.displayName.trim(),
        handle: values.handle.trim().toLowerCase(),
        bio: values.bio.trim(),
        avatar_url: values.avatarUrl.trim() || null,
        default_view: values.defaultView,
      })
      .eq('id', user.id)

    if (error) {
      if (error.code === '23505') {
        setError('handle', { message: 'That handle is already taken. Try another.' })
        return
      }
      setFormError(errorMessage(error, 'Your profile could not be saved. Please try again.'))
      return
    }

    await refreshProfile()
    toast.success('Profile saved.')
  })

  async function handleSignOut() {
    await signOut()
    toast.success('Signed out.')
    router.push('/')
  }

  const previewName = watched.displayName?.trim() || 'Reader'
  const previewHandle = watched.handle?.trim().toLowerCase() || 'reader'

  return (
    <div className="flex min-h-screen flex-col">
      <EditorialHeader />

      <main className="flex-1 py-10 sm:py-14">
        <PageContainer>
          <header className="max-w-2xl">
            <p className="meta-label">Your profile</p>
            <h1 className="mt-3 font-serif text-4xl font-medium leading-tight tracking-[-0.02em] text-balance sm:text-[2.75rem]">
              Settings
            </h1>
            <p className="mt-3 text-[15px] leading-relaxed text-pretty text-muted-foreground">
              How you appear in labs, and how each lab opens for you by default.
            </p>
          </header>

          <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
            <form onSubmit={onSubmit} noValidate className="space-y-8">
              <section className="rounded-lg border border-border bg-card p-5 sm:p-6">
                <h2 className="font-serif text-xl leading-snug text-foreground">Public profile</h2>
                <p className="mt-1 text-[13.5px] leading-relaxed text-muted-foreground">
                  Shown next to your contributions. Email stays private.
                </p>

                {formError ? (
                  <div
                    role="alert"
                    className="mt-5 rounded-md border border-destructive/30 bg-destructive/5 px-3.5 py-3 text-[13.5px] leading-relaxed text-destructive"
                  >
                    {formError}
                  </div>
                ) : null}

                <div className="mt-6 grid gap-5 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="settings-name">Display name</Label>
                    <Input
                      id="settings-name"
                      className="mt-1.5 h-10"
                      aria-invalid={!!errors.displayName}
                      {...register('displayName')}
                    />
                    <FieldError message={errors.displayName?.message} />
                  </div>
                  <div>
                    <Label htmlFor="settings-handle">Handle</Label>
                    <div className="relative mt-1.5">
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm text-muted-foreground"
                      >
                        @
                      </span>
                      <Input
                        id="settings-handle"
                        className="h-10 pl-7 font-mono text-sm"
                        autoCapitalize="none"
                        spellCheck={false}
                        aria-invalid={!!errors.handle}
                        {...register('handle')}
                      />
                    </div>
                    <FieldError message={errors.handle?.message} />
                  </div>
                </div>

                <div className="mt-5">
                  <Label htmlFor="settings-bio">Bio</Label>
                  <Textarea
                    id="settings-bio"
                    rows={3}
                    placeholder="A line about how you like to think through disagreements."
                    className="mt-1.5 min-h-[88px]"
                    aria-invalid={!!errors.bio}
                    {...register('bio')}
                  />
                  <FieldError message={errors.bio?.message} />
                </div>

                <div className="mt-5">
                  <Label htmlFor="settings-avatar">Avatar URL</Label>
                  <Input
                    id="settings-avatar"
                    type="url"
                    placeholder="https://…/portrait.jpg"
                    className="mt-1.5 h-10"
                    aria-invalid={!!errors.avatarUrl}
                    {...register('avatarUrl')}
                  />
                  <p className="mt-1.5 text-[13px] text-muted-foreground">
                    Optional. We fall back to your initials.
                  </p>
                  <FieldError message={errors.avatarUrl?.message} />
                </div>
              </section>

              <section className="rounded-lg border border-border bg-card p-5 sm:p-6">
                <h2 className="font-serif text-xl leading-snug text-foreground">Preferred lab view</h2>
                <p className="mt-1 text-[13.5px] leading-relaxed text-muted-foreground">
                  Each lab opens in this view. You can always switch inside the lab.
                </p>
                <div className="mt-5 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Preferred lab view">
                  {DEFAULT_VIEWS.map((option) => {
                    const checked = watched.defaultView === option.value
                    return (
                      <label
                        key={option.value}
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
                            value={option.value}
                            checked={checked}
                            onChange={() => setValue('defaultView', option.value, { shouldDirty: true })}
                            className="size-3.5 accent-[var(--foreground)]"
                          />
                          <span className="text-sm font-medium text-foreground">{option.label}</span>
                        </span>
                        <span className="text-[13px] leading-relaxed text-muted-foreground">
                          {option.description}
                        </span>
                      </label>
                    )
                  })}
                </div>
              </section>

              <div className="flex items-center gap-3">
                <Button type="submit" size="lg" className="h-10 px-5" disabled={isSubmitting || !isDirty}>
                  {isSubmitting ? (
                    <Loader2 className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Save aria-hidden="true" />
                  )}
                  {isSubmitting ? 'Saving…' : 'Save changes'}
                </Button>
                {isDirty ? (
                  <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-muted-foreground">
                    Unsaved changes
                  </span>
                ) : (
                  <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-muted-foreground">
                    All changes saved
                  </span>
                )}
              </div>
            </form>

            <aside className="space-y-6">
              <section className="rounded-lg border border-border bg-card p-5">
                <p className="meta-label">Preview</p>
                <div className="mt-4 flex items-center gap-3">
                  <Avatar size="lg">
                    {watched.avatarUrl?.trim() ? (
                      <AvatarImage src={watched.avatarUrl.trim()} alt="" />
                    ) : null}
                    <AvatarFallback className="font-mono text-xs">
                      {initialsOf(previewName)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="truncate font-medium leading-tight text-foreground">{previewName}</p>
                    <p className="truncate font-mono text-[11px] text-muted-foreground">@{previewHandle}</p>
                  </div>
                </div>
                <p className="mt-3 text-[13.5px] leading-relaxed text-pretty text-muted-foreground">
                  {watched.bio?.trim()
                    ? watched.bio.trim()
                    : 'No bio yet — a short line helps other participants address you well.'}
                </p>
              </section>

              <section className="rounded-lg border border-border bg-card p-5">
                <p className="meta-label">Appearance</p>
                <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
                  Paper-light or ink-dark. System follows your device.
                </p>
                <div role="radiogroup" aria-label="Appearance" className="mt-4 grid gap-2">
                  {THEME_OPTIONS.map((option) => {
                    const Icon = option.icon
                    const checked = theme === option.value
                    return (
                      <label
                        key={option.value}
                        className={cn(
                          'flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-sm transition-colors',
                          checked
                            ? 'border-foreground/60 bg-background shadow-[0_0_0_1px_var(--foreground)]'
                            : 'border-border bg-background hover:border-foreground/30',
                        )}
                      >
                        <input
                          type="radio"
                          name="theme"
                          value={option.value}
                          checked={checked}
                          onChange={() => setTheme(option.value)}
                          className="size-3.5 accent-[var(--foreground)]"
                        />
                        <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
                        <span className="font-medium text-foreground">{option.label}</span>
                      </label>
                    )
                  })}
                </div>
              </section>

              <section className="rounded-lg border border-border bg-card p-5">
                <p className="meta-label">Account</p>
                <dl className="mt-4 space-y-3 text-sm">
                  <div>
                    <dt className="text-[12px] uppercase tracking-[0.08em] font-mono text-muted-foreground">
                      Email
                    </dt>
                    <dd className="mt-0.5 break-all text-foreground">{user?.email}</dd>
                  </div>
                  <div>
                    <dt className="text-[12px] uppercase tracking-[0.08em] font-mono text-muted-foreground">
                      Member since
                    </dt>
                    <dd className="mt-0.5 text-foreground">
                      {profile ? formatDate(profile.created_at) : '—'}
                    </dd>
                  </div>
                </dl>
                <Separator className="my-5" />
                <Button variant="outline" className="w-full" onClick={handleSignOut}>
                  <LogOut aria-hidden="true" />
                  Sign out
                </Button>
              </section>
            </aside>
          </div>
        </PageContainer>
      </main>
    </div>
  )
}
