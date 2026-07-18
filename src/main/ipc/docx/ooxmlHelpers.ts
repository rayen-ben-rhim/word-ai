/** Pure OOXML style helpers (unit-testable, no Electron). */

export type ParaAlign = 'left' | 'center' | 'right' | 'justify'

export function mapJcToAlign(jc: string | undefined | null): ParaAlign | undefined {
  if (!jc) return undefined
  const v = jc.toLowerCase()
  if (v === 'center' || v === 'centre') return 'center'
  if (v === 'right' || v === 'end') return 'right'
  if (v === 'both' || v === 'distribute') return 'justify'
  if (v === 'left' || v === 'start') return 'left'
  return undefined
}

/** Word stores colors as hex without #; sometimes "auto". */
export function normalizeWordColor(color: string | undefined | null): string | undefined {
  if (!color) return undefined
  const c = color.trim().replace(/^#/, '')
  if (!c || c.toLowerCase() === 'auto') return undefined
  if (/^[0-9a-fA-F]{6}$/.test(c)) return `#${c.toUpperCase()}`
  if (/^[0-9a-fA-F]{3}$/.test(c)) {
    return `#${c[0]}${c[0]}${c[1]}${c[1]}${c[2]}${c[2]}`.toUpperCase()
  }
  return undefined
}

/** Word font size is half-points (sz=24 → 12pt). */
export function halfPointsToPt(sz: string | undefined | null): number | undefined {
  if (!sz) return undefined
  const n = parseInt(sz, 10)
  if (!Number.isFinite(n) || n <= 0) return undefined
  return n / 2
}

/** EMUs (English Metric Units) → CSS pixels at 96dpi. 914400 EMU = 1 inch. */
export function emuToPx(emu: string | number | undefined | null): number | undefined {
  if (emu == null || emu === '') return undefined
  const n = typeof emu === 'number' ? emu : parseInt(String(emu), 10)
  if (!Number.isFinite(n) || n <= 0) return undefined
  return Math.round((n / 914400) * 96)
}

/** Twips (1/20 pt) → pt */
export function twipsToPt(twips: string | undefined | null): number | undefined {
  if (!twips) return undefined
  const n = parseInt(twips, 10)
  if (!Number.isFinite(n)) return undefined
  return n / 20
}

export function mergeStyles(...parts: Array<string | undefined | null>): string {
  const map = new Map<string, string>()
  for (const part of parts) {
    if (!part) continue
    for (const decl of part.split(';')) {
      const [rawProp, ...rest] = decl.split(':')
      const prop = rawProp?.trim()
      const val = rest.join(':').trim()
      if (prop && val) map.set(prop, val)
    }
  }
  return Array.from(map.entries())
    .map(([k, v]) => `${k}: ${v}`)
    .join('; ')
}

export interface BorderSpec {
  color: string
  widthPx: number
  style: 'solid' | 'double' | 'dashed'
}

export function mapWordBorderStyle(val: string | undefined): BorderSpec['style'] {
  if (!val) return 'solid'
  const v = val.toLowerCase()
  if (v.includes('double')) return 'double'
  if (v.includes('dash')) return 'dashed'
  return 'solid'
}
