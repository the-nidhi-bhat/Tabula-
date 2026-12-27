'use client'

import type { AuthChangeEvent, Session, User } from '@supabase/supabase-js'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { createClient } from '@/lib/supabase/client'
import type { Profile } from '@/lib/types'

type AuthResult = { error: string | null }
type SignUpResult = { error: string | null; needsConfirmation: boolean }

type AuthContextValue = {
  user: User | null
  profile: Profile | null
  loading: boolean
  signIn: (email: string, password: string) => Promise<AuthResult>
  signUp: (input: { email: string; password: string; displayName: string }) => Promise<SignUpResult>
  signOut: () => Promise<void>
  refreshProfile: () => Promise<Profile | null>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

function describeAuthError(error: { code?: string; message?: string; status?: number }, mode: 'signIn' | 'signUp'): string {
  const code = error.code ?? ''
  const message = (error.message ?? '').toLowerCase()

  if (code === 'invalid_credentials' || message.includes('invalid login credentials')) {
    return mode === 'signIn'
      ? 'That email and password do not match an account. Check them and try again.'
      : 'We could not create an account with those details. Try signing in instead.'
  }
  if (code === 'email_not_confirmed' || message.includes('email not confirmed')) {
    return 'Your email address still needs to be confirmed. Open the link we emailed you, then sign in.'
  }
  if (code === 'user_already_exists' || code === 'email_exists' || message.includes('already been registered')) {
    return 'An account with that email already exists. Sign in instead — or reset access from the sign-in tab.'
  }
  if (code === 'weak_password' || message.includes('password should be')) {
    return 'That password is too weak. Use at least 8 characters, mixing letters and numbers.'
  }
  if (
    code === 'over_email_send_rate_limit' ||
    code === 'over_request_rate_limit' ||
    error.status === 429 ||
    message.includes('rate limit') ||
    message.includes('too many')
  ) {
    return 'Too many attempts in a short window. Wait a few minutes, then try again.'
  }
  if (
    code === 'email_address_invalid' ||
    code === 'validation_failed' ||
    message.includes('unable to validate email') ||
    message.includes('invalid email')
  ) {
    return 'That email address was not accepted. Double-check it and try a different one if needed.'
  }
  return 'Something went wrong on our side. Please try again in a moment.'
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)

  const loadProfile = useCallback(async (userId: string): Promise<Profile | null> => {
    const supabase = createClient()
    const { data, error } = await supabase
      .from('profiles')
      .select('id, display_name, handle, bio, avatar_url, default_view, created_at, updated_at')
      .eq('id', userId)
      .maybeSingle()

    if (error) {
      console.log('[v0] profile fetch failed:', error.message)
      return null
    }
    if (data) {
      const next = data as Profile
      setProfile(next)
      return next
    }

    // The signup trigger normally creates the profile; this is a safe fallback.
    const { data: authUser } = await supabase.auth.getUser()
    const fallbackName =
      (authUser.user?.user_metadata?.display_name as string | undefined)?.trim() ||
      authUser.user?.email?.split('@')[0] ||
      'Reader'
    const { data: created } = await supabase
      .from('profiles')
      .insert({ id: userId, display_name: fallbackName.slice(0, 60) })
      .select('id, display_name, handle, bio, avatar_url, default_view, created_at, updated_at')
      .maybeSingle()
    if (created) {
      const next = created as Profile
      setProfile(next)
      return next
    }
    return null
  }, [])

  useEffect(() => {
    const supabase = createClient()
    let active = true

    async function bootstrap() {
      const { data } = await supabase.auth.getUser()
      if (!active) return
      const nextUser = data.user ?? null
      setUser(nextUser)
      if (nextUser) {
        await loadProfile(nextUser.id)
      }
      if (active) setLoading(false)
    }

    bootstrap()

    const { data: subscription } = supabase.auth.onAuthStateChange((_event: AuthChangeEvent, session: Session | null) => {
      const nextUser = session?.user ?? null
      setUser(nextUser)
      if (nextUser) {
        // Defer the profile read so auth callbacks are never blocked.
        setTimeout(() => {
          if (active) void loadProfile(nextUser.id)
        }, 0)
      } else {
        setProfile(null)
      }
    })

    return () => {
      active = false
      subscription.subscription.unsubscribe()
    }
  }, [loadProfile])

  const signIn = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    const supabase = createClient()
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      return { error: describeAuthError(error, 'signIn') }
    }
    if (data.user) {
      setUser(data.user)
      await loadProfile(data.user.id)
    }
    return { error: null }
  }, [loadProfile])

  const signUp = useCallback(
    async (input: { email: string; password: string; displayName: string }): Promise<SignUpResult> => {
      const supabase = createClient()
      const redirectTo =
        process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL ??
        `${window.location.origin}/auth/callback`

      const { data, error } = await supabase.auth.signUp({
        email: input.email,
        password: input.password,
        options: {
          emailRedirectTo: redirectTo,
          data: { display_name: input.displayName },
        },
      })
      if (error) {
        return { error: describeAuthError(error, 'signUp'), needsConfirmation: false }
      }
      if (data.session && data.user) {
        setUser(data.user)
        await loadProfile(data.user.id)
        return { error: null, needsConfirmation: false }
      }
      return { error: null, needsConfirmation: true }
    },
    [loadProfile],
  )

  const signOut = useCallback(async () => {
    const supabase = createClient()
    await supabase.auth.signOut()
    setUser(null)
    setProfile(null)
  }, [])

  const refreshProfile = useCallback(async () => {
    const supabase = createClient()
    const { data } = await supabase.auth.getUser()
    if (!data.user) return null
    return loadProfile(data.user.id)
  }, [loadProfile])

  const value = useMemo<AuthContextValue>(
    () => ({ user, profile, loading, signIn, signUp, signOut, refreshProfile }),
    [user, profile, loading, signIn, signUp, signOut, refreshProfile],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used inside <AuthProvider>')
  }
  return context
}
