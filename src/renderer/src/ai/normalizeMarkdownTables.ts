/**
 * Clean common LLM quirks so GitHub-flavored Markdown renders correctly.
 *
 * Important: GFM tables cannot contain real newlines inside cells.
 * Converting &lt;br&gt; → "\n" globally breaks tables — those breaks must
 * stay inline (as " · ") inside table blocks.
 */

const BR_SENTINEL = '\uE000'

export function normalizeAssistantMarkdown(text: string): string {
  const segments = splitTableSegments(text)
  const out = segments
    .map((seg) => (seg.kind === 'table' ? normalizeTableBlock(seg.text) : normalizeProseBlock(seg.text)))
    .join('')
  return out.replace(/\n{3,}/g, '\n\n').trimEnd()
}

function normalizeProseBlock(text: string): string {
  let out = text
  out = out.replace(/<br\s*\/?>/gi, '\n')
  out = out.replace(/<\/p>\s*<p[^>]*>/gi, '\n\n')
  out = out.replace(/<\/?p[^>]*>/gi, '\n')
  out = out.replace(/<\/?div[^>]*>/gi, '\n')
  // Unicode bullets → Markdown lists (safe outside tables)
  out = out.replace(/(^|\n)\s*[•●◦]\s+/g, '$1- ')
  return out
}

function normalizeTableBlock(text: string): string {
  // Keep cell-internal breaks inline — never introduce row-breaking newlines
  let out = text.replace(/<br\s*\/?>/gi, BR_SENTINEL)
  out = out.replace(/<\/?p[^>]*>/gi, BR_SENTINEL)
  out = out.replace(/<\/?div[^>]*>/gi, BR_SENTINEL)

  out = repairBrokenTableRows(out)
  out = normalizeMarkdownTables(out)

  // Sentinel → readable inline separator
  out = out.replace(new RegExp(BR_SENTINEL, 'g'), ' · ')
  // Soft-wrap bullets inside cells (keep as bullets, not MD lists)
  out = out.replace(/\s*·\s*[•●◦]\s+/g, ' · • ')
  out = out.replace(/\s{2,}/g, ' ')
  // Restore newlines only between actual table lines
  out = out
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, '').trimEnd())
    .join('\n')

  return out
}

/** Detect markdown table regions (header + separator + following pipe rows / continuations). */
function splitTableSegments(text: string): Array<{ kind: 'table' | 'prose'; text: string }> {
  const lines = text.split('\n')
  const segments: Array<{ kind: 'table' | 'prose'; text: string }> = []
  let i = 0

  while (i < lines.length) {
    if (i + 1 < lines.length && isTableSeparator(lines[i + 1]) && looksLikeTableRow(lines[i])) {
      const start = i
      i += 2 // header + separator
      while (i < lines.length && isTableContinuation(lines[i])) {
        i++
      }
      segments.push({ kind: 'table', text: lines.slice(start, i).join('\n') })
      continue
    }

    // Smashed single-line table (header|sep|rows on one line)
    if (looksLikeSmashedTable(lines[i])) {
      segments.push({ kind: 'table', text: lines[i] })
      i++
      continue
    }

    const start = i
    i++
    while (
      i < lines.length &&
      !(i + 1 < lines.length && isTableSeparator(lines[i + 1]) && looksLikeTableRow(lines[i])) &&
      !looksLikeSmashedTable(lines[i])
    ) {
      i++
    }
    segments.push({ kind: 'prose', text: lines.slice(start, i).join('\n') })
  }

  return segments
}

function isTableSeparator(line: string): boolean {
  const t = line.trim()
  return /^\|?[\s:|.-]+\|[\s:|.-]*\|?$/.test(t) && /-{3,}/.test(t)
}

function looksLikeTableRow(line: string): boolean {
  const t = line.trim()
  return t.includes('|') && (t.startsWith('|') || t.endsWith('|'))
}

