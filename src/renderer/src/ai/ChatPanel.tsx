import { FormEvent, useEffect, useRef, useState } from 'react'
import { ArrowUp, Sparkles, Square, Trash2 } from 'lucide-react'
import { ChatMessage } from '../../../shared/types'
import { useAiStream } from './useAiStream'
import { MarkdownMessage } from './MarkdownMessage'
import { useChatStore, useDocumentStore, useSettingsStore, useUiStore } from '../state/stores'

function makeId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

const SUGGESTIONS = [
  { label: 'Outline', prompt: 'Outline this document' },
  { label: 'Strengthen intro', prompt: 'Make the intro stronger' },
  { label: 'Research angles', prompt: 'Suggest related research angles' }
]

function ThinkingIndicator() {
  return (
    <span className="inline-flex items-center gap-2 font-sans text-[12px] text-stone-400 dark:text-stone-500">
      <span className="inline-flex gap-1">
        <span className="h-1.5 w-1.5 rounded-full bg-accent animate-pulse-dot" />
        <span
          className="h-1.5 w-1.5 rounded-full bg-accent animate-pulse-dot"
          style={{ animationDelay: '0.15s' }}
        />
        <span
          className="h-1.5 w-1.5 rounded-full bg-accent animate-pulse-dot"
          style={{ animationDelay: '0.3s' }}
        />
      </span>
      Thinking
    </span>
  )
}

