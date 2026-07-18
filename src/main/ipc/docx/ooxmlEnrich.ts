import JSZip from 'jszip'
import {
  BorderSpec,
  emuToPx,
  halfPointsToPt,
  mapJcToAlign,
  mapWordBorderStyle,
  normalizeWordColor,
  ParaAlign,
  twipsToPt
} from './ooxmlHelpers'

export interface RunMeta {
  text: string
  color?: string
  fontSizePt?: number
  fontFamily?: string
  backgroundColor?: string
  bold?: boolean
  italic?: boolean
}

export interface ParaMeta {
  align?: ParaAlign
  marginTopPt?: number
  marginBottomPt?: number
  marginLeftPt?: number
  marginRightPt?: number
  textIndentPt?: number
  lineHeight?: string
  color?: string
  fontSizePt?: number
  fontFamily?: string
  bold?: boolean
  border?: BorderSpec
  text: string
  runs: RunMeta[]
}

export interface ImageMeta {
  widthPx?: number
  heightPx?: number
}

export interface OoxmlDocMeta {
  paragraphs: ParaMeta[]
  images: ImageMeta[]
}

function localName(name: string): string {
  const i = name.indexOf(':')
  return i >= 0 ? name.slice(i + 1) : name
}

function attr(el: Element, ...names: string[]): string | undefined {
  for (const n of names) {
    const v = el.getAttribute(n) ?? el.getAttribute(n.includes(':') ? n : `w:${n}`)
    if (v) return v
  }
  // try any attribute ending with name
  for (const a of Array.from(el.attributes)) {
    if (names.some((n) => localName(a.name) === localName(n))) return a.value
  }
  return undefined
}

function childrenByLocal(el: Element, name: string): Element[] {
  return Array.from(el.children).filter((c) => localName(c.tagName) === name)
}

function firstByLocal(el: Element, name: string): Element | undefined {
  return childrenByLocal(el, name)[0]
}

interface RunFormatting {
  color?: string
  fontSizePt?: number
  fontFamily?: string
  backgroundColor?: string
  bold?: boolean
  italic?: boolean
}

interface ParagraphFormatting {
  align?: ParaAlign
  marginTopPt?: number
  marginBottomPt?: number
  marginLeftPt?: number
  marginRightPt?: number
  textIndentPt?: number
  lineHeight?: string
}

interface WordStyle {
  basedOn?: string
  paragraph: ParagraphFormatting
  run: RunFormatting
}

interface FormattingContext {
  defaultParagraph: ParagraphFormatting
  defaultRun: RunFormatting
  styles: Map<string, WordStyle>
  themeColors: Map<string, string>
  themeFonts: Map<string, string>
}

function themeColor(el: Element | undefined, context: FormattingContext): string | undefined {
  if (!el) return undefined
  const direct = normalizeWordColor(attr(el, 'w:val', 'val'))
  if (direct) return direct
  const key = attr(el, 'w:themeColor', 'themeColor')
  return key ? context.themeColors.get(key) : undefined
}

