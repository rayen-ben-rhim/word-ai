export const CONTEXT_BUDGETS = {
  chatDocument: 12_000,
  editDocument: 8_000,
  selection: 4_000,
  suggestPrefix: 1_200,
  suggestSuffix: 200
} as const

const OMISSION = '\n\n[…omitted…]\n\n'

/**
 * Build a context window that prefers document head + region around a
 * selection + document tail, instead of blindly truncating the start.
 */
export function buildContextWindow(
  text: string,
  budget: number,
  selection?: string
): string {
  if (!text) return ''
  if (text.length <= budget) return text
  if (budget < 40) return text.slice(0, budget)

  const markerCost = OMISSION.length
  const usable = Math.max(20, budget - markerCost)

  let result: string

  if (selection && selection.trim()) {
    const idx = text.indexOf(selection)
    if (idx >= 0) {
      const around = Math.floor(usable * 0.5)
      const headBudget = Math.floor(usable * 0.25)
      const tailBudget = usable - around - headBudget

      const selStart = Math.max(0, idx - Math.floor((around - selection.length) / 2))
      const selEnd = Math.min(text.length, selStart + around)
      const aroundSlice = text.slice(selStart, selEnd)

      const head = text.slice(0, headBudget)
      const tail = text.slice(Math.max(0, text.length - Math.max(0, tailBudget)))

      // Avoid duplicating overlapping regions
      if (selStart <= headBudget) {
        result = text.slice(0, Math.min(text.length, budget))
        return result
      }

      const parts = [head, OMISSION.trim(), aroundSlice]
      if (selEnd < text.length - tailBudget) {
        parts.push(OMISSION.trim(), tail)
      } else if (selEnd < text.length) {
        parts.push(text.slice(selEnd))
      }

      result = parts.join('\n\n')
      return result.length > budget ? result.slice(0, budget) : result
    }
  }

  // No selection (or not found): keep head + tail
  const headBudget = Math.floor(usable * 0.65)
  const tailBudget = usable - headBudget
  result = text.slice(0, headBudget) + OMISSION + text.slice(text.length - tailBudget)
  return result.length > budget ? result.slice(0, budget) : result
}

/** Ensure a save dialog path ends with `.wordai`. */
export function ensureWordaiExtension(filePath: string): string {
  return filePath.endsWith('.wordai') ? filePath : `${filePath}.wordai`
}

/** Validate a parsed document object has the expected DocumentFile shape. */
export function isValidDocumentFile(value: unknown): value is {
  version: 1
  title: string
  content: object | string
  updatedAt: string
} {
  if (!value || typeof value !== 'object') return false
  const doc = value as Record<string, unknown>
  if (doc.version !== 1) return false
  if (typeof doc.title !== 'string') return false
  if (typeof doc.updatedAt !== 'string') return false
  if (typeof doc.content !== 'string' && (typeof doc.content !== 'object' || doc.content === null)) {
    return false
  }
  return true
}
