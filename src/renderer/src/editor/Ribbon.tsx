import { useEffect, useRef, useState } from 'react'
import { Editor } from '@tiptap/react'
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Brush,
  Check,
  ChevronDown,
  ClipboardPaste,
  Eraser,
  Highlighter,
  Image as ImageIcon,
  IndentDecrease,
  IndentIncrease,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  ListTree,
  MessageSquare,
  Mic,
  Minus,
  MoreHorizontal,
  PaintBucket,
  Pencil,
  Pilcrow,
  Plus,
  Quote,
  Redo2,
  Search,
  Share2,
  Strikethrough,
  Subscript,
  Superscript,
  Table as TableIcon,
  Type,
  Underline as UnderlineIcon,
  Undo2,
  Heading1,
  Heading2,
  Heading3
} from 'lucide-react'
import { useUiStore } from '../state/stores'

type RibbonTab = 'home' | 'insert' | 'layout' | 'references' | 'review' | 'view' | 'help'

interface RibbonProps {
  editor: Editor | null
}

const FONTS = [
  'Times New Roman',
  'Georgia',
  'Arial',
  'Calibri',
  'Inter',
  'Courier New',
  'Verdana',
  'Garamond'
]

const FONT_SIZES = ['8', '9', '10', '11', '12', '14', '16', '18', '20', '24', '28', '32', '36', '48', '72']

const COLORS = [
  '#000000',
  '#ffffff',
  '#ef4444',
  '#f97316',
  '#eab308',
  '#22c55e',
  '#06b6d4',
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
  '#78716c',
  '#dc2626'
]

const HIGHLIGHTS = [
  '#fef08a',
  '#bbf7d0',
  '#a5f3fc',
  '#ddd6fe',
  '#fecaca',
  '#fed7aa',
  '#e5e5e5',
  'transparent'
]

const TABS: Array<{ id: RibbonTab; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'insert', label: 'Insert' },
  { id: 'layout', label: 'Layout' },
  { id: 'references', label: 'References' },
  { id: 'review', label: 'Review' },
  { id: 'view', label: 'View' },
  { id: 'help', label: 'Help' }
]

function Divider() {
  return <div className="mx-1.5 h-6 w-px shrink-0 bg-stone-300/80 dark:bg-stone-600/80" />
}

function ToolBtn({
  title,
  active,
  disabled,
  onClick,
  children,
  wide
}: {
  title: string
  active?: boolean
  disabled?: boolean
  onClick?: () => void
  children: React.ReactNode
  wide?: boolean
}) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`inline-flex h-7 items-center justify-center rounded-md px-1.5 text-stone-600 transition-colors hover:bg-stone-900/5 hover:text-stone-900 disabled:opacity-40 dark:text-stone-300 dark:hover:bg-white/5 dark:hover:text-stone-50 ${
        wide ? 'min-w-[1.75rem] gap-1' : 'w-7'
      } ${active ? 'bg-accent/10 text-accent hover:bg-accent/15 hover:text-accent' : ''}`}
    >
      {children}
    </button>
  )
}

function ColorMenu({
  label,
  icon,
  colors,
  value,
  onPick,
  clearLabel
}: {
  label: string
  icon: React.ReactNode
  colors: string[]
  value?: string
  onPick: (color: string | null) => void
  clearLabel: string
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [open])

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        title={label}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex h-7 items-center gap-0.5 rounded-md px-1 hover:bg-stone-900/5 dark:hover:bg-white/5"
      >
        <span className="flex flex-col items-center">
          {icon}
          <span
            className="mt-px h-[3px] w-4 rounded-sm"
            style={{
              background: value && value !== 'transparent' ? value : '#ef4444'
            }}
          />
        </span>
        <ChevronDown size={10} className="text-stone-400" />
      </button>
      {open && (
        <div className="absolute top-full left-0 z-50 mt-1.5 w-44 rounded-xl border border-stone-200/80 bg-white/95 p-2 shadow-lg backdrop-blur-md dark:border-stone-700 dark:bg-stone-900/95">
          <div className="mb-2 grid grid-cols-6 gap-1">
            {colors.map((c) => (
              <button
                key={c}
                type="button"
                title={c}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onPick(c === 'transparent' ? null : c)
                  setOpen(false)
                }}
                className="flex h-5 w-5 items-center justify-center rounded-md border border-stone-200 dark:border-stone-600"
                style={{
                  background:
                    c === 'transparent'
                      ? 'repeating-conic-gradient(#ccc 0% 25%, #fff 0% 50%) 50%/8px 8px'
                      : c
                }}
              >
                {value === c && <Check size={10} className="text-stone-900" />}
              </button>
            ))}
          </div>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              onPick(null)
              setOpen(false)
            }}
            className="w-full rounded-lg px-2 py-1.5 text-left font-sans text-[11px] text-stone-500 hover:bg-stone-900/5 dark:text-stone-400 dark:hover:bg-white/5"
          >
            {clearLabel}
          </button>
        </div>
      )}
    </div>
  )
}

