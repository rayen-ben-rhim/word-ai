import Image from '@tiptap/extension-image'
import { mergeAttributes } from '@tiptap/core'

function parseSize(value: string | null): number | null {
  if (!value) return null
  const n = parseInt(value, 10)
  return Number.isFinite(n) && n > 0 ? n : null
}

/**
 * Image with width/height preserved from DOCX import (OOXML extent / HTML attrs).
 */
export const ResizableImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: null,
        parseHTML: (element) => {
          const attr = parseSize(element.getAttribute('width'))
          if (attr) return attr
          const styleW = element.style.width
          if (styleW) return parseSize(styleW.replace('px', ''))
          return null
        },
        renderHTML: (attributes) => {
          if (!attributes.width) return {}
          return { width: attributes.width }
        }
      },
      height: {
        default: null,
        parseHTML: (element) => {
          const attr = parseSize(element.getAttribute('height'))
          if (attr) return attr
          const styleH = element.style.height
          if (styleH && styleH !== 'auto') return parseSize(styleH.replace('px', ''))
          return null
        },
        renderHTML: (attributes) => {
          if (!attributes.height) return {}
          return { height: attributes.height }
        }
      }
    }
  },

  renderHTML({ HTMLAttributes }) {
    const width = HTMLAttributes.width as number | null | undefined
    const styleParts: string[] = []
    if (width) styleParts.push(`width: ${width}px`)
    styleParts.push('max-width: 100%', 'height: auto')
    const style = styleParts.join('; ')

    return [
      'img',
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
        style: HTMLAttributes.style
          ? `${HTMLAttributes.style}; ${style}`
          : style
      })
    ]
  }
})
