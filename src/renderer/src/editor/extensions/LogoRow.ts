import { Node, mergeAttributes } from '@tiptap/core'

export interface LogoRowOptions {
  HTMLAttributes: Record<string, unknown>
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    logoRow: {
      setLogoRow: () => ReturnType
      unsetLogoRow: () => ReturnType
    }
  }
}

export const LogoRow = Node.create<LogoRowOptions>({
  name: 'logoRow',
  group: 'block',
  content: 'block+',
  defining: true,

  addOptions() {
    return {
      HTMLAttributes: {}
    }
  },

  parseHTML() {
    return [
      { tag: 'div.logo-row' },
      { tag: 'div[data-logo-row]' }
    ]
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
        class: 'logo-row',
        'data-logo-row': 'true'
      }),
      0
    ]
  },

  addCommands() {
    return {
      setLogoRow:
        () =>
        ({ commands }) =>
          commands.wrapIn(this.name),
      unsetLogoRow:
        () =>
        ({ commands }) =>
          commands.lift(this.name)
    }
  }
})