function looksLikeSmashedTable(line: string): boolean {
  return line.includes('|') && /\|[\s]*\|?[\s]*:?-{3,}/.test(line)
}

/** Lines that belong to a broken table after a mid-cell newline. */
function isTableContinuation(line: string): boolean {
  const t = line.trim()
  if (!t) return false
  if (looksLikeTableRow(t)) return true
  // Orphan bullets / fragments that still carry a trailing pipe from the model
  if (/[•●◦-]/.test(t) && t.includes('|')) return true
  if (/^[•●◦-]/.test(t) && !t.startsWith('#')) return true
  return false
}

function countColumns(row: string): number {
  const t = row.trim().replace(/^\|/, '').replace(/\|$/, '')
  if (!t) return 0
  return t.split('|').length
}

/**
 * Merge orphaned continuation lines back into incomplete table rows.
 * Example broken shape:
 *   | Ethics | • item one
 *   • item two |
 *   • item three | • methods |
 */
function repairBrokenTableRows(block: string): string {
  const lines = block.split('\n').map((l) => l.trimEnd())
  if (lines.length < 2) return block

  const header = lines[0]
  const sep = lines[1]
  if (!isTableSeparator(sep)) return block

  const cols = countColumns(header)
  if (cols < 2) return block

  const out: string[] = [header.trim(), sep.trim()]
  let rowBuf = ''

  const flush = () => {
    if (!rowBuf) return
    let row = rowBuf.trim()
    if (!row.startsWith('|')) row = `| ${row}`
    if (!row.endsWith('|')) row = `${row} |`
    // Pad / trim cell count toward header width
    row = fitColumnCount(row, cols)
    out.push(row)
    rowBuf = ''
  }

  for (let i = 2; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line) continue

    if (!rowBuf) {
      rowBuf = line
    } else {
      // Append continuation into the current row with an inline break marker
      const cont = line.replace(/^\|/, '').trim()
      rowBuf = rowBuf.replace(/\|\s*$/, '') + ` ${BR_SENTINEL} ${cont}`
      if (!rowBuf.endsWith('|') && line.includes('|')) {
        // keep trailing pipes from continuation
      }
    }

    if (countColumns(rowBuf) >= cols && /\|\s*$/.test(rowBuf.trim())) {
      flush()
    }
  }
  flush()

  return out.join('\n')
}

function fitColumnCount(row: string, cols: number): string {
  const raw = row.trim().replace(/^\|/, '').replace(/\|$/, '')
  const cells = raw.split('|').map((c) => c.trim())
  while (cells.length < cols) cells.push('')
  if (cells.length > cols) {
    // Merge extras into the last column rather than dropping research content
    const head = cells.slice(0, cols - 1)
    const tail = cells.slice(cols - 1).join(' · ')
    return `| ${[...head, tail].join(' | ')} |`
  }
  return `| ${cells.join(' | ')} |`
}

/**
 * Models often emit GFM tables with rows smashed onto one line
 * (e.g. `| A | B | |---|---| | c | d |`). Split those into real rows
 * so remark-gfm can render them.
 */
export function normalizeMarkdownTables(text: string): string {
  if (!text.includes('|') || !/-{3,}/.test(text)) return text

  let out = text

  // `| header | |---|---|` → `| header |\n|---|---|`
  out = out.replace(/\|\s+(\|(?:\s*:?-{3,}:?\s*)+\|)/g, '|\n$1')

  // Glued after separator: `|---| | Foo |`
  out = out.replace(/((?:\|\s*:?-{3,}:?\s*)+\|)[ \t]+(\|)/g, '$1\n$2')

  // Glued data rows: `| cell | | Next cell |` — but NOT when the next
  // segment is only a bullet continuation inside the same conceptual row.
  // Only split when we see a likely new theme/header cell (short bold-ish start)
  // Safer default for smashed single-line tables: split on `| |` still.
  out = out.replace(/\|\s+\|\s+(?=[^\s|\n])/g, '|\n| ')

  return out
}
