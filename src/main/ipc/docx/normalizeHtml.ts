import { BorderSpec, mergeStyles, ParaAlign } from './ooxmlHelpers'
import type { ImageMeta, ParaMeta } from './ooxmlEnrich'

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** Collapse whitespace for fuzzy paragraph matching. */
export function normalizeMatchText(s: string): string {
  return s
    .replace(/<[^>]+>/g, ' ')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

function isUsefulColor(color: string | undefined): color is string {
  if (!color) return false
  const c = color.replace('#', '').toUpperCase()
  return c !== 'AUTO'
}

function fontFamilyCss(fontFamily: string): string {
  const family = fontFamily.replace(/['"\\]/g, '')
  const normalized = family.toLowerCase()
  const fallback =
    normalized.includes('sans') || /arial|calibri|aptos|helvetica|verdana|tahoma/.test(normalized)
      ? 'Arial, sans-serif'
      : normalized.includes('mono') || /courier|consolas/.test(normalized)
        ? 'monospace'
        : "'Times New Roman', serif"
  return `'${family}', ${fallback}`
}

function styleFromPara(meta: ParaMeta): string {
  const parts: string[] = []
  if (meta.align) parts.push(`text-align: ${meta.align}`)
  if (meta.marginTopPt != null) parts.push(`margin-top: ${meta.marginTopPt}pt`)
  if (meta.marginBottomPt != null) parts.push(`margin-bottom: ${meta.marginBottomPt}pt`)
  if (meta.marginLeftPt != null) parts.push(`margin-left: ${meta.marginLeftPt}pt`)
  if (meta.marginRightPt != null) parts.push(`margin-right: ${meta.marginRightPt}pt`)
  if (meta.textIndentPt != null) parts.push(`text-indent: ${meta.textIndentPt}pt`)
  if (meta.lineHeight) parts.push(`line-height: ${meta.lineHeight}`)
  if (isUsefulColor(meta.color)) parts.push(`color: ${meta.color}`)
  if (meta.fontSizePt != null) parts.push(`font-size: ${meta.fontSizePt}pt`)
  // Use single quotes — double quotes break style="..." attributes
  if (meta.fontFamily) {
    parts.push(`font-family: ${fontFamilyCss(meta.fontFamily)}`)
  }
  return parts.join('; ')
}

function framedAttrs(border: BorderSpec): string {
  return [
    `data-framed-box="true"`,
    `data-border-color="${escapeHtml(border.color)}"`,
    `data-border-width="${border.widthPx}"`,
    `data-border-style="${border.style}"`,
    `style="border: ${border.widthPx}px ${border.style} ${border.color}; padding: 12px 16px; margin: 8px auto; max-width: 92%;"`
  ].join(' ')
}

function buildParaIndex(paragraphs: ParaMeta[]): {
  byExact: Map<string, number[]>
  withText: Array<{ i: number; text: string }>
} {
  const byExact = new Map<string, number[]>()
  const withText: Array<{ i: number; text: string }> = []
  paragraphs.forEach((p, i) => {
    const t = normalizeMatchText(p.text)
    if (!t) return
    withText.push({ i, text: t })
    const list = byExact.get(t) || []
    list.push(i)
    byExact.set(t, list)
  })
  return { byExact, withText }
}

function findMetaForHtml(
  paragraphs: ParaMeta[],
  index: ReturnType<typeof buildParaIndex>,
  innerHtml: string,
  used: Set<number>
): ParaMeta | undefined {
  const text = normalizeMatchText(innerHtml)
  const hasImg = /<img\b/i.test(innerHtml)

  if (!text) {
    // Image-only / empty lines: consume next unused centered empty OOXML para
    if (hasImg || !innerHtml.replace(/<br\s*\/?>/gi, '').trim()) {
      for (let i = 0; i < paragraphs.length; i++) {
        if (used.has(i)) continue
        const p = paragraphs[i]
        if (p.align === 'center' && !normalizeMatchText(p.text)) {
          used.add(i)
          return p
        }
      }
      if (hasImg) {
        return { align: 'center', text: '', runs: [] }
      }
    }
    return undefined
  }

  const exactList = index.byExact.get(text)
  if (exactList) {
    for (const i of exactList) {
      if (!used.has(i)) {
        used.add(i)
        return paragraphs[i]
      }
    }
  }

  if (text.length < 8) return undefined

  let best: { i: number; score: number } | null = null
  for (const { i, text: pt } of index.withText) {
    if (used.has(i) || pt.length < 8) continue
    if (text.includes(pt) || pt.includes(text)) {
      const score = Math.min(pt.length, text.length)
      if (!best || score > best.score) best = { i, score }
    }
  }
  if (best && best.score >= 12) {
    used.add(best.i)
    return paragraphs[best.i]
  }
  return undefined
}

/**
 * Inject OOXML paragraph/image styles into mammoth HTML so TipTap keeps alignment, color, size.
 */
export function enrichMammothHtml(
  html: string,
  paragraphs: ParaMeta[],
  images: ImageMeta[]
): string {
  let imgIdx = 0
  const usedParas = new Set<number>()
  const paraIndex = buildParaIndex(paragraphs)

  // Fix self-closing imgs and apply widths — never leave a `/` before new attrs
  let out = html.replace(/<img\b([^>]*)\/?\s*>/gi, (_full, rawAttrs: string) => {
    let attrs = String(rawAttrs)
      .replace(/\/\s*$/, '')
      .trim()
    const meta = images[imgIdx++]
    if (meta?.widthPx) {
      const w = meta.widthPx
      const h = meta.heightPx
      if (!/\bwidth\s*=/i.test(attrs)) attrs += ` width="${w}"`
      if (h && !/\bheight\s*=/i.test(attrs)) attrs += ` height="${h}"`
      const styleExtra = `width: ${w}px; max-width: 100%; height: auto;`
      if (/\bstyle\s*=\s*"/i.test(attrs)) {
        attrs = attrs.replace(/\bstyle\s*=\s*"([^"]*)"/i, (_m, s: string) => {
          return `style="${mergeStyles(s, styleExtra)}"`
        })
      } else {
        attrs += ` style="${styleExtra}"`
      }
    }
    return `<img ${attrs}>`
  })

  out = out.replace(/<(p|h[1-6]|li)\b([^>]*)>([\s\S]*?)<\/\1>/gi, (full, tag, attrs, inner) => {
    const meta = findMetaForHtml(paragraphs, paraIndex, inner, usedParas)
    if (!meta) return full

    const style = styleFromPara(meta)
    let nextAttrs = attrs as string

    // TipTap-friendly data attribute (survives even if style merge fails)
    if (meta.align && !/\bdata-text-align\s*=/i.test(nextAttrs)) {
      nextAttrs += ` data-text-align="${meta.align}"`
    }

    if (/\bstyle\s*=\s*"/i.test(nextAttrs)) {
      nextAttrs = nextAttrs.replace(/\bstyle\s*=\s*"([^"]*)"/i, (_m: string, s: string) => {
        return `style="${mergeStyles(s, style)}"`
      })
    } else if (style) {
      nextAttrs += ` style="${style}"`
    }

    const runSignatures = new Set(
      meta.runs.map((r) =>
        [
          r.color || '',
          r.fontSizePt || '',
          r.fontFamily || '',
          r.backgroundColor || '',
          r.bold ? 'b' : '',
          r.italic ? 'i' : ''
        ].join('|')
      )
    )
    const hasMixedFormatting = meta.runs.length > 1 && runSignatures.size > 1
    let nextInner = inner as string

    if (
      !hasMixedFormatting &&
      isUsefulColor(meta.color) &&
      !/<span\b[^>]*style\s*=/i.test(nextInner)
    ) {
      const spanStyle = [
        `color: ${meta.color}`,
        meta.fontSizePt != null ? `font-size: ${meta.fontSizePt}pt` : '',
        meta.fontFamily ? `font-family: ${fontFamilyCss(meta.fontFamily)}` : ''
      ]
        .filter(Boolean)
        .join('; ')
      // Wrap even when strong/em present — TipTap keeps marks inside colored span
      nextInner = `<span style="${spanStyle}">${nextInner}</span>`
    } else if (
      !hasMixedFormatting &&
      (meta.fontSizePt != null || meta.fontFamily) &&
      !/<span\b[^>]*style\s*=/i.test(nextInner)
    ) {
      const spanStyle = [
        meta.fontSizePt != null ? `font-size: ${meta.fontSizePt}pt` : '',
        meta.fontFamily ? `font-family: ${fontFamilyCss(meta.fontFamily)}` : ''
      ]
        .filter(Boolean)
        .join('; ')
      if (spanStyle) nextInner = `<span style="${spanStyle}">${nextInner}</span>`
    }

    if (meta.border) {
      return `<div class="framed-box" ${framedAttrs(meta.border)}><${tag}${nextAttrs}>${nextInner}</${tag}></div>`
    }

    const innerIsPlain = !/<[a-z]/i.test(
      String(inner).replace(/<(br|strong|b|em|i|u)\b[^>]*>/gi, '')
    )
    if (hasMixedFormatting && innerIsPlain) {
      const rebuilt = meta.runs
        .map((r) => {
          const spanStyle = [
            isUsefulColor(r.color) ? `color: ${r.color}` : '',
            r.fontSizePt ? `font-size: ${r.fontSizePt}pt` : '',
            r.fontFamily ? `font-family: ${fontFamilyCss(r.fontFamily)}` : '',
            r.bold ? 'font-weight: bold' : '',
            r.italic ? 'font-style: italic' : '',
            r.backgroundColor ? `background-color: ${r.backgroundColor}` : ''
          ]
            .filter(Boolean)
            .join('; ')
          const t = escapeHtml(r.text).replace(/\n/g, '<br>')
          return spanStyle ? `<span style="${spanStyle}">${t}</span>` : t
        })
        .join('')
      return `<${tag}${nextAttrs}>${rebuilt}</${tag}>`
    }

    return `<${tag}${nextAttrs}>${nextInner}</${tag}>`
  })

  return normalizeLayoutStructures(out)
}

