import { Extension } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet, EditorView } from '@tiptap/pm/view'
import { PAGE_GAP, PAGE_HEIGHT } from '../pageLayout'

export const paginationKey = new PluginKey<{
  decorations: DecorationSet
  pageCount: number
}>('pagination')

function createBreakEl(pageNumber: number): HTMLElement {
  const el = document.createElement('div')
  el.className = 'pm-page-break'
  el.contentEditable = 'false'
  el.setAttribute('data-page', String(pageNumber))
  el.innerHTML = `<span class="pm-page-break-label">Page ${pageNumber}</span>`
  return el
}

/** Y within the editor, ignoring page-break spacer heights above this point. */
function logicalYAtPos(view: EditorView, pos: number): number {
  const p = Math.max(0, Math.min(pos, view.state.doc.content.size))
  const coords = view.coordsAtPos(p)
  const domRect = view.dom.getBoundingClientRect()
  const visualY = coords.top - domRect.top

  let gapsBefore = 0
  view.dom.querySelectorAll('.pm-page-break').forEach((node) => {
    const r = (node as HTMLElement).getBoundingClientRect()
    if (r.top + 1 < coords.top) gapsBefore += PAGE_GAP
  })
  return visualY - gapsBefore
}

function contentLogicalBottom(view: EditorView): number {
  const dom = view.dom as HTMLElement
  const blocks = Array.from(dom.children).filter(
    (el): el is HTMLElement =>
      el instanceof HTMLElement && !el.classList.contains('pm-page-break')
  )
  if (blocks.length === 0) return 0

  let gapsTotal = 0
  dom.querySelectorAll('.pm-page-break').forEach(() => {
    gapsTotal += PAGE_GAP
  })

  const last = blocks[blocks.length - 1]
  const fromDom = last.offsetTop + last.offsetHeight - gapsTotal

  let fromPos = 0
  try {
    fromPos = logicalYAtPos(view, view.state.doc.content.size)
  } catch {
    fromPos = 0
  }

  return Math.max(fromDom, fromPos, 0)
}

/**
 * Binary-search the document position whose logical Y is at/after targetY.
 * Returns -1 if content does not reach that Y.
 */
function findPosAtLogicalY(view: EditorView, targetY: number): number {
  const max = view.state.doc.content.size
  if (max <= 0) return -1

  let endY = 0
  try {
    endY = logicalYAtPos(view, max)
  } catch {
    return -1
  }
  if (endY < targetY - 2) return -1

  let lo = 0
  let hi = max
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    let y = 0
    try {
      y = logicalYAtPos(view, mid)
    } catch {
      hi = mid
      continue
    }
    if (y < targetY) lo = mid + 1
    else hi = mid
  }

  return snapBreakPos(view, lo)
}

/** Prefer breaking on whitespace / block boundaries; never at doc start. */
function snapBreakPos(view: EditorView, pos: number): number {
  const max = view.state.doc.content.size
  if (max <= 1) return -1
  pos = Math.max(1, Math.min(pos, max))

  try {
    const $pos = view.state.doc.resolve(pos)

    if ($pos.parent.isTextblock) {
      const parentStart = $pos.start()
      const offset = pos - parentStart
      const text = $pos.parent.textContent || ''

      for (let i = offset; i > Math.max(0, offset - 48); i--) {
        if (i > 0 && /\s/.test(text[i - 1] || '')) {
          const snapped = parentStart + i
          return snapped <= 0 ? -1 : snapped
        }
      }

      // Near the start of a block → break before the whole block
      if (offset <= 12 && $pos.depth >= 1) {
        const before = $pos.before($pos.depth)
        return before <= 0 ? -1 : before
      }
    }

    return pos <= 0 ? -1 : pos
  } catch {
    return pos <= 0 ? -1 : pos
  }
}

function decorationsCloseEnough(a: DecorationSet, b: DecorationSet): boolean {
  const aa = a.find()
  const bb = b.find()
  if (aa.length !== bb.length) return false
  return aa.every((d, i) => Math.abs(d.from - bb[i].from) <= 12 && d.spec.key === bb[i].spec.key)
}

function frontMatterMinPos(view: EditorView, blockCount: number): number {
  if (blockCount <= 0) return 1
  let pos = 1
  let seen = 0
  view.state.doc.forEach((node, offset) => {
    if (seen < blockCount) {
      pos = offset + node.nodeSize
      seen++
    }
  })
  return Math.max(1, pos)
}

