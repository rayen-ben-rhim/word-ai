import { contextBridge, ipcRenderer, IpcRendererEvent } from 'electron'
import {
  AiChatRequest,
  AiEditRequest,
  AiSuggestRequest,
  AiStreamChunk,
  AppSettings,
  ChatMessage,
  DocumentFile
} from '../shared/types'

export type MenuEvent =
  | 'new'
  | 'open'
  | 'importDocx'
  | 'save'
  | 'saveAs'
  | 'settings'
  | 'togglePanel'

const api = {
  settings: {
    get: (): Promise<AppSettings & { hasApiKey: boolean }> => ipcRenderer.invoke('settings:get'),
    set: (partial: Partial<AppSettings>): Promise<AppSettings> =>
      ipcRenderer.invoke('settings:set', partial)
  },
  chat: {
    get: (): Promise<ChatMessage[]> => ipcRenderer.invoke('chat:get'),
    set: (messages: ChatMessage[]): Promise<ChatMessage[]> =>
      ipcRenderer.invoke('chat:set', messages)
  },
  files: {
    new: (): Promise<{ path: null; document: DocumentFile }> => ipcRenderer.invoke('files:new'),
    open: (options?: { docxOnly?: boolean }): Promise<
      | {
          ok: true
          path: string | null
          document: DocumentFile
          importedFrom?: string
          importedFormat?: 'docx'
          docxBase64?: string
        }
      | { ok: false; error: string }
      | null
    > => ipcRenderer.invoke('files:open', options),
    save: (payload: {
      path: string | null
      document: DocumentFile
      saveAs?: boolean
    }): Promise<{ path: string; document: DocumentFile } | null> =>
      ipcRenderer.invoke('files:save', payload)
  },
  ai: {
    chat: (requestId: string, payload: AiChatRequest) =>
      ipcRenderer.invoke('ai:chat', requestId, payload),
    edit: (requestId: string, payload: AiEditRequest) =>
      ipcRenderer.invoke('ai:edit', requestId, payload),
    suggest: (payload: AiSuggestRequest): Promise<{ ok: boolean; text?: string; error?: string }> =>
      ipcRenderer.invoke('ai:suggest', payload),
    cancel: (requestId?: string) => ipcRenderer.invoke('ai:cancel', requestId),
    onChunk: (callback: (chunk: AiStreamChunk) => void) => {
      const listener = (_event: IpcRendererEvent, chunk: AiStreamChunk) => callback(chunk)
      ipcRenderer.on('ai:chunk', listener)
      return () => ipcRenderer.removeListener('ai:chunk', listener)
    }
  },
  menu: {
    on: (callback: (event: MenuEvent) => void) => {
      const channels: Array<[string, MenuEvent]> = [
        ['menu:new', 'new'],
        ['menu:open', 'open'],
        ['menu:importDocx', 'importDocx'],
        ['menu:save', 'save'],
        ['menu:saveAs', 'saveAs'],
        ['menu:settings', 'settings'],
        ['menu:togglePanel', 'togglePanel']
      ]
      const handlers = channels.map(([channel, name]) => {
        const handler = () => callback(name)
        ipcRenderer.on(channel, handler)
        return [channel, handler] as const
      })
      return () => {
        handlers.forEach(([channel, handler]) => ipcRenderer.removeListener(channel, handler))
      }
    }
  },
  shell: {
    openExternal: (url: string): Promise<void> => ipcRenderer.invoke('shell:openExternal', url)
  }
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // Fallback when contextIsolation is disabled
  ;(window as unknown as { api: typeof api }).api = api
}

export type ElectronApi = typeof api