interface SelectOption {
  value: string
  label: string
  style?: React.CSSProperties
  description?: string
}

function SelectMenu({
  title,
  value,
  options,
  onChange,
  widthClass = 'min-w-[7.5rem] max-w-[9.5rem]',
  menuWidthClass = 'w-52',
  previewStyle
}: {
  title: string
  value: string
  options: SelectOption[]
  onChange: (value: string) => void
  widthClass?: string
  menuWidthClass?: string
  previewStyle?: React.CSSProperties
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const selected = options.find((o) => o.value === value) ?? options[0]

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        title={title}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setOpen((o) => !o)}
        className={`group inline-flex h-7 items-center gap-1.5 rounded-lg border px-2 font-sans text-[12px] transition-all ${widthClass} ${
          open
            ? 'border-accent/50 bg-accent/5 text-stone-900 shadow-sm dark:text-stone-50'
            : 'border-stone-200/90 bg-white/70 text-stone-700 hover:border-stone-300 hover:bg-white dark:border-stone-700 dark:bg-stone-900/60 dark:text-stone-200 dark:hover:border-stone-600 dark:hover:bg-stone-900'
        }`}
      >
        <span className="min-w-0 flex-1 truncate text-left" style={previewStyle ?? selected?.style}>
          {selected?.label ?? value}
        </span>
        <ChevronDown
          size={12}
          strokeWidth={2}
          className={`shrink-0 text-stone-400 transition-transform ${open ? 'rotate-180 text-accent' : 'group-hover:text-stone-500'}`}
        />
      </button>

      {open && (
        <div
          className={`absolute top-full left-0 z-50 mt-1.5 overflow-hidden rounded-xl border border-stone-200/80 bg-white/95 py-1 shadow-xl backdrop-blur-md animate-chat-in dark:border-stone-700 dark:bg-stone-900/95 ${menuWidthClass}`}
        >
          <div className="max-h-64 overflow-auto py-0.5">
            {options.map((opt) => {
              const active = opt.value === value
              return (
                <button
                  key={opt.value}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onChange(opt.value)
                    setOpen(false)
                  }}
                  className={`flex w-full items-center gap-2 px-2.5 py-1.5 text-left transition ${
                    active
                      ? 'bg-accent/10 text-stone-900 dark:text-stone-50'
                      : 'text-stone-700 hover:bg-stone-900/[0.04] dark:text-stone-300 dark:hover:bg-white/[0.04]'
                  }`}
                >
                  <span className="min-w-0 flex-1 truncate font-sans text-[12.5px]" style={opt.style}>
                    {opt.label}
                  </span>
                  {opt.description ? (
                    <span className="shrink-0 font-sans text-[10px] text-stone-400">
                      {opt.description}
                    </span>
                  ) : null}
                  {active ? (
                    <Check size={13} strokeWidth={2.5} className="shrink-0 text-accent" />
                  ) : (
                    <span className="w-[13px] shrink-0" />
                  )}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

const STYLE_OPTIONS: SelectOption[] = [
  { value: 'Normal', label: 'Normal', style: { fontSize: '12px', fontWeight: 400 } },
  { value: 'Heading 1', label: 'Heading 1', style: { fontSize: '15px', fontWeight: 700 } },
  { value: 'Heading 2', label: 'Heading 2', style: { fontSize: '13.5px', fontWeight: 650 } },
  { value: 'Heading 3', label: 'Heading 3', style: { fontSize: '12.5px', fontWeight: 600 } },
  {
    value: 'Quote',
    label: 'Quote',
    style: { fontSize: '12px', fontStyle: 'italic', color: '#78716c' }
  }
]

const FONT_OPTIONS: SelectOption[] = FONTS.map((f) => ({
  value: f,
  label: f,
  style: { fontFamily: f }
}))

const FONT_SIZE_OPTIONS: SelectOption[] = FONT_SIZES.map((s) => ({
  value: s,
  label: s
}))

export function Ribbon({ editor }: RibbonProps) {
  const [tab, setTab] = useState<RibbonTab>('home')
  const [tick, setTick] = useState(0)
  const setSettingsOpen = useUiStore((s) => s.setSettingsOpen)
  const togglePanel = useUiStore((s) => s.togglePanel)
  const setPanelOpen = useUiStore((s) => s.setPanelOpen)
  const painterRef = useRef<Record<string, unknown> | null>(null)

  useEffect(() => {
    if (!editor) return
    const bump = () => setTick((t) => t + 1)
    editor.on('selectionUpdate', bump)
    editor.on('transaction', bump)
    return () => {
      editor.off('selectionUpdate', bump)
      editor.off('transaction', bump)
    }
  }, [editor])

  void tick

  if (!editor) {
    return (
      <div className="no-drag border-b border-stone-200/80 bg-[#faf8f5] dark:border-stone-800 dark:bg-[#181614]">
        <div className="h-10" />
        <div className="h-11" />
      </div>
    )
  }

  const fontFamily =
    (editor.getAttributes('textStyle').fontFamily as string | undefined) || 'Times New Roman'
  const fontSize =
    ((editor.getAttributes('textStyle').fontSize as string | undefined) || '12pt').replace(
      'pt',
      ''
    )
  const color = (editor.getAttributes('textStyle').color as string | undefined) || '#000000'
  const highlight = (editor.getAttributes('highlight').color as string | undefined) || undefined

  const currentStyle = (() => {
    if (editor.isActive('heading', { level: 1 })) return 'Heading 1'
    if (editor.isActive('heading', { level: 2 })) return 'Heading 2'
    if (editor.isActive('heading', { level: 3 })) return 'Heading 3'
    if (editor.isActive('blockquote')) return 'Quote'
    return 'Normal'
  })()

  const setLink = () => {
    const previous = editor.getAttributes('link').href as string | undefined
    const url = window.prompt('URL', previous || 'https://')
    if (url === null) return
    if (url === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run()
      return
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run()
  }

  const findInDoc = () => {
    const q = window.prompt('Find')
    if (!q) return
    const { doc } = editor.state
    let found = false
    doc.descendants((node, pos) => {
      if (found || !node.isText || !node.text) return
      const idx = node.text.toLowerCase().indexOf(q.toLowerCase())
      if (idx >= 0) {
        editor.chain().focus().setTextSelection({ from: pos + idx, to: pos + idx + q.length }).run()
        found = true
      }
    })
    if (!found) window.alert('No matches found.')
  }

  const startDictate = () => {
    // Web Speech API (Chromium / Electron)
    const w = window as unknown as {
      webkitSpeechRecognition?: new () => {
        continuous: boolean
        interimResults: boolean
        onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
        start: () => void
      }
      SpeechRecognition?: new () => {
        continuous: boolean
        interimResults: boolean
        onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
        start: () => void
      }
    }
    const SR = w.webkitSpeechRecognition || w.SpeechRecognition
    if (!SR) {
      window.alert('Speech recognition is not available in this environment.')
      return
    }
    const rec = new SR()
    rec.continuous = false
    rec.interimResults = false
    rec.onresult = (event) => {
      const text = event.results[0]?.[0]?.transcript
      if (text) editor.chain().focus().insertContent(text + ' ').run()
    }
    rec.start()
  }

  const copyFormat = () => {
    painterRef.current = { ...editor.getAttributes('textStyle') }
  }

  const pasteFormat = () => {
    const marks = painterRef.current
    if (!marks) return
    const chain = editor.chain().focus()
    if (marks.fontFamily) chain.setFontFamily(String(marks.fontFamily))
    if (marks.fontSize) chain.setFontSize(String(marks.fontSize))
    if (marks.color) chain.setColor(String(marks.color))
    chain.run()
  }

  const changeFontSize = (delta: number) => {
    const current = parseInt(fontSize, 10) || 12
    const next = Math.min(72, Math.max(8, current + delta))
    editor.chain().focus().setFontSize(`${next}pt`).run()
  }

  return (
    <div className="no-drag select-none border-b border-stone-200/80 bg-[#faf8f5] dark:border-stone-800 dark:bg-[#181614]">
      {/* Tab row */}
      <div className="flex items-center justify-between px-3 pt-1.5">
        <div className="flex items-end gap-0.5">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`relative px-3 py-1.5 font-sans text-[12.5px] transition-colors ${
                tab === t.id
                  ? 'font-semibold text-stone-900 dark:text-stone-50'
                  : 'font-medium text-stone-400 hover:text-stone-700 dark:text-stone-500 dark:hover:text-stone-200'
              }`}
            >
              {t.label}
              {tab === t.id && (
                <span className="absolute right-2 bottom-0 left-2 h-[2px] rounded-full bg-[#4146F8]" />
              )}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1 pb-1.5">
          <button
            type="button"
            onClick={() => setPanelOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-sans text-[12px] font-medium text-stone-500 transition hover:bg-stone-900/5 hover:text-stone-800 dark:text-stone-400 dark:hover:bg-white/5 dark:hover:text-stone-200"
          >
            <MessageSquare size={14} strokeWidth={1.75} />
            Comments
          </button>
          <button
            type="button"
            onClick={togglePanel}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-sans text-[12px] font-medium text-stone-500 transition hover:bg-stone-900/5 hover:text-stone-800 dark:text-stone-400 dark:hover:bg-white/5 dark:hover:text-stone-200"
          >
            <Pencil size={14} strokeWidth={1.75} />
            Editing
            <ChevronDown size={12} />
          </button>
          <button
            type="button"
            onClick={togglePanel}
            className="ml-1 inline-flex items-center gap-1.5 rounded-lg bg-accent px-2.5 py-1 font-sans text-[12px] font-semibold text-white transition hover:bg-accent-hover"
          >
            <Share2 size={13} strokeWidth={2} />
            Share
          </button>
        </div>
      </div>

      {/* Ribbon body */}
      <div className="flex min-h-[44px] flex-wrap items-center gap-0.5 px-2.5 py-1.5">
        {tab === 'home' && (
          <>
            <ToolBtn
              title="Undo"
              onClick={() => editor.chain().focus().undo().run()}
              disabled={!editor.can().undo()}
            >
              <Undo2 size={15} />
            </ToolBtn>
            <ToolBtn
              title="Redo"
              onClick={() => editor.chain().focus().redo().run()}
              disabled={!editor.can().redo()}
            >
              <Redo2 size={15} />
            </ToolBtn>
            <ToolBtn
              title="Paste"
              onClick={async () => {
                try {
                  const text = await navigator.clipboard.readText()
                  if (text) editor.chain().focus().insertContent(text).run()
                } catch {
                  document.execCommand('paste')
                }
              }}
            >
              <ClipboardPaste size={15} />
            </ToolBtn>
            <ToolBtn title="Format painter (click to copy, again to apply)" onClick={() => {
              if (painterRef.current) {
                pasteFormat()
                painterRef.current = null
              } else {
                copyFormat()
              }
            }}>
              <Brush size={15} />
            </ToolBtn>

            <Divider />

            <SelectMenu
              title="Font"
              value={FONTS.includes(fontFamily) ? fontFamily : 'Times New Roman'}
              options={FONT_OPTIONS}
              onChange={(v) => editor.chain().focus().setFontFamily(v).run()}
              widthClass="w-[138px]"
              menuWidthClass="w-56"
              previewStyle={{ fontFamily }}
            />

            <SelectMenu
              title="Font size"
              value={FONT_SIZES.includes(fontSize) ? fontSize : '12'}
              options={FONT_SIZE_OPTIONS}
              onChange={(v) => editor.chain().focus().setFontSize(`${v}pt`).run()}
              widthClass="w-[3.25rem]"
              menuWidthClass="w-24"
            />

            <ToolBtn title="Increase font size" onClick={() => changeFontSize(1)}>
              <span className="relative text-[11px] font-bold leading-none">
                A<span className="absolute -top-1 -right-1.5 text-[8px]">▴</span>
              </span>
            </ToolBtn>
            <ToolBtn title="Decrease font size" onClick={() => changeFontSize(-1)}>
              <span className="relative text-[11px] font-bold leading-none">
                A<span className="absolute -top-1 -right-1.5 text-[8px]">▾</span>
              </span>
            </ToolBtn>

            <ToolBtn
              title="Bold"
              active={editor.isActive('bold')}
              onClick={() => editor.chain().focus().toggleBold().run()}
            >
              <Bold size={15} />
            </ToolBtn>
            <ToolBtn
              title="Italic"
              active={editor.isActive('italic')}
              onClick={() => editor.chain().focus().toggleItalic().run()}
            >
              <Italic size={15} />
            </ToolBtn>
            <ToolBtn
              title="Underline"
              active={editor.isActive('underline')}
              onClick={() => editor.chain().focus().toggleUnderline().run()}
            >
              <UnderlineIcon size={15} />
            </ToolBtn>
            <ToolBtn
              title="Strikethrough"
              active={editor.isActive('strike')}
              onClick={() => editor.chain().focus().toggleStrike().run()}
            >
              <Strikethrough size={15} />
            </ToolBtn>

            <ColorMenu
              label="Highlight"
              icon={<Highlighter size={14} />}
              colors={HIGHLIGHTS}
              value={highlight}
              onPick={(c) => {
                if (!c) editor.chain().focus().unsetHighlight().run()
                else editor.chain().focus().toggleHighlight({ color: c }).run()
              }}
              clearLabel="No color"
            />
            <ColorMenu
              label="Font color"
              icon={<Type size={14} />}
              colors={COLORS}
              value={color}
              onPick={(c) => {
                if (!c) editor.chain().focus().unsetColor().run()
                else editor.chain().focus().setColor(c).run()
              }}
              clearLabel="Automatic"
            />
            <ToolBtn
              title="Clear formatting"
              onClick={() =>
                editor.chain().focus().unsetAllMarks().clearNodes().setParagraph().run()
              }
            >
              <Eraser size={15} />
            </ToolBtn>

            <Divider />

            <ToolBtn
              title="Bullets"
              active={editor.isActive('bulletList')}
              onClick={() => editor.chain().focus().toggleBulletList().run()}
            >
              <List size={15} />
            </ToolBtn>
            <ToolBtn
              title="Numbering"
              active={editor.isActive('orderedList')}
              onClick={() => editor.chain().focus().toggleOrderedList().run()}
            >
              <ListOrdered size={15} />
            </ToolBtn>
            <ToolBtn
              title="Multilevel list"
              active={editor.isActive('bulletList') || editor.isActive('orderedList')}
              onClick={() => editor.chain().focus().toggleBulletList().run()}
            >
              <ListTree size={15} />
            </ToolBtn>
            <ToolBtn
              title="Decrease indent"
              onClick={() => editor.chain().focus().liftListItem('listItem').run()}
            >
              <IndentDecrease size={15} />
            </ToolBtn>
            <ToolBtn
              title="Increase indent"
              onClick={() => editor.chain().focus().sinkListItem('listItem').run()}
            >
              <IndentIncrease size={15} />
            </ToolBtn>

            <ToolBtn
              title="Align left"
              active={editor.isActive({ textAlign: 'left' })}
              onClick={() => editor.chain().focus().setTextAlign('left').run()}
            >
              <AlignLeft size={15} />
            </ToolBtn>
            <ToolBtn
              title="Align center"
              active={editor.isActive({ textAlign: 'center' })}
              onClick={() => editor.chain().focus().setTextAlign('center').run()}
            >
              <AlignCenter size={15} />
            </ToolBtn>
            <ToolBtn
              title="Align right"
              active={editor.isActive({ textAlign: 'right' })}
              onClick={() => editor.chain().focus().setTextAlign('right').run()}
            >
              <AlignRight size={15} />
            </ToolBtn>
            <ToolBtn
              title="Justify"
              active={editor.isActive({ textAlign: 'justify' })}
              onClick={() => editor.chain().focus().setTextAlign('justify').run()}
            >
              <AlignJustify size={15} />
            </ToolBtn>

            <ToolBtn
              title="Paragraph / borders"
              active={editor.isActive('paragraph')}
              onClick={() => editor.chain().focus().setParagraph().run()}
            >
              <Pilcrow size={15} />
            </ToolBtn>
            <ColorMenu
              label="Shading"
              icon={<PaintBucket size={14} />}
              colors={HIGHLIGHTS}
              value={highlight}
              onPick={(c) => {
                if (!c) editor.chain().focus().unsetHighlight().run()
                else editor.chain().focus().setHighlight({ color: c }).run()
              }}
              clearLabel="No shading"
            />

            <Divider />

            <SelectMenu
              title="Styles"
              value={currentStyle}
              options={STYLE_OPTIONS}
              onChange={(v) => {
                if (v === 'Normal') editor.chain().focus().setParagraph().run()
                else if (v === 'Heading 1')
                  editor.chain().focus().toggleHeading({ level: 1 }).run()
                else if (v === 'Heading 2')
                  editor.chain().focus().toggleHeading({ level: 2 }).run()
                else if (v === 'Heading 3')
                  editor.chain().focus().toggleHeading({ level: 3 }).run()
                else if (v === 'Quote') editor.chain().focus().toggleBlockquote().run()
              }}
              widthClass="min-w-[6.75rem]"
              menuWidthClass="w-48"
            />

            <ToolBtn title="Find" onClick={findInDoc}>
              <Search size={15} />
            </ToolBtn>
            <ToolBtn title="Dictate" onClick={startDictate}>
              <Mic size={15} />
            </ToolBtn>
            <ToolBtn title="AI Editor" onClick={togglePanel}>
              <Pencil size={15} />
            </ToolBtn>
            <ToolBtn title="More" onClick={() => setSettingsOpen(true)}>
              <MoreHorizontal size={15} />
            </ToolBtn>
          </>
        )}

        {tab === 'insert' && (
          <>
            <ToolBtn title="Table" wide onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}>
              <TableIcon size={15} />
              <span className="text-[12px]">Table</span>
            </ToolBtn>
            <ToolBtn title="Link" wide onClick={setLink}>
              <LinkIcon size={15} />
              <span className="text-[12px]">Link</span>
            </ToolBtn>
            <ToolBtn
              title="Image"
              wide
              onClick={() => {
                const url = window.prompt('Image URL')
                if (url) {
                  editor.chain().focus().insertContent(`<img src="${url}" alt="" />`).run()
                }
              }}
            >
              <ImageIcon size={15} />
              <span className="text-[12px]">Image</span>
            </ToolBtn>
            <Divider />
            <ToolBtn
              title="Horizontal line"
              wide
              onClick={() => editor.chain().focus().setHorizontalRule().run()}
            >
              <Minus size={15} />
              <span className="text-[12px]">Line</span>
            </ToolBtn>
            <ToolBtn
              title="Block quote"
              wide
              onClick={() => editor.chain().focus().toggleBlockquote().run()}
            >
              <Quote size={15} />
              <span className="text-[12px]">Quote</span>
            </ToolBtn>
            <ToolBtn
              title="Heading 1"
              wide
              onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
            >
              <Heading1 size={15} />
            </ToolBtn>
            <ToolBtn
              title="Heading 2"
              wide
              onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
            >
              <Heading2 size={15} />
            </ToolBtn>
            <ToolBtn
              title="Heading 3"
              wide
              onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
            >
              <Heading3 size={15} />
            </ToolBtn>
          </>
        )}

        {tab === 'layout' && (
          <>
            <ToolBtn
              title="Align left"
              wide
              onClick={() => editor.chain().focus().setTextAlign('left').run()}
            >
              <AlignLeft size={15} />
              <span className="text-[12px]">Left</span>
            </ToolBtn>
            <ToolBtn
              title="Center"
              wide
              onClick={() => editor.chain().focus().setTextAlign('center').run()}
            >
              <AlignCenter size={15} />
              <span className="text-[12px]">Center</span>
            </ToolBtn>
            <ToolBtn
              title="Right"
              wide
              onClick={() => editor.chain().focus().setTextAlign('right').run()}
            >
              <AlignRight size={15} />
              <span className="text-[12px]">Right</span>
            </ToolBtn>
            <ToolBtn
              title="Justify"
              wide
              onClick={() => editor.chain().focus().setTextAlign('justify').run()}
            >
              <AlignJustify size={15} />
              <span className="text-[12px]">Justify</span>
            </ToolBtn>
            <Divider />
            <ToolBtn
              title="Increase indent"
              wide
              onClick={() => editor.chain().focus().sinkListItem('listItem').run()}
            >
              <IndentIncrease size={15} />
              <span className="text-[12px]">Indent</span>
            </ToolBtn>
            <ToolBtn
              title="Decrease indent"
              wide
              onClick={() => editor.chain().focus().liftListItem('listItem').run()}
            >
              <IndentDecrease size={15} />
              <span className="text-[12px]">Outdent</span>
            </ToolBtn>
          </>
        )}

        {tab === 'references' && (
          <>
            <ToolBtn title="Insert link / citation URL" wide onClick={setLink}>
              <LinkIcon size={15} />
              <span className="text-[12px]">Citation link</span>
            </ToolBtn>
            <ToolBtn
              title="Footnote-style note"
              wide
              onClick={() =>
                editor
                  .chain()
                  .focus()
                  .insertContent('<p><sup>[1]</sup> </p>')
                  .run()
              }
            >
              <Superscript size={15} />
              <span className="text-[12px]">Footnote mark</span>
            </ToolBtn>
            <p className="ml-2 text-[11px] text-stone-500 dark:text-stone-400">
              Full Zotero-style references coming later
            </p>
          </>
        )}

        {tab === 'review' && (
          <>
            <ToolBtn
              title="Ask AI to review"
              wide
              onClick={() => {
                setPanelOpen(true)
              }}
            >
              <Pencil size={15} />
              <span className="text-[12px]">AI Review</span>
            </ToolBtn>
            <ToolBtn title="Find" wide onClick={findInDoc}>
              <Search size={15} />
              <span className="text-[12px]">Find</span>
            </ToolBtn>
            <ToolBtn
              title="Word count"
              wide
              onClick={() => {
                const text = editor.getText()
                const words = text.trim() ? text.trim().split(/\s+/).length : 0
                window.alert(`${words} words · ${text.length} characters`)
              }}
            >
              <span className="px-1 text-[12px]">Word count</span>
            </ToolBtn>
          </>
        )}

        {tab === 'view' && (
          <>
            <ToolBtn title="Toggle AI panel" wide onClick={togglePanel}>
              <span className="px-1 text-[12px]">AI panel</span>
            </ToolBtn>
            <ToolBtn title="Settings" wide onClick={() => setSettingsOpen(true)}>
              <span className="px-1 text-[12px]">Settings</span>
            </ToolBtn>
            <p className="ml-2 text-[11px] text-stone-500 dark:text-stone-400">
              Use the status bar or ⌘+/⌘− to zoom the page
            </p>
          </>
        )}

        {tab === 'help' && (
          <>
            <ToolBtn title="Keyboard shortcuts" wide onClick={() => setSettingsOpen(true)}>
              <span className="px-1 text-[12px]">Shortcuts</span>
            </ToolBtn>
            <ToolBtn
              title="About"
              wide
              onClick={() =>
                window.alert('Word AI — Cursor for Writing\nDesktop word processor with Groq AI.')
              }
            >
              <span className="px-1 text-[12px]">About</span>
            </ToolBtn>
            <ToolBtn
              title="Subscript"
              active={editor.isActive('subscript')}
              onClick={() => editor.chain().focus().toggleSubscript().run()}
            >
              <Subscript size={15} />
            </ToolBtn>
            <ToolBtn
              title="Superscript"
              active={editor.isActive('superscript')}
              onClick={() => editor.chain().focus().toggleSuperscript().run()}
            >
              <Superscript size={15} />
            </ToolBtn>
            <ToolBtn
              title="Add space"
              onClick={() => editor.chain().focus().insertContent(' ').run()}
            >
              <Plus size={15} />
            </ToolBtn>
          </>
        )}
      </div>
    </div>
  )
}
