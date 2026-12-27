import type { Metadata } from 'next'
import { LandingView } from '@/components/landing/landing-view'

export const metadata: Metadata = {
  title: 'Tabula — Structured inquiry for clearer thinking',
  description:
    'Tabula is a calm, editorial discussion lab with typed contributions, linked argument maps, structured endorsement, and neutral AI synthesis.',
}

export default function HomePage() {
  return <LandingView />
}
