import {
  FileDown,
  FilePlus2,
  FolderOpen,
  PanelRightClose,
  PanelRightOpen,
  Save,
  Settings
} from 'lucide-react'
import { useDocumentStore, useUiStore } from '../state/stores'

interface TitleBarProps {
  onNew: () => void
  onOpen: () => void
  onImportDocx: () => void
  onSave: () => void
}

function IconBtn({
  title,
  onClick,
  active,
  children
}: {
  title: string
  onClick: () => void
  active?: boolean
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={`rounded-lg p-1.5 transition-colors ${
        active
          ? 'bg-accent/10 text-accent'
          : 'text-stone-500 hover:bg-stone-900/5 hover:text-stone-800 dark:text-stone-400 dark:hover:bg-white/5 dark:hover:text-stone-100'
      }`}
    >
      {children}
    </button>
  )
}

export function TitleBar({ onNew, onOpen, onImportDocx, onSave }: TitleBarProps) {
  const title = useDocumentStore((s) => s.title)
  const dirty = useDocumentStore((s) => s.dirty)
  const path = useDocumentStore((s) => s.path)
  const setMeta = useDocumentStore((s) => s.setMeta)
  const docxBase64 = useDocumentStore((s) => s.docxBase64)
  const documentView = useDocumentStore((s) => s.documentView)
  const setDocumentView = useDocumentStore((s) => s.setDocumentView)
  const panelOpen = useUiStore((s) => s.panelOpen)
  const togglePanel = useUiStore((s) => s.togglePanel)
  const setSettingsOpen = useUiStore((s) => s.setSettingsOpen)

  const rename = () => {
    const next = window.prompt('Document title', title)
    if (next && next.trim() && next.trim() !== title) {
      setMeta({ title: next.trim(), dirty: true })
    }
  }

  return (
    <div className="drag-region relative flex h-12 shrink-0 items-center justify-between border-b border-stone-200/80 bg-[#faf8f5]/90 pl-20 pr-3 backdrop-blur-md dark:border-stone-800 dark:bg-[#181614]/90">
      <div className="no-drag flex items-center gap-0.5">
        <IconBtn title="New (⌘N)" onClick={onNew}>
          <FilePlus2 size={15} strokeWidth={1.75} />
        </IconBtn>
        <IconBtn title="Open (⌘O)" onClick={onOpen}>
          <FolderOpen size={15} strokeWidth={1.75} />
        </IconBtn>
        <IconBtn title="Import Word (.docx) (⌘⇧O)" onClick={onImportDocx}>
          <FileDown size={15} strokeWidth={1.75} />
        </IconBtn>
        <IconBtn title="Save (⌘S)" onClick={onSave}>
          <Save size={15} strokeWidth={1.75} />
        </IconBtn>
      </div>

      <button
        type="button"
        onDoubleClick={rename}
        title="Double-click to rename"
        className="no-drag absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-lg px-4 py-1 text-center transition-colors hover:bg-stone-900/[0.04] dark:hover:bg-white/[0.04]"
      >
        <div className="font-sans text-[13px] font-semibold tracking-tight text-stone-900 dark:text-stone-50">
          {title}
          {dirty ? (
            <span className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-accent align-middle" />
          ) : null}
        </div>
        <div className="font-sans text-[10px] tracking-wide text-stone-400 dark:text-stone-500">
          {path ? path.split('/').pop() : dirty ? 'Imported · unsaved' : 'Unsaved document'}
        </div>
      </button>

      <div className="no-drag flex items-center gap-1.5">
        {docxBase64 ? (
          <div className="mr-1 flex items-center rounded-lg border border-stone-200/90 bg-white/70 p-0.5 dark:border-stone-700 dark:bg-stone-900/50">
            <button
              type="button"
              onClick={() => setDocumentView('edit')}
              className={`rounded-md px-2.5 py-1 font-sans text-[11px] font-medium transition-colors ${
                documentView === 'edit'
                  ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900'
                  : 'text-stone-500 hover:text-stone-800 dark:text-stone-400'
              }`}
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() => setDocumentView('original')}
              className={`rounded-md px-2.5 py-1 font-sans text-[11px] font-medium transition-colors ${
                documentView === 'original'
                  ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900'
                  : 'text-stone-500 hover:text-stone-800 dark:text-stone-400'
              }`}
            >
              Original layout
            </button>
          </div>
        ) : null}
        <IconBtn title="Settings" onClick={() => setSettingsOpen(true)}>
          <Settings size={15} strokeWidth={1.75} />
        </IconBtn>
        <IconBtn title="Toggle AI panel (⌘L)" onClick={togglePanel} active={panelOpen}>
          {panelOpen ? (
            <PanelRightClose size={15} strokeWidth={1.75} />
          ) : (
            <PanelRightOpen size={15} strokeWidth={1.75} />
          )}
        </IconBtn>
      </div>
    </div>
  )
}
