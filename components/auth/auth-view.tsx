'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowRight, CheckCircle2, Loader2, MailCheck } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { DemoSignInButton, demoRoomPath } from '@/components/auth/demo-access'
import { EditorialHeader } from '@/components/layout/editorial-header'
import { PageContainer } from '@/components/layout/page-container'
import { Button } from '@/components/ui/button'
import { DEMO_ACCOUNT } from '@/lib/demo'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAuth } from '@/lib/auth-context'
import {
  signInSchema,
  signUpSchema,
  type SignInValues,
  type SignUpValues,
} from '@/lib/tabula'

type AuthMode = 'signin' | 'signup'

function safeRedirect(raw: string | undefined): string {
  if (!raw) return '/dashboard'
  return raw.startsWith('/') && !raw.startsWith('//') ? raw : '/dashboard'
}

const HOUSE_NOTES = [
  {
    title: 'Claims come with a role.',
    body: 'Say whether you are offering a thesis, evidence, a counterargument, a question, or a synthesis. The room reads you more fairly when it knows what you are doing.',
  },
  {
    title: 'The strongest opposing case gets the floor.',
    body: 'Counterarguments are asked to be substantive, not performative. Steelman first, then disagree.',
  },
  {
    title: 'Disagree with the idea, not the person.',
    body: 'The room’s AI tone check is private and quiet — it only ever nudges you, never polices you.',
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

function SignInForm({ onSuccess }: { onSuccess: () => void }) {
  const { signIn } = useAuth()
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  })

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    const result = await signIn(values.email.trim(), values.password)
    if (result.error) {
      setFormError(result.error)
      return
    }
    toast.success('Welcome back.')
    onSuccess()
  })

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {formError ? (
        <div
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/5 px-3.5 py-3 text-[13.5px] leading-relaxed text-destructive"
        >
          {formError}
        </div>
      ) : null}

      <div>
        <Label htmlFor="signin-email">Email</Label>
        <Input
          id="signin-email"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="you@example.org"
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? 'signin-email-error' : undefined}
          className="mt-1.5 h-10"
          {...register('email')}
        />
        <span id="signin-email-error">
          <FieldError message={errors.email?.message} />
        </span>
      </div>

      <div>
        <Label htmlFor="signin-password">Password</Label>
        <Input
          id="signin-password"
          type="password"
          autoComplete="current-password"
          placeholder="Your password"
          aria-invalid={!!errors.password}
          aria-describedby={errors.password ? 'signin-password-error' : undefined}
          className="mt-1.5 h-10"
          {...register('password')}
        />
        <span id="signin-password-error">
          <FieldError message={errors.password?.message} />
        </span>
      </div>

      <Button type="submit" size="lg" className="h-10 w-full" disabled={isSubmitting}>
        {isSubmitting ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
        {isSubmitting ? 'Signing in…' : 'Sign in'}
        {!isSubmitting ? <ArrowRight aria-hidden="true" /> : null}
      </Button>
    </form>
  )
}