/**
 * Detect logo rows, bordered tables, and academic cover title frames.
 */
export function normalizeLayoutStructures(html: string): string {
  let out = wrapLogoRows(html)
  out = promoteBorderedTables(out)
  out = wrapCoverTitleFrame(out)
  return out
}

function isCentered(style: string | undefined, attrs?: string): boolean {
  if (style && /text-align\s*:\s*center/i.test(style)) return true
  if (attrs && /data-text-align\s*=\s*["']?center/i.test(attrs)) return true
  return false
}

function extractStyle(attrs: string): string | undefined {
  const m = attrs.match(/\bstyle\s*=\s*"([^"]*)"/i)
  return m?.[1]
}

function wrapLogoRows(html: string): string {
  const re = /<(p|h[1-6]|div|table)\b[^>]*>[\s\S]*?<\/\1>/gi
  let m: RegExpExecArray | null
  const matches: Array<{ start: number; end: number; html: string }> = []
  while ((m = re.exec(html))) {
    matches.push({ start: m.index, end: m.index + m[0].length, html: m[0] })
  }
  if (!matches.length) return html

  let result = html.slice(0, matches[0].start)
  let i = 0
  while (i < matches.length) {
    const window = matches.slice(i, i + 5)
    const parsed = window.map((w) => {
      const open = w.html.match(/^<(p|h[1-6]|div)\b([^>]*)>/i)
      const attrs = open?.[2] || ''
      const style = extractStyle(attrs)
      const hasImg = /<img\b/i.test(w.html)
      const text = w.html.replace(/<[^>]+>/g, '').trim()
      const imgCount = (w.html.match(/<img\b/gi) || []).length
      return {
        ...w,
        style,
        attrs,
        hasImg,
        imgCount,
        text,
        centered: isCentered(style, attrs)
      }
    })

    // Two logos already in one paragraph — wrap that para as logo-row
    if (parsed[0].imgCount >= 2 && parsed[0].centered) {
      result += `<div class="logo-row" data-logo-row="true">${parsed[0].html}</div>`
      const nextStart = matches[i + 1]?.start ?? parsed[0].end
      result += html.slice(parsed[0].end, nextStart)
      i += 1
      continue
    }

    // Pattern: single img | short centered text(s) | single img
    if (parsed.length >= 2 && parsed[0].imgCount === 1 && parsed[0].centered) {
      let end = 1
      while (
        end < parsed.length &&
        end < 4 &&
        !parsed[end].hasImg &&
        parsed[end].text.length < 80 &&
        parsed[end].centered
      ) {
        end++
      }
      if (end < parsed.length && parsed[end].imgCount === 1 && parsed[end].centered) {
        const group = parsed.slice(0, end + 1)
        const inner = group.map((g) => g.html).join('')
        result += `<div class="logo-row" data-logo-row="true">${inner}</div>`
        const groupEnd = group[group.length - 1].end
        const nextStart = matches[i + group.length]?.start ?? groupEnd
        result += html.slice(groupEnd, nextStart)
        i += group.length
        continue
      }
    }

    result += parsed[0].html
    const nextStart = matches[i + 1]?.start ?? parsed[0].end
    result += html.slice(parsed[0].end, nextStart)
    i++
  }
  result += html.slice(matches[matches.length - 1].end)
  return result
}

function promoteBorderedTables(html: string): string {
  return html.replace(
    /<table\b([^>]*)>([\s\S]*?)<\/table>/gi,
    (full, attrs: string, inner: string) => {
      const cellCount = (inner.match(/<td\b/gi) || []).length
      const hasBorder =
        /border/i.test(attrs) || /border/i.test(inner) || /style\s*=\s*"[^"]*border/i.test(full)
      if (cellCount === 1 && hasBorder) {
        const colorMatch = full.match(/border(?:-color)?\s*:\s*([^;"\s]+)/i)
        const color = colorMatch?.[1] || '#228B22'
        const styleMatch = full.match(/border-style\s*:\s*([^;"\s]+)/i)
        const bStyle = (styleMatch?.[1] || 'double') as BorderSpec['style']
        const border: BorderSpec = {
          color,
          widthPx: 3,
          style: bStyle.includes('double') ? 'double' : bStyle.includes('dash') ? 'dashed' : 'solid'
        }
        const content = inner.replace(/<\/?(table|tbody|tr|td|th)\b[^>]*>/gi, '')
        return `<div class="framed-box" ${framedAttrs(border)}>${content}</div>`
      }
      return full
    }
  )
}

/**
 * Academic cover: wrap title block in a green double frame when Word used a text box.
 */
export function wrapCoverTitleFrame(html: string): string {
  if (/class="framed-box"[^>]*>[\s\S]{0,2000}RAPPORT DES ACTIVIT/i.test(html)) {
    return html
  }

  const rapportIdx = html.search(/RAPPORT DES ACTIVIT/i)
  if (rapportIdx < 0) return html

  // Find the <p that contains RAPPORT
  const pStart = html.lastIndexOf('<p', rapportIdx)
  if (pStart < 0) return html

  // Extend backward to "Dossier de candidature" if nearby
  let start = pStart
  const lookBehind = html.slice(Math.max(0, pStart - 1200), pStart)
  const dossierRel = lookBehind.toLowerCase().lastIndexOf('dossier de candidature')
  if (dossierRel >= 0) {
    const abs = Math.max(0, pStart - 1200) + dossierRel
    const dossierP = html.lastIndexOf('<p', abs)
    if (dossierP >= 0 && pStart - dossierP < 1500) start = dossierP
  }

  // Extend forward through a few following paragraphs (author / specialty)
  let end = html.indexOf('</p>', rapportIdx)
  if (end < 0) return html
  end += 4
  for (let n = 0; n < 6; n++) {
    const nextP = html.indexOf('<p', end)
    if (nextP < 0 || nextP - end > 80) break
    const nextEnd = html.indexOf('</p>', nextP)
    if (nextEnd < 0) break
    const chunk = html.slice(nextP, nextEnd + 4)
    // Stop before SOMMAIRE / tables
    if (/SOMMAIRE|<table/i.test(chunk)) break
    end = nextEnd + 4
  }

  const block = html.slice(start, end)
  if (block.length < 20 || block.length > 8000) return html

  const border: BorderSpec = { color: '#228B22', widthPx: 3, style: 'double' }
  return (
    html.slice(0, start) +
    `<div class="framed-box" ${framedAttrs(border)}>${block}</div>` +
    html.slice(end)
  )
}

export function applyAlignStyle(existing: string | undefined, align: ParaAlign): string {
  return mergeStyles(existing, `text-align: ${align}`)
}