function buildDecorations(
  view: EditorView,
  options: { protectFrontMatter?: boolean; frontMatterBlockCount?: number }
): { set: DecorationSet; pageCount: number } {
  const bottom = contentLogicalBottom(view)
  if (bottom <= 0) {
    return { set: DecorationSet.empty, pageCount: 1 }
  }

  // Cover / front-matter: avoid premature Page 1→2 split.
  // Plan: do not insert breaks until content exceeds ~0.85× page when protecting
  // short covers; also require clear overflow past one page before first break.
  if (options.protectFrontMatter) {
    if (bottom <= PAGE_HEIGHT * 0.85) {
      return { set: DecorationSet.empty, pageCount: 1 }
    }
    if (bottom <= PAGE_HEIGHT * 1.08) {
      return { set: DecorationSet.empty, pageCount: 1 }
    }
  }

  const neededBreaks = Math.min(40, Math.max(0, Math.ceil(bottom / PAGE_HEIGHT) - 1))
  const decos: Decoration[] = []
  const used = new Set<number>()
  const minPos = options.protectFrontMatter
    ? frontMatterMinPos(view, options.frontMatterBlockCount ?? 12)
    : 1

  for (let i = 1; i <= neededBreaks; i++) {
    const targetY = i * PAGE_HEIGHT
    let pos = findPosAtLogicalY(view, targetY)
    if (pos < minPos) continue

    if (options.protectFrontMatter && i === 1) {
      try {
        const $pos = view.state.doc.resolve(pos)
        if ($pos.parent.isTextblock && $pos.depth >= 1) {
          const before = $pos.before($pos.depth)
          if (before >= minPos) pos = before
        }
      } catch {
        /* keep pos */
      }
    }

    let guard = 0
    while (used.has(pos) && pos < view.state.doc.content.size && guard < 20) {
      pos += 1
      guard++
    }
    if (pos < minPos || used.has(pos)) continue
    used.add(pos)

    const pageNumber = i + 1
    decos.push(
      Decoration.widget(pos, () => createBreakEl(pageNumber), {
        side: -1,
        key: `page-break-${i}`
      })
    )
  }

  const pageCount = Math.max(1, Math.ceil(bottom / PAGE_HEIGHT), decos.length + 1)

  return {
    set: DecorationSet.create(view.state.doc, decos),
    pageCount
  }
}

export interface PaginationOptions {
  onPageCount?: (count: number) => void
  protectFrontMatter?: boolean
  frontMatterBlockCount?: number
}

export const Pagination = Extension.create<PaginationOptions>({
  name: 'pagination',

  addOptions() {
    return {
      onPageCount: undefined,
      protectFrontMatter: false,
      frontMatterBlockCount: 12
    }
  },

  addStorage() {
    return {
      protectFrontMatter: false as boolean
    }
  },

  onCreate() {
    this.storage.protectFrontMatter = Boolean(this.options.protectFrontMatter)
  },

  addProseMirrorPlugins() {
    const onPageCount = this.options.onPageCount
    const getOpts = (): { protectFrontMatter: boolean; frontMatterBlockCount: number } => ({
      protectFrontMatter:
        Boolean(this.storage.protectFrontMatter) || Boolean(this.options.protectFrontMatter),
      frontMatterBlockCount: this.options.frontMatterBlockCount ?? 12
    })

    return [
      new Plugin({
        key: paginationKey,
        state: {
          init: () => ({ decorations: DecorationSet.empty, pageCount: 1 }),
          apply(tr, prev) {
            const meta = tr.getMeta(paginationKey) as
              | { decorations: DecorationSet; pageCount: number }
              | undefined
            if (meta) return meta
            if (tr.docChanged) {
              return {
                decorations: prev.decorations.map(tr.mapping, tr.doc),
                pageCount: prev.pageCount
              }
            }
            return prev
          }
        },
        props: {
          decorations(state) {
            return paginationKey.getState(state)?.decorations ?? DecorationSet.empty
          }
        },
        view(editorView) {
          let frame = 0
          let lastCount = 1
          let scheduled = false

          const refresh = () => {
            if (scheduled) return
            scheduled = true
            cancelAnimationFrame(frame)
            frame = requestAnimationFrame(() => {
              scheduled = false
              const next = buildDecorations(editorView, getOpts())
              const prev = paginationKey.getState(editorView.state)
              if (
                prev &&
                decorationsCloseEnough(prev.decorations, next.set) &&
                prev.pageCount === next.pageCount
              ) {
                return
              }
              editorView.dispatch(
                editorView.state.tr.setMeta(paginationKey, {
                  decorations: next.set,
                  pageCount: next.pageCount
                })
              )
              if (next.pageCount !== lastCount) {
                lastCount = next.pageCount
                onPageCount?.(next.pageCount)
              }
              requestAnimationFrame(() => {
                const again = buildDecorations(editorView, getOpts())
                const cur = paginationKey.getState(editorView.state)
                if (
                  cur &&
                  (!decorationsCloseEnough(cur.decorations, again.set) ||
                    cur.pageCount !== again.pageCount)
                ) {
                  editorView.dispatch(
                    editorView.state.tr.setMeta(paginationKey, {
                      decorations: again.set,
                      pageCount: again.pageCount
                    })
                  )
                  if (again.pageCount !== lastCount) {
                    lastCount = again.pageCount
                    onPageCount?.(again.pageCount)
                  }
                }
              })
            })
          }

          const ro = new ResizeObserver(() => refresh())
          ro.observe(editorView.dom)
          refresh()

          return {
            update(view, prevState) {
              if (view.state.doc !== prevState.doc) refresh()
            },
            destroy() {
              cancelAnimationFrame(frame)
              ro.disconnect()
            }
          }
        }
      })
    ]
  }
})
