import { Extension } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'

export interface GhostSuggestionState {
  text: string
}

export const ghostSuggestionPluginKey = new PluginKey<GhostSuggestionState>('ghostSuggestion')

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    ghostSuggestion: {
      setGhostSuggestion: (text: string) => ReturnType
      clearGhostSuggestion: () => ReturnType
      acceptGhostSuggestion: () => ReturnType
    }
  }
}

export const GhostSuggestion = Extension.create({
  name: 'ghostSuggestion',

  addCommands() {
    return {
      setGhostSuggestion:
        (text: string) =>
        ({ tr, dispatch }) => {
          if (dispatch) {
            tr.setMeta(ghostSuggestionPluginKey, { text: text || '' })
            dispatch(tr)
          }
          return true
        },
      clearGhostSuggestion:
        () =>
        ({ tr, dispatch }) => {
          if (dispatch) {
            tr.setMeta(ghostSuggestionPluginKey, { text: '' })
            dispatch(tr)
          }
          return true
        },
      acceptGhostSuggestion:
        () =>
        ({ editor, state, dispatch }) => {
          const pluginState = ghostSuggestionPluginKey.getState(state)
          const text = pluginState?.text
          if (!text) return false

          if (dispatch) {
            const { from } = state.selection
            let insert = text
            const before = state.doc.textBetween(Math.max(0, from - 1), from, '')
            // If we're mid-word and suggestion starts with a letter and no space before — fine.
            // If previous char is alphanumeric and suggestion doesn't start with space/punct, add space when suggestion is a new word.
            if (
              before &&
              /\S/.test(before) &&
              !/\s/.test(before) &&
              /^[A-Za-z0-9]/.test(text) &&
              !text.startsWith(' ')
            ) {
              // Mid-word completion — insert as-is
              insert = text
            }
            const tr = state.tr.insertText(insert, from)
            tr.setMeta(ghostSuggestionPluginKey, { text: '' })
            dispatch(tr)
            editor.view.focus()
          }
          return true
        }
    }
  },

  addProseMirrorPlugins() {
    return [
      new Plugin<GhostSuggestionState>({
        key: ghostSuggestionPluginKey,
        state: {
          init: () => ({ text: '' }),
          apply(tr, value) {
            const meta = tr.getMeta(ghostSuggestionPluginKey) as
              | { text?: string }
              | undefined
            if (meta && typeof meta.text === 'string') {
              return { text: meta.text }
            }
            // Clear on any doc change (user typed something else)
            if (tr.docChanged) {
              return { text: '' }
            }
            return value
          }
        },
        props: {
          decorations(state) {
            const pluginState = ghostSuggestionPluginKey.getState(state)
            if (!pluginState?.text) return DecorationSet.empty

            const { from, empty } = state.selection
            if (!empty) return DecorationSet.empty

            const deco = Decoration.widget(
              from,
              () => {
                const span = document.createElement('span')
                span.className = 'ghost-suggestion'
                span.textContent = pluginState.text
                span.setAttribute('contenteditable', 'false')
                return span
              },
              { side: 1, key: 'ghost-suggestion' }
            )
            return DecorationSet.create(state.doc, [deco])
          },
          handleKeyDown(view, event) {
            const pluginState = ghostSuggestionPluginKey.getState(view.state)
            if (!pluginState?.text) return false

            if (event.key === 'Tab' && !event.shiftKey) {
              event.preventDefault()
              const { state, dispatch } = view
              const { from } = state.selection
              const tr = state.tr.insertText(pluginState.text, from)
              tr.setMeta(ghostSuggestionPluginKey, { text: '' })
              dispatch(tr)
              return true
            }

            if (event.key === 'Escape') {
              event.preventDefault()
              const { state, dispatch } = view
              const tr = state.tr.setMeta(ghostSuggestionPluginKey, { text: '' })
              dispatch(tr)
              return true
            }

            // Arrow right at end of line-ish: also accept if caret empty selection
            if (event.key === 'ArrowRight' && !event.shiftKey && !event.metaKey && !event.altKey) {
              const { empty } = view.state.selection
              if (empty) {
                event.preventDefault()
                const { state, dispatch } = view
                const { from } = state.selection
                const tr = state.tr.insertText(pluginState.text, from)
                tr.setMeta(ghostSuggestionPluginKey, { text: '' })
                dispatch(tr)
                return true
              }
            }

            return false
          }
        }
      })
    ]
  }
})
