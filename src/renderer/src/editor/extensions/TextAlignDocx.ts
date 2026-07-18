import TextAlign from '@tiptap/extension-text-align'

function readTextAlign(element: HTMLElement): string | null {
  const data = element.getAttribute('data-text-align')
  if (data) return data
  const fromStyle = element.style?.textAlign
  if (fromStyle) return fromStyle
  const styleAttr = element.getAttribute('style') || ''
  const m = styleAttr.match(/text-align\s*:\s*([a-z]+)/i)
  return m?.[1] || null
}

/**
 * TextAlign with DOCX-import-friendly parse/render (data attribute + CSS class).
 */
export const TextAlignDocx = TextAlign.extend({
  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          textAlign: {
            default: this.options.defaultAlignment,
            parseHTML: (element) => {
              const alignment = readTextAlign(element)
              if (!alignment) return this.options.defaultAlignment
              return this.options.alignments.includes(alignment)
                ? alignment
                : this.options.defaultAlignment
            },
            renderHTML: (attributes) => {
              if (!attributes.textAlign) return {}
              return {
                'data-text-align': attributes.textAlign,
                class: `is-align-${attributes.textAlign}`,
                style: `text-align: ${attributes.textAlign}`
              }
            }
          }
        }
      }
    ]
  }
})