function parseRunFormatting(rPr: Element | undefined, context: FormattingContext): RunFormatting {
  if (!rPr) return {}
  const colorEl = firstByLocal(rPr, 'color')
  const szEl = firstByLocal(rPr, 'sz')
  const fonts = firstByLocal(rPr, 'rFonts')
  const highlight = firstByLocal(rPr, 'highlight')
  const shading = firstByLocal(rPr, 'shd')
  const highlightNames: Record<string, string> = {
    black: '#000000',
    blue: '#0000FF',
    cyan: '#00FFFF',
    green: '#00FF00',
    magenta: '#FF00FF',
    red: '#FF0000',
    yellow: '#FFFF00',
    white: '#FFFFFF',
    darkBlue: '#000080',
    darkCyan: '#008080',
    darkGreen: '#008000',
    darkMagenta: '#800080',
    darkRed: '#800000',
    darkYellow: '#808000',
    darkGray: '#808080',
    lightGray: '#C0C0C0'
  }
  const highlightValue = highlight ? attr(highlight, 'w:val', 'val') : undefined

  return {
    color: themeColor(colorEl, context),
    fontSizePt: halfPointsToPt(szEl ? attr(szEl, 'w:val', 'val') : undefined),
    fontFamily: fonts
      ? attr(fonts, 'w:ascii', 'ascii') ||
        attr(fonts, 'w:hAnsi', 'hAnsi') ||
        attr(fonts, 'w:cs', 'cs') ||
        attr(fonts, 'w:eastAsia', 'eastAsia') ||
        context.themeFonts.get(attr(fonts, 'w:asciiTheme', 'asciiTheme') || '') ||
        context.themeFonts.get(attr(fonts, 'w:hAnsiTheme', 'hAnsiTheme') || '') ||
        context.themeFonts.get(attr(fonts, 'w:eastAsiaTheme', 'eastAsiaTheme') || '')
      : undefined,
    backgroundColor:
      (highlightValue && highlightNames[highlightValue]) ||
      themeColor(shading, context) ||
      normalizeWordColor(shading ? attr(shading, 'w:fill', 'fill') : undefined),
    bold: childrenByLocal(rPr, 'b').length
      ? attr(firstByLocal(rPr, 'b')!, 'w:val', 'val') !== '0'
      : undefined,
    italic: childrenByLocal(rPr, 'i').length
      ? attr(firstByLocal(rPr, 'i')!, 'w:val', 'val') !== '0'
      : undefined
  }
}

function mergeRunFormatting(...parts: RunFormatting[]): RunFormatting {
  return Object.assign(
    {},
    ...parts.map((part) =>
      Object.fromEntries(Object.entries(part).filter(([, value]) => value !== undefined))
    )
  )
}

function parseParagraphFormatting(pPr: Element | undefined): ParagraphFormatting {
  if (!pPr) return {}
  const jc = firstByLocal(pPr, 'jc')
  const spacing = firstByLocal(pPr, 'spacing')
  const indent = firstByLocal(pPr, 'ind')
  const lineValue = spacing ? attr(spacing, 'w:line', 'line') : undefined
  const lineRule = spacing ? attr(spacing, 'w:lineRule', 'lineRule') : undefined
  const lineNumber = lineValue ? parseInt(lineValue, 10) : NaN
  return {
    align: mapJcToAlign(jc ? attr(jc, 'w:val', 'val') : undefined),
    marginTopPt: spacing ? twipsToPt(attr(spacing, 'w:before', 'before')) : undefined,
    marginBottomPt: spacing ? twipsToPt(attr(spacing, 'w:after', 'after')) : undefined,
    marginLeftPt: indent
      ? twipsToPt(attr(indent, 'w:left', 'left', 'w:start', 'start'))
      : undefined,
    marginRightPt: indent ? twipsToPt(attr(indent, 'w:right', 'right', 'w:end', 'end')) : undefined,
    textIndentPt: indent
      ? (twipsToPt(attr(indent, 'w:firstLine', 'firstLine')) ??
        (() => {
          const hanging = twipsToPt(attr(indent, 'w:hanging', 'hanging'))
          return hanging == null ? undefined : -hanging
        })())
      : undefined,
    lineHeight:
      Number.isFinite(lineNumber) && lineNumber > 0
        ? lineRule === 'auto' || !lineRule
          ? String(lineNumber / 240)
          : `${lineNumber / 20}pt`
        : undefined
  }
}

function resolveStyle(
  id: string | undefined,
  context: FormattingContext,
  seen = new Set<string>()
): WordStyle | undefined {
  if (!id || seen.has(id)) return undefined
  const style = context.styles.get(id)
  if (!style) return undefined
  seen.add(id)
  const base = resolveStyle(style.basedOn, context, seen)
  return {
    paragraph: { ...base?.paragraph, ...style.paragraph },
    run: mergeRunFormatting(base?.run || {}, style.run)
  }
}

