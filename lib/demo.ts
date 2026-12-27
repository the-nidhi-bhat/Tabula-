/**
 * Shared demo access for the public sample lab.
 *
 * The demo account is intentionally public: it is a real Supabase Auth user
 * that holds the moderator seat in the demo lab only, so these credentials are
 * safe to ship in the client bundle. Anything a visitor posts is visible to
 * everyone else who opens the demo.
 */
export const DEMO_ACCOUNT = {
  email: 'demo@tabula.example.com',
  password: 'TabulaDemo!2026',
} as const

/** Slug of the seeded public lab the demo sign-in opens. */
export const DEMO_ROOM_SLUG = 'pricing-the-curb'