function SignUpForm({ onSuccess }: { onSuccess: () => void }) {
  const { signUp } = useAuth()
  const [formError, setFormError] = useState<string | null>(null)
  const [awaitingConfirm, setAwaitingConfirm] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { displayName: '', email: '', password: '' },
  })

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    const result = await signUp({
      email: values.email.trim(),
      password: values.password,
      displayName: values.displayName.trim(),
    })
    if (result.error) {
      setFormError(result.error)
      return
    }
    if (result.needsConfirmation) {
      setAwaitingConfirm(values.email.trim())
      return
    }
    toast.success('Your account is ready.')
    onSuccess()
  })

  if (awaitingConfirm) {
    return (
      <div className="rounded-lg border border-border bg-background p-5">
        <span className="inline-flex size-10 items-center justify-center rounded-full border border-border bg-card text-[var(--type-evidence)]">
          <MailCheck className="size-5" strokeWidth={1.75} aria-hidden="true" />
        </span>
        <h2 className="mt-4 font-serif text-xl leading-snug text-foreground">Check your inbox</h2>
        <p className="mt-2 text-sm leading-relaxed text-pretty text-muted-foreground">
          We sent a confirmation link to{' '}
          <span className="font-medium text-foreground">{awaitingConfirm}</span>. Open it to finish
          creating your account — the link brings you straight back to your dashboard.
        </p>
        <ul className="mt-4 space-y-2 text-[13.5px] leading-relaxed text-muted-foreground">
          <li className="flex gap-2">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[var(--type-evidence)]" aria-hidden="true" />
            The link expires in about an hour; request a new one by signing up again if needed.
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[var(--type-evidence)]" aria-hidden="true" />
            Nothing arrived? Check spam, or try a different address.
          </li>
        </ul>
        <Button variant="outline" className="mt-5 w-full" onClick={() => setAwaitingConfirm(null)}>
          Use a different email
        </Button>
      </div>
    )
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {formError ? (
        <div
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/5 px-3.5 py-3 text-[13.5px] leading-relaxed text-destructive"
        >
          {formError}
        </div>
      ) : null}

      <div>
        <Label htmlFor="signup-name">Display name</Label>
        <Input
          id="signup-name"
          autoComplete="name"
          placeholder="How the room will address you"
          aria-invalid={!!errors.displayName}
          aria-describedby={errors.displayName ? 'signup-name-error' : undefined}
          className="mt-1.5 h-10"
          {...register('displayName')}
        />
        <span id="signup-name-error">
          <FieldError message={errors.displayName?.message} />
        </span>
      </div>

      <div>
        <Label htmlFor="signup-email">Email</Label>
        <Input
          id="signup-email"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="you@example.org"
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? 'signup-email-error' : undefined}
          className="mt-1.5 h-10"
          {...register('email')}
        />
        <span id="signup-email-error">
          <FieldError message={errors.email?.message} />
        </span>
      </div>

      <div>
        <Label htmlFor="signup-password">Password</Label>
        <Input
          id="signup-password"
          type="password"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          aria-invalid={!!errors.password}
          aria-describedby={errors.password ? 'signup-password-error' : 'signup-password-hint'}
          className="mt-1.5 h-10"
          {...register('password')}
        />
        <p id="signup-password-hint" className="mt-1.5 text-[13px] text-muted-foreground">
          At least 8 characters. A short phrase works well.
        </p>
        <span id="signup-password-error">
          <FieldError message={errors.password?.message} />
        </span>
      </div>

      <Button type="submit" size="lg" className="h-10 w-full" disabled={isSubmitting}>
        {isSubmitting ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
        {isSubmitting ? 'Creating your account…' : 'Create account'}
        {!isSubmitting ? <ArrowRight aria-hidden="true" /> : null}
      </Button>
      <p className="text-center text-[12.5px] leading-relaxed text-muted-foreground">
        We will email you a link to confirm your address before you start posting.
      </p>
    </form>
  )
}

