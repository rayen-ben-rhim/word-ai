import { SelectionAction } from '../../../shared/types'

export interface SelectionActionDef {
  id: SelectionAction
  label: string
  description: string
}

export const SELECTION_ACTIONS: SelectionActionDef[] = [
  { id: 'improve', label: 'Improve', description: 'Clarity and flow' },
  { id: 'shorten', label: 'Shorten', description: 'Make more concise' },
  { id: 'expand', label: 'Expand', description: 'Add detail' },
  { id: 'grammar', label: 'Fix grammar', description: 'Spelling & grammar' },
  { id: 'summarize', label: 'Summarize', description: 'Condense meaning' },
  { id: 'formal', label: 'More formal', description: 'Academic tone' },
  { id: 'casual', label: 'More casual', description: 'Conversational tone' }
]
