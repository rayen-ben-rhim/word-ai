import { FormEvent, useEffect, useState } from 'react'
import {
  X,
  ExternalLink,
  Eye,
  EyeOff,
  Settings2,
  Sparkles,
  KeyRound,
  Keyboard,
  Shield,
  ChevronDown,
  Check,
  Zap,
  Palette
} from 'lucide-react'
import {
  GROQ_MODELS,
  GroqModel,
  SUGGESTION_MODELS,
  SuggestionModel,
  ThemePreference
} from '../../../shared/types'
import { useSettingsStore } from '../state/stores'
import { applyTheme } from '../theme'

type NavSection = 'ai' | 'editor' | 'privacy'
type NavPage = 'api' | 'models' | 'suggestions' | 'appearance' | 'shortcuts' | 'privacy'

interface SettingsModalProps {
  open: boolean
  onClose: () => void
}

function Toggle({
  checked,
  onChange
}: {
  checked: boolean
  onChange: (next: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
        checked ? 'bg-accent' : 'bg-stone-300 dark:bg-stone-600'
      }`}
    >
      <span
        className={`absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white shadow-sm transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  )
}

function SectionHeader({ title, description }: { title: string; description: string }) {
  return (
    <div className="mb-5">
      <h3 className="font-sans text-[15px] font-semibold tracking-tight text-stone-900 dark:text-stone-100">
        {title}
      </h3>
      <p className="mt-1 font-sans text-[13px] leading-relaxed text-stone-500 dark:text-stone-400">
        {description}
      </p>
    </div>
  )
}

function SelectCard({
  selected,
  onClick,
  title,
  description,
  children
}: {
  selected: boolean
  onClick: () => void
  title: string
  description?: string
  children?: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative flex flex-col overflow-hidden rounded-xl border text-left transition-all ${
        selected
          ? 'border-accent bg-accent/5 shadow-sm dark:bg-accent/15'
          : 'border-stone-200 bg-white/70 hover:border-stone-300 dark:border-stone-700 dark:bg-stone-900/50 dark:hover:border-stone-600'
      }`}
    >
      {children}
      <div className="flex items-start justify-between gap-2 px-3 py-2.5">
        <div className="min-w-0">
          <div className="text-[13px] font-semibold text-stone-900 dark:text-stone-100">{title}</div>
          {description && (
            <div className="mt-0.5 text-[11px] text-stone-500 dark:text-stone-400">{description}</div>
          )}
        </div>
        <span
          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
            selected
              ? 'bg-accent text-white'
              : 'border border-stone-300 bg-white dark:border-stone-600 dark:bg-stone-800'
          }`}
        >
          {selected && <Check size={12} strokeWidth={3} />}
        </span>
      </div>
    </button>
  )
}

