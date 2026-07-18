import { describe, expect, it } from 'vitest'
import { isAbortError, sanitizeSuggestion, stripCodeFences } from '../../src/main/ipc/aiHelpers'
import {
  buildContextWindow,
  ensureWordaiExtension,
  isValidDocumentFile
} from '../../src/main/ipc/context'
import { decodeKeyFallback, encodeKeyFallback, isValidModelId } from '../../src/main/keyCrypto'
import {
  normalizeAssistantMarkdown,
  normalizeMarkdownTables
} from '../../src/renderer/src/ai/normalizeMarkdownTables'
import { isDocxPath, isLegacyDocPath } from '../../src/main/ipc/docxImport'

describe('stripCodeFences', () => {
  it('removes markdown fences', () => {
    expect(stripCodeFences('```ts\nhello\n```')).toBe('hello')
  })
})

describe('sanitizeSuggestion', () => {
  it('limits words and strips quotes', () => {
    const out = sanitizeSuggestion('"one two three four five six seven eight nine"', 'Hello ')
    expect(out.split(/\s+/).length).toBeLessThanOrEqual(12)
    expect(out.startsWith('"')).toBe(false)
  })

  it('returns empty when suggestion repeats prefix tail', () => {
    expect(sanitizeSuggestion('world', 'hello world')).toBe('')
  })
})

describe('isAbortError', () => {
  it('detects AbortError', () => {
    const err = new Error('The operation was aborted')
    err.name = 'AbortError'
    expect(isAbortError(err)).toBe(true)
    expect(isAbortError(new Error('network failed'))).toBe(false)
  })
})

describe('buildContextWindow', () => {
  it('returns full text when under budget', () => {
    expect(buildContextWindow('short', 100)).toBe('short')
  })

  it('keeps head and tail when over budget', () => {
    const text = 'A'.repeat(200) + 'MIDDLE' + 'B'.repeat(200)
    const out = buildContextWindow(text, 80)
    expect(out.length).toBeLessThanOrEqual(80)
    expect(out).toContain('…omitted…')
    expect(out.startsWith('A')).toBe(true)
    expect(out.endsWith('B') || out.includes('B')).toBe(true)
  })

  it('prefers selection neighborhood when present', () => {
    const text = 'HEAD' + 'x'.repeat(500) + 'SELECT_ME' + 'y'.repeat(500) + 'TAIL'
    const out = buildContextWindow(text, 200, 'SELECT_ME')
    expect(out).toContain('SELECT_ME')
    expect(out).toContain('…omitted…')
  })
})

describe('ensureWordaiExtension', () => {
  it('appends .wordai when missing', () => {
    expect(ensureWordaiExtension('/tmp/doc')).toBe('/tmp/doc.wordai')
    expect(ensureWordaiExtension('/tmp/doc.wordai')).toBe('/tmp/doc.wordai')
  })
})

describe('isValidDocumentFile', () => {
  it('accepts valid documents', () => {
    expect(
      isValidDocumentFile({
        version: 1,
        title: 'T',
        content: {},
        updatedAt: new Date().toISOString()
      })
    ).toBe(true)
  })

  it('rejects invalid shapes', () => {
    expect(isValidDocumentFile(null)).toBe(false)
    expect(isValidDocumentFile({ version: 2, title: 'x', content: '', updatedAt: '' })).toBe(false)
  })
})

describe('keyCrypto fallback', () => {
  it('round-trips API keys', () => {
    const key = 'gsk_test_secret_123'
    expect(decodeKeyFallback(encodeKeyFallback(key))).toBe(key)
  })

  it('validates model ids', () => {
    expect(isValidModelId('llama-3.1-8b-instant', [{ id: 'llama-3.1-8b-instant' }])).toBe(true)
    expect(isValidModelId('nope', [{ id: 'llama-3.1-8b-instant' }])).toBe(false)
  })
})

describe('normalizeMarkdownTables', () => {
  it('splits smashed header / separator / data rows', () => {
    const smashed =
      '| Theme | Angle | Notes | |-------|-------|-------| | Foundations | Hybrid AI | Why? | | Ethics | Bias | How? |'
    const out = normalizeMarkdownTables(smashed)
    const lines = out.split('\n').map((l) => l.trim())
    expect(lines.some((l) => l.startsWith('| Theme'))).toBe(true)
    expect(lines.some((l) => /\|[\s-]+\|/.test(l))).toBe(true)
    expect(lines.filter((l) => l.startsWith('|')).length).toBeGreaterThanOrEqual(4)
    expect(out).toContain('Foundations')
  })

  it('leaves already-valid multiline tables alone', () => {
    const good = ['| A | B |', '| --- | --- |', '| 1 | 2 |'].join('\n')
    expect(normalizeMarkdownTables(good)).toBe(good)
  })
})

describe('normalizeAssistantMarkdown', () => {
  it('turns HTML br into list newlines outside tables', () => {
    const raw =
      '• Quantifying bias. <br>• Designing explain-by-example models. <br/>• Comparative analysis of frameworks.'
    const out = normalizeAssistantMarkdown(raw)
    expect(out).not.toMatch(/<br/i)
    expect(out).toContain('- Quantifying bias.')
    expect(out).toContain('- Designing explain-by-example models.')
    expect(out.split('\n').length).toBeGreaterThanOrEqual(3)
  })

  it('keeps table rows intact when cells contain br tags', () => {
    const raw = [
      '| Theme | Angles | Methods |',
      '| --- | --- | --- |',
      '| Ethics | • Bias study.<br>• Explain models. | Audits |',
      '| Impact | • Labor shifts. | Econometrics |'
    ].join('\n')
    const out = normalizeAssistantMarkdown(raw)
    expect(out).not.toMatch(/<br/i)
    const dataRows = out.split('\n').filter((l) => l.trim().startsWith('|') && !/-{3,}/.test(l))
    expect(dataRows.length).toBeGreaterThanOrEqual(3) // header + 2 data
    expect(out).toMatch(/Ethics/)
    expect(out).toMatch(/Impact/)
    // Cell breaks became inline separators, not new markdown list rows
    expect(out.split('\n').some((l) => /^-\s/.test(l.trim()))).toBe(false)
  })

  it('repairs tables broken by mid-cell newlines', () => {
    const raw = [
      '| Theme | Angles | Methods |',
      '| --- | --- | --- |',
      '| **Ethics** | • Quantifying bias.',
      '• Designing models.',
      '• Comparative analysis. | • Audits.',
      '• Interviews. |',
      '| **Impact** | • Labor shifts. | • Econometrics. |'
    ].join('\n')
    const out = normalizeAssistantMarkdown(raw)
    const rows = out.split('\n').filter((l) => l.includes('|'))
    expect(rows.length).toBeGreaterThanOrEqual(4)
    expect(out).toContain('Ethics')
    expect(out).toContain('Impact')
    expect(out).toContain('Audits')
  })
})

describe('docx path helpers', () => {
  it('detects docx vs legacy doc', () => {
    expect(isDocxPath('/tmp/paper.DOCX')).toBe(true)
    expect(isDocxPath('/tmp/paper.wordai')).toBe(false)
    expect(isLegacyDocPath('/tmp/old.doc')).toBe(true)
    expect(isLegacyDocPath('/tmp/new.docx')).toBe(false)
  })
})
