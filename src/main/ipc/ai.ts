import { ipcMain, BrowserWindow } from 'electron'
import { createGroq } from '@ai-sdk/groq'
import { generateText, streamText } from 'ai'
import { getSettings } from '../store'
import {
  AiChatRequest,
  AiEditRequest,
  AiSuggestRequest,
  SelectionAction
} from '../../shared/types'
import { buildContextWindow, CONTEXT_BUDGETS } from './context'
import { isAbortError, sanitizeSuggestion, stripCodeFences } from './aiHelpers'
import { log } from '../logger'

const ACTION_PROMPTS: Record<SelectionAction, string> = {
  improve:
    'Improve the clarity, flow, and quality of the following text while preserving its meaning and approximate length. Return ONLY the rewritten text.',
  shorten:
    'Make the following text more concise. Preserve key meaning. Return ONLY the rewritten text.',
  expand:
    'Expand the following text with more detail and smoother transitions. Return ONLY the rewritten text.',
  grammar:
    'Fix grammar, spelling, and punctuation in the following text. Keep the original voice. Return ONLY the corrected text.',
  summarize:
    'Summarize the following text clearly and briefly. Return ONLY the summary.',
  formal:
    'Rewrite the following text in a more formal, academic tone suitable for research writing. Return ONLY the rewritten text.',
  casual:
    'Rewrite the following text in a more casual, conversational tone. Return ONLY the rewritten text.'
}

const controllers = new Map<string, AbortController>()

function requireApiKey(): string {
  const settings = getSettings()
  if (!settings.groqApiKey) {
    throw new Error(
      'No Groq API key configured. Open Settings and paste a free key from https://console.groq.com/keys'
    )
  }
  return settings.groqApiKey
}

function getChatModel() {
  const settings = getSettings()
  const groq = createGroq({ apiKey: requireApiKey() })
  return groq(settings.model)
}

function getSuggestionModel() {
  const settings = getSettings()
  const groq = createGroq({ apiKey: requireApiKey() })
  return groq(settings.suggestionModel)
}

function startController(requestId: string): AbortController {
  const existing = controllers.get(requestId)
  existing?.abort()
  const controller = new AbortController()
  controllers.set(requestId, controller)
  return controller
}

function endController(requestId: string): void {
  controllers.delete(requestId)
}

