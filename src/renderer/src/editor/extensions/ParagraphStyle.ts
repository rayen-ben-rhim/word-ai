import { Extension } from '@tiptap/core'

const STYLE_ATTRIBUTES = [
  ['marginTop', 'margin-top'],
  ['marginBottom', 'margin-bottom'],
  ['marginLeft', 'margin-left'],
  ['marginRight', 'margin-right'],
  ['textIndent', 'text-indent'],
  ['lineHeight', 'line-height']
] as const

/**
 * Keeps DOCX paragraph geometry that TipTap's paragraph and heading nodes
 * otherwise discard while parsing imported HTML.
 */
export const ParagraphStyle = Extension.create({
  name: 'paragraphStyle',

  addGlobalAttributes() {
    return [
      {
        types: ['paragraph', 'heading'],
        attributes: Object.fromEntries(
          STYLE_ATTRIBUTES.map(([attribute, cssProperty]) => [
            attribute,
            {
              default: null,
              parseHTML: (element: HTMLElement) =>
                element.style.getPropertyValue(cssProperty) || null,
              renderHTML: (attributes: Record<string, string | null>) => {
                const value = attributes[attribute]
                return value ? { style: `${cssProperty}: ${value}` } : {}
              }
            }
          ])
        )
      }
    ]
  }
})
