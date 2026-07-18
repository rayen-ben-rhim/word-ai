import { create } from 'zustand'
import {
  AppSettings,
  ChatMessage,
  DEFAULT_SETTINGS,
  GroqModel,
  SuggestionModel,
  ThemePreference
} from '../../../shared/types'
import { applyTheme } from '../theme'

interface SettingsState {
  loaded: boolean
  groqApiKey: string
  model: GroqModel
  suggestionModel: SuggestionModel
  suggestionsEnabled: boolean
  theme: ThemePreference
  panelWidth: number
  hasApiKey: boolean
  load: () => Promise<void>
  save: (partial: Partial<AppSettings>) => Promise<void>
}

export const useSettingsStore = create<SettingsState>((set) => ({
  loaded: false,
  groqApiKey: DEFAULT_SETTINGS.groqApiKey,
  model: DEFAULT_SETTINGS.model,
  suggestionModel: DEFAULT_SETTINGS.suggestionModel,
  suggestionsEnabled: DEFAULT_SETTINGS.suggestionsEnabled,
  theme: DEFAULT_SETTINGS.theme,
  panelWidth: DEFAULT_SETTINGS.panelWidth,
  hasApiKey: false,
  load: async () => {
    const settings = await window.api.settings.get()
    const theme = settings.theme ?? DEFAULT_SETTINGS.theme
    applyTheme(theme)
    set({
      loaded: true,
      groqApiKey: settings.groqApiKey,
      model: settings.model,
      suggestionModel: settings.suggestionModel,
      suggestionsEnabled: settings.suggestionsEnabled,
      theme,
      panelWidth: settings.panelWidth,
      hasApiKey: settings.hasApiKey
    })
  },
  save: async (partial) => {
    const next = await window.api.settings.set(partial)
    // Always apply from the value we intended to save (don't rely on IPC echo alone)
    if (partial.theme !== undefined) {
      applyTheme(partial.theme)
    } else if (next.theme) {
      applyTheme(next.theme)
    }
    set({
      groqApiKey: next.groqApiKey,
      model: next.model,
      suggestionModel: next.suggestionModel,
      suggestionsEnabled: next.suggestionsEnabled,
      theme: next.theme ?? partial.theme ?? DEFAULT_SETTINGS.theme,
      panelWidth: next.panelWidth,
      hasApiKey: Boolean(next.groqApiKey)
    })
  }
}))

interface DocumentState {
  path: string | null
  title: string
  contentJson: object | null
  contentHtml: string
  plainText: string
  selectionText: string
  dirty: boolean
  wordCount: number
  charCount: number
  /** Raw .docx for Original layout preview (base64). */
  docxBase64: string | null
  importedFromDocx: boolean
  /** Suppress early page breaks on freshly imported cover pages. */
  protectFrontMatter: boolean
  documentView: 'edit' | 'original'
  setMeta: (partial: Partial<Pick<DocumentState, 'path' | 'title' | 'dirty'>>) => void
  setContent: (payload: {
    contentJson?: object | null
    contentHtml?: string
    plainText?: string
    wordCount?: number
    charCount?: number
  }) => void
  setSelection: (text: string) => void
  setDocxImport: (payload: {
    docxBase64: string | null
    importedFromDocx: boolean
    protectFrontMatter?: boolean
  }) => void
  setDocumentView: (view: 'edit' | 'original') => void
  reset: (payload?: {
    path?: string | null
    title?: string
    contentJson?: object | null
    contentHtml?: string
  }) => void
}

export const useDocumentStore = create<DocumentState>((set) => ({
  path: null,
  title: 'Untitled',
  contentJson: null,
  contentHtml: '',
  plainText: '',
  selectionText: '',
  dirty: false,
  wordCount: 0,
  charCount: 0,
  docxBase64: null,
  importedFromDocx: false,
  protectFrontMatter: false,
  documentView: 'edit',
  setMeta: (partial) => set(partial),
  setContent: (payload) => set({ ...payload, dirty: true }),
  setSelection: (selectionText) => set({ selectionText }),
  setDocxImport: (payload) =>
    set({
      docxBase64: payload.docxBase64,
      importedFromDocx: payload.importedFromDocx,
      protectFrontMatter: payload.protectFrontMatter ?? payload.importedFromDocx,
      documentView: 'edit'
    }),
  setDocumentView: (documentView) => set({ documentView }),
  reset: (payload) =>
    set({
      path: payload?.path ?? null,
      title: payload?.title ?? 'Untitled',
      contentJson: payload?.contentJson ?? null,
      contentHtml: payload?.contentHtml ?? '',
      plainText: '',
      selectionText: '',
      dirty: false,
      wordCount: 0,
      charCount: 0,
      docxBase64: null,
      importedFromDocx: false,
      protectFrontMatter: false,
      documentView: 'edit'
    })
}))

interface UiState {
  panelOpen: boolean
  settingsOpen: boolean
  togglePanel: () => void
  setPanelOpen: (open: boolean) => void
  setSettingsOpen: (open: boolean) => void
}

export const useUiStore = create<UiState>((set) => ({
  panelOpen: true,
  settingsOpen: false,
  togglePanel: () => set((s) => ({ panelOpen: !s.panelOpen })),
  setPanelOpen: (panelOpen) => set({ panelOpen }),
  setSettingsOpen: (settingsOpen) => set({ settingsOpen })
}))

interface ChatState {
  loaded: boolean
  messages: ChatMessage[]
  load: () => Promise<void>
  setMessages: (messages: ChatMessage[]) => void
  clear: () => Promise<void>
}

let persistTimer: ReturnType<typeof setTimeout> | null = null

function schedulePersist(messages: ChatMessage[]): void {
  if (persistTimer) clearTimeout(persistTimer)
  persistTimer = setTimeout(() => {
    void window.api.chat.set(messages)
  }, 300)
}

export const useChatStore = create<ChatState>((set) => ({
  loaded: false,
  messages: [],
  load: async () => {
    const messages = await window.api.chat.get()
    set({ loaded: true, messages })
  },
  setMessages: (messages) => {
    set({ messages })
    schedulePersist(messages)
  },
  clear: async () => {
    set({ messages: [] })
    await window.api.chat.set([])
  }
}))
