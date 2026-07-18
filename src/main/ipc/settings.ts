import { ipcMain } from 'electron'
import { getSettings, saveSettings } from '../store'
import { AppSettings } from '../../shared/types'

export function registerSettingsIpc(): void {
  ipcMain.handle('settings:get', async () => {
    const settings = getSettings()
    return {
      ...settings,
      hasApiKey: Boolean(settings.groqApiKey)
    }
  })

  ipcMain.handle('settings:set', async (_event, partial: Partial<AppSettings>) => {
    return saveSettings(partial)
  })
}