export function ChatPanel() {
  const messages = useChatStore((s) => s.messages)
  const loaded = useChatStore((s) => s.loaded)
  const loadChat = useChatStore((s) => s.load)
  const setMessages = useChatStore((s) => s.setMessages)
  const clearChat = useChatStore((s) => s.clear)
  const [input, setInput] = useState('')
  const [focused, setFocused] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const { runChat, streaming, error, setError, cancel } = useAiStream()
  const plainText = useDocumentStore((s) => s.plainText)
  const selectionText = useDocumentStore((s) => s.selectionText)
  const hasApiKey = useSettingsStore((s) => s.hasApiKey)
  const model = useSettingsStore((s) => s.model)
  const setSettingsOpen = useUiStore((s) => s.setSettingsOpen)

  useEffect(() => {
    if (!loaded) void loadChat()
  }, [loaded, loadChat])

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, streaming])

  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`
  }, [input])

  const send = async (e?: FormEvent) => {
    e?.preventDefault()
    const text = input.trim()
    if (!text || streaming) return

    if (!hasApiKey) {
      setSettingsOpen(true)
      setError('Add your free Groq API key in Settings to use the assistant.')
      return
    }

    const userMsg: ChatMessage = { id: makeId(), role: 'user', content: text }
    const assistantId = makeId()
    const next = [...messages, userMsg, { id: assistantId, role: 'assistant' as const, content: '' }]
    setMessages(next)
    setInput('')
    setError(null)

    const history = [...messages, userMsg].map((m) => ({
      role: m.role,
      content: m.content
    }))

    await runChat(
      {
        messages: history,
        documentText: plainText,
        selectionText: selectionText || undefined
      },
      {
        onToken: (token) => {
          const current = useChatStore.getState().messages
          setMessages(
            current.map((m) => (m.id === assistantId ? { ...m, content: m.content + token } : m))
          )
        },
        onError: (message) => {
          const current = useChatStore.getState().messages
          setMessages(
            current.map((m) =>
              m.id === assistantId ? { ...m, content: m.content || `Error: ${message}` } : m
            )
          )
          if (message.toLowerCase().includes('api key')) {
            setSettingsOpen(true)
          }
        }
      }
    )
  }

  const clear = () => {
    void clearChat()
    setError(null)
  }

  const modelShort = model.includes('/') ? model.split('/').pop() : model

  return (
    <div className="chat-panel relative flex h-full flex-col overflow-hidden border-l border-stone-200/80 dark:border-stone-800">
      {/* Atmosphere */}
      <div className="chat-panel-atmosphere pointer-events-none absolute inset-0" aria-hidden />

      {/* Header */}
      <header className="relative z-10 flex h-12 shrink-0 items-center justify-between px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="relative flex h-7 w-7 shrink-0 items-center justify-center">
            <span
              className={`absolute inset-0 rounded-full bg-accent/15 ${streaming ? 'animate-soft-glow' : ''}`}
            />
            <Sparkles size={14} className="relative text-accent" strokeWidth={1.75} />
          </div>
          <div className="min-w-0">
            <div className="font-sans text-[13px] font-semibold tracking-tight text-stone-900 dark:text-stone-50">
              Assistant
            </div>
            <div className="truncate font-sans text-[10px] tracking-wide text-stone-400 dark:text-stone-500">
              {streaming ? 'Writing…' : modelShort}
            </div>
          </div>
        </div>
        <button
          type="button"
          title="Clear chat"
          onClick={clear}
          className="rounded-lg p-2 text-stone-400 transition-colors hover:bg-stone-900/5 hover:text-stone-700 dark:hover:bg-white/5 dark:hover:text-stone-200"
        >
          <Trash2 size={14} strokeWidth={1.75} />
        </button>
      </header>

      <div className="relative z-10 mx-4 h-px bg-gradient-to-r from-transparent via-stone-300/80 to-transparent dark:via-stone-700/80" />

      {!hasApiKey && (
        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          className="relative z-10 mx-4 mt-3 rounded-xl border border-amber-200/80 bg-amber-50/90 px-3.5 py-2.5 text-left font-sans text-[11px] leading-relaxed text-amber-950 transition hover:bg-amber-100 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-100"
        >
          Add a Groq API key in Settings to unlock the assistant.
        </button>
      )}

      {selectionText ? (
        <div className="relative z-10 mx-4 mt-3 animate-chat-in border-l-2 border-accent/60 pl-3">
          <div className="font-sans text-[10px] font-semibold uppercase tracking-[0.14em] text-accent">
            Selection
          </div>
          <p className="mt-0.5 line-clamp-2 font-reading text-[12px] leading-snug text-stone-500 dark:text-stone-400">
            {selectionText.slice(0, 160)}
            {selectionText.length > 160 ? '…' : ''}
          </p>
        </div>
      ) : null}

      {/* Messages */}
      <div ref={listRef} className="relative z-10 flex-1 space-y-5 overflow-auto px-4 py-5">
        {messages.length === 0 && (
          <div className="flex h-full min-h-[220px] flex-col justify-center px-1 animate-chat-in">
            <p className="font-display text-[22px] font-medium leading-tight tracking-tight text-stone-900 dark:text-stone-50">
              Ask about
              <br />
              <span className="text-stone-400 dark:text-stone-500">this document</span>
            </p>
            <p className="mt-3 max-w-[16rem] font-sans text-[12px] leading-relaxed text-stone-500 dark:text-stone-400">
              Outlines, rewrites, research framing, or critique — with your page as context.
            </p>
            <div className="mt-6 flex flex-col gap-1">
              {SUGGESTIONS.map((suggestion, i) => (
                <button
                  key={suggestion.prompt}
                  type="button"
                  onClick={() => {
                    setInput(suggestion.prompt)
                    textareaRef.current?.focus()
                  }}
                  style={{ animationDelay: `${0.08 * i}s` }}
                  className="group flex items-center justify-between rounded-lg px-2.5 py-2.5 text-left font-sans text-[12.5px] text-stone-600 transition-colors animate-chat-in hover:bg-stone-900/[0.04] hover:text-stone-900 dark:text-stone-400 dark:hover:bg-white/[0.04] dark:hover:text-stone-100"
                >
                  <span>{suggestion.label}</span>
                  <span className="translate-x-0 text-stone-300 opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100 dark:text-stone-600">
                    →
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, index) => (
          <div
            key={m.id}
            style={{ animationDelay: `${Math.min(index, 6) * 0.03}s` }}
            className={`animate-chat-in ${
              m.role === 'user' ? 'flex justify-end' : 'flex justify-start'
            }`}
          >
            {m.role === 'user' ? (
              <div className="max-w-[92%] rounded-2xl rounded-br-md bg-stone-900 px-3.5 py-2.5 font-sans text-[13px] leading-relaxed text-stone-50 dark:bg-stone-100 dark:text-stone-900">
                {m.content}
              </div>
            ) : (
              <div className="w-full max-w-full">
                <div className="mb-1.5 flex items-center gap-1.5 font-sans text-[10px] font-medium uppercase tracking-[0.12em] text-stone-400 dark:text-stone-500">
                  <Sparkles size={10} className="text-accent" strokeWidth={2} />
                  Assistant
                </div>
                <div className="font-reading text-[13.5px] leading-[1.65] text-stone-800 dark:text-stone-200">
                  {m.content ? <MarkdownMessage content={m.content} /> : <ThinkingIndicator />}
                </div>
              </div>
            )}
          </div>
        ))}

        {error && (
          <div className="animate-chat-in rounded-xl border border-red-200/80 bg-red-50/90 px-3.5 py-2.5 font-sans text-[11px] text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200">
            {error}
          </div>
        )}
      </div>

      {/* Composer */}
      <form onSubmit={send} className="relative z-10 shrink-0 px-3 pb-3 pt-1">
        <div
          className={`chat-composer rounded-2xl transition-[box-shadow,border-color] duration-200 ${
            focused ? 'chat-composer-focused' : ''
          }`}
        >
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                void send()
              }
            }}
            rows={1}
            placeholder="Ask about this document…"
            className="max-h-[120px] min-h-[44px] w-full resize-none bg-transparent px-3.5 pb-1 pt-3 font-sans text-[13px] leading-relaxed text-stone-900 outline-none placeholder:text-stone-400 dark:text-stone-100 dark:placeholder:text-stone-500"
          />
          <div className="flex items-center justify-between px-2.5 pb-2.5">
            <p className="px-1 font-sans text-[10px] text-stone-400 dark:text-stone-500">
              Enter to send
            </p>
            {streaming ? (
              <button
                type="button"
                title="Stop generating"
                onClick={() => void cancel()}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-stone-900 text-white transition hover:bg-stone-700 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-white"
              >
                <Square size={10} fill="currentColor" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                title="Send"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-accent text-white transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-35"
              >
                <ArrowUp size={15} strokeWidth={2.25} />
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  )
}
