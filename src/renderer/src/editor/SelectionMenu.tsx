import { useEffect, useRef, useState } from 'react'
import { Editor } from '@tiptap/react'
import { Sparkles, Loader2 } from 'lucide-react'
import { SELECTION_ACTIONS } from '../ai/selectionActions'
import { SelectionAction } from '../../../shared/types'
import { useAiStream } from '../ai/useAiStream'
import { useDocumentStore, useUiStore } from '../state/stores'
import * as Diff from 'diff'

interface SelectionMenuProps {
  editor: Editor
}

interface PendingEdit {
  from: number
  to: number
  original: string
  proposed: string
}

export function SelectionMenu({ editor }: SelectionMenuProps) {
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null)
  const [selectedText, setSelectedText] = useState('')
  const [selectionRange, setSelectionRange] = useState<{ from: number; to: number } | null>(null)
  const [pending, setPending] = useState<PendingEdit | null>(null)
  const [preview, setPreview] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const { runEdit, streaming, error, setError } = useAiStream()
  const plainText = useDocumentStore((s) => s.plainText)
  const setSettingsOpen = useUiStore((s) => s.setSettingsOpen)
  const bubbleRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const update = () => {
      const { from, to, empty } = editor.state.selection
      if (empty || pending) {
        if (!pending) {
          setCoords(null)
          setSelectedText('')
          setSelectionRange(null)
          setMenuOpen(false)
        }
        return
      }
      const text = editor.state.doc.textBetween(from, to, ' ')
      if (!text.trim()) {
        setCoords(null)
        return
      }
      const start = editor.view.coordsAtPos(from)
      const end = editor.view.coordsAtPos(to)
      const editorRect = editor.view.dom.getBoundingClientRect()
      setCoords({
        top: Math.min(start.top, end.top) - editorRect.top - 44,
        left: (start.left + end.left) / 2 - editorRect.left
      })
      setSelectedText(text)
      setSelectionRange({ from, to })
    }

    editor.on('selectionUpdate', update)
    editor.on('transaction', update)
    return () => {
      editor.off('selectionUpdate', update)
      editor.off('transaction', update)
    }
  }, [editor, pending])

  const runAction = async (action: SelectionAction) => {
    if (!selectionRange || !selectedText.trim()) return
    setMenuOpen(false)
    setError(null)
    setPreview('')
    setPending({
      from: selectionRange.from,
      to: selectionRange.to,
      original: selectedText,
      proposed: ''
    })

    const result = await runEdit(
      {
        action,
        selectedText,
        documentText: plainText
      },
      {
        onToken: (t) => setPreview((p) => p + t),
        onDone: (final) => {
          setPending((prev) =>
            prev
              ? {
                  ...prev,
                  proposed: final.trim()
                }
              : null
          )
          setPreview(final.trim())
        },
        onError: (message) => {
          if (message.toLowerCase().includes('api key')) {
            setSettingsOpen(true)
          }
          setPending(null)
        }
      }
    )

    if (typeof result === 'string' && result.trim()) {
      setPending((prev) =>
        prev
          ? {
              ...prev,
              proposed: result.trim()
            }
          : null
      )
      setPreview(result.trim())
    }
  }

  const accept = () => {
    if (!pending?.proposed) return
    editor
      .chain()
      .focus()
      .insertContentAt({ from: pending.from, to: pending.to }, pending.proposed)
      .run()
    setPending(null)
    setPreview('')
    setCoords(null)
  }

  const reject = () => {
    setPending(null)
    setPreview('')
    setError(null)
  }

  const diffParts =
    pending?.proposed && !streaming
      ? Diff.diffWords(pending.original, pending.proposed)
      : null

  if (pending) {
    return (
      <div className="pointer-events-none absolute inset-x-0 bottom-6 z-20 flex justify-center px-4 animate-chat-in">
        <div className="pointer-events-auto w-full max-w-2xl overflow-hidden rounded-2xl border border-stone-200/80 bg-white/95 shadow-xl backdrop-blur-md dark:border-stone-700 dark:bg-stone-900/95">
          <div className="flex items-center justify-between border-b border-stone-100 px-4 py-2.5 dark:border-stone-800">
            <div className="flex items-center gap-2 font-sans text-[13px] font-semibold tracking-tight text-stone-800 dark:text-stone-100">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent/10">
                <Sparkles size={12} className="text-accent" />
              </span>
              AI edit
              {streaming && <Loader2 size={13} className="animate-spin text-stone-400" />}
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={reject}
                className="rounded-lg px-3 py-1.5 font-sans text-[12px] font-medium text-stone-500 transition hover:bg-stone-900/5 hover:text-stone-800 dark:hover:bg-white/5 dark:hover:text-stone-200"
              >
                Reject
              </button>
              <button
                type="button"
                disabled={streaming || !pending.proposed}
                onClick={accept}
                className="rounded-lg bg-accent px-3 py-1.5 font-sans text-[12px] font-semibold text-white transition hover:bg-accent-hover disabled:opacity-40"
              >
                Accept
              </button>
            </div>
          </div>
          <div className="max-h-48 overflow-auto px-4 py-3 font-reading text-[13.5px] leading-relaxed text-stone-800 dark:text-stone-200">
            {error && <p className="mb-2 font-sans text-[12px] text-red-600">{error}</p>}
            {diffParts ? (
              <p>
                {diffParts.map((part, i) => (
                  <span
                    key={i}
                    className={
                      part.added
                        ? 'ai-diff-new rounded px-0.5'
                        : part.removed
                          ? 'ai-diff-old rounded px-0.5'
                          : ''
                    }
                  >
                    {part.value}
                  </span>
                ))}
              </p>
            ) : (
              <p className="whitespace-pre-wrap text-stone-500 dark:text-stone-400">
                {preview || 'Generating rewrite…'}
              </p>
            )}
          </div>
        </div>
      </div>
    )
  }

  if (!coords || !selectedText) return null

  return (
    <div
      ref={bubbleRef}
      className="absolute z-20 -translate-x-1/2 animate-chat-in"
      style={{ top: Math.max(8, coords.top), left: coords.left }}
    >
      <div className="flex items-center gap-1 rounded-xl border border-stone-200/80 bg-white/95 px-1.5 py-1 shadow-lg backdrop-blur-md dark:border-stone-700 dark:bg-stone-900/95">
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setMenuOpen((o) => !o)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-2.5 py-1.5 font-sans text-[11px] font-semibold text-white transition hover:bg-accent-hover"
        >
          <Sparkles size={12} strokeWidth={2} />
          Ask AI
        </button>
      </div>
      {menuOpen && (
        <div className="mt-1.5 w-56 overflow-hidden rounded-xl border border-stone-200/80 bg-white/95 py-1 shadow-xl backdrop-blur-md animate-chat-in dark:border-stone-700 dark:bg-stone-900/95">
          {SELECTION_ACTIONS.map((action) => (
            <button
              key={action.id}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => runAction(action.id)}
              className="flex w-full flex-col items-start px-3.5 py-2 text-left transition hover:bg-stone-900/[0.04] dark:hover:bg-white/[0.04]"
            >
              <span className="font-sans text-[13px] font-medium text-stone-800 dark:text-stone-100">
                {action.label}
              </span>
              <span className="font-sans text-[11px] text-stone-400 dark:text-stone-500">
                {action.description}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
