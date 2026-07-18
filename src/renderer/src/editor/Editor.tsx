import { useEditor, EditorContent, Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Underline from '@tiptap/extension-underline'
import Link from '@tiptap/extension-link'
import CharacterCount from '@tiptap/extension-character-count'
import Table from '@tiptap/extension-table'
import TableRow from '@tiptap/extension-table-row'
import TableCell from '@tiptap/extension-table-cell'
import TableHeader from '@tiptap/extension-table-header'
import TextStyle from '@tiptap/extension-text-style'
import { Color } from '@tiptap/extension-color'
import FontFamily from '@tiptap/extension-font-family'
import Highlight from '@tiptap/extension-highlight'
import Subscript from '@tiptap/extension-subscript'
import Superscript from '@tiptap/extension-superscript'
import { useEffect, useImperativeHandle, forwardRef, useState, useCallback, useMemo } from 'react'
import { Ribbon } from './Ribbon'
import { SelectionMenu } from './SelectionMenu'
import { StatusBar } from './StatusBar'
import { GhostSuggestion } from './extensions/GhostSuggestion'
import { FontSize } from './extensions/FontSize'
import { FramedBox } from './extensions/FramedBox'
import { LogoRow } from './extensions/LogoRow'
import { ResizableImage } from './extensions/ResizableImage'
import { TextAlignDocx } from './extensions/TextAlignDocx'
import { Pagination, paginationKey } from './extensions/Pagination'
import { ParagraphStyle } from './extensions/ParagraphStyle'
import { useInlineSuggestions } from './useInlineSuggestions'
import { useDocumentStore, useSettingsStore } from '../state/stores'
import { PAGE_GAP, PAGE_HEIGHT, PAGE_WIDTH, stackHeight } from './pageLayout'

export interface EditorHandle {
  editor: Editor | null
  getJSON: () => object | null
  getHTML: () => string
  getText: () => string
  setContent: (content: object | string) => void
}

interface DocumentEditorProps {
  initialContent?: object | string | null
  onReady?: (editor: Editor) => void
}

export const DocumentEditor = forwardRef<EditorHandle, DocumentEditorProps>(function DocumentEditor(
  { initialContent, onReady },
  ref
) {
  const setContent = useDocumentStore((s) => s.setContent)
  const setSelection = useDocumentStore((s) => s.setSelection)
  const wordCount = useDocumentStore((s) => s.wordCount)
  const charCount = useDocumentStore((s) => s.charCount)
  const suggestionsEnabled = useSettingsStore((s) => s.suggestionsEnabled)
  const protectFrontMatter = useDocumentStore((s) => s.protectFrontMatter)
  const [suggestHint, setSuggestHint] = useState(false)
  const [zoom, setZoom] = useState(100)
  const [pageCount, setPageCount] = useState(1)
  const [currentPage, setCurrentPage] = useState(1)

  const clampZoom = useCallback((z: number) => Math.min(200, Math.max(50, Math.round(z))), [])

  const updateCurrentPage = useCallback((ed: Editor) => {
    try {
      const coords = ed.view.coordsAtPos(ed.state.selection.from)
      const root = ed.view.dom.getBoundingClientRect()
      const y = coords.top - root.top + ed.view.dom.scrollTop
      const total = paginationKey.getState(ed.state)?.pageCount ?? 1
      const page = Math.min(Math.max(1, Math.floor(y / (PAGE_HEIGHT + PAGE_GAP)) + 1), total)
      setCurrentPage(page)
    } catch {
      /* ignore */
    }
  }, [])

  const paginationExtension = useMemo(
    () =>
      Pagination.configure({
        onPageCount: (count) => setPageCount(count),
        protectFrontMatter
      }),
    [protectFrontMatter]
  )

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] }
      }),
      Underline,
      TextStyle,
      FontSize,
      FontFamily,
      Color,
      Highlight.configure({ multicolor: true }),
      TextAlignDocx.configure({
        types: ['heading', 'paragraph']
      }),
      ParagraphStyle,
      Subscript,
      Superscript,
      ResizableImage.configure({
        inline: false,
        allowBase64: true
      }),
      FramedBox,
      LogoRow,
      Link.configure({
        openOnClick: false,
        HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' }
      }),
      CharacterCount,
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
      GhostSuggestion,
      paginationExtension
    ],
    content: initialContent || '',
    editorProps: {
      attributes: {
        class: 'focus:outline-none document-page-editor'
      }
    },
    onUpdate: ({ editor: ed }) => {
      const text = ed.getText()
      const words = text.trim() ? text.trim().split(/\s+/).length : 0
      setContent({
        contentJson: ed.getJSON(),
        contentHtml: ed.getHTML(),
        plainText: text,
        wordCount: words,
        charCount: ed.storage.characterCount.characters()
      })
    },
    onSelectionUpdate: ({ editor: ed }) => {
      const { from, to, empty } = ed.state.selection
      setSelection(empty ? '' : ed.state.doc.textBetween(from, to, ' '))
      updateCurrentPage(ed)
    },
    onCreate: ({ editor: ed }) => {
      const text = ed.getText()
      const words = text.trim() ? text.trim().split(/\s+/).length : 0
      setContent({
        contentJson: ed.getJSON(),
        contentHtml: ed.getHTML(),
        plainText: text,
        wordCount: words,
        charCount: ed.storage.characterCount.characters()
      })
      useDocumentStore.setState({ dirty: false })
      onReady?.(ed)
    }
  })

  useInlineSuggestions(editor)

  useEffect(() => {
    if (!editor) return
    const ext = editor.extensionManager.extensions.find((e) => e.name === 'pagination')
    if (ext) {
      ;(ext.storage as { protectFrontMatter?: boolean }).protectFrontMatter = protectFrontMatter
    }
  }, [editor, protectFrontMatter])

  useEffect(() => {
    if (!editor) return
    const sync = () => {
      const count = paginationKey.getState(editor.state)?.pageCount
      if (count) setPageCount(count)
      updateCurrentPage(editor)
    }
    editor.on('transaction', sync)
    return () => {
      editor.off('transaction', sync)
    }
  }, [editor, updateCurrentPage])

  useEffect(() => {
    if (!editor || !suggestionsEnabled) {
      setSuggestHint(false)
      return
    }
    const check = () => {
      const ghost = editor.view.dom.querySelector('.ghost-suggestion')
      setSuggestHint(Boolean(ghost))
    }
    editor.on('transaction', check)
    return () => {
      editor.off('transaction', check)
    }
  }, [editor, suggestionsEnabled])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey
      if (!mod) return
      if (e.key === '=' || e.key === '+') {
        e.preventDefault()
        setZoom((z) => clampZoom(z + 10))
      } else if (e.key === '-') {
        e.preventDefault()
        setZoom((z) => clampZoom(z - 10))
      } else if (e.key === '0') {
        e.preventDefault()
        setZoom(100)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [clampZoom])

  useImperativeHandle(
    ref,
    () => ({
      editor,
      getJSON: () => editor?.getJSON() ?? null,
      getHTML: () => editor?.getHTML() ?? '',
      getText: () => editor?.getText() ?? '',
      setContent: (content) => {
        editor?.commands.setContent(content || '', false)
        useDocumentStore.setState({ dirty: false })
      }
    }),
    [editor]
  )

  useEffect(() => {
    if (!editor || initialContent === undefined) return
    const current = JSON.stringify(editor.getJSON())
    const next =
      typeof initialContent === 'string' ? initialContent : JSON.stringify(initialContent)
    if (typeof initialContent === 'object' && initialContent && current === next) return
    editor.commands.setContent(initialContent || '', false)
    useDocumentStore.setState({ dirty: false })
  }, [editor, initialContent])

  const scale = zoom / 100
  const isZoomed = zoom !== 100
  const pages = Math.max(1, pageCount)
  const totalHeight = stackHeight(pages)

  return (
    <div className="relative flex h-full min-w-0 flex-1 flex-col bg-[#ebe7e1] dark:bg-[#0f0e0d]">
      <Ribbon editor={editor} />

      <div className="document-canvas relative flex-1 overflow-auto">
        <div
          className="mx-auto flex justify-center px-8 py-10"
          style={{
            minWidth: PAGE_WIDTH * scale + 64
          }}
        >
          <div
            className="relative"
            style={{
              width: PAGE_WIDTH * scale,
              height: totalHeight * scale
            }}
          >
            <div
              className="relative"
              style={{
                width: PAGE_WIDTH,
                height: totalHeight,
                ...(isZoomed
                  ? {
                      transform: `scale(${scale})`,
                      transformOrigin: 'top left'
                    }
                  : {})
              }}
            >
              {/* Stacked A4 sheets */}
              {Array.from({ length: pages }, (_, i) => (
                <div
                  key={i}
                  className="document-page pointer-events-none absolute left-0"
                  style={{
                    top: i * (PAGE_HEIGHT + PAGE_GAP),
                    width: PAGE_WIDTH,
                    height: PAGE_HEIGHT
                  }}
                  aria-hidden
                />
              ))}

              {/* Continuous editor over the sheets */}
              <div className="relative z-10" style={{ minHeight: totalHeight }}>
                <EditorContent editor={editor} />
                {editor && <SelectionMenu editor={editor} />}
              </div>
            </div>
          </div>
        </div>
      </div>

      <StatusBar
        wordCount={wordCount}
        charCount={charCount}
        zoom={zoom}
        onZoomChange={(z) => setZoom(clampZoom(z))}
        suggestHint={suggestHint}
        suggestionsEnabled={suggestionsEnabled}
        currentPage={currentPage}
        pageCount={pages}
      />
    </div>
  )
})
