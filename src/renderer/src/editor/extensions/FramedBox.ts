import { Node, mergeAttributes } from '@tiptap/core'

export interface FramedBoxOptions {
  HTMLAttributes: Record<string, unknown>
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    framedBox: {
      setFramedBox: (attrs?: {
        borderColor?: string
        borderWidth?: number
        borderStyle?: string
      }) => ReturnType
      unsetFramedBox: () => ReturnType
    }
  }
}

export const FramedBox = Node.create<FramedBoxOptions>({
  name: 'framedBox',
  group: 'block',
  content: 'block+',
  defining: true,

  addOptions() {
    return {
      HTMLAttributes: {}
    }
  },

  addAttributes() {
    return {
      borderColor: {
        default: '#228B22',
        parseHTML: (el) =>
          el.getAttribute('data-border-color') ||
          el.style.borderColor ||
          '#228B22',
        renderHTML: (attrs) => ({
          'data-border-color': attrs.borderColor
        })
      },
      borderWidth: {
        default: 3,
        parseHTML: (el) => {
          const raw = el.getAttribute('data-border-width')
          if (raw) return parseInt(raw, 10) || 3
          const m = el.style.borderWidth?.match(/(\d+)/)
          return m ? parseInt(m[1], 10) : 3
        },
        renderHTML: (attrs) => ({
          'data-border-width': String(attrs.borderWidth)
        })
      },
      borderStyle: {
        default: 'double',
        parseHTML: (el) =>
          el.getAttribute('data-border-style') ||
          el.style.borderStyle ||
          'double',
        renderHTML: (attrs) => ({
          'data-border-style': attrs.borderStyle
        })
      }
    }
  },

  parseHTML() {
    return [
      {
        tag: 'div.framed-box'
      },
      {
        tag: 'div[data-framed-box]'
      }
    ]
  },

  renderHTML({ node, HTMLAttributes }) {
    const color = node.attrs.borderColor || '#228B22'
    const width = node.attrs.borderWidth || 3
    const style = node.attrs.borderStyle || 'double'
    return [
      'div',
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
        class: 'framed-box',
        'data-framed-box': 'true',
        style: `border: ${width}px ${style} ${color}; padding: 12px 16px; margin: 8px 0;`
      }),
      0
    ]
  },

  addCommands() {
    return {
      setFramedBox:
        (attrs) =>
        ({ commands }) =>
          commands.wrapIn(this.name, attrs),
      unsetFramedBox:
        () =>
        ({ commands }) =>
          commands.lift(this.name)
    }
  }
})
