import ReactMarkdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { cn } from '@/lib/utils'

const components: Components = {
  a({ href, children, node: _node, ...props }) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer nofollow ugc"
        {...props}
      >
        {children}
      </a>
    )
  },
}

/**
 * Renders untrusted Markdown as escaped React nodes (no raw HTML passthrough).
 */
export function Markdown({
  content,
  compact = false,
  className,
}: {
  content: string
  compact?: boolean
  className?: string
}) {
  if (!content.trim()) return null
  return (
    <div className={cn('editorial-prose', compact && 'compact', className)}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {content}
      </ReactMarkdown>
    </div>
  )
}