function parseRun(
  r: Element,
  context: FormattingContext,
  inherited: RunFormatting
): RunMeta | null {
  const tEl = firstByLocal(r, 't')
  const text = tEl ? tEl.textContent || '' : ''
  // include breaks as newline markers so empty-ish runs still count
  const hasBreak = childrenByLocal(r, 'br').length > 0 || childrenByLocal(r, 'cr').length > 0
  if (!text && !hasBreak) {
    // drawing-only run
    if (r.getElementsByTagNameNS('*', 'drawing').length || childrenByLocal(r, 'drawing').length) {
      return null
    }
    return null
  }

  const rPr = firstByLocal(r, 'rPr')
  const runStyleId = rPr ? attr(firstByLocal(rPr, 'rStyle') || rPr, 'w:val', 'val') : undefined
  const runStyle = resolveStyle(runStyleId, context)?.run || {}
  const formatting = mergeRunFormatting(
    context.defaultRun,
    inherited,
    runStyle,
    parseRunFormatting(rPr, context)
  )

  return {
    text: text + (hasBreak ? '\n' : ''),
    ...formatting
  }
}

function parseParagraphBorder(pPr: Element | undefined): BorderSpec | undefined {
  if (!pPr) return undefined
  const pBdr = firstByLocal(pPr, 'pBdr')
  if (!pBdr) return undefined

  // Prefer top/left as representative; require at least one side
  const sides = ['top', 'left', 'bottom', 'right']
    .map((s) => firstByLocal(pBdr, s))
    .filter(Boolean) as Element[]
  if (!sides.length) return undefined

  const side = sides[0]
  const color = normalizeWordColor(attr(side, 'w:color', 'color')) || '#228B22'
  const sz = parseInt(attr(side, 'w:sz', 'sz') || '8', 10) // eighths of a point
  const widthPx = Math.max(1, Math.round((Number.isFinite(sz) ? sz : 8) / 8))
  const style = mapWordBorderStyle(attr(side, 'w:val', 'val'))
  return { color, widthPx, style }
}

function parseParagraph(p: Element, context: FormattingContext): ParaMeta {
  const pPr = firstByLocal(p, 'pPr')
  const styleId = pPr ? attr(firstByLocal(pPr, 'pStyle') || pPr, 'w:val', 'val') : undefined
  const paragraphStyle = resolveStyle(styleId, context)
  const paragraphFormatting = {
    ...context.defaultParagraph,
    ...paragraphStyle?.paragraph,
    ...parseParagraphFormatting(pPr)
  }
  const inheritedRun = mergeRunFormatting(context.defaultRun, paragraphStyle?.run || {})

  const runs: RunMeta[] = []
  for (const child of Array.from(p.children)) {
    const name = localName(child.tagName)
    if (name === 'r') {
      const run = parseRun(child, context, inheritedRun)
      if (run) runs.push(run)
    } else if (name === 'hyperlink') {
      for (const r of childrenByLocal(child, 'r')) {
        const run = parseRun(r, context, inheritedRun)
        if (run) runs.push(run)
      }
    }
  }

  const text = runs.map((r) => r.text).join('')
  const colored = runs.map((r) => r.color).filter(Boolean) as string[]
  const sizes = runs.map((r) => r.fontSizePt).filter((n): n is number => n != null)
  const fonts = runs.map((r) => r.fontFamily).filter(Boolean) as string[]
  const uniformSize =
    sizes.length && sizes.length === runs.length && sizes.every((n) => n === sizes[0])
  const uniformFont =
    fonts.length && fonts.length === runs.length && fonts.every((f) => f === fonts[0])

  const dominantColor =
    colored.length && colored.every((c) => c === colored[0])
      ? colored[0]
      : colored.find((c) => c && c.toUpperCase() !== '#000000')

  return {
    ...paragraphFormatting,
    color: dominantColor,
    fontSizePt: uniformSize ? sizes[0] : undefined,
    fontFamily: uniformFont ? fonts[0] : undefined,
    bold: runs.length > 0 && runs.every((r) => r.bold),
    border: parseParagraphBorder(pPr),
    text,
    runs
  }
}

