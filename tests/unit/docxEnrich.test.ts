import { describe, expect, it } from 'vitest'
import {
  emuToPx,
  halfPointsToPt,
  mapJcToAlign,
  mapWordBorderStyle,
  mergeStyles,
  normalizeWordColor,
  twipsToPt
} from '../../src/main/ipc/docx/ooxmlHelpers'
import {
  enrichMammothHtml,
  normalizeLayoutStructures,
  normalizeMatchText,
  wrapCoverTitleFrame
} from '../../src/main/ipc/docx/normalizeHtml'
import type { ParaMeta } from '../../src/main/ipc/docx/ooxmlEnrich'

describe('ooxmlHelpers', () => {
  it('maps jc values to CSS align', () => {
    expect(mapJcToAlign('center')).toBe('center')
    expect(mapJcToAlign('both')).toBe('justify')
    expect(mapJcToAlign('right')).toBe('right')
    expect(mapJcToAlign('left')).toBe('left')
    expect(mapJcToAlign(undefined)).toBeUndefined()
  })

  it('normalizes Word hex colors', () => {
    expect(normalizeWordColor('FF0000')).toBe('#FF0000')
    expect(normalizeWordColor('#00aa00')).toBe('#00AA00')
    expect(normalizeWordColor('auto')).toBeUndefined()
    expect(normalizeWordColor('f00')).toBe('#FF0000')
  })

  it('converts Word size units', () => {
    expect(halfPointsToPt('24')).toBe(12)
    expect(twipsToPt('200')).toBe(10)
    expect(emuToPx(914400)).toBe(96)
  })

  it('maps border styles', () => {
    expect(mapWordBorderStyle('double')).toBe('double')
    expect(mapWordBorderStyle('dashed')).toBe('dashed')
    expect(mapWordBorderStyle('single')).toBe('solid')
  })

  it('merges CSS style declarations', () => {
    expect(mergeStyles('color: red', 'text-align: center')).toBe('color: red; text-align: center')
    expect(mergeStyles('color: red', 'color: blue')).toBe('color: blue')
  })
})

describe('normalizeHtml enrich', () => {
  const para = (partial: Partial<ParaMeta>): ParaMeta => ({
    text: '',
    runs: [],
    ...partial
  })

  it('matches by text and injects align/color (not by index)', () => {
    const html = '<p>Other</p><p><strong>RAPPORT DES ACTIVITÉS DE RECHERCHE</strong></p>'
    const out = enrichMammothHtml(
      html,
      [
        para({ align: 'left', text: 'skip me' }),
        para({
          align: 'center',
          color: '#C00000',
          text: 'RAPPORT DES ACTIVITÉS DE RECHERCHE'
        })
      ],
      []
    )
    expect(out).toContain('data-text-align="center"')
    expect(out).toContain('text-align: center')
    expect(out).toContain('color: #C00000')
    expect(out).toContain('<span style="color: #C00000">')
  })

  it('fixes self-closing img tags when applying width', () => {
    const html = '<p><img alt="x" src="data:image/png;base64,xx" /></p>'
    const out = enrichMammothHtml(html, [para({ text: '' })], [{ widthPx: 120, heightPx: 80 }])
    expect(out).not.toMatch(/\/\s+width=/)
    expect(out).toContain('width="120"')
    expect(out).toMatch(/<img [^>]+>/)
  })

  it('uses single quotes for font-family so style attrs stay valid', () => {
    const html = '<p>Title</p>'
    const out = enrichMammothHtml(
      html,
      [para({ text: 'Title', fontFamily: 'Times New Roman', align: 'center' })],
      []
    )
    expect(out).toContain("font-family: 'Times New Roman'")
    expect(out).not.toMatch(/font-family: "Times/)
  })

  it('preserves explicit black, paragraph geometry, and font fallbacks', () => {
    const out = enrichMammothHtml(
      '<p>Body</p>',
      [
        para({
          text: 'Body',
          color: '#000000',
          fontFamily: 'Calibri',
          fontSizePt: 11,
          marginLeftPt: 18,
          textIndentPt: 9,
          lineHeight: '1.15'
        })
      ],
      []
    )
    expect(out).toContain('color: #000000')
    expect(out).toContain("font-family: 'Calibri', Arial, sans-serif")
    expect(out).toContain('margin-left: 18pt')
    expect(out).toContain('text-indent: 9pt')
    expect(out).toContain('line-height: 1.15')
  })

  it('wraps bordered paragraphs in framed-box', () => {
    const html = '<p>Title</p>'
    const out = enrichMammothHtml(
      html,
      [
        para({
          text: 'Title',
          border: { color: '#228B22', widthPx: 3, style: 'double' }
        })
      ],
      []
    )
    expect(out).toContain('framed-box')
    expect(out).toContain('data-border-style="double"')
    expect(out).toContain('#228B22')
  })

  it('detects logo-row from two imgs in one centered paragraph', () => {
    const html =
      '<p style="text-align: center" data-text-align="center"><img src="a.png"><img src="b.png"></p>'
    const out = normalizeLayoutStructures(html)
    expect(out).toContain('logo-row')
  })

  it('wraps cover title block in green double frame', () => {
    const html = [
      '<p>Dossier de candidature au grade de Maître</p>',
      '<p>de Conférences en Génie Biologique</p>',
      '<p><strong>RAPPORT DES ACTIVITÉS DE RECHERCHE SCIENTIFIQUES ET PEDAGOGIQUES</strong></p>',
      '<p><strong>Présenté par : SAMIA DALDOUL</strong></p>'
    ].join('')
    const out = wrapCoverTitleFrame(html)
    expect(out).toContain('framed-box')
    expect(out).toContain('double')
    expect(out).toContain('#228B22')
  })

  it('normalizeMatchText collapses whitespace', () => {
    expect(normalizeMatchText('  Foo\n  BAR  ')).toBe('foo bar')
  })
})