export function AuthView({
  initialMode,
  redirectTo,
  errorCode,
}: {
  initialMode: AuthMode
  redirectTo: string
  errorCode?: string
}) {
  const { user, loading } = useAuth()
  const router = useRouter()
  const [mode, setMode] = useState<AuthMode>(initialMode)
  const target = safeRedirect(redirectTo)

  useEffect(() => {
    if (loading || !user) return

    if (user.email === DEMO_ACCOUNT.email) {
      let active = true
      void demoRoomPath().then((path) => {
        if (active) router.replace(path)
      })
      return () => {
        active = false
      }
    }

    router.replace(target)
  }, [loading, user, router, target])

  const handleSuccess = () => {
    router.replace(target)
  }

  return (
    <div className="flex min-h-screen flex-col">
      <EditorialHeader />

      <main className="flex-1">
        <PageContainer className="grid gap-12 py-12 sm:py-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:gap-20 lg:py-20">
          <section aria-labelledby="auth-heading" className="mx-auto w-full max-w-md lg:mx-0">
            <p className="meta-label">Your seat at the table</p>
            <h1
              id="auth-heading"
              className="mt-3 font-serif text-4xl font-medium leading-tight tracking-[-0.02em] text-balance sm:text-[2.75rem]"
            >
              Sign in to Tabula
            </h1>
            <p className="mt-3 text-[15px] leading-relaxed text-pretty text-muted-foreground">
              One account keeps your labs, roles, and endorsements together across devices.
            </p>

            {errorCode === 'callback' ? (
              <div
                role="alert"
                className="mt-6 rounded-md border border-[var(--type-counterargument-border)] bg-[var(--type-counterargument-tint)] px-3.5 py-3 text-[13.5px] leading-relaxed text-[var(--type-counterargument)]"
              >
                That confirmation link could not be verified — it may have expired or already been used.
                Try signing in, or create the account again to get a fresh link.
              </div>
            ) : null}

            <section
              aria-labelledby="demo-access-heading"
              className="mt-7 overflow-hidden rounded-xl border border-dashed border-border bg-card"
            >
              <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-4">
                <div className="min-w-0 flex-1 basis-64">
                  <p className="meta-label">Just looking?</p>
                  <h2
                    id="demo-access-heading"
                    className="mt-1 font-serif text-[19px] leading-snug tracking-[-0.01em] text-foreground"
                  >
                    Walk into the demo lab
                  </h2>
                  <p className="mt-1 text-[13px] leading-relaxed text-pretty text-muted-foreground">
                    One click seats you as a moderator in a public lab already in progress. Shared
                    account, no sign-up — post, link, react, or review the open flag.
                  </p>
                </div>
                <DemoSignInButton label="Enter the demo lab" className="h-10 px-4" />
              </div>
              <p className="border-t border-dashed border-border bg-background/60 px-4 py-2.5 text-[12px] leading-relaxed text-muted-foreground">
                Demo credentials:{' '}
                <span className="font-mono text-[11.5px] text-foreground">{DEMO_ACCOUNT.email}</span>
                {' · '}
                <span className="font-mono text-[11.5px] text-foreground">{DEMO_ACCOUNT.password}</span>
                {' — shared by every visitor.'}
              </p>
            </section>

            <Tabs
              value={mode}
              onValueChange={(value) => setMode(value as AuthMode)}
              className="mt-8"
            >
              <TabsList className="w-full">
                <TabsTrigger value="signin" className="flex-1">
                  Sign in
                </TabsTrigger>
                <TabsTrigger value="signup" className="flex-1">
                  Create account
                </TabsTrigger>
              </TabsList>
              <TabsContent value="signin" className="mt-6">
                <SignInForm onSuccess={handleSuccess} />
                <p className="mt-5 text-center text-[13.5px] text-muted-foreground">
                  New to Tabula?{' '}
                  <button
                    type="button"
                    className="font-medium text-foreground underline decoration-from-font underline-offset-4 hover:text-foreground/80"
                    onClick={() => setMode('signup')}
                  >
                    Create an account
                  </button>
                </p>
              </TabsContent>
              <TabsContent value="signup" className="mt-6">
                <SignUpForm onSuccess={handleSuccess} />
                <p className="mt-5 text-center text-[13.5px] text-muted-foreground">
                  Already have an account?{' '}
                  <button
                    type="button"
                    className="font-medium text-foreground underline decoration-from-font underline-offset-4 hover:text-foreground/80"
                    onClick={() => setMode('signin')}
                  >
                    Sign in instead
                  </button>
                </p>
              </TabsContent>
            </Tabs>
          </section>

          <aside
            aria-label="How Tabula keeps discussion careful"
            className="hidden rounded-xl border border-border bg-card p-8 lg:flex lg:flex-col lg:justify-between lg:gap-10"
          >
            <div>
              <p className="meta-label">House notes</p>
              <blockquote className="mt-4 font-serif text-[26px] italic leading-snug tracking-[-0.01em] text-pretty text-foreground">
                “The aim is not to win the thread. It is to leave the room with a clearer question than
                the one it started with.”
              </blockquote>
            </div>
            <ul className="space-y-5 border-t border-border pt-6">
              {HOUSE_NOTES.map((note) => (
                <li key={note.title}>
                  <h2 className="font-serif text-[17px] font-medium leading-snug text-foreground">
                    {note.title}
                  </h2>
                  <p className="mt-1 text-[13.5px] leading-relaxed text-pretty text-muted-foreground">
                    {note.body}
                  </p>
                </li>
              ))}
            </ul>
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
              <Link href="/" className="underline-offset-4 hover:text-foreground hover:underline">
                ← Back to the reading room
              </Link>
            </p>
          </aside>
        </PageContainer>
      </main>
    </div>
  )
}
