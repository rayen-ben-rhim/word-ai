import { ipcMain } from 'electron'
import { getChatMessages, saveChatMessages } from '../store'
import { ChatMessage } from '../../shared/types'

export function registerChatIpc(): void {
  ipcMain.handle('chat:get', async () => {
    return getChatMessages()
  })

  ipcMain.handle('chat:set', async (_event, messages: ChatMessage[]) => {
    return saveChatMessages(Array.isArray(messages) ? messages : [])
  })
}