function parseImages(doc: XmlLikeDocument): ImageMeta[] {
  const images: ImageMeta[] = []
  const drawings = Array.from(doc.getElementsByTagNameNS('*', 'drawing'))
  for (const drawing of drawings) {
    const hasImage = Array.from(drawing.getElementsByTagNameNS('*', 'blip')).some(
      (node) => localName(node.tagName) === 'blip'
    )
    if (!hasImage) continue
    const ext = Array.from(drawing.getElementsByTagNameNS('*', 'extent')).find(
      (node) => localName(node.tagName) === 'extent'
    )
    if (!ext) continue
    const cx = attr(ext, 'cx')
    const cy = attr(ext, 'cy')
    const widthPx = emuToPx(cx)
    const heightPx = emuToPx(cy)
    if (widthPx || heightPx) images.push({ widthPx, heightPx })
  }
  // Older VML documents may not use w:drawing.
  if (!images.length) {
    for (const shape of Array.from(doc.getElementsByTagNameNS('*', 'shape'))) {
      const ext = Array.from(shape.getElementsByTagNameNS('*', 'ext'))[0]
      if (!ext) continue
      const cx = attr(ext, 'cx')
      const cy = attr(ext, 'cy')
      if (!cx) continue
      images.push({ widthPx: emuToPx(cx), heightPx: emuToPx(cy) })
    }
  }
  return images
}

interface XmlLikeDocument {
  getElementsByTagNameNS(ns: string, name: string): ArrayLike<Element>
}

function parseThemeColors(doc: XmlLikeDocument | undefined): Map<string, string> {
  const colors = new Map<string, string>()
  if (!doc) return colors
  const schemes = Array.from(doc.getElementsByTagNameNS('*', 'clrScheme'))
  const scheme = schemes[0]
  if (!scheme) return colors
  for (const entry of Array.from(scheme.children)) {
    const valueNode = Array.from(entry.children)[0]
    if (!valueNode) continue
    const value = attr(valueNode, 'val') || attr(valueNode, 'lastClr')
    const color = normalizeWordColor(value)
    if (color) colors.set(localName(entry.tagName), color)
  }
  if (colors.has('dk1')) colors.set('text1', colors.get('dk1')!)
  if (colors.has('dk2')) colors.set('text2', colors.get('dk2')!)
  if (colors.has('lt1')) colors.set('background1', colors.get('lt1')!)
  if (colors.has('lt2')) colors.set('background2', colors.get('lt2')!)
  return colors
}

function parseThemeFonts(doc: XmlLikeDocument | undefined): Map<string, string> {
  const fonts = new Map<string, string>()
  if (!doc) return fonts
  const fontScheme = Array.from(doc.getElementsByTagNameNS('*', 'fontScheme'))[0]
  if (!fontScheme) return fonts
  for (const family of ['majorFont', 'minorFont']) {
    const node = Array.from(fontScheme.getElementsByTagNameNS('*', family))[0]
    if (!node) continue
    const prefix = family === 'majorFont' ? 'major' : 'minor'
    const latin = Array.from(node.getElementsByTagNameNS('*', 'latin'))[0]
    const eastAsia = Array.from(node.getElementsByTagNameNS('*', 'ea'))[0]
    const complex = Array.from(node.getElementsByTagNameNS('*', 'cs'))[0]
    const latinFace = latin ? attr(latin, 'typeface') : undefined
    const eastAsiaFace = eastAsia ? attr(eastAsia, 'typeface') : undefined
    const complexFace = complex ? attr(complex, 'typeface') : undefined
    if (latinFace) {
      fonts.set(`${prefix}Ascii`, latinFace)
      fonts.set(`${prefix}HAnsi`, latinFace)
    }
    if (eastAsiaFace) fonts.set(`${prefix}EastAsia`, eastAsiaFace)
    if (complexFace) fonts.set(`${prefix}Bidi`, complexFace)
  }
  return fonts
}

