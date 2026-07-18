import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { normalizeAssistantMarkdown } from './normalizeMarkdownTables'

interface MarkdownMessageProps {
  content: string
}

export function MarkdownMessage({ content }: MarkdownMessageProps) {
  const source = normalizeAssistantMarkdown(content)

  return (
    <div className="md-chat">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          p: ({ children }) => <p className="mb-2.5 last:mb-0">{children}</p>,
          ul: ({ children }) => (
            <ul className="mb-2.5 list-disc space-y-1 pl-4 last:mb-0 marker:text-stone-400">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="mb-2.5 list-decimal space-y-1 pl-4 last:mb-0 marker:text-stone-400">
              {children}
            </ol>
          ),
          li: ({ children }) => <li className="pl-0.5">{children}</li>,
          h1: ({ children }) => (
            <h1 className="mb-2 mt-1 font-sans text-[15px] font-semibold tracking-tight">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="mb-2 mt-1 font-sans text-[14px] font-semibold tracking-tight">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="mb-1.5 mt-1 font-sans text-[13px] font-semibold tracking-tight">
              {children}
            </h3>
          ),
          strong: ({ children }) => (
            <strong className="font-semibold text-stone-900 dark:text-stone-50">{children}</strong>
          ),
          blockquote: ({ children }) => (
            <blockquote className="mb-2.5 border-l-2 border-accent/40 pl-3 font-reading italic text-stone-500 dark:text-stone-400">
              {children}
            </blockquote>
          ),
          a: ({ href, children }) => (
            <a
              href={href}
              className="text-accent underline decoration-accent/30 underline-offset-2 transition hover:decoration-accent"
              onClick={(e) => {
                e.preventDefault()
                if (href) void window.api.shell.openExternal(href)
              }}
            >
              {children}
            </a>
          ),
          code: ({ className, children }) => {
            const isBlock = Boolean(className)
            if (isBlock) {
              return (
                <code className="block whitespace-pre-wrap font-mono text-[11px]">{children}</code>
              )
            }
            return (
              <code className="rounded-md bg-stone-100 px-1 py-0.5 font-mono text-[11px] dark:bg-stone-800">
                {children}
              </code>
            )
          },
          pre: ({ children }) => (
            <pre className="mb-2.5 overflow-x-auto rounded-xl bg-stone-100 p-3 dark:bg-stone-900/80">
              {children}
            </pre>
          ),
          table: ({ children }) => (
            <div className="md-chat-table-wrap mb-2.5">
              <table className="md-chat-table">{children}</table>
            </div>
          ),
          thead: ({ children }) => <thead className="md-chat-thead">{children}</thead>,
          tbody: ({ children }) => <tbody>{children}</tbody>,
          tr: ({ children }) => <tr className="md-chat-tr">{children}</tr>,
          th: ({ children }) => <th className="md-chat-th">{children}</th>,
          td: ({ children }) => <td className="md-chat-td">{children}</td>,
          hr: () => <hr className="my-4 border-stone-200 dark:border-stone-700" />
        }}
      >
        {source}
      </ReactMarkdown>
    </div>
  )
}
