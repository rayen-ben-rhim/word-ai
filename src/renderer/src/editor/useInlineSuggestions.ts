import { useEffect, useRef } from 'react'
import { Editor } from '@tiptap/react'
import { useSettingsStore } from '../state/stores'

const DEBOUNCE_MS = 450
const MIN_PREFIX_CHARS = 4

function getPrefixAndSuffix(editor: Editor): { prefix: string; suffix: string } {
  const { from, empty } = editor.state.selection
  if (!empty) return { prefix: '', suffix: '' }

  const before = editor.state.doc.textBetween(0, from, '\n', '\n')
  const after = editor.state.doc.textBetween(from, editor.state.doc.content.size, '\n', '\n')
  return { prefix: before, suffix: after }
}

export function useInlineSuggestions(editor: Editor | null): void {
  const suggestionsEnabled = useSettingsStore((s) => s.suggestionsEnabled)
  const hasApiKey = useSettingsStore((s) => s.hasApiKey)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const requestSeq = useRef(0)
  const lastPrefixRef = useRef('')
  const lastSelRef = useRef({ from: -1, to: -1 })

  useEffect(() => {
    if (!editor) return

    const clearTimer = () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current)
        timerRef.current = null
      }
    }

    const clearGhost = () => {
      editor.commands.clearGhostSuggestion()
    }

    const scheduleSuggest = () => {
      clearTimer()

      if (!suggestionsEnabled || !hasApiKey) {
        clearGhost()
        return
      }

      const { empty } = editor.state.selection
      if (!empty) {
        clearGhost()
        return
      }

      timerRef.current = setTimeout(async () => {
        const { prefix, suffix } = getPrefixAndSuffix(editor)
        if (prefix.trim().length < MIN_PREFIX_CHARS) {
          clearGhost()
          return
        }
        if (prefix === lastPrefixRef.current) return
        lastPrefixRef.current = prefix

        const seq = ++requestSeq.current

        try {
          const result = await window.api.ai.suggest({ prefix, suffix })
          if (seq !== requestSeq.current) return
          if (!result?.ok || !result.text) {
            clearGhost()
            return
          }
          if (!editor.state.selection.empty) return
          editor.commands.setGhostSuggestion(result.text)
        } catch {
          if (seq === requestSeq.current) clearGhost()
        }
      }, DEBOUNCE_MS)
    }

    const onUpdate = () => {
      lastPrefixRef.current = ''
      clearGhost()
      scheduleSuggest()
    }

    const onSelection = () => {
      const { from, to } = editor.state.selection
      if (from === lastSelRef.current.from && to === lastSelRef.current.to) {
        return
      }
      lastSelRef.current = { from, to }
      lastPrefixRef.current = ''
      clearGhost()
      scheduleSuggest()
    }

    editor.on('update', onUpdate)
    editor.on('selectionUpdate', onSelection)

    return () => {
      clearTimer()
      editor.off('update', onUpdate)
      editor.off('selectionUpdate', onSelection)
    }
  }, [editor, suggestionsEnabled, hasApiKey])
}