function ThemePreview({ mode }: { mode: 'light' | 'dark' | 'system' }) {
  if (mode === 'system') {
    return (
      <div className="flex h-24 overflow-hidden border-b border-stone-100 dark:border-stone-700">
        <div className="flex w-1/2 flex-col bg-[#f4f4f5] p-2">
          <div className="mb-1 h-1.5 w-8 rounded bg-stone-300" />
          <div className="flex flex-1 gap-1">
            <div className="w-4 rounded bg-white" />
            <div className="flex-1 rounded bg-white p-1">
              <div className="mb-1 h-1 w-full rounded bg-stone-200" />
              <div className="h-1 w-2/3 rounded bg-stone-200" />
            </div>
          </div>
        </div>
        <div className="flex w-1/2 flex-col bg-[#18181b] p-2">
          <div className="mb-1 h-1.5 w-8 rounded bg-stone-600" />
          <div className="flex flex-1 gap-1">
            <div className="w-4 rounded bg-stone-800" />
            <div className="flex-1 rounded bg-stone-800 p-1">
              <div className="mb-1 h-1 w-full rounded bg-stone-600" />
              <div className="h-1 w-2/3 rounded bg-stone-600" />
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (mode === 'dark') {
    return (
      <div className="flex h-24 flex-col bg-[#18181b] p-2.5 border-b border-stone-700">
        <div className="mb-1.5 h-1.5 w-10 rounded bg-stone-600" />
        <div className="flex flex-1 gap-1.5">
          <div className="w-5 rounded bg-stone-800" />
          <div className="flex flex-1 flex-col gap-1 rounded bg-stone-800 p-1.5">
            <div className="h-1.5 w-full rounded bg-stone-600" />
            <div className="h-1.5 w-4/5 rounded bg-stone-600" />
            <div className="mt-auto h-8 rounded bg-accent/40" />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-24 flex-col bg-[#f4f4f5] p-2.5 border-b border-stone-100">
      <div className="mb-1.5 h-1.5 w-10 rounded bg-stone-300" />
      <div className="flex flex-1 gap-1.5">
        <div className="w-5 rounded bg-white" />
        <div className="flex flex-1 flex-col gap-1 rounded bg-white p-1.5">
          <div className="h-1.5 w-full rounded bg-stone-200" />
          <div className="h-1.5 w-4/5 rounded bg-stone-200" />
          <div className="mt-auto h-8 rounded bg-accent/25" />
        </div>
      </div>
    </div>
  )
}

export function SettingsModal({ open, onClose }: SettingsModalProps) {
  const groqApiKey = useSettingsStore((s) => s.groqApiKey)
  const model = useSettingsStore((s) => s.model)
  const suggestionModel = useSettingsStore((s) => s.suggestionModel)
  const suggestionsEnabled = useSettingsStore((s) => s.suggestionsEnabled)
  const theme = useSettingsStore((s) => s.theme)
  const save = useSettingsStore((s) => s.save)

  const [section, setSection] = useState<NavSection>('editor')
  const [page, setPage] = useState<NavPage>('appearance')
  const [aiOpen, setAiOpen] = useState(false)
  const [editorOpen, setEditorOpen] = useState(true)

  const [key, setKey] = useState(groqApiKey)
  const [selectedModel, setSelectedModel] = useState<GroqModel>(model)
  const [selectedSuggestionModel, setSelectedSuggestionModel] =
    useState<SuggestionModel>(suggestionModel)
  const [selectedTheme, setSelectedTheme] = useState<ThemePreference>(theme)
  const [enabled, setEnabled] = useState(suggestionsEnabled)
  const [showKey, setShowKey] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (open) {
      setKey(groqApiKey)
      setSelectedModel(model)
      setSelectedSuggestionModel(suggestionModel)
      setSelectedTheme(theme)
      setEnabled(suggestionsEnabled)
      setSaved(false)
      setSection('editor')
      setPage('appearance')
      setEditorOpen(true)
      setAiOpen(false)
    }
  }, [open, groqApiKey, model, suggestionModel, suggestionsEnabled, theme])

  if (!open) return null

  const go = (s: NavSection, p: NavPage) => {
    setSection(s)
    setPage(p)
  }

  const persist = async (partial: Parameters<typeof save>[0]) => {
    setSaving(true)
    await save(partial)
    setSaving(false)
    setSaved(true)
    window.setTimeout(() => setSaved(false), 1800)
  }

  const onSaveKey = async (e: FormEvent) => {
    e.preventDefault()
    await persist({ groqApiKey: key.trim() })
  }

  const pageTitle: Record<NavPage, { title: string; description: string }> = {
    api: {
      title: 'API Key',
      description: 'Connect your free Groq key to power chat, rewrites, and suggestions.'
    },
    models: {
      title: 'Models',
      description: 'Choose which model handles chat and document rewrites.'
    },
    suggestions: {
      title: 'Suggestions',
      description: 'Inline ghost-text completions while you write.'
    },
    appearance: {
      title: 'Appearance',
      description: 'Choose your style — light, dark, or match the system.'
    },
    shortcuts: {
      title: 'Keyboard Shortcuts',
      description: 'Common shortcuts for writing and navigating the app.'
    },
    privacy: {
      title: 'Privacy',
      description: 'How your key and documents are stored on this device.'
    }
  }

  const meta = pageTitle[page]

  const navActive = (active: boolean) =>
    active
      ? 'bg-accent/10 text-stone-900 dark:bg-accent/20 dark:text-stone-100'
      : 'text-stone-700 hover:bg-stone-50 dark:text-stone-300 dark:hover:bg-stone-800'

  const subActive = (active: boolean) =>
    active
      ? 'font-semibold text-stone-900 dark:text-stone-100'
      : 'font-normal text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/25 p-6 backdrop-blur-sm dark:bg-black/55">
      <div className="flex h-[min(680px,90vh)] w-full max-w-4xl overflow-hidden rounded-2xl border border-stone-200/80 bg-[#faf8f5] shadow-2xl dark:border-stone-700 dark:bg-[#181614]">
        <aside className="flex w-[240px] shrink-0 flex-col border-r border-stone-200/80 bg-[#faf8f5] px-3 py-5 dark:border-stone-800 dark:bg-[#181614]">
          <h2 className="mb-5 px-3 font-display text-[24px] font-medium tracking-tight text-stone-900 dark:text-stone-50">
            Settings
          </h2>

          <nav className="flex flex-1 flex-col gap-0.5 overflow-auto">
            <button
              type="button"
              onClick={() => {
                setAiOpen((o) => !o)
                setSection('ai')
                if (!aiOpen) setPage('api')
              }}
              className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium transition-colors ${navActive(section === 'ai')}`}
            >
              <Sparkles
                size={16}
                className={section === 'ai' ? 'text-accent' : 'text-stone-500'}
              />
              <span className="flex-1">AI</span>
              <ChevronDown
                size={14}
                className={`text-stone-400 transition-transform ${aiOpen ? 'rotate-180' : ''}`}
              />
            </button>
            {aiOpen && (
              <div className="mb-1 ml-3 space-y-0.5 border-l border-stone-200 pl-3 dark:border-stone-700">
                {(
                  [
                    ['api', 'API Key'],
                    ['models', 'Models'],
                    ['suggestions', 'Suggestions']
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => go('ai', id)}
                    className={`block w-full rounded-lg px-2.5 py-1.5 text-left text-[13px] transition-colors ${subActive(page === id)}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setEditorOpen((o) => !o)
                setSection('editor')
                if (!editorOpen) setPage('appearance')
              }}
              className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium transition-colors ${navActive(section === 'editor')}`}
            >
              <Settings2
                size={16}
                className={section === 'editor' ? 'text-accent' : 'text-stone-500'}
              />
              <span className="flex-1">Editor</span>
              <ChevronDown
                size={14}
                className={`text-stone-400 transition-transform ${editorOpen ? 'rotate-180' : ''}`}
              />
            </button>
            {editorOpen && (
              <div className="mb-1 ml-3 space-y-0.5 border-l border-stone-200 pl-3 dark:border-stone-700">
                <button
                  type="button"
                  onClick={() => go('editor', 'appearance')}
                  className={`block w-full rounded-lg px-2.5 py-1.5 text-left text-[13px] transition-colors ${subActive(page === 'appearance')}`}
                >
                  Appearance
                </button>
                <button
                  type="button"
                  onClick={() => go('editor', 'shortcuts')}
                  className={`block w-full rounded-lg px-2.5 py-1.5 text-left text-[13px] transition-colors ${subActive(page === 'shortcuts')}`}
                >
                  Keyboard Shortcuts
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => go('privacy', 'privacy')}
              className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium transition-colors ${navActive(section === 'privacy')}`}
            >
              <Shield
                size={16}
                className={section === 'privacy' ? 'text-accent' : 'text-stone-500'}
              />
              <span className="flex-1">Privacy</span>
            </button>
          </nav>
        </aside>

        <div className="relative flex min-w-0 flex-1 flex-col dark:bg-stone-900">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 z-10 rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-stone-800 dark:hover:text-stone-200"
          >
            <X size={18} />
          </button>

          <div className="flex-1 overflow-auto px-8 py-6 pr-12">
            <div className="mb-6">
              <h3 className="text-lg font-semibold text-stone-900 dark:text-stone-50">{meta.title}</h3>
              <p className="mt-1 text-[13px] text-stone-500 dark:text-stone-400">{meta.description}</p>
            </div>

            {page === 'appearance' && (
              <div className="space-y-6 border-t border-stone-100 pt-6 dark:border-stone-800">
                <div>
                  <SectionHeader
                    title="Themes"
                    description="Choose your style or follow system preferences."
                  />
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {(
                      [
                        ['light', 'Light Mode', 'Bright workspace'],
                        ['dark', 'Dark Mode', 'Easy on the eyes'],
                        ['system', 'System Preferences', 'Match your OS']
                      ] as const
                    ).map(([id, title, desc]) => (
                      <SelectCard
                        key={id}
                        selected={selectedTheme === id}
                        title={title}
                        description={desc}
                        onClick={() => {
                          setSelectedTheme(id)
                          // Apply immediately so the UI updates before IPC returns
                          applyTheme(id)
                          void persist({ theme: id })
                        }}
                      >
                        <ThemePreview mode={id} />
                      </SelectCard>
                    ))}
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-2xl border border-stone-200 bg-[#F8F8FC] p-4 dark:border-stone-700 dark:bg-stone-800/60">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent dark:bg-accent/20">
                    <Palette size={16} />
                  </div>
                  <p className="text-[13px] leading-relaxed text-stone-500 dark:text-stone-400">
                    In dark mode the page, canvas, and chrome all switch together — dark
                    background with light text for comfortable night writing.
                  </p>
                </div>
              </div>
            )}

            {page === 'api' && (
              <form onSubmit={onSaveKey} className="space-y-6">
                <div className="border-t border-stone-100 pt-6 dark:border-stone-800">
                  <SectionHeader
                    title="Groq API key"
                    description="Paste a free key from the Groq console. It is encrypted on this device."
                  />
                  <div className="relative max-w-md">
                    <div className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-stone-400">
                      <KeyRound size={15} />
                    </div>
                    <input
                      type={showKey ? 'text' : 'password'}
                      value={key}
                      onChange={(e) => setKey(e.target.value)}
                      placeholder="gsk_…"
                      className="w-full rounded-xl border border-stone-200 bg-white py-2.5 pr-10 pl-9 text-sm text-stone-900 outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey((s) => !s)}
                      className="absolute top-1/2 right-3 -translate-y-1/2 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
                    >
                      {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void window.api.shell.openExternal('https://console.groq.com/keys')
                    }
                    className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-medium text-accent hover:underline"
                  >
                    Get a free key from Groq Console
                    <ExternalLink size={12} />
                  </button>
                </div>

                <div className="flex items-center gap-3 border-t border-stone-100 pt-5 dark:border-stone-800">
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-xl bg-accent px-5 py-2.5 text-[13px] font-semibold text-white hover:bg-accent-hover disabled:opacity-50"
                  >
                    {saving ? 'Saving…' : 'Save key'}
                  </button>
                  {saved && <span className="text-[12px] font-medium text-emerald-600">Saved</span>}
                </div>
              </form>
            )}

            {page === 'models' && (
              <div className="space-y-6 border-t border-stone-100 pt-6 dark:border-stone-800">
                <SectionHeader
                  title="Chat & rewrite model"
                  description="Used by the assistant panel and selection rewrite actions."
                />
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {GROQ_MODELS.map((m) => (
                    <SelectCard
                      key={m.id}
                      selected={selectedModel === m.id}
                      title={m.label}
                      description={m.description}
                      onClick={() => {
                        setSelectedModel(m.id)
                        void persist({ model: m.id })
                      }}
                    >
                      <div className="flex h-16 items-center justify-center border-b border-stone-100 bg-stone-50 dark:border-stone-700 dark:bg-stone-800">
                        <Zap
                          size={22}
                          className={
                            selectedModel === m.id ? 'text-accent' : 'text-stone-400'
                          }
                        />
                      </div>
                    </SelectCard>
                  ))}
                </div>
              </div>
            )}

            {page === 'suggestions' && (
              <div className="space-y-0 border-t border-stone-100 dark:border-stone-800">
                <div className="flex items-center justify-between gap-6 py-6">
                  <div>
                    <h4 className="text-[15px] font-semibold text-stone-900 dark:text-stone-100">
                      Inline word suggestions
                    </h4>
                    <p className="mt-0.5 text-[13px] text-stone-500 dark:text-stone-400">
                      Show ghost text after the cursor. Press Tab to accept, Esc to dismiss.
                    </p>
                  </div>
                  <Toggle
                    checked={enabled}
                    onChange={(next) => {
                      setEnabled(next)
                      void persist({ suggestionsEnabled: next })
                    }}
                  />
                </div>

                <div className="border-t border-stone-100 py-6 dark:border-stone-800">
                  <SectionHeader
                    title="Suggestion model"
                    description="A small, fast model dedicated to predicting the next few words."
                  />
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {SUGGESTION_MODELS.map((m) => (
                      <SelectCard
                        key={m.id}
                        selected={selectedSuggestionModel === m.id}
                        title={m.label}
                        description={m.description}
                        onClick={() => {
                          setSelectedSuggestionModel(m.id)
                          void persist({ suggestionModel: m.id })
                        }}
                      >
                        <div className="flex h-14 items-end gap-1 px-4 pb-3">
                          {[40, 55, 35, 70, 45].map((h, i) => (
                            <span
                              key={i}
                              className={`flex-1 rounded-sm ${
                                selectedSuggestionModel === m.id
                                  ? 'bg-accent/70'
                                  : 'bg-stone-200 dark:bg-stone-700'
                              }`}
                              style={{ height: `${h}%` }}
                            />
                          ))}
                        </div>
                      </SelectCard>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {page === 'shortcuts' && (
              <div className="space-y-0 border-t border-stone-100 pt-2 dark:border-stone-800">
                {[
                  ['⌘ N', 'New document'],
                  ['⌘ O', 'Open document'],
                  ['⌘ S', 'Save'],
                  ['⌘ ⇧ S', 'Save As'],
                  ['⌘ ,', 'Open Settings'],
                  ['⌘ L', 'Toggle AI panel'],
                  ['⌘ + / −', 'Zoom in / out'],
                  ['⌘ 0', 'Reset zoom to 100%'],
                  ['Tab', 'Accept inline suggestion'],
                  ['Esc', 'Dismiss suggestion']
                ].map(([keys, label], i) => (
                  <div
                    key={keys}
                    className={`flex items-center justify-between py-3.5 ${
                      i > 0 ? 'border-t border-stone-100 dark:border-stone-800' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2.5 text-[13px] text-stone-700 dark:text-stone-300">
                      <Keyboard size={15} className="text-stone-400" />
                      {label}
                    </div>
                    <kbd className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 font-mono text-[11px] text-stone-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300">
                      {keys}
                    </kbd>
                  </div>
                ))}
              </div>
            )}

            {page === 'privacy' && (
              <div className="space-y-6 border-t border-stone-100 pt-6 dark:border-stone-800">
                <div className="rounded-2xl border border-stone-200 bg-[#F8F8FC] p-5 dark:border-stone-700 dark:bg-stone-800/60">
                  <div className="flex gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent dark:bg-accent/20">
                      <Shield size={18} />
                    </div>
                    <div>
                      <h4 className="text-[14px] font-semibold text-stone-900 dark:text-stone-100">
                        Local-first by design
                      </h4>
                      <p className="mt-1 text-[13px] leading-relaxed text-stone-500 dark:text-stone-400">
                        Your Groq API key is encrypted with the OS secure store and only used
                        from the Electron main process. Documents stay on your disk as{' '}
                        <code className="rounded bg-white px-1 text-[12px] dark:bg-stone-900">
                          .wordai
                        </code>{' '}
                        files. There is no hosted account or cloud sync.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
