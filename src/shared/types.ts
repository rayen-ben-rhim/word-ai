export type GroqModel =
  | 'llama-3.1-8b-instant'
  | 'llama-3.3-70b-versatile'
  | 'openai/gpt-oss-20b'
  | 'openai/gpt-oss-120b'
  | 'qwen/qwen3-32b'

/** Small/fast models preferred for inline word suggestions */
export type SuggestionModel = 'llama-3.1-8b-instant' | 'openai/gpt-oss-20b'

export type ThemePreference = 'light' | 'dark' | 'system'

export interface AppSettings {
  groqApiKey: string
  model: GroqModel
  /** Dedicated small model for ghost-text word suggestions */
  suggestionModel: SuggestionModel
  suggestionsEnabled: boolean
  theme: ThemePreference
  panelWidth: number
}

export interface DocumentFile {
  version: 1
  title: string
  content: object | string
  updatedAt: string
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
}

export interface AiChatRequest {
  messages: Array<{ role: 'user' | 'assistant' | 'system'; content: string }>
  documentText: string
  selectionText?: string
}

export type SelectionAction =
  | 'improve'
  | 'shorten'
  | 'expand'
  | 'grammar'
  | 'summarize'
  | 'formal'
  | 'casual'

export interface AiEditRequest {
  action: SelectionAction | 'custom'
  selectedText: string
  documentText: string
  instruction?: string
}

export interface AiSuggestRequest {
  /** Text before the cursor (local context) */
  prefix: string
  /** Optional text after the cursor */
  suffix?: string
}

export interface AiStreamChunk {
  requestId: string
  type: 'token' | 'done' | 'error'
  text?: string
  error?: string
}

export const DEFAULT_SETTINGS: AppSettings = {
  groqApiKey: '',
  model: 'llama-3.1-8b-instant',
  suggestionModel: 'llama-3.1-8b-instant',
  suggestionsEnabled: true,
  theme: 'system',
  panelWidth: 380
}

export const GROQ_MODELS: Array<{ id: GroqModel; label: string; description: string }> = [
  {
    id: 'llama-3.1-8b-instant',
    label: 'Llama 3.1 8B Instant',
    description: 'Fastest · highest free daily quota'
  },
  {
    id: 'llama-3.3-70b-versatile',
    label: 'Llama 3.3 70B',
    description: 'Best quality for writing & research'
  },
  {
    id: 'openai/gpt-oss-20b',
    label: 'GPT-OSS 20B',
    description: 'Strong open model · free tier'
  },
  {
    id: 'openai/gpt-oss-120b',
    label: 'GPT-OSS 120B',
    description: 'Larger open model · free tier'
  },
  {
    id: 'qwen/qwen3-32b',
    label: 'Qwen3 32B',
    description: 'Good for long-form writing'
  }
]

export const SUGGESTION_MODELS: Array<{
  id: SuggestionModel
  label: string
  description: string
}> = [
  {
    id: 'llama-3.1-8b-instant',
    label: 'Llama 3.1 8B Instant',
    description: 'Best for live word suggestions (fast + free)'
  },
  {
    id: 'openai/gpt-oss-20b',
    label: 'GPT-OSS 20B',
    description: 'Slightly richer completions'
  }
]
