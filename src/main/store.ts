import { app, safeStorage } from 'electron'
import Store from 'electron-store'
import {
  AppSettings,
  ChatMessage,
  DEFAULT_SETTINGS,
  GroqModel,
  GROQ_MODELS,
  SuggestionModel,
  SUGGESTION_MODELS,
  ThemePreference
} from '../shared/types'
import { decodeKeyFallback, encodeKeyFallback } from './keyCrypto'

/** Max chat messages kept on disk (oldest dropped). */
export const MAX_CHAT_MESSAGES = 100

interface StoreSchema {
  groqApiKeyEncrypted: string | null
  /** @deprecated migrated to groqApiKeyEncrypted */
  geminiApiKeyEncrypted?: string | null
  model: string
  suggestionModel: string
  suggestionsEnabled: boolean
  theme: ThemePreference
  panelWidth: number
  chatMessages: ChatMessage[]
}

const store = new Store<StoreSchema>({
  name: 'settings',
  defaults: {
    groqApiKeyEncrypted: null,
    model: DEFAULT_SETTINGS.model,
    suggestionModel: DEFAULT_SETTINGS.suggestionModel,
    suggestionsEnabled: DEFAULT_SETTINGS.suggestionsEnabled,
    theme: DEFAULT_SETTINGS.theme,
    panelWidth: DEFAULT_SETTINGS.panelWidth,
    chatMessages: []
  }
})

function isValidModel(model: string): model is GroqModel {
  return GROQ_MODELS.some((m) => m.id === model)
}

function isValidSuggestionModel(model: string): model is SuggestionModel {
  return SUGGESTION_MODELS.some((m) => m.id === model)
}

function isValidTheme(theme: string): theme is ThemePreference {
  return theme === 'light' || theme === 'dark' || theme === 'system'
}

function decryptKey(encrypted: string | null | undefined): string {
  if (!encrypted) return ''
  if (safeStorage.isEncryptionAvailable()) {
    try {
      return safeStorage.decryptString(Buffer.from(encrypted, 'base64'))
    } catch {
      return ''
    }
  }
  return decodeKeyFallback(encrypted)
}

function encryptKey(key: string): string {
  if (safeStorage.isEncryptionAvailable()) {
    return safeStorage.encryptString(key).toString('base64')
  }
  return encodeKeyFallback(key)
}

export function getSettings(): AppSettings {
  let groqApiKey = decryptKey(store.get('groqApiKeyEncrypted'))

  if (!groqApiKey) {
    const legacy = store.get('geminiApiKeyEncrypted')
    if (legacy) {
      const legacyKey = decryptKey(legacy)
      if (legacyKey.startsWith('gsk_')) {
        groqApiKey = legacyKey
        store.set('groqApiKeyEncrypted', encryptKey(legacyKey))
        store.delete('geminiApiKeyEncrypted')
      }
    }
  }

  const rawModel = store.get('model')
  const model: GroqModel = isValidModel(rawModel) ? rawModel : DEFAULT_SETTINGS.model
  if (!isValidModel(rawModel)) {
    store.set('model', model)
  }

  const rawSuggestion = store.get('suggestionModel')
  const suggestionModel: SuggestionModel = isValidSuggestionModel(rawSuggestion)
    ? rawSuggestion
    : DEFAULT_SETTINGS.suggestionModel
  if (!isValidSuggestionModel(rawSuggestion)) {
    store.set('suggestionModel', suggestionModel)
  }

  const rawTheme = store.get('theme')
  const theme: ThemePreference = isValidTheme(rawTheme) ? rawTheme : DEFAULT_SETTINGS.theme
  if (!isValidTheme(rawTheme)) {
    store.set('theme', theme)
  }

  return {
    groqApiKey,
    model,
    suggestionModel,
    suggestionsEnabled: store.get('suggestionsEnabled'),
    theme,
    panelWidth: store.get('panelWidth')
  }
}

export function saveSettings(partial: Partial<AppSettings>): AppSettings {
  if (partial.model !== undefined) {
    store.set('model', partial.model)
  }
  if (partial.suggestionModel !== undefined) {
    store.set('suggestionModel', partial.suggestionModel)
  }
  if (partial.suggestionsEnabled !== undefined) {
    store.set('suggestionsEnabled', partial.suggestionsEnabled)
  }
  if (partial.theme !== undefined) {
    store.set('theme', partial.theme)
  }
  if (partial.panelWidth !== undefined) {
    store.set('panelWidth', partial.panelWidth)
  }
  if (partial.groqApiKey !== undefined) {
    if (!partial.groqApiKey) {
      store.set('groqApiKeyEncrypted', null)
    } else {
      store.set('groqApiKeyEncrypted', encryptKey(partial.groqApiKey))
    }
  }
  return getSettings()
}

export function getUserDataPath(): string {
  return app.getPath('userData')
}

function isValidChatMessage(value: unknown): value is ChatMessage {
  if (!value || typeof value !== 'object') return false
  const m = value as Record<string, unknown>
  return (
    typeof m.id === 'string' &&
    (m.role === 'user' || m.role === 'assistant' || m.role === 'system') &&
    typeof m.content === 'string'
  )
}

export function getChatMessages(): ChatMessage[] {
  const raw = store.get('chatMessages')
  if (!Array.isArray(raw)) return []
  return raw.filter(isValidChatMessage)
}

export function saveChatMessages(messages: ChatMessage[]): ChatMessage[] {
  const cleaned = messages.filter(isValidChatMessage).slice(-MAX_CHAT_MESSAGES)
  store.set('chatMessages', cleaned)
  return cleaned
}
