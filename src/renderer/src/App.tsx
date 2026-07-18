import { useCallback, useEffect, useRef, useState } from 'react'
import { DocumentEditor, EditorHandle } from './editor/Editor'
import { ChatPanel } from './ai/ChatPanel'
import { SettingsModal } from './components/SettingsModal'
import { TitleBar } from './components/TitleBar'
import { DocxPreview } from './components/DocxPreview'
import { useDocumentStore, useSettingsStore, useUiStore } from './state/stores'
import { DocumentFile } from '../../shared/types'
import { applyTheme } from './theme'

export default function App() {
  const editorRef = useRef<EditorHandle>(null)
  const [bootContent, setBootContent] = useState<object | string | null>(null)
  const [contentKey, setContentKey] = useState(0)

  const loadSettings = useSettingsStore((s) => s.load)
  const panelWidth = useSettingsStore((s) => s.panelWidth)
  const saveSettings = useSettingsStore((s) => s.save)
  const theme = useSettingsStore((s) => s.theme)
  const panelOpen = useUiStore((s) => s.panelOpen)
  const settingsOpen = useUiStore((s) => s.settingsOpen)
  const setSettingsOpen = useUiStore((s) => s.setSettingsOpen)
  const togglePanel = useUiStore((s) => s.togglePanel)

  const path = useDocumentStore((s) => s.path)
  const title = useDocumentStore((s) => s.title)
  const dirty = useDocumentStore((s) => s.dirty)
  const setMeta = useDocumentStore((s) => s.setMeta)
  const reset = useDocumentStore((s) => s.reset)
  const setDocxImport = useDocumentStore((s) => s.setDocxImport)
  const documentView = useDocumentStore((s) => s.documentView)
  const docxBase64 = useDocumentStore((s) => s.docxBase64)

  const [resizing, setResizing] = useState(false)
  const [width, setWidth] = useState(panelWidth)
  const widthRef = useRef(panelWidth)

  useEffect(() => {
    void loadSettings()
  }, [loadSettings])

  useEffect(() => {
    setWidth(panelWidth)
    widthRef.current = panelWidth
  }, [panelWidth])

  useEffect(() => {
    applyTheme(theme)
    if (theme !== 'system') return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => applyTheme('system')
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [theme])

  const buildDocument = useCallback((): DocumentFile => {
    return {
      version: 1,
      title,
      content: editorRef.current?.getJSON() ?? {},
      updatedAt: new Date().toISOString()
    }
  }, [title])

  const handleNew = useCallback(async () => {
    if (dirty && !window.confirm('Discard unsaved changes?')) return
    const result = await window.api.files.new()
    reset({
      path: null,
      title: result.document.title,
      contentJson: typeof result.document.content === 'object' ? result.document.content : null,
      contentHtml: ''
    })
    setBootContent(result.document.content || '')
    setContentKey((k) => k + 1)
  }, [dirty, reset])

  const handleOpen = useCallback(
    async (docxOnly = false) => {
      if (dirty && !window.confirm('Discard unsaved changes?')) return
      const result = await window.api.files.open(docxOnly ? { docxOnly: true } : undefined)
      if (!result) return
      if ('ok' in result && result.ok === false) {
        window.alert(result.error)
        return
      }
      const opened = result as {
        ok: true
        path: string | null
        document: DocumentFile
        importedFrom?: string
        docxBase64?: string
      }
      reset({
        path: opened.path,
        title: opened.document.title,
        contentJson:
          typeof opened.document.content === 'object' ? opened.document.content : null,
        contentHtml: typeof opened.document.content === 'string' ? opened.document.content : ''
      })
      if (opened.importedFrom && opened.docxBase64) {
        setDocxImport({
          docxBase64: opened.docxBase64,
          importedFromDocx: true,
          protectFrontMatter: true
        })
      } else {
        setDocxImport({ docxBase64: null, importedFromDocx: false, protectFrontMatter: false })
      }
      setBootContent(opened.document.content || '')
      setContentKey((k) => k + 1)
      if (opened.importedFrom) {
        useDocumentStore.setState({ dirty: true })
      }
    },
    [dirty, reset, setDocxImport]
  )

  const handleSave = useCallback(
    async (saveAs = false) => {
      const document = buildDocument()
      const result = await window.api.files.save({ path, document, saveAs })
      if (!result) return
      setMeta({
        path: result.path,
        title: result.document.title,
        dirty: false
      })
      useDocumentStore.setState({ dirty: false })
    },
    [buildDocument, path, setMeta]
  )

  useEffect(() => {
    const timer = window.setInterval(() => {
      const state = useDocumentStore.getState()
      if (state.dirty && state.path) {
        void handleSave(false)
      }
    }, 30000)
    return () => window.clearInterval(timer)
  }, [handleSave])

  useEffect(() => {
    return window.api.menu.on((event) => {
      if (event === 'new') void handleNew()
      if (event === 'open') void handleOpen(false)
      if (event === 'importDocx') void handleOpen(true)
      if (event === 'save') void handleSave(false)
      if (event === 'saveAs') void handleSave(true)
      if (event === 'settings') setSettingsOpen(true)
      if (event === 'togglePanel') togglePanel()
    })
  }, [handleNew, handleOpen, handleSave, setSettingsOpen, togglePanel])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey
      if (!mod) return
      if (e.key === 'n') {
        e.preventDefault()
        void handleNew()
      } else if (e.key === 'o' && e.shiftKey) {
        e.preventDefault()
        void handleOpen(true)
      } else if (e.key === 'o') {
        e.preventDefault()
        void handleOpen(false)
      } else if (e.key === 's' && e.shiftKey) {
        e.preventDefault()
        void handleSave(true)
      } else if (e.key === 's') {
        e.preventDefault()
        void handleSave(false)
      } else if (e.key === ',') {
        e.preventDefault()
        setSettingsOpen(true)
      } else if (e.key === 'l') {
        e.preventDefault()
        togglePanel()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [handleNew, handleOpen, handleSave, setSettingsOpen, togglePanel])

  useEffect(() => {
    document.title = `${dirty ? '• ' : ''}${title} — Word AI`
  }, [title, dirty])

  useEffect(() => {
    if (!resizing) return
    const onMove = (e: MouseEvent) => {
      const next = Math.min(560, Math.max(280, window.innerWidth - e.clientX))
      widthRef.current = next
      setWidth(next)
    }
    const onUp = () => {
      setResizing(false)
      void saveSettings({ panelWidth: widthRef.current })
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
  }, [resizing, saveSettings])

  const showOriginal = documentView === 'original' && Boolean(docxBase64)

  return (
    <div className="flex h-full flex-col bg-[#f7f5f2] dark:bg-[#121110]">
      <TitleBar
        onNew={() => void handleNew()}
        onOpen={() => void handleOpen(false)}
        onImportDocx={() => void handleOpen(true)}
        onSave={() => void handleSave(false)}
      />

      <div className="flex min-h-0 flex-1">
        <div className="relative min-h-0 min-w-0 flex-1">
          <div className={showOriginal ? 'hidden h-full' : 'h-full'}>
            <DocumentEditor key={contentKey} ref={editorRef} initialContent={bootContent} />
          </div>
          {showOriginal ? (
            <div className="absolute inset-0">
              <DocxPreview base64={docxBase64!} />
            </div>
          ) : null}
        </div>

        {panelOpen && (
          <>
            <div
              onMouseDown={() => setResizing(true)}
              className="group relative w-1.5 shrink-0 cursor-col-resize"
              title="Resize panel"
            >
              <div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-stone-300/60 transition-colors group-hover:bg-accent dark:bg-stone-700/60" />
            </div>
            <div style={{ width }} className="shrink-0">
              <ChatPanel />
            </div>
          </>
        )}
      </div>

      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  )
}
