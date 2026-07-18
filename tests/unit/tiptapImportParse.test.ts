import { describe, expect, it } from 'vitest'
import { Editor } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import TextStyle from '@tiptap/extension-text-style'
import { Color } from '@tiptap/extension-color'
import { FontSize } from '../../src/renderer/src/editor/extensions/FontSize'
import { LogoRow } from '../../src/renderer/src/editor/extensions/LogoRow'
import { FramedBox } from '../../src/renderer/src/editor/extensions/FramedBox'
import { ResizableImage } from '../../src/renderer/src/editor/extensions/ResizableImage'
import { TextAlignDocx } from '../../src/renderer/src/editor/extensions/TextAlignDocx'
import { ParagraphStyle } from '../../src/renderer/src/editor/extensions/ParagraphStyle'

describe('TipTap import style parse', () => {
  it('preserves text-align and color from enriched HTML', () => {
    const html = `
      <p style="text-align: center; margin-left: 18pt; margin-bottom: 6pt; line-height: 1.25"><span style="color: #C00000; font-size: 14pt">RAPPORT DES ACTIVITÉS</span></p>
      <div class="logo-row" data-logo-row="true">
        <p style="text-align: center"><img src="data:image/png;base64,aa" width="80"></p>
        <p style="text-align: center">Lab</p>
        <p style="text-align: center"><img src="data:image/png;base64,bb" width="80"></p>
      </div>
      <div class="framed-box" data-framed-box="true" data-border-color="#228B22" data-border-width="3" data-border-style="double">
        <p style="text-align: center">Title box</p>
      </div>
    `

    const editor = new Editor({
      element: document.createElement('div'),
      extensions: [
        StarterKit,
        TextStyle,
        FontSize,
        Color,
        TextAlignDocx.configure({ types: ['heading', 'paragraph'] }),
        ParagraphStyle,
        ResizableImage.configure({ allowBase64: true }),
        LogoRow,
        FramedBox
      ],
      content: html
    })

    const json = editor.getJSON()
    const first = json.content?.[0] as {
      type: string
      attrs?: {
        textAlign?: string
        marginLeft?: string
        marginBottom?: string
        lineHeight?: string
      }
      content?: Array<{
        marks?: Array<{ type: string; attrs?: { color?: string; fontSize?: string } }>
      }>
    }
    expect(first.type).toBe('paragraph')
    expect(first.attrs?.textAlign).toBe('center')
    expect(first.attrs?.marginLeft).toBe('18pt')
    expect(first.attrs?.marginBottom).toBe('6pt')
    expect(first.attrs?.lineHeight).toBe('1.25')

    const textNode = first.content?.[0]
    const marks = textNode?.marks || []
    const colorMark = marks.find((m) => m.type === 'textStyle')
    expect(colorMark?.attrs?.color).toMatch(/c00000|rgb\(192,\s*0,\s*0\)/i)
    expect(colorMark?.attrs?.fontSize).toMatch(/14pt/)

    const out = editor.getHTML()
    expect(out).toMatch(/text-align:\s*center/i)
    expect(out).toMatch(/margin-left:\s*18pt/i)
    expect(out).toMatch(/line-height:\s*1.25/i)
    expect(out).toMatch(/data-text-align="center"|is-align-center/)
    expect(out).toMatch(/logo-row/)
    expect(out).toMatch(/framed-box/)

    const p = editor.view.dom.querySelector('p')
    expect(p?.getAttribute('data-text-align') || p?.style.textAlign).toMatch(/center/)

    editor.destroy()
  })
})
