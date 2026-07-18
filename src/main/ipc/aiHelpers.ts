/** Strip markdown code fences from model output. */
export function stripCodeFences(text: string): string {
  return text
    .replace(/^```[\w]*\n?/g, '')
    .replace(/\n?```$/g, '')
    .trim()
}

/** Clean model output into a short inline continuation (a few words). */
export function sanitizeSuggestion(raw: string, prefix: string): string {
  let text = stripCodeFences(raw)
    .replace(/^["'`]+|["'`]+$/g, '')
    .replace(/\n+/g, ' ')
    .trim()

  if (
    (text.startsWith('"') && text.endsWith('"')) ||
    (text.startsWith("'") && text.endsWith("'"))
  ) {
    text = text.slice(1, -1).trim()
  }

  const words = text.split(/\s+/).filter(Boolean)
  text = words.slice(0, 12).join(' ')
  if (text.length > 80) {
    text = text.slice(0, 80).replace(/\s+\S*$/, '')
  }

  const tail = prefix.slice(-40)
  if (text && tail.endsWith(text.slice(0, Math.min(text.length, 20)))) {
    return ''
  }

  return text
}

export function isAbortError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false
  const name = 'name' in err ? String((err as { name: unknown }).name) : ''
  const message = 'message' in err ? String((err as { message: unknown }).message) : ''
  return (
    name === 'AbortError' ||
    message.toLowerCase().includes('aborted') ||
    message.toLowerCase().includes('abort')
  )
}
