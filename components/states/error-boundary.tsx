'use client'

import { AlertTriangle, RotateCcw } from 'lucide-react'
import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'

type Props = { children: ReactNode; fallbackTitle?: string }
type State = { hasError: boolean }

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.log('[v0] unexpected render error:', error.message, info.componentStack?.slice(0, 400))
  }

  private reset = () => this.setState({ hasError: false })

  render() {
    if (!this.state.hasError) return this.props.children

    return (
      <div
        role="alert"
        className="mx-auto flex max-w-lg flex-col items-center rounded-lg border border-border bg-card px-6 py-12 text-center"
      >
        <span className="mb-4 inline-flex size-11 items-center justify-center rounded-full border border-border bg-background text-[var(--type-counterargument)]">
          <AlertTriangle className="size-5" strokeWidth={1.75} aria-hidden="true" />
        </span>
        <h2 className="font-serif text-2xl leading-snug text-balance text-foreground">
          {this.props.fallbackTitle ?? 'Something interrupted this page'}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-pretty text-muted-foreground">
          Nothing you wrote was lost. Reload the view to pick the thread back up.
        </p>
        <Button className="mt-5" onClick={this.reset} variant="outline">
          <RotateCcw aria-hidden="true" />
          Try again
        </Button>
      </div>
    )
  }
}