export function registerAiIpc(): void {
  ipcMain.handle('ai:chat', async (event, requestId: string, payload: AiChatRequest) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    const controller = startController(requestId)
    try {
      const model = getChatModel()
      const documentText = buildContextWindow(
        payload.documentText || '',
        CONTEXT_BUDGETS.chatDocument,
        payload.selectionText
      )
      const selectionText = payload.selectionText
        ? buildContextWindow(payload.selectionText, CONTEXT_BUDGETS.selection)
        : ''

      const systemParts = [
        'You are an expert writing assistant embedded in a desktop word processor for researchers and writers.',
        'Help with drafting, editing, outlining, research framing, clarity, and style.',
        'Be concise unless the user asks for detail. When rewriting, return usable prose.',
        'Formatting rules for the chat panel:',
        '- Prefer headed sections with bullet lists over complex tables when items have multiple bullets.',
        '- Example:\n### Ethics & Governance\n- Angle one\n- Angle two\n**Methods:** audits, interviews',
        '- If you use a Markdown table, EVERY cell must be a single short line. Never put bullet lists, line breaks, or <br> inside table cells.',
        '- Use Markdown only (**bold**, - lists, ### headings, simple tables). Never emit HTML tags.',
        '- For simple tables: one header row, a | --- | separator, one data row per line, blank line before/after.',
        documentText
          ? `Current document:\n"""\n${documentText}\n"""`
          : 'The document is currently empty.',
        selectionText ? `Selected text:\n"""\n${selectionText}\n"""` : ''
      ].filter(Boolean)

      const result = streamText({
        model,
        system: systemParts.join('\n\n'),
        messages: payload.messages.map((m) => ({
          role: m.role === 'system' ? 'user' : m.role,
          content: m.content
        })),
        abortSignal: controller.signal
      })

      for await (const chunk of result.textStream) {
        if (controller.signal.aborted) break
        win?.webContents.send('ai:chunk', {
          requestId,
          type: 'token',
          text: chunk
        })
      }

      win?.webContents.send('ai:chunk', { requestId, type: 'done' })
      return { ok: true }
    } catch (err) {
      if (isAbortError(err) || controller.signal.aborted) {
        win?.webContents.send('ai:chunk', { requestId, type: 'done' })
        return { ok: true, cancelled: true }
      }
      const message = err instanceof Error ? err.message : String(err)
      log.error('ai:chat failed', message)
      win?.webContents.send('ai:chunk', {
        requestId,
        type: 'error',
        error: message
      })
      return { ok: false, error: message }
    } finally {
      endController(requestId)
    }
  })

  ipcMain.handle('ai:edit', async (event, requestId: string, payload: AiEditRequest) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    const controller = startController(requestId)
    try {
      const model = getChatModel()
      const instruction =
        payload.action === 'custom'
          ? payload.instruction || 'Rewrite the text as requested.'
          : ACTION_PROMPTS[payload.action]

      const documentText = buildContextWindow(
        payload.documentText || '',
        CONTEXT_BUDGETS.editDocument,
        payload.selectedText
      )

      const result = streamText({
        model,
        system: [
          'You rewrite selected passages for a word processor.',
          'Return ONLY the replacement text — no quotes, no markdown fences, no preamble.',
          documentText ? `Document context:\n"""\n${documentText}\n"""` : ''
        ]
          .filter(Boolean)
          .join('\n\n'),
        prompt: `${instruction}\n\nText to rewrite:\n"""\n${payload.selectedText}\n"""`,
        abortSignal: controller.signal
      })

      let full = ''
      for await (const chunk of result.textStream) {
        if (controller.signal.aborted) break
        full += chunk
        win?.webContents.send('ai:chunk', {
          requestId,
          type: 'token',
          text: chunk
        })
      }

      const cleaned = stripCodeFences(full)
      win?.webContents.send('ai:chunk', {
        requestId,
        type: 'done',
        text: cleaned
      })
      return { ok: true, text: cleaned }
    } catch (err) {
      if (isAbortError(err) || controller.signal.aborted) {
        win?.webContents.send('ai:chunk', { requestId, type: 'done' })
        return { ok: true, cancelled: true }
      }
      const message = err instanceof Error ? err.message : String(err)
      log.error('ai:edit failed', message)
      win?.webContents.send('ai:chunk', {
        requestId,
        type: 'error',
        error: message
      })
      return { ok: false, error: message }
    } finally {
      endController(requestId)
    }
  })

  ipcMain.handle('ai:suggest', async (_event, payload: AiSuggestRequest & { requestId?: string }) => {
    const requestId = payload.requestId || `suggest-${Date.now()}`
    const controller = startController(requestId)
    try {
      const settings = getSettings()
      if (!settings.suggestionsEnabled) {
        return { ok: true, text: '' }
      }
      if (!settings.groqApiKey) {
        return { ok: false, error: 'No API key', text: '' }
      }

      // Prefix context is cursor-local: keep the *end* of the text, not head+tail
      const prefixTail = (payload.prefix || '').slice(-CONTEXT_BUDGETS.suggestPrefix)
      if (prefixTail.trim().length < 3) {
        return { ok: true, text: '' }
      }

      const model = getSuggestionModel()
      const endsWithSpace = /\s$/.test(prefixTail)
      const result = await generateText({
        model,
        temperature: 0.4,
        maxTokens: 28,
        abortSignal: controller.signal,
        system: [
          'You are an inline autocomplete engine for a word processor.',
          "Continue the writer's text with the next few natural words only.",
          'Rules:',
          '- Return ONLY the continuation text (no quotes, no labels, no explanation).',
          '- Prefer 3–8 words, never more than one short clause.',
          "- Match the writer's tone and language.",
          '- Do not repeat text that already appears at the end of the prefix.',
          endsWithSpace
            ? '- The prefix ends with whitespace; start with the next word.'
            : '- The prefix may be mid-word or mid-phrase; continue seamlessly (add a leading space only if starting a new word).'
        ].join('\n'),
        prompt: `PREFIX:\n${prefixTail}${
          payload.suffix
            ? `\n\nSUFFIX (after cursor, do not repeat):\n${payload.suffix.slice(0, CONTEXT_BUDGETS.suggestSuffix)}`
            : ''
        }\n\nCONTINUATION:`
      })

      const text = sanitizeSuggestion(result.text || '', prefixTail)
      return { ok: true, text }
    } catch (err) {
      if (isAbortError(err) || controller.signal.aborted) {
        return { ok: true, text: '', cancelled: true }
      }
      const message = err instanceof Error ? err.message : String(err)
      log.error('ai:suggest failed', message)
      return { ok: false, error: message, text: '' }
    } finally {
      endController(requestId)
    }
  })

  ipcMain.handle('ai:cancel', async (_event, requestId?: string) => {
    if (requestId) {
      controllers.get(requestId)?.abort()
      endController(requestId)
    } else {
      for (const [id, controller] of Array.from(controllers.entries())) {
        controller.abort()
        controllers.delete(id)
      }
    }
    return { ok: true }
  })
}
