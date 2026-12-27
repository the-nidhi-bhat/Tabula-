'use client'

import { Plus, X } from 'lucide-react'
import { useState, type KeyboardEvent } from 'react'
import { cn } from '@/lib/utils'

export function TagInput({
  id,
  value,
  onChange,
  error,
  hint,
  max = 8,
  placeholder = 'Add a tag',
}: {
  id: string
  value: string[]
  onChange: (tags: string[]) => void
  error?: string
  hint?: string
  max?: number
  placeholder?: string
}) {
  const [draft, setDraft] = useState('')
  const [localError, setLocalError] = useState<string | null>(null)

  function addTag(raw: string) {
    const tag = raw.trim().replace(/^#/, '').slice(0, 24)
    if (!tag) return
    if (value.includes(tag)) {
      setDraft('')
      return
    }
    if (value.length >= max) {
      setLocalError(`Use at most ${max} tags — remove one before adding another.`)
      return
    }
    setLocalError(null)
    onChange([...value, tag])
    setDraft('')
  }

  function removeTag(tag: string) {
    setLocalError(null)
    onChange(value.filter((item) => item !== tag))
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    // Enter confirms CJK IME composition before it adds a tag.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault()
      addTag(draft)
      return
    }
    if (event.key === 'Backspace' && draft === '' && value.length > 0) {
      removeTag(value[value.length - 1])
    }
  }

  const shownError = localError ?? error

  return (
    <div>
      <div
        className={cn(
          'flex flex-wrap items-center gap-1.5 rounded-lg border border-input bg-transparent px-2 py-2 transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/30',
          shownError && 'border-destructive',
        )}
      >
        {value.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-1 rounded-sm bg-muted py-1 pl-2 pr-1 font-mono text-[12px] text-foreground"
          >
            #{tag}
            <button
              type="button"
              onClick={() => removeTag(tag)}
              aria-label={`Remove tag ${tag}`}
              className="rounded-sm p-0.5 text-muted-foreground hover:bg-background hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="size-3" aria-hidden="true" />
            </button>
          </span>
        ))}
        <input
          id={id}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={() => addTag(draft)}
          placeholder={value.length === 0 ? placeholder : 'Add another'}
          maxLength={24}
          aria-describedby={shownError ? `${id}-error` : hint ? `${id}-hint` : undefined}
          aria-invalid={!!shownError}
          className="min-w-[8rem] flex-1 bg-transparent px-1 py-1 text-sm outline-none placeholder:text-muted-foreground"
        />
        <button
          type="button"
          onClick={() => addTag(draft)}
          className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 font-mono text-[11px] uppercase tracking-[0.1em] text-muted-foreground hover:bg-background hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Plus className="size-3" aria-hidden="true" />
          Add
        </button>
      </div>
      {shownError ? (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-[13px] text-destructive">
          {shownError}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-[13px] text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  )
}