function parseFormattingContext(
  stylesDoc: XmlLikeDocument | undefined,
  themeColors: Map<string, string>,
  themeFonts: Map<string, string>
): FormattingContext {
  const context: FormattingContext = {
    defaultParagraph: {},
    defaultRun: {},
    styles: new Map(),
    themeColors,
    themeFonts
  }
  if (!stylesDoc) return context

  const docDefaults = Array.from(stylesDoc.getElementsByTagNameNS('*', 'docDefaults'))[0]
  if (docDefaults) {
    const pPr = Array.from(docDefaults.getElementsByTagNameNS('*', 'pPr'))[0]
    const rPr = Array.from(docDefaults.getElementsByTagNameNS('*', 'rPr'))[0]
    context.defaultParagraph = parseParagraphFormatting(pPr)
    context.defaultRun = parseRunFormatting(rPr, context)
  }

  for (const styleEl of Array.from(stylesDoc.getElementsByTagNameNS('*', 'style'))) {
    if (localName(styleEl.tagName) !== 'style') continue
    const id = attr(styleEl, 'w:styleId', 'styleId')
    if (!id) continue
    const basedOnEl = firstByLocal(styleEl, 'basedOn')
    context.styles.set(id, {
      basedOn: basedOnEl ? attr(basedOnEl, 'w:val', 'val') : undefined,
      paragraph: parseParagraphFormatting(firstByLocal(styleEl, 'pPr')),
      run: parseRunFormatting(firstByLocal(styleEl, 'rPr'), context)
    })
  }
  return context
}

function findBody(doc: XmlLikeDocument): Element | null {
  const bodies = doc.getElementsByTagNameNS('*', 'body')
  for (const b of Array.from(bodies)) {
    if (localName(b.tagName) === 'body') return b
  }
  return null
}

export async function extractOoxmlMeta(docxBuffer: Buffer): Promise<OoxmlDocMeta> {
  const zip = await JSZip.loadAsync(docxBuffer)
  const xmlFile = zip.file('word/document.xml')
  if (!xmlFile) {
    return { paragraphs: [], images: [] }
  }

  const xml = await xmlFile.async('text')
  // DOMParser is available in Electron main via linkedom or we use a simple regex fallback.
  // Prefer @xmldom/xmldom if available; otherwise use regex-light parser via DOMParser from undici...
  // Node 22 doesn't have DOMParser. Use @xmldom/xmldom.
  const { DOMParser } = await import('@xmldom/xmldom')
  const doc = new DOMParser().parseFromString(xml, 'text/xml') as unknown as XmlLikeDocument & {
    // body children iteration
  }
  const stylesXml = await zip.file('word/styles.xml')?.async('text')
  const themeXml = await zip.file('word/theme/theme1.xml')?.async('text')
  const stylesDoc = stylesXml
    ? (new DOMParser().parseFromString(stylesXml, 'text/xml') as unknown as XmlLikeDocument)
    : undefined
  const themeDoc = themeXml
    ? (new DOMParser().parseFromString(themeXml, 'text/xml') as unknown as XmlLikeDocument)
    : undefined
  const context = parseFormattingContext(
    stylesDoc,
    parseThemeColors(themeDoc),
    parseThemeFonts(themeDoc)
  )
  const body = findBody(doc) as (Element & { childNodes: NodeListOf<ChildNode> }) | null
  if (!body) return { paragraphs: [], images: parseImages(doc) }

  const paragraphs: ParaMeta[] = []

  const pushParagraphsFrom = (root: Element) => {
    for (const child of Array.from(root.childNodes)) {
      if (child.nodeType !== 1) continue
      const el = child as Element
      const name = localName(el.tagName)
      if (name === 'p') {
        paragraphs.push(parseParagraph(el, context))
        // Text boxes nested in drawings inside this paragraph
        const boxes = Array.from(el.getElementsByTagNameNS('*', 'txbxContent')).filter(
          (n) => localName(n.tagName) === 'txbxContent'
        )
        for (const box of boxes) {
          const ps = Array.from(box.getElementsByTagNameNS('*', 'p')).filter(
            (p) => localName(p.tagName) === 'p'
          )
          for (const p of ps) paragraphs.push(parseParagraph(p, context))
        }
      } else if (name === 'tbl') {
        const ps = Array.from(el.getElementsByTagNameNS('*', 'p')).filter(
          (p) => localName(p.tagName) === 'p'
        )
        for (const p of ps) paragraphs.push(parseParagraph(p, context))
      }
    }
  }

  pushParagraphsFrom(body)

  return { paragraphs, images: parseImages(doc) }
}
